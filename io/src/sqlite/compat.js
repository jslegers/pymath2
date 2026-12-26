/**
 * Internally maintained pure-JavaScript SQLite compatibility engine.
 *
 * Provides an in-memory relational store with a SQL subset sufficient for
 * GeoPackage vector I/O and the @pymath/io SQLite adapter contract. Used when
 * Node.js `node:sqlite` is unavailable (older Node, browsers, restricted
 * environments). No external packages or WebAssembly are required at runtime.
 *
 * Supported surface (intentionally limited):
 * - CREATE TABLE / DROP TABLE
 * - INSERT INTO … VALUES
 * - SELECT … FROM … [WHERE col = ?] [ORDER BY col]
 * - PRAGMA table_info(name)
 * - PRAGMA application_id / user_version (get and set)
 * - INTEGER PRIMARY KEY AUTOINCREMENT
 * - TEXT, INTEGER, REAL, BLOB, DOUBLE, TINYINT column affinities
 *
 * Export produces a compact internal snapshot format (magic "PYSQL1") that
 * openCompatSQLite can reopen. For portable SQLite file bytes interoperable
 * with sql.js and external tools, use the native `node:sqlite` backend.
 */

const MAGIC = new TextEncoder().encode('PYSQL1\0');

function isBytes(data) {
  return data instanceof Uint8Array || data instanceof ArrayBuffer;
}

function toU8(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  throw new TypeError('SQLite database input must be a Uint8Array, ArrayBuffer, or undefined');
}

function splitStatements(sql) {
  const parts = [];
  let current = '';
  let inSingle = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && !inSingle) { inSingle = true; current += ch; continue; }
    if (ch === "'" && inSingle) {
      if (sql[i + 1] === "'") { current += "''"; i++; continue; }
      inSingle = false; current += ch; continue;
    }
    if (ch === ';' && !inSingle) {
      const t = current.trim();
      if (t) parts.push(t);
      current = '';
      continue;
    }
    current += ch;
  }
  const tail = current.trim();
  if (tail) parts.push(tail);
  return parts;
}

function parseCreateTable(sql) {
  const m = sql.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"([^"]+)"|([A-Za-z_][\w$]*))\s*\(([\s\S]+)\)$/i);
  if (!m) throw new Error(`Unsupported CREATE TABLE: ${sql.slice(0, 80)}`);
  const name = m[1] ?? m[2];
  const body = m[3];
  const columns = [];
  let autoinc = null;
  const parts = [];
  let depth = 0, buf = '';
  for (const ch of body) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { parts.push(buf.trim()); buf = ''; continue; }
    buf += ch;
  }
  if (buf.trim()) parts.push(buf.trim());

  for (const part of parts) {
    if (/^PRIMARY\s+KEY/i.test(part) || /^UNIQUE/i.test(part) || /^FOREIGN\s+KEY/i.test(part) || /^CHECK/i.test(part)) {
      continue;
    }
    const cm = part.match(/^(?:"([^"]+)"|([A-Za-z_][\w$]*))\s*([\s\S]*)$/);
    if (!cm) continue;
    const colName = cm[1] ?? cm[2];
    const rest = (cm[3] || '').trim();
    const typeMatch = rest.match(/^([A-Za-z]+)/);
    const type = (typeMatch?.[1] || 'TEXT').toUpperCase();
    const isPk = /PRIMARY\s+KEY/i.test(rest);
    const isAuto = /AUTOINCREMENT/i.test(rest);
    columns.push({ name: colName, type, pk: isPk, auto: isAuto });
    if (isPk && isAuto) autoinc = colName;
  }
  return { name, columns, autoinc };
}

function parseInsert(sql) {
  const m = sql.match(/^INSERT\s+INTO\s+(?:"([^"]+)"|([A-Za-z_][\w$]*))\s*(?:\(([^)]*)\))?\s*VALUES\s*\(([\s\S]*)\)$/i);
  if (!m) throw new Error(`Unsupported INSERT: ${sql.slice(0, 80)}`);
  const table = m[1] ?? m[2];
  const cols = m[3] ? m[3].split(',').map(c => c.trim().replace(/^"|"$/g, '')) : null;
  const placeholders = m[4].split(',').map(s => s.trim());
  return { table, cols, placeholders };
}

function parseSelect(sql) {
  const m = sql.match(/^SELECT\s+([\s\S]+?)\s+FROM\s+(?:"([^"]+)"|([A-Za-z_][\w$]*))(?:\s+WHERE\s+([\s\S]+?))?(?:\s+ORDER\s+BY\s+([\s\S]+))?$/i);
  if (!m) throw new Error(`Unsupported SELECT: ${sql.slice(0, 80)}`);
  const selectList = m[1].trim();
  const table = m[2] ?? m[3];
  const where = m[4]?.trim() ?? null;
  const order = m[5]?.trim() ?? null;
  return { selectList, table, where, order };
}


function parseSelectList(selectList, tableColumns) {
  // Supports: *, col, "col", col AS alias, 'literal' AS alias, 'literal'
  if (selectList === '*') {
    return {
      colNames: tableColumns.map(c => c.name),
      project: (row) => row.slice(),
    };
  }
  const parts = [];
  let buf = '';
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < selectList.length; i++) {
    const ch = selectList[i];
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      buf += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      buf += ch;
      continue;
    }
    if (ch === ',' && !inSingle && !inDouble) {
      parts.push(buf.trim());
      buf = '';
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) parts.push(buf.trim());

  const specs = parts.map(part => {
    const asMatch = part.match(/^(.*?)\s+AS\s+(?:"([^"]+)"|([A-Za-z_][\w$]*))$/i);
    let expr = part;
    let alias = null;
    if (asMatch) {
      expr = asMatch[1].trim();
      alias = asMatch[2] ?? asMatch[3];
    }
    const lit = expr.match(/^'(.*)'$/);
    if (lit) {
      const value = lit[1].replace(/''/g, "'");
      return { kind: 'literal', value, name: alias ?? value };
    }
    const colName = expr.replace(/^"|"$/g, '');
    const idx = tableColumns.findIndex(c => c.name === colName);
    if (idx < 0) throw new Error(`no such column: ${colName}`);
    return { kind: 'column', index: idx, name: alias ?? colName };
  });

  return {
    colNames: specs.map(s => s.name),
    project: (row) => specs.map(s => (s.kind === 'literal' ? s.value : row[s.index])),
  };
}

function affinity(type) {
  const t = (type || 'TEXT').toUpperCase();
  if (t.includes('INT')) return 'integer';
  if (t.includes('CHAR') || t.includes('CLOB') || t.includes('TEXT')) return 'text';
  if (t.includes('BLOB') || t === '') return 'blob';
  if (t.includes('REAL') || t.includes('FLOA') || t.includes('DOUB')) return 'real';
  return 'numeric';
}

function coerce(value, type) {
  if (value === null || value === undefined) return null;
  const a = affinity(type);
  if (a === 'integer') {
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (typeof value === 'number') return Math.trunc(value);
    if (typeof value === 'string' && value !== '' && !Number.isNaN(Number(value))) return Math.trunc(Number(value));
    return value;
  }
  if (a === 'real') {
    if (typeof value === 'number') return value;
    if (typeof value === 'string' && value !== '' && !Number.isNaN(Number(value))) return Number(value);
    return value;
  }
  if (a === 'blob') {
    if (value instanceof Uint8Array) return value;
    if (value instanceof ArrayBuffer) return new Uint8Array(value);
    return value;
  }
  if (typeof value === 'object' && value !== null && !(value instanceof Uint8Array)) {
    return JSON.stringify(value);
  }
  return value;
}

function encodeSnapshot(state) {
  const tables = {};
  for (const [name, table] of Object.entries(state.tables)) {
    tables[name] = {
      columns: table.columns,
      autoinc: table.autoinc,
      nextRowId: table.nextRowId,
      rows: table.rows.map(row => row.map(cell => {
        if (cell instanceof Uint8Array) {
          let s = '';
          for (let i = 0; i < cell.length; i++) s += String.fromCharCode(cell[i]);
          return { __b64: btoa(s) };
        }
        return cell;
      })),
    };
  }
  const payload = JSON.stringify({
    application_id: state.application_id,
    user_version: state.user_version,
    tables,
  });
  const body = new TextEncoder().encode(payload);
  const out = new Uint8Array(MAGIC.length + body.length);
  out.set(MAGIC, 0);
  out.set(body, MAGIC.length);
  return out;
}

function decodeSnapshot(bytes) {
  const u8 = toU8(bytes);
  for (let i = 0; i < MAGIC.length; i++) {
    if (u8[i] !== MAGIC[i]) {
      throw new Error(
        'Compat SQLite backend can only reopen databases it exported (PYSQL1 snapshot). ' +
        'Use the native node:sqlite backend for standard SQLite files.',
      );
    }
  }
  const json = new TextDecoder().decode(u8.subarray(MAGIC.length));
  const data = JSON.parse(json);
  const tables = {};
  for (const [name, table] of Object.entries(data.tables || {})) {
    tables[name] = {
      columns: table.columns,
      autoinc: table.autoinc,
      nextRowId: table.nextRowId ?? 1,
      rows: (table.rows || []).map(row => row.map(cell => {
        if (cell && typeof cell === 'object' && cell.__b64 != null) {
          const s = atob(cell.__b64);
          const arr = new Uint8Array(s.length);
          for (let i = 0; i < s.length; i++) arr[i] = s.charCodeAt(i);
          return arr;
        }
        return cell;
      })),
    };
  }
  return {
    application_id: data.application_id ?? 0,
    user_version: data.user_version ?? 0,
    tables,
  };
}

function createState(data) {
  if (data === undefined) {
    return { application_id: 0, user_version: 0, tables: Object.create(null) };
  }
  return decodeSnapshot(data);
}

function matchWhere(row, columns, where, params, paramIndex) {
  if (!where) return { ok: true, next: paramIndex };
  const clauses = where.split(/\s+AND\s+/i);
  let idx = paramIndex;
  for (const clause of clauses) {
    const m = clause.trim().match(/^(?:"([^"]+)"|([A-Za-z_][\w$]*))\s*=\s*(\?|'([^']*)'|"([^"]*)"|(-?\d+(?:\.\d+)?))$/i);
    if (!m) throw new Error(`Unsupported WHERE clause: ${clause}`);
    const col = m[1] ?? m[2];
    const colIdx = columns.findIndex(c => c.name === col);
    if (colIdx < 0) return { ok: false, next: idx };
    let expected;
    if (m[3] === '?') {
      expected = params[idx++];
    } else if (m[4] !== undefined) {
      expected = m[4];
    } else if (m[5] !== undefined) {
      expected = m[5];
    } else {
      expected = Number(m[6]);
    }
    if (row[colIdx] !== expected) return { ok: false, next: idx };
  }
  return { ok: true, next: idx };
}

function execOne(state, sql, params = []) {
  const s = sql.trim();
  const upper = s.slice(0, 16).toUpperCase();

  if (/^PRAGMA\s+application_id\s*=/i.test(s)) {
    const m = s.match(/=\s*(-?\d+)/);
    state.application_id = Number(m[1]);
    return [];
  }
  if (/^PRAGMA\s+user_version\s*=/i.test(s)) {
    const m = s.match(/=\s*(-?\d+)/);
    state.user_version = Number(m[1]);
    return [];
  }
  if (/^PRAGMA\s+application_id\b/i.test(s)) {
    return [{ columns: ['application_id'], values: [[state.application_id]] }];
  }
  if (/^PRAGMA\s+user_version\b/i.test(s)) {
    return [{ columns: ['user_version'], values: [[state.user_version]] }];
  }
  if (/^PRAGMA\s+table_info\s*\(/i.test(s)) {
    const m = s.match(/table_info\s*\(\s*(?:"([^"]+)"|([A-Za-z_][\w$]*))\s*\)/i);
    const name = m?.[1] ?? m?.[2];
    const table = state.tables[name];
    if (!table) return [{ columns: ['cid', 'name', 'type', 'notnull', 'dflt_value', 'pk'], values: [] }];
    const values = table.columns.map((c, i) => [i, c.name, c.type, 0, null, c.pk ? 1 : 0]);
    return [{ columns: ['cid', 'name', 'type', 'notnull', 'dflt_value', 'pk'], values }];
  }

  if (upper.startsWith('CREATE TABLE')) {
    const def = parseCreateTable(s);
    if (state.tables[def.name]) throw new Error(`Table already exists: ${def.name}`);
    state.tables[def.name] = {
      columns: def.columns,
      autoinc: def.autoinc,
      nextRowId: 1,
      rows: [],
    };
    return [];
  }

  if (upper.startsWith('DROP TABLE')) {
    const m = s.match(/^DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:"([^"]+)"|([A-Za-z_][\w$]*))$/i);
    const name = m?.[1] ?? m?.[2];
    delete state.tables[name];
    return [];
  }

  if (upper.startsWith('INSERT')) {
    const ins = parseInsert(s);
    const table = state.tables[ins.table];
    if (!table) throw new Error(`no such table: ${ins.table}`);
    const colNames = ins.cols ?? table.columns.map(c => c.name);
    const row = table.columns.map(() => null);
    let p = 0;
    for (let i = 0; i < colNames.length; i++) {
      const colName = colNames[i];
      const colIdx = table.columns.findIndex(c => c.name === colName);
      if (colIdx < 0) throw new Error(`no such column: ${colName}`);
      const ph = ins.placeholders[i];
      let value;
      if (ph === '?') {
        value = params[p++];
      } else if (/^'.*'$/.test(ph)) {
        value = ph.slice(1, -1).replace(/''/g, "'");
      } else if (/^null$/i.test(ph)) {
        value = null;
      } else if (/^-?\d+(\.\d+)?$/.test(ph)) {
        value = Number(ph);
      } else {
        value = ph;
      }
      row[colIdx] = coerce(value, table.columns[colIdx].type);
    }
    if (table.autoinc) {
      const ai = table.columns.findIndex(c => c.name === table.autoinc);
      if (row[ai] == null) {
        row[ai] = table.nextRowId++;
      } else {
        table.nextRowId = Math.max(table.nextRowId, Number(row[ai]) + 1);
      }
    }
    table.rows.push(row);
    return [];
  }

  if (upper.startsWith('SELECT')) {
    const sel = parseSelect(s);
    const table = state.tables[sel.table];
    if (!table) throw new Error(`no such table: ${sel.table}`);
    const { colNames, project } = parseSelectList(sel.selectList, table.columns);
    const values = [];
    for (const row of table.rows) {
      const { ok } = matchWhere(row, table.columns, sel.where, params, 0);
      if (!ok) continue;
      values.push(project(row));
    }
    if (sel.order) {
      const orderCol = sel.order.replace(/^"|"$/g, '').split(/\s+/)[0];
      // Sort by projected column name when possible, else by table column
      let outIdx = colNames.indexOf(orderCol);
      if (outIdx < 0) {
        const oi = table.columns.findIndex(c => c.name === orderCol);
        if (oi >= 0) {
          // map table col to projection if present as a column spec
          outIdx = colNames.indexOf(table.columns[oi].name);
        }
      }
      if (outIdx >= 0) {
        values.sort((a, b) => {
          const x = a[outIdx], y = b[outIdx];
          if (x == null && y == null) return 0;
          if (x == null) return -1;
          if (y == null) return 1;
          return x < y ? -1 : x > y ? 1 : 0;
        });
      }
    }
    return [{ columns: colNames, values }];
  }

  throw new Error(`Unsupported SQL in compat SQLite backend: ${s.slice(0, 100)}`);
}

/**
 * Open a compatibility-backend database (in-memory pure JS).
 * @param {Uint8Array|ArrayBuffer|undefined} [data]
 */
export async function openCompatSQLite(data) {
  if (data !== undefined && !isBytes(data)) {
    throw new TypeError('SQLite database input must be a Uint8Array, ArrayBuffer, or undefined');
  }

  const state = createState(data);
  let closed = false;

  return {
    backend: 'compat',
    run(sql, params = []) {
      if (closed) throw new Error('SQLite database is closed');
      for (const stmt of splitStatements(sql)) execOne(state, stmt, params);
      return { changes: 0, lastInsertRowid: 0 };
    },
    exec(sql, params = []) {
      if (closed) throw new Error('SQLite database is closed');
      const statements = splitStatements(sql);
      let last = [];
      for (const stmt of statements) {
        last = execOne(state, stmt, params);
      }
      return last;
    },
    prepare(sql) {
      if (closed) throw new Error('SQLite database is closed');
      let params = [];
      let rows = null;
      let cursor = 0;
      let current;
      return {
        bind(values = []) { params = values; rows = null; cursor = 0; current = undefined; },
        step() {
          if (!rows) {
            const result = execOne(state, sql, params);
            rows = result[0]?.values ?? [];
            cursor = 0;
          }
          if (cursor >= rows.length) {
            current = undefined;
            return false;
          }
          current = rows[cursor++];
          return true;
        },
        get() { return current; },
        run(values = params) {
          execOne(state, sql, values);
          return { changes: 1, lastInsertRowid: 0 };
        },
        free() { rows = null; cursor = 0; current = undefined; },
      };
    },
    export() {
      if (closed) throw new Error('SQLite database is closed');
      closed = true;
      return encodeSnapshot(state);
    },
    close() { closed = true; },
  };
}
