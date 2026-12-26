# pymath 2.0 repositories

Each directory is a self-contained component with its own source, documentation, tests and CI workflow. Maintain them in one repository or in separate ones.

| Repository | npm name | Contents | API | Samples |
| --- | --- | --- | --- | --- |
| `util` | `@pymath/util` | Shared error classes, an LRU cache and asynchronous timing helpers. | [API](util/docs/API.md) | [Samples](util/docs/SAMPLES.md) |
| `math` | `@pymath/math` | Python-math-style scalar functions, complex numbers, integration, interpolation, statistics and numeric tricks. | [API](math/docs/API.md) | [Samples](math/docs/SAMPLES.md) |
| `kernels` | `@pymath/kernels` | Typed-array kernels: CPU matrix multiplication, buffer helpers, memory pool, acceleration registry and backend selection. | [API](kernels/docs/API.md) | [Samples](kernels/docs/SAMPLES.md) |
| `storage` | `@pymath/storage` | Typed shared column storage with null masks, dtype promotion and worker transfer helpers. | [API](storage/docs/API.md) | [Samples](storage/docs/SAMPLES.md) |
| `numpy` | `@pymath/numpy` | NumPy-inspired arrays with internal WASM/WebGPU backends and pure-JS fallback. | [API](numpy/docs/API.md) | [Samples](numpy/docs/SAMPLES.md) |
| `pandas` | `@pymath/pandas` | pandas-inspired Series and DataFrame, plus chunked CSV. | [API](pandas/docs/API.md) | [Samples](pandas/docs/SAMPLES.md) |
| `polars` | `@pymath/polars` | Polars-inspired lazy query API with internal WASM/WebGPU backends and pure-JS fallback. | [API](polars/docs/API.md) | [Samples](polars/docs/SAMPLES.md) |
| `io` | `@pymath/io` | Serialization and file I/O: JSON, NPY, CSV, Arrow and Parquet. | [API](io/docs/API.md) | [Samples](io/docs/SAMPLES.md) |
| `scipy` | `@pymath/scipy` | SciPy-inspired statistics, linear algebra, integration, optimization, interpolation, signal, spatial and special functions. | [API](scipy/docs/API.md) | [Samples](scipy/docs/SAMPLES.md) |
| `geometry` | `@pymath/geometry` | Computational geometry: primitives, polygons, topology, shapes, geodesics, SDFs and meshes. | [API](geometry/docs/API.md) | [Samples](geometry/docs/SAMPLES.md) |
| `sympy` | `@pymath/sympy` | SymPy-inspired symbolic expressions and exact rationals. | [API](sympy/docs/API.md) | [Samples](sympy/docs/SAMPLES.md) |
| `accel` | `@pymath/accel` | Optional acceleration: WebGPU, Rust/WebAssembly, CUDA adapter hooks, JIT tracing, device arrays, PyTorch-style tensors and JAX helpers. | [API](accel/docs/API.md) | [Samples](accel/docs/SAMPLES.md) |
| `vision` | `@pymath/vision` | Image generation: procedural noise, PNG encoding, Canvas helpers (frontend + backend). | [API](vision/docs/API.md) | [Samples](vision/docs/SAMPLES.md) |
| `zarr` | `@pymath/zarr` | Zarr-inspired chunked array storage and codecs. | [API](zarr/docs/API.md) | [Samples](zarr/docs/SAMPLES.md) |
| `dask` | `@pymath/dask` | Dask-inspired task graphs, delayed values and a local scheduler. | [API](dask/docs/API.md) | [Samples](dask/docs/SAMPLES.md) |
| `xarray` | `@pymath/xarray` | xarray-inspired labelled n-dimensional arrays. | [API](xarray/docs/API.md) | [Samples](xarray/docs/SAMPLES.md) |
| `distributed` | `@pymath/distributed` | Partitioned execution: distributed merge and group-by, HTTP transport, cluster registry, checkpoints and Raft. | [API](distributed/docs/API.md) | [Samples](distributed/docs/SAMPLES.md) |
| `runtime` | `@pymath/runtime` | Browser and Node.js worker pools and memory profiling. | [API](runtime/docs/API.md) | [Samples](runtime/docs/SAMPLES.md) |
| `interop` | `@pymath/interop` | Bridges between arrays, tables, shared storage and Python-style namespaces. | [API](interop/docs/API.md) | [Samples](interop/docs/SAMPLES.md) |
| `pymath` | `pymath` | The umbrella package: one install that re-exports every @pymath library under the familiar pymath import paths. | [API](pymath/docs/API.md) | [Samples](pymath/docs/SAMPLES.md) |


## Documentation

- **Umbrella API reference:** [pymath/docs/API.md](pymath/docs/API.md) — full surface re-exported by the `pymath` package (always regenerated from live exports).
- **Umbrella samples:** [pymath/docs/SAMPLES.md](pymath/docs/SAMPLES.md)
- Per-component `docs/API.md` and `docs/SAMPLES.md` are linked in the table above.

`docs/API.md` files are **generated** (`npm run docs` / `pretest` / pre-commit). Do not edit them by hand.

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
| Every push and pull request | `.github/workflows/ci.yml`: all components on Node 20, 22 and 24, coverage, Python parity, three browsers and a benchmark report. |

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

## API snapshots

Pre-commit runs `node scripts/update-all-api-snapshots.mjs` so every `docs/API.md` and `tests/contract/api-snapshot.json` is regenerated from live exports before the commit is created. See [HOOKS.md](./HOOKS.md).

