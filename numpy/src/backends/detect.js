/** Capability detection for @pymath/numpy backends (numpy-ts-inspired). */
export function hasWebAssembly() {
  return typeof WebAssembly !== 'undefined'
    && typeof WebAssembly.instantiate === 'function'
    && typeof WebAssembly.Memory === 'function';
}

export async function hasWebGPU() {
  if (typeof navigator === 'undefined' || !navigator.gpu) return false;
  try {
    const adapter = await navigator.gpu.requestAdapter();
    return !!adapter;
  } catch {
    return false;
  }
}

export function preferredBackendSync() {
  if (hasWebAssembly()) return 'wasm';
  return 'js';
}
