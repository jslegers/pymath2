/**
 * SQLite adapter backed by Node.js built-in `node:sqlite` (Node >= 22.5).
 * Stages databases in a private temporary directory so callers can pass and
 * receive portable SQLite byte buffers without a native addon.
 * Runtime code does not depend on sql.js or WebAssembly.
 */

function toBytes(data) {
  if (data instanceof Uint8Array) return Buffer.from(data);
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  throw new TypeError('SQLite database input must be a Uint8Array, ArrayBuffer, or undefined');
}

function rowsFor(statement, params) {
  statement.setReturnArrays(true);
  const values = statement.all(...params);
  return { columns: statement.columns().map(column => column.name), values };
}

/**
 * Open a SQLite database from bytes, or create an empty database, using
 * `node:sqlite`. The database is backed by a temporary file and removed on close.
 * @param {Uint8Array|ArrayBuffer|undefined} [data]
 */
export async function openNativeSQLite(data) {
  if (data !== undefined && !(data instanceof Uint8Array) && !(data instanceof ArrayBuffer)) {
    throw new TypeError('SQLite database input must be a Uint8Array, ArrayBuffer, or undefined');
  }

  const [{ DatabaseSync }, fs, os, path] = await Promise.all([
    import('node:sqlite'), import('node:fs'), import('node:os'), import('node:path'),
  ]);
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pymath-sqlite-'));
  const filename = path.join(directory, 'database.sqlite');
  if (data !== undefined) fs.writeFileSync(filename, toBytes(data));

  let database;
  let closed = false;
  const cleanup = () => {
    if (closed) return;
    closed = true;
    try { database?.close(); } finally { fs.rmSync(directory, { recursive: true, force: true }); }
  };

  try {
    database = new DatabaseSync(filename);
  } catch (error) {
    fs.rmSync(directory, { recursive: true, force: true });
    throw new Error(`Unable to open SQLite database: ${error.message}`, { cause: error });
  }

  return {
    backend: 'native',
    run(sql, params = []) {
      if (closed) throw new Error('SQLite database is closed');
      return database.prepare(sql).run(...params);
    },
    exec(sql, params = []) {
      if (closed) throw new Error('SQLite database is closed');
      const statement = database.prepare(sql);
      const leading = sql.trimStart().slice(0, 12).toUpperCase();
      if (/^(SELECT|PRAGMA|WITH|EXPLAIN)\b/.test(leading)) return [rowsFor(statement, params)];
      statement.run(...params);
      return [];
    },
    prepare(sql) {
      if (closed) throw new Error('SQLite database is closed');
      const statement = database.prepare(sql);
      let params = [];
      let iterator;
      let current;
      return {
        bind(values = []) { params = values; iterator = undefined; current = undefined; },
        step() {
          if (!iterator) {
            statement.setReturnArrays(true);
            iterator = statement.iterate(...params);
          }
          const next = iterator.next();
          current = next.done ? undefined : next.value;
          return !next.done;
        },
        get() { return current; },
        run(values = params) { return statement.run(...values); },
        free() { iterator = undefined; current = undefined; },
      };
    },
    export() {
      if (closed) throw new Error('SQLite database is closed');
      database.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      database.close();
      database = undefined;
      const bytes = new Uint8Array(fs.readFileSync(filename));
      closed = true;
      fs.rmSync(directory, { recursive: true, force: true });
      return bytes;
    },
    close: cleanup,
  };
}
