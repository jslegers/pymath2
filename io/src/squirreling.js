/**
 * Squirreling integration for @pymath/io.
 *
 * Ships an internalized copy of the pure-JS Squirreling async SQL engine
 * (https://github.com/hyparam/squirreling, MIT) under `./squirreling/hy`.
 * Zero external runtime dependencies; works in browsers and Node.
 *
 * High-level helpers adapt DataFrames, row arrays, HighTable-style frames,
 * and AsyncDataSource objects into the engine's table format, then execute
 * SQL and optionally materialize or stream results.
 */

import {
  executeSql as hyExecuteSql,
  collect as hyCollect,
  streamRowBatches as hyStreamRowBatches,
  parseSql as hyParseSql,
  planSql as hyPlanSql,
  tokenizeSql as hyTokenizeSql,
  extractTables as hyExtractTables,
  asyncRow as hyAsyncRow,
  cachedDataSource as hyCachedDataSource,
} from './squirreling/hy/index.js';

export {
  hyExecuteSql as executeSql,
  hyCollect as collect,
  hyStreamRowBatches as streamRowBatches,
  hyParseSql as parseSql,
  hyPlanSql as planSql,
  hyTokenizeSql as tokenizeSql,
  hyExtractTables as extractTables,
  hyAsyncRow as asyncRow,
  hyCachedDataSource as cachedDataSource,
};

/**
 * True when the argument already looks like a Squirreling AsyncDataSource
 * (has columns + scan()).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isAsyncDataSource(value) {
  return Boolean(
    value &&
      typeof value === 'object' &&
      Array.isArray(/** @type {{ columns?: unknown }} */ (value).columns) &&
      typeof /** @type {{ scan?: unknown }} */ (value).scan === 'function',
  );
}

/**
 * Build a minimal ScannableDataSource from plain row objects.
 * Used when callers want push-down-friendly sources instead of plain arrays.
 *
 * @param {Array<Record<string, unknown>>} records
 * @param {{ columns?: string[], numRows?: number }} [options]
 * @returns {{ columns: string[], numRows: number, scan: Function }}
 */
export function dataSourceFromRecords(records, options = {}) {
  if (!Array.isArray(records)) {
    throw new TypeError('records must be an array of row objects');
  }
  if (!records.every(row => row && typeof row === 'object' && !Array.isArray(row))) {
    throw new TypeError('records must contain row objects');
  }
  const columns =
    options.columns && options.columns.length
      ? options.columns.slice()
      : records.length
        ? Object.keys(records[0])
        : [];
  const numRows = options.numRows ?? records.length;

  return {
    columns,
    numRows,
    /**
     * @param {{ columns?: string[], limit?: number, offset?: number, signal?: AbortSignal }} [scanOptions]
     */
    scan(scanOptions = {}) {
      const wanted = scanOptions.columns?.length ? scanOptions.columns : columns;
      const offset = Math.max(0, scanOptions.offset ?? 0);
      const limit = scanOptions.limit;
      const signal = scanOptions.signal;

      async function* rows() {
        let emitted = 0;
        for (let i = offset; i < records.length; i++) {
          if (signal?.aborted) {
            const err = signal.reason instanceof Error ? signal.reason : new Error('Aborted');
            throw err;
          }
          if (limit !== undefined && emitted >= limit) break;
          const src = records[i];
          /** @type {Record<string, () => Promise<unknown>>} */
          const cells = {};
          for (const col of wanted) {
            const value = src[col];
            cells[col] = async () => value;
          }
          yield { columns: wanted, cells };
          emitted++;
        }
      }

      return {
        rows,
        appliedWhere: false,
        appliedLimitOffset: true,
      };
    },
  };
}

/**
 * Normalize one table value into a form Squirreling accepts:
 * plain row array, { records }, DataFrame (toRecords), HighTable-like
 * ({ getRows / rows / data }), or AsyncDataSource.
 *
 * @param {unknown} table
 * @param {string} name
 * @returns {Array<Record<string, unknown>> | object}
 */
function normalizeOneTable(table, name) {
  if (isAsyncDataSource(table)) {
    return table;
  }
  if (table && typeof table === 'object' && typeof /** @type {{ toRecords?: unknown }} */ (table).toRecords === 'function') {
    const rows = /** @type {{ toRecords: () => unknown }} */ (table).toRecords();
    if (!Array.isArray(rows)) {
      throw new TypeError(`Table "${name}": toRecords() must return an array`);
    }
    return assertRowObjects(rows, name);
  }
  if (Array.isArray(table)) {
    return assertRowObjects(table, name);
  }
  if (table && typeof table === 'object') {
    const obj = /** @type {Record<string, unknown>} */ (table);
    if (Array.isArray(obj.records)) {
      return assertRowObjects(obj.records, name);
    }
    // HighTable / arrayDataFrame style: { rows: [...] } or { data: [...] }
    if (Array.isArray(obj.rows)) {
      return assertRowObjects(obj.rows, name);
    }
    if (Array.isArray(obj.data)) {
      return assertRowObjects(obj.data, name);
    }
    // Column-oriented: { columns: string[], values: { col: array } }
    if (Array.isArray(obj.columns) && obj.values && typeof obj.values === 'object') {
      const cols = /** @type {string[]} */ (obj.columns);
      const values = /** @type {Record<string, unknown[]>} */ (obj.values);
      const n = cols.length ? (values[cols[0]]?.length ?? 0) : 0;
      const rows = [];
      for (let i = 0; i < n; i++) {
        /** @type {Record<string, unknown>} */
        const row = {};
        for (const c of cols) row[c] = values[c]?.[i];
        rows.push(row);
      }
      return rows;
    }
  }
  throw new TypeError(
    `Unsupported table "${name}": expected DataFrame, row array, { records }, column map, or AsyncDataSource`,
  );
}

/**
 * @param {unknown[]} rows
 * @param {string} name
 * @returns {Array<Record<string, unknown>>}
 */
function assertRowObjects(rows, name) {
  if (!rows.every(row => row && typeof row === 'object' && !Array.isArray(row))) {
    throw new TypeError(`Table "${name}" must contain row objects`);
  }
  return /** @type {Array<Record<string, unknown>>} */ (rows);
}

/**
 * Convert supported io tables into Squirreling's table map.
 * Accepts DataFrames (toRecords), row arrays, { records }, HighTable-like
 * frames, column-oriented maps, and AsyncDataSource instances.
 *
 * @param {Record<string, unknown>} tables
 * @returns {Record<string, unknown>}
 */
export function toSquirrelingTables(tables) {
  if (!tables || typeof tables !== 'object' || Array.isArray(tables)) {
    throw new TypeError('tables must be an object mapping table names to data');
  }
  /** @type {Record<string, unknown>} */
  const result = {};
  for (const [name, table] of Object.entries(tables)) {
    if (typeof name !== 'string' || !name.trim()) {
      throw new TypeError('table names must be non-empty strings');
    }
    result[name] = normalizeOneTable(table, name);
  }
  return result;
}

/**
 * Execute a SQL query with Squirreling.
 * Uses the internalized engine by default; pass `executeSql` to override
 * (e.g. tests or a newer upstream build).
 *
 * @param {object | Function} optionsOrExecute
 *   Either the options bag, or a custom executeSql function (legacy form).
 * @param {{ tables?: object, query?: string, functions?: object, signal?: AbortSignal, executeSql?: Function }} [maybeOptions]
 * @returns {object}
 */
export function executeSquirreling(optionsOrExecute, maybeOptions) {
  let execute = hyExecuteSql;
  /** @type {{ tables?: object, query?: string, functions?: object, signal?: AbortSignal, executeSql?: Function }} */
  let options;

  if (typeof optionsOrExecute === 'function') {
    execute = optionsOrExecute;
    options = maybeOptions ?? {};
  } else if (optionsOrExecute && typeof optionsOrExecute === 'object') {
    options = optionsOrExecute;
    if (typeof options.executeSql === 'function') {
      execute = options.executeSql;
    }
  } else {
    throw new TypeError('executeSquirreling expects options or (executeSql, options)');
  }

  const { tables, query, functions, signal } = options;
  if (typeof query !== 'string' || !query.trim()) {
    throw new TypeError('query must be a non-empty SQL string');
  }
  if (tables === undefined || tables === null) {
    throw new TypeError('tables must be an object mapping table names to data');
  }

  /** @type {Record<string, unknown>} */
  const input = {
    tables: toSquirrelingTables(/** @type {Record<string, unknown>} */ (tables)),
    query,
  };
  if (functions !== undefined) input.functions = functions;
  if (signal !== undefined) input.signal = signal;
  return execute(input);
}

/**
 * Materialize Squirreling QueryResults as plain records (async cells awaited).
 * Prefers the engine's `collect` when the shape matches; falls back to a
 * portable row/cell walk for injected engines.
 *
 * @param {object} results Squirreling QueryResults
 * @returns {Promise<Array<Record<string, unknown>>>}
 */
export async function collectSquirreling(results) {
  if (!results || typeof results.rows !== 'function' || !Array.isArray(results.columns)) {
    throw new TypeError('results must be Squirreling QueryResults');
  }
  try {
    return await hyCollect(results);
  } catch {
    // Fall through to portable path (e.g. mock results in unit tests)
  }
  const output = [];
  for await (const row of results.rows()) {
    /** @type {Record<string, unknown>} */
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

/**
 * Stream resolved row batches from QueryResults (default 1024 rows).
 * Thin wrapper around the internalized streamRowBatches.
 *
 * @param {object} results
 * @param {{ batchRows?: number, signal?: AbortSignal }} [options]
 * @returns {AsyncGenerator<Array<Record<string, unknown>>>}
 */
export function streamSquirreling(results, options = {}) {
  if (!results || typeof results.rows !== 'function') {
    throw new TypeError('results must be Squirreling QueryResults');
  }
  return hyStreamRowBatches(results, options);
}

/**
 * Convenience: convert tables, run SQL, and collect all rows.
 *
 * @param {{ tables: object, query: string, functions?: object, signal?: AbortSignal, executeSql?: Function }} options
 * @returns {Promise<Array<Record<string, unknown>>>}
 */
export async function querySquirreling(options) {
  const results = executeSquirreling(options);
  return collectSquirreling(results);
}
