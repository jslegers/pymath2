/** Row selection and grouped aggregation over shared storage columns. */
import { SharedStorage, createSharedColumnView } from './storage.js';

/** Uniform reader over a column view, SharedStorage, typed array or plain array; missing values read as null. */
function reader(column) {
  if (column instanceof SharedStorage) return { length: column.length, dtype: column.dtype, get: i => column.data[i] };
  if (column?.storage instanceof SharedStorage) return { length: column.length, dtype: column.dtype, get: i => column.get(i) };
  if (ArrayBuffer.isView(column) || Array.isArray(column)) return { length: column.length, dtype: null, get: i => column[i] };
  throw new TypeError('expected a column view, SharedStorage, typed array or array');
}

/**
 * Gather rows by index; an index of -1 yields a missing value.
 * Storage-backed input returns a column view of the same dtype, arrays return arrays.
 */
export function takeColumn(column, indices, { shared = false } = {}) {
  const source = reader(column);
  const n = indices.length;
  const check = i => {
    if (i < -1 || i >= source.length) throw new RangeError('take index out of range');
    return i;
  };
  if (!source.dtype) return Array.from(indices, i => (check(i) < 0 ? null : source.get(i) ?? null));
  const storage = new SharedStorage({ dtype: source.dtype, length: n, shared });
  const nulls = new Uint8Array(n);
  let missing = false;
  for (let k = 0; k < n; k++) {
    const i = check(indices[k]);
    const value = i < 0 ? null : source.get(i);
    if (value === null) { nulls[k] = 1; missing = true; }
    else storage.data[k] = value;
  }
  return createSharedColumnView(storage, { nullMask: missing ? nulls : null });
}

/** Dense group codes, in first-seen order, for one or more equal-length key columns. */
export function groupCodes(keyColumns) {
  if (!keyColumns.length) throw new TypeError('at least one key column is required');
  const keys = keyColumns.map(reader);
  const n = keys[0].length;
  if (keys.some(k => k.length !== n)) throw new RangeError('key columns must have equal length');
  const codes = new Int32Array(n), firstRows = [], seen = new Map();
  for (let i = 0; i < n; i++) {
    const key = JSON.stringify(keys.map(k => k.get(i) ?? null));
    let code = seen.get(key);
    if (code === undefined) { code = firstRows.length; seen.set(key, code); firstRows.push(i); }
    codes[i] = code;
  }
  return { codes, firstRows, size: firstRows.length };
}

/** Grouped sum, mean, min, max, count or first. Missing values and NaN are skipped. */
export function aggregateColumn(column, codes, size, op) {
  const source = reader(column);
  if (source.length !== codes.length) throw new RangeError('column and group codes must have equal length');
  if (!['sum', 'mean', 'min', 'max', 'count', 'first'].includes(op)) throw new TypeError(`unsupported aggregation: ${op}`);
  const counts = new Float64Array(size);
  const result = new Array(size).fill(null);
  for (let i = 0; i < codes.length; i++) {
    const raw = source.get(i), g = codes[i];
    if (raw == null || Number.isNaN(raw)) continue;
    counts[g]++;
    if (op === 'first') { if (counts[g] === 1) result[g] = raw; continue; }
    if (op === 'count') continue;
    const v = Number(raw);
    if (result[g] === null) result[g] = v;
    else if (op === 'min') result[g] = Math.min(result[g], v);
    else if (op === 'max') result[g] = Math.max(result[g], v);
    else result[g] += v;
  }
  if (op === 'count') return counts;
  if (op === 'first') return result;
  if (op === 'sum') return Float64Array.from(result, v => v ?? 0);
  return Float64Array.from(result, (v, g) => (v === null ? NaN : op === 'mean' ? v / counts[g] : v));
}
