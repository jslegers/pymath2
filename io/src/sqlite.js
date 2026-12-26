/**
 * SQLite storage backed by sql.js (WebAssembly SQLite).
 *
 * This is intentionally owned by @pymath/io so database storage is available
 * as a general I/O capability, rather than being bundled into geometry.
 */
let sqlModulePromise;

async function loadSqlModule() {
  if (!sqlModulePromise) {
    sqlModulePromise = (async () => {
      let mod;
      try {
        mod = await import('sql.js');
      } catch (cause) {
        const error = new Error(
          'SQLite support in @pymath/io requires its sql.js dependency. ' +
          'Install workspace dependencies with `npm ci` (or install @pymath/io normally).',
          { cause },
        );
        error.code = 'PYMATH_SQLJS_UNAVAILABLE';
        throw error;
      }

      const initialize = mod.default ?? mod;
      let entry;
      try {
        entry = import.meta.resolve('sql.js');
      } catch (cause) {
        const error = new Error(
          'sql.js loaded, but its WebAssembly runtime location could not be resolved.',
          { cause },
        );
        error.code = 'PYMATH_SQLJS_RUNTIME_UNRESOLVED';
        throw error;
      }

      const isNode = typeof process !== 'undefined' && !!process.versions?.node;
      return initialize({
        locateFile(file) {
          const url = new URL(file, entry);
          return isNode ? decodeURIComponent(url.pathname) : url.href;
        },
      });
    })().catch(error => {
      // Permit retry after a transient module/runtime loading failure.
      sqlModulePromise = undefined;
      throw error;
    });
  }
  return sqlModulePromise;
}

/**
 * Open a SQLite database from bytes, or create an empty in-memory database.
 *
 * The returned object is the sql.js Database instance and supports its normal
 * API (`run`, `exec`, `prepare`, `export`, and `close`).
 *
 * @param {Uint8Array|ArrayBuffer|undefined} [data] Existing SQLite database.
 * @returns {Promise<import('sql.js').Database>}
 */
export async function openSQLiteDatabase(data) {
  // Validate caller input before loading the optional WASM dependency so bad
  // arguments always produce the documented TypeError, even without sql.js.
  if (data !== undefined && !(data instanceof Uint8Array) && !(data instanceof ArrayBuffer)) {
    throw new TypeError('SQLite database input must be a Uint8Array, ArrayBuffer, or undefined');
  }
  const SQL = await loadSqlModule();
  return data === undefined ? new SQL.Database() : new SQL.Database(data);
}

/** Create a new empty in-memory SQLite database. */
export function createSQLiteDatabase() {
  return openSQLiteDatabase();
}
