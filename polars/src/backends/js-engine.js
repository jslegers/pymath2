/**
 * Pure JavaScript columnar kernels (browser and Node).
 * Always available fallback when WASM / WebGPU are missing or fail.
 */

export const name = 'js';

export function sum(values) {
  let s = 0;
  let n = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v == null || (typeof v === 'number' && Number.isNaN(v))) continue;
    s += Number(v);
    n++;
  }
  return { sum: s, count: n };
}

export function mean(values) {
  const { sum: s, count } = sum(values);
  return count ? s / count : null;
}

export function min(values) {
  let m = null;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v == null || (typeof v === 'number' && Number.isNaN(v))) continue;
    const n = Number(v);
    if (m == null || n < m) m = n;
  }
  return m;
}

export function max(values) {
  let m = null;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v == null || (typeof v === 'number' && Number.isNaN(v))) continue;
    const n = Number(v);
    if (m == null || n > m) m = n;
  }
  return m;
}

export function filterMap(rows, predicate, project) {
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    if (predicate(rows[i], i, rows)) out.push(project(rows[i], i, rows));
  }
  return out;
}

export function sortIndices(values, descending = false) {
  const idx = Array.from({ length: values.length }, (_, i) => i);
  idx.sort((i, j) => {
    const a = values[i], b = values[j];
    if (a == null && b == null) return 0;
    if (a == null) return 1;
    if (b == null) return -1;
    const cmp = a < b ? -1 : a > b ? 1 : 0;
    return descending ? -cmp : cmp;
  });
  return idx;
}
