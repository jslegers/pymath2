/** Public entry point of @pymath/polars. */
export * from './polars.js';
export {
  initBackend,
  getBackend,
  backendName,
  preferredBackendSync,
  hasWebAssembly,
} from './backends/index.js';
