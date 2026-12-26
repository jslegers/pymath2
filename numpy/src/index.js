/** Public entry point of @pymath/numpy. */
export * from './ndarray.js';
export * from './matrix.js';
export * from './fft.js';
export * from './blocked-factorization.js';
export { default, default as np } from './ndarray.js';
export { MaskedArray, maskedArray, take, put, linalg } from './advanced.js';

export {
  initBackend as initNumpy,
  backendName as getNumpyBackend,
  preferredBackendSync,
  hasWebAssembly,
} from './backends/index.js';
