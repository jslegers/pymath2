/**
 * Squirreling integration helpers for @pymath/io.
 *
 * The SQL engine itself is intentionally not bundled here: this module adapts
 * @pymath/io's data containers to Squirreling's documented executeSql API.
 * Pass executeSql from a locally vendored/installed Squirreling build.
 * This keeps @pymath/io dependency-free and browser/Node portable.
 */

/** Convert supported io tables into Squirreling's plain row-object table format. */
export function toSquirrelingTables(tables) {
  if (!tables || typeof tables !== 'object' || Array.isArray(tables)) {
    throw new TypeError('tables must be an object mapping table names to data');
  }
  const result = {};
  for (const [name, table] of Object.entries(tables)) {
    if (typeof name !== 'string' || !name.trim()) {
      throw new TypeError('table names must be non-empty strings');
    }
    if (table && typeof table.toRecords === 'function') {
      result[name] = table.toRecords();
    } else if (Array.isArray(table)) {
      result[name] = table;
    } else if (table && typeof table === 'object' && Array.isArray(table.records)) {
      result[name] = table.records;
    } else {
      throw new TypeError(`Unsupported table "${name}": expected DataFrame, row array, or { records }`);
    }
    if (!result[name].every(row => row && typeof row === 'object' && !Array.isArray(row))) {
      throw new TypeError(`Table "${name}" must contain row objects`);
    }
  }
  return result;
}

/**
 * Execute a SQL query with Squirreling and io-compatible input tables.
 * Returns Squirreling's QueryResults unchanged, preserving async row/cell streaming.
 *
 * @param {Function} executeSql Squirreling's executeSql function
 * @param {{ tables: object, query: string, functions?: object }} options
 */
export function executeSquirreling(executeSql, { tables, query, functions } = {}) {
  if (typeof executeSql !== 'function') {
    throw new TypeError('executeSql must be Squirreling executeSql function');
  }
  if (typeof query !== 'string' || !query.trim()) {
    throw new TypeError('query must be a non-empty SQL string');
  }
  const input = { tables: toSquirrelingTables(tables), query };
  if (functions !== undefined) input.functions = functions;
  return executeSql(input);
}

/** Materialize Squirreling QueryResults as plain records (async cells are awaited). */
export async function collectSquirreling(results) {
  if (!results || typeof results.rows !== 'function' || !Array.isArray(results.columns)) {
    throw new TypeError('results must be Squirreling QueryResults');
  }
  const output = [];
  for await (const row of results.rows()) {
    const record = {};
    for (const column of results.columns) {
      const cell = row?.cells?.[column];
      if (typeof cell !== 'function') {
        throw new TypeError(`Squirreling row is missing cell "${column}"`);
      }
      record[column] = await cell();
    }
    output.push(record);
  }
  return output;
}
