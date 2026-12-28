# @pymath/io

Serialization and file I/O: JSON, NPY, CSV, Arrow and Parquet.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/io
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Core serialization and file APIs support Node.js and modern browsers. The `@pymath/io/sqlite` API uses Node.js built-in `node:sqlite` when available (Node ≥22.5) and falls back to an internal pure-JavaScript compatibility engine on older Node.js and in browsers. No external SQLite packages are required at runtime. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { encodeArrayJSON, decodeArrayJSON } from '@pymath/io';

const restored = decodeArrayJSON(encodeArrayJSON([[1, 2], [3, 4]]));
assert.deepEqual(restored.toArray(), [[1, 2], [3, 4]]);
```

## Import paths

`@pymath/io`, `@pymath/io/serialization`, `@pymath/io/arrow`, `@pymath/io/parquet`, `@pymath/io/files`, `@pymath/io/node`, `@pymath/io/sqlite`

## Dependencies

- Runtime dependencies: `@pymath/numpy`, `@pymath/pandas`. SQLite uses Node's built-in `node:sqlite` when available, otherwise an internal pure-JS engine; `sql.js` is a workspace dev dependency used only for tests and is never shipped.
- Used by: `@pymath/interop`, `pymath`.
- Optional peers: `apache-arrow` for Arrow IPC and `parquetjs-lite` for Parquet.

## SQLite

See [docs/SQLITE.md](docs/SQLITE.md) for backends, the compatibility SQL subset, routing rules for GeoPackage consumers, and performance regression benchmarks (`npm run bench` / `bench:check` / `bench:update`).

## Documentation

- [API reference](docs/API.md), generated from the exports.

- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)


## Parquet (hyparquet-inspired)

Built-in **zero-dependency** Parquet reader internalized from [hyparquet](https://github.com/hyparam/hyparquet) (MIT).

```js
import {
  ensureParquetAdapter,
  readParquetBatches,
  scanParquetBatches,
  parquetReadObjects,
  asyncBufferFromUrl,
} from '@pymath/io';

await ensureParquetAdapter(); // registers internal engine

// From bytes:
// for await (const batch of readParquetBatches(uint8, { columns: ['id'], rowStart: 0, rowEnd: 100 })) { ... }

// Over HTTP with range requests:
// const file = await asyncBufferFromUrl({ url: 'https://.../data.parquet' });
// const rows = await parquetReadObjects({ file, columns: ['a', 'b'] });
```

| Adapter | Read | Write | Notes |
| --- | --- | --- | --- |
| `createInternalParquetAdapter()` | yes | no | hyparquet core, browser + Node |
| `createParquetJsAdapter()` | yes | yes | optional `parquetjs-lite` |


## HighTable data model

Pure (no React) [HighTable](https://github.com/hyparam/hightable)-compatible DataFrames for virtualized UIs:

```js
import { arrayDataFrame, sortableDataFrame, fetchRows, parquetHighTable } from '@pymath/io';

const df = sortableDataFrame(arrayDataFrame([
  { id: 1, name: 'alpha' },
  { id: 2, name: 'beta' },
]));

const page = await fetchRows(df, {
  rowStart: 0,
  rowEnd: 10,
  orderBy: [{ column: 'name', direction: 'ascending' }],
});

// Parquet-backed (uses internalized hyparquet):
// const pdf = await parquetHighTable(bytes);
```

Pass `df` into the React `<HighTable data={df} />` component from the `hightable` package when building a UI.


## Squirreling (async SQL)

```js
import { querySquirreling } from '@pymath/io/squirreling';

const rows = await querySquirreling({
  tables: { users: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Grace' }] },
  query: 'SELECT name FROM users WHERE id > 1',
});
```

See [docs/SQUIRRELING.md](docs/SQUIRRELING.md). The pure-JS engine is internalized under `src/squirreling/hy/` (MIT).


## Dependencies

`@pymath/io` has **no external runtime npm dependencies**. Parquet support is the internalized hyparquet engine under `src/parquet/hy` (MIT). Squirreling SQL is the internalized engine under `src/squirreling/hy` (MIT). SQLite uses `node:sqlite` when available, otherwise the pure-JS compat engine. Optional workspace packages (`@pymath/numpy`, `@pymath/pandas`) are used only when present in the monorepo for DataFrame/ndarray interop.

## Compression

`@pymath/io/compression` compresses to Gzip, Zlib and raw DEFLATE, and decompresses those plus Snappy,
Brotli, Zstandard, LZ4 and LZ4_RAW (the codecs of
[hyparquet-compressors](https://github.com/hyparam/hyparquet-compressors), also used by the Parquet reader).
`@pymath/io/fflate` is the complete [fflate](https://github.com/101arrowz/fflate) API, including ZIP archives,
streaming and worker-based async. Everything is pure JavaScript with no dependencies. LZO is not supported.

```js
import assert from 'node:assert/strict';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { decompress } from '@pymath/io/compression';
import { loadCSV } from '@pymath/io/files';

const csv = new TextEncoder().encode('a,b\n1,2\n');

// Gzip and Zstandard are detected from their magic bytes
assert.equal(decompress(gzipSync(csv)).length, csv.length);
assert.equal((await loadCSV(gzipSync(csv))).length, 1);

// Brotli and Snappy must be named
assert.equal((await loadCSV(brotliCompressSync(csv), { compression: 'brotli' })).length, 1);
```

LZ4 and LZ4_RAW blocks do not record their size, so pass `outputLength` as well.
The `*File` loaders in `@pymath/io/node` accept the same options.

`lz4` means the block formats used by Parquet, not the LZ4 *frame* format written by the `lz4` command-line
tool; framed Snappy (`.sz`) is not supported either. There is no output size limit, so take care with
untrusted input.

Writing, and ZIP archives:

```js
import assert from 'node:assert/strict';
import { compress, decompress } from '@pymath/io/compression';
import { zipSync, unzipSync, strToU8, strFromU8 } from '@pymath/io/fflate';
import { saveCSV, loadCSV } from '@pymath/io/files';

const packed = compress(strToU8('hello'), 'zlib', { level: 9 });
assert.equal(strFromU8(decompress(packed, 'zlib')), 'hello'); // Zlib and DEFLATE must be named

const gz = saveCSV([{ a: 1 }], { compression: 'gzip' });
assert.equal((await loadCSV(gz)).length, 1);

const archive = zipSync({ 'data/a.txt': strToU8('A') });
assert.equal(strFromU8(unzipSync(archive)['data/a.txt']), 'A');
```

The `save*File` writers in `@pymath/io/node` take the same `compression` and `level` options.

## NumPy .npz

`loadNPZ`/`saveNPZ` (and `loadNPZFile`/`saveNPZFile` in `@pymath/io/node`) read and write several arrays
in one file, compatible with `numpy.load`, `numpy.savez` and, with `compressed: true`, `savez_compressed`.

```js
import assert from 'node:assert/strict';
import { saveNPZ, loadNPZ } from '@pymath/io/files';

const bytes = saveNPZ({ x: [[1, 2], [3, 4]], y: [0.5] }, { compressed: true });
const { x, y } = await loadNPZ(bytes);
assert.deepEqual(x.toArray(), [[1, 2], [3, 4]]);
assert.deepEqual(y.toArray(), [0.5]);
```

The dtypes are those of `loadNPY`: 64-bit integers, strings and object arrays are not supported.

