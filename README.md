# pymath 2.0 repositories

Each directory is a self-contained component with its own source, documentation, tests and CI workflow. Maintain them in one repository or in separate ones.

| Repository | npm name | Contents |
| --- | --- | --- |
| `util` | `@pymath/util` | Shared error classes, an LRU cache and asynchronous timing helpers. |
| `math` | `@pymath/math` | Python-math-style scalar functions, complex numbers, integration, interpolation, statistics and numeric tricks. |
| `kernels` | `@pymath/kernels` | Typed-array kernels: CPU matrix multiplication, buffer helpers, memory pool, acceleration registry and backend selection. |
| `storage` | `@pymath/storage` | Typed shared column storage with null masks, dtype promotion and worker transfer helpers. |
| `numpy` | `@pymath/numpy` | NumPy-inspired n-dimensional arrays, linear algebra, FFT and masked arrays. |
| `pandas` | `@pymath/pandas` | pandas-inspired Series and DataFrame, plus chunked CSV. |
| `polars` | `@pymath/polars` | Polars-inspired lazy query and expression API. |
| `io` | `@pymath/io` | Serialization and file I/O: JSON, NPY, CSV, Arrow and Parquet. |
| `scipy` | `@pymath/scipy` | SciPy-inspired statistics, linear algebra, integration, optimization, interpolation, signal, spatial and special functions. |
| `geometry` | `@pymath/geometry` | Computational geometry: primitives, polygons, topology, shapes, geodesics, SDFs and meshes. |
| `sympy` | `@pymath/sympy` | SymPy-inspired symbolic expressions and exact rationals. |
| `accel` | `@pymath/accel` | Optional acceleration: WebGPU, Rust/WebAssembly, CUDA adapter hooks, JIT tracing, device arrays, PyTorch-style tensors and JAX helpers. |
| `vision` | `@pymath/vision` | Image generation: procedural noise, PNG encoding, Canvas helpers (frontend + backend). |
| `zarr` | `@pymath/zarr` | Zarr-inspired chunked array storage and codecs. |
| `dask` | `@pymath/dask` | Dask-inspired task graphs, delayed values and a local scheduler. |
| `xarray` | `@pymath/xarray` | xarray-inspired labelled n-dimensional arrays. |
| `distributed` | `@pymath/distributed` | Partitioned execution: distributed merge and group-by, HTTP transport, cluster registry, checkpoints and Raft. |
| `runtime` | `@pymath/runtime` | Browser and Node.js worker pools and memory profiling. |
| `interop` | `@pymath/interop` | Bridges between arrays, tables, shared storage and Python-style namespaces. |
| `pymath` | `pymath` | The umbrella package: one install that re-exports every @pymath library under the familiar pymath import paths. |

## Dependencies and publish order

Publish from top to bottom; each package depends only on packages listed above it.

1. `util`
2. `math`
3. `kernels`
4. `storage`
5. `numpy` ← kernels, math
6. `pandas`
7. `polars` ← pandas
8. `io` ← numpy, pandas
9. `scipy` ← numpy
10. `geometry`
11. `sympy`
12. `accel` ← kernels, math, numpy
13. `vision` ← numpy
14. `zarr`
14. `dask` ← zarr
15. `xarray` ← numpy
16. `distributed` ← pandas
17. `runtime`
18. `interop` ← io, math, numpy, pandas, storage
19. `pymath` ← all of the above

## Option A: one GitHub repository

This folder is ready to be a single repository:

```sh
git init -b main
npm install            # links the components and enables the pre-commit hook
git add -A
git commit -m "pymath 2.0"
git remote add origin git@github.com:<owner>/pymath.git
git push -u origin main
```

| When | What runs |
| --- | --- |
| Every local commit | Syntax checks and tests for every component (`.githooks/pre-commit`). |
| Every push and pull request | `.github/workflows/ci.yml`: all components on Node 24 and 26, coverage, Python parity, three browsers and a benchmark report. |

GitHub tests the newest commit of each push, not every commit inside it. The local hook covers the others, unless it is skipped with `--no-verify`. If you install with `--ignore-scripts`, enable the hook with `git config core.hooksPath .githooks`.

`npm test` runs every component even after one fails, then prints a table of results.

## Option B: separate repositories

Each component directory is still self-contained, with its own CI workflow (GitHub ignores that workflow while the component sits inside the single repository). To move one out with its history:

```sh
npm run export -- numpy
```

Then push the branch with the command it prints. To keep developing in the single repository, repeat this when you want to update the separate copy.

## Before publishing

- For separate repositories, create one GitHub repository per directory, named `pymath-<directory>` and all under one owner. The CI workflows check out siblings by that name. Private repositories also need a token for those checkouts.
- Confirm you control the `@pymath` npm scope and the `pymath` package name.
- Versions start at 2.0.0 and depend on each other with `^2.0.0`.

## Changes compared with 1.20.0

- Old `pymath` and `pymath/<subpath>` imports export the same names as before.
- Browsers now need a bundler or an import map, because packages import each other by name. `pymath/scripts/generate-import-map.mjs` shows how.
- Worker scripts should be loaded from `@pymath/runtime`, for example `runtime/src/workers/compute-worker.js`.
- Deep file paths such as `pymath/src/science/ndarray.js` no longer exist. Use the package import paths.


Node.js support: **24 and 26**. Node.js 20 and 22 are no longer in the supported CI matrix or package engine ranges.
