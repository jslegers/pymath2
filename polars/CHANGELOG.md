# Changelog

## 2.1.0

- Expanded backend unit coverage (WebGPU mocks, JS null paths, init preference matrix, Node version smoke checks).

- Internal runtime backends: WebAssembly numeric kernels, WebGPU capability path, pure JavaScript fallback (no external packages, no N-API).
- API surface expanded toward nodejs-polars conventions (`initPolars`, `getPolarsBackend`, `readCSV`, `polars` namespace).
- Aggregations (`sum` / `mean` / `min` / `max`) route through the selected backend.


## 2.0.0

- First release as a standalone package, split from pymath 1.20.0. Source code was moved with import paths rewritten; behaviour is unchanged.
