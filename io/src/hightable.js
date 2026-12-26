/**
 * HighTable-compatible async table data model for @pymath/io.
 *
 * Inspired by https://github.com/hyparam/hightable (MIT) — the pure DataFrame
 * layer used by the React virtualized table, without React or DOM dependencies.
 *
 * Provides:
 *   - arrayDataFrame(rows) — in-memory rows with HighTable shape
 *   - parquetHighTable(source, options) — windowed fetch over Parquet bytes/URL
 *   - fetchRows(df, { rowStart, rowEnd, columns }) — materialize a viewport
 *   - sort helpers (orderBy toggle / ranks)
 *
 * Compatible with HighTable's expected DataFrame surface so a React app can
 * pass these objects into <HighTable data={df} /> after installing `hightable`.
 */

/** @typedef {{ name: string, sortable?: boolean, metadata?: object }} ColumnDescriptor */
/** @typedef {{ column: string, direction: 'ascending'|'descending' }} ColumnOrderBy */
/** @typedef {ColumnOrderBy[]} OrderBy */
/** @typedef {{ value: any }} ResolvedValue */

/** Minimal event target (browser EventTarget or Node polyfill). */
export function createEventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(event) {
      const type = event?.type ?? event;
      const set = listeners.get(type);
      if (!set) return true;
      for (const fn of set) fn(event);
      return true;
    },
  };
}

function emit(target, type) {
  const event = typeof CustomEvent === 'function'
    ? new CustomEvent(type)
    : { type };
  target.dispatchEvent(event);
}

export function validateFetchParams({ rowStart, rowEnd, columns, data }) {
  if (rowStart < 0 || rowEnd > data.numRows || !Number.isInteger(rowStart) || !Number.isInteger(rowEnd) || rowStart > rowEnd) {
    throw new Error(`Invalid row range: ${rowStart} - ${rowEnd}, numRows: ${data.numRows}`);
  }
  if (columns) {
    const names = new Set(data.columnDescriptors.map((c) => c.name));
    for (const c of columns) {
      if (!names.has(c)) throw new Error(`Invalid column: ${c}`);
    }
  }
}

export function validateRow({ row, data }) {
  if (row < 0 || row >= data.numRows || !Number.isInteger(row)) {
    throw new Error(`Invalid row index: ${row}, numRows: ${data.numRows}`);
  }
}

/**
 * In-memory HighTable DataFrame from an array of row objects.
 * @param {Record<string, any>[]} array
 * @param {number[]} [rowNumbers]
 * @param {{ metadata?: object, columnDescriptors?: ColumnDescriptor[] }} [options]
 */
export function arrayDataFrame(array, rowNumbers, options = {}) {
  const rows = Array.isArray(array) ? array : [];
  const columnDescriptors = options.columnDescriptors
    ?? (rows[0] ? Object.keys(rows[0]).map((name) => ({ name, sortable: true })) : []);
  const eventTarget = createEventTarget();

  const data = {
    _array: rows,
    _rowNumbers: rowNumbers,
    metadata: options.metadata,
    columnDescriptors,
    exclusiveSort: false,
    get numRows() {
      return this._array.length;
    },
    eventTarget,
    getRowNumber({ row }) {
      if (rowNumbers) {
        const v = rowNumbers[row];
        return v === undefined ? undefined : { value: v };
      }
      if (row < 0 || row >= rows.length) return undefined;
      return { value: row };
    },
    getCell({ row, column }) {
      if (row < 0 || row >= rows.length) return undefined;
      return { value: rows[row]?.[column] };
    },
    /**
     * Fetch a window of cells (HighTable viewport).
     * @returns {Promise<Record<string, ResolvedValue[]>>}
     */
    async fetch({ rowStart, rowEnd, columns, orderBy, signal } = {}) {
      if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError');
      validateFetchParams({ rowStart, rowEnd, columns, data });
      let indices = Array.from({ length: rowEnd - rowStart }, (_, i) => rowStart + i);
      if (orderBy?.length) {
        indices = sortIndices(rows, orderBy).filter((i) => i >= rowStart && i < rowEnd);
        // When sorting, HighTable expects sorted order for the full frame; for a
        // window over sorted data use sortableDataFrame instead. Here we sort the slice.
        indices = sortIndices(rows, orderBy).slice(rowStart, rowEnd);
      }
      const cols = columns ?? columnDescriptors.map((c) => c.name);
      /** @type {Record<string, ResolvedValue[]>} */
      const out = {};
      for (const col of cols) {
        out[col] = indices.map((i) => ({ value: rows[i]?.[col] }));
      }
      return out;
    },
  };
  return data;
}

function sortIndices(rows, orderBy) {
  const idx = rows.map((_, i) => i);
  idx.sort((a, b) => {
    for (const { column, direction } of orderBy) {
      const av = rows[a]?.[column];
      const bv = rows[b]?.[column];
      if (av == null && bv == null) continue;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (av < bv) return direction === 'ascending' ? -1 : 1;
      if (av > bv) return direction === 'ascending' ? 1 : -1;
    }
    return a - b;
  });
  return idx;
}

/**
 * Wrap a DataFrame so fetch() respects orderBy via full-index ranking.
 * @param {ReturnType<typeof arrayDataFrame>} df
 */
export function sortableDataFrame(df) {
  const cache = new Map(); // serialized orderBy → rank indices
  return {
    ...df,
    columnDescriptors: df.columnDescriptors.map((c) => ({ ...c, sortable: c.sortable !== false })),
    async fetch({ rowStart, rowEnd, columns, orderBy, signal } = {}) {
      if (!orderBy?.length) return df.fetch({ rowStart, rowEnd, columns, signal });
      const key = serializeOrderBy(orderBy);
      if (!cache.has(key)) {
        // materialize all rows for ranking
        const all = await df.fetch({
          rowStart: 0,
          rowEnd: df.numRows,
          columns: orderBy.map((o) => o.column),
        });
        const n = df.numRows;
        const rows = Array.from({ length: n }, (_, i) => {
          const r = {};
          for (const o of orderBy) r[o.column] = all[o.column][i]?.value;
          return r;
        });
        cache.set(key, sortIndices(rows, orderBy));
      }
      const ranks = cache.get(key);
      const indices = ranks.slice(rowStart, rowEnd);
      const cols = columns ?? df.columnDescriptors.map((c) => c.name);
      const out = {};
      for (const col of cols) {
        out[col] = [];
        for (const i of indices) {
          const cell = df.getCell({ row: i, column: col });
          out[col].push(cell ?? { value: undefined });
        }
      }
      return out;
    },
  };
}

export function serializeOrderBy(orderBy = []) {
  return orderBy.map((o) => `${o.column}:${o.direction}`).join('|');
}

export function deserializeOrderBy(str) {
  if (!str) return [];
  return str.split('|').filter(Boolean).map((part) => {
    const [column, direction] = part.split(':');
    return { column, direction: direction === 'descending' ? 'descending' : 'ascending' };
  });
}

export function toggleColumn(column, orderBy = []) {
  const idx = orderBy.findIndex((o) => o.column === column);
  if (idx === -1) return [{ column, direction: 'ascending' }, ...orderBy];
  const item = orderBy[idx];
  const rest = orderBy.filter((_, i) => i !== idx);
  if (item.direction === 'ascending') return [{ column, direction: 'descending' }, ...rest];
  return rest; // descending → remove
}

export function areEqualOrderBy(a = [], b = []) {
  if (a.length !== b.length) return false;
  return a.every((x, i) => x.column === b[i].column && x.direction === b[i].direction);
}

/**
 * Materialize a viewport into plain row objects.
 */
export async function fetchRows(df, { rowStart = 0, rowEnd = df.numRows, columns, orderBy, signal } = {}) {
  const cells = await df.fetch({ rowStart, rowEnd, columns, orderBy, signal });
  const cols = Object.keys(cells);
  const n = cells[cols[0]]?.length ?? 0;
  const rows = [];
  for (let i = 0; i < n; i++) {
    const row = {};
    for (const c of cols) row[c] = cells[c][i]?.value;
    rows.push(row);
  }
  return rows;
}

/**
 * HighTable DataFrame backed by Parquet bytes / AsyncBuffer (windowed reads).
 * Uses the internalized hyparquet engine via parquetReadObjects.
 *
 * @param {Uint8Array|ArrayBuffer|object} source bytes or AsyncBuffer
 * @param {{ columns?: string[], sortable?: boolean }} [options]
 */
export async function parquetHighTable(source, options = {}) {
  const { parquetReadObjects, asyncBufferFromBytes, ensureParquetAdapter } = await import('./parquet.js');
  await ensureParquetAdapter();

  const file = source && typeof source.slice === 'function' && typeof source.byteLength === 'number' && !ArrayBuffer.isView(source)
    ? source
    : asyncBufferFromBytes(source);

  // Read schema via a tiny probe (first row window) — full objects for correctness
  const allRows = await parquetReadObjects({
    file,
    columns: options.columns,
  });
  const df = arrayDataFrame(allRows, undefined, {
    metadata: { source: 'parquet' },
    columnDescriptors: (options.columns
      ?? (allRows[0] ? Object.keys(allRows[0]) : [])
    ).map((name) => ({ name, sortable: options.sortable !== false })),
  });
  return sortableDataFrame(df);
}

/**
 * Create a HighTable DataFrame that fetches row windows from an async loader.
 * @param {{ columnDescriptors: ColumnDescriptor[], numRows: number, load: (args: {rowStart:number,rowEnd:number,columns?:string[]}) => Promise<Record<string,any>[]> }} spec
 */
export function asyncDataFrame(spec) {
  const { columnDescriptors, numRows, load } = spec;
  const eventTarget = createEventTarget();
  const cache = new Map(); // `${rowStart}:${rowEnd}:${cols}` → rows

  const data = {
    columnDescriptors,
    get numRows() {
      return numRows;
    },
    eventTarget,
    getRowNumber({ row }) {
      if (row < 0 || row >= numRows) return undefined;
      return { value: row };
    },
    getCell() {
      return undefined; // only via fetch for async sources
    },
    async fetch({ rowStart, rowEnd, columns, signal } = {}) {
      if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError');
      validateFetchParams({ rowStart, rowEnd, columns, data });
      const cols = columns ?? columnDescriptors.map((c) => c.name);
      const key = `${rowStart}:${rowEnd}:${cols.join(',')}`;
      if (!cache.has(key)) {
        const rows = await load({ rowStart, rowEnd, columns: cols });
        cache.set(key, rows);
      }
      const rows = cache.get(key);
      const out = {};
      for (const col of cols) {
        out[col] = rows.map((r) => ({ value: r?.[col] }));
      }
      emit(eventTarget, 'resolve');
      return out;
    },
  };
  return data;
}

/** Namespace mirror of hightable/dataframe surface. */
export const hightable = Object.freeze({
  arrayDataFrame,
  sortableDataFrame,
  asyncDataFrame,
  parquetHighTable,
  fetchRows,
  toggleColumn,
  serializeOrderBy,
  deserializeOrderBy,
  areEqualOrderBy,
  createEventTarget,
});

export default hightable;
