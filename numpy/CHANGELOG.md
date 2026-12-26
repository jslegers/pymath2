# Changelog

## 2.1.0

- Multi-backend runtime inspired by numpy-ts: embedded WebAssembly kernels, WebGPU capability detection, pure JavaScript fallback (no external deps).
- Fast path for contiguous float64 `add` / `multiply` / full-axis `sum` via `initNumpy()`.


## 2.0.0

- First release as a standalone package, split from pymath 1.20.0. Source code was moved with import paths rewritten; behaviour is unchanged.
