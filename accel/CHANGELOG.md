# Changelog

## Unreleased

- TensorFlow-compatible subset (`tf.tensor`, `matMul`, `relu`, `tidy`, …) via `@pymath/accel/tensorflow`.


- PyTorch-style `Tensor` API (`torch`, `tensor`, `zeros`, `randn`, `matmul`, device placement).
- JAX namespace gains `jit` / `registerXLABackend` alongside existing `grad`, `vmap`, `device_put`.

## 2.0.0

- First release as a standalone package, split from pymath 1.20.0. Source code was moved with import paths rewritten; behaviour is unchanged.
