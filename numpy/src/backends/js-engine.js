/**
 * Pure JavaScript numeric kernels — universal fallback (browser + Node).
 * Inspired by numpy-ts pure-JS paths when WASM is disabled or unavailable.
 */

export const name = 'js';

export function sumF64(values) {
  let s = 0;
  for (let i = 0; i < values.length; i++) s += values[i];
  return s;
}

export function addF64(a, b, out) {
  const n = a.length;
  const o = out ?? new Float64Array(n);
  for (let i = 0; i < n; i++) o[i] = a[i] + b[i];
  return o;
}

export function mulF64(a, b, out) {
  const n = a.length;
  const o = out ?? new Float64Array(n);
  for (let i = 0; i < n; i++) o[i] = a[i] * b[i];
  return o;
}

/** Naive GEIMM for small matrices; large work stays in blockedGemm in ndarray.js */
export function matmulF64(a, b, m, k, n, out) {
  const o = out ?? new Float64Array(m * n);
  o.fill(0);
  for (let i = 0; i < m; i++) {
    for (let p = 0; p < k; p++) {
      const av = a[i * k + p];
      for (let j = 0; j < n; j++) o[i * n + j] += av * b[p * n + j];
    }
  }
  return o;
}
