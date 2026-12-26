/**
 * Runtime capability detection for @pymath/polars backends.
 * Preference: WebGPU (large GPU-parallel reductions) → WebAssembly → pure JS.
 * No external packages; everything is internalized.
 */

export function hasWebAssembly() {
  return typeof WebAssembly !== 'undefined'
    && typeof WebAssembly.instantiate === 'function'
    && typeof WebAssembly.Memory === 'function';
}

export async function hasWebGPU() {
  if (typeof navigator === 'undefined' || !navigator.gpu) return false;
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return false;
    const device = await adapter.requestDevice();
    device.destroy?.();
    return true;
  } catch {
    return false;
  }
}

/** Sync best-effort preference without awaiting GPU. */
export function preferredBackendSync() {
  if (hasWebAssembly()) return 'wasm';
  return 'js';
}
