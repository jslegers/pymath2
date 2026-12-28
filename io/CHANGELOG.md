# Changelog

## Unreleased

- Parquet reads Gzip (also in browsers), Brotli, Zstandard, LZ4 and LZ4_RAW in addition to Snappy.
- New `@pymath/io/compression`: `decompress`, `detectCompression`, `compressors`.
- `compress` writes Gzip, Zlib and DEFLATE; `decompress` also reads Zlib and DEFLATE.
- New `@pymath/io/fflate`: the complete fflate 0.8.4 API (ZIP, streaming, async).
- File savers and Node writers take `compression` and `level` options.
- NumPy `.npz` archives: `loadNPZ`, `saveNPZ`, `loadNPZFile`, `saveNPZFile`.
- File loaders take a `compression` option; text and NPY loaders detect Gzip and Zstandard.

## 2.3.0

- Internalize [Squirreling](https://github.com/hyparam/squirreling) (MIT) as zero-dep async SQL engine under `src/squirreling/hy/`.
- `@pymath/io/squirreling` now ships `executeSql`, `collect`, `streamRowBatches`, `parseSql`, `planSql`, and helpers by default — no caller-supplied engine required.
- `toSquirrelingTables` accepts DataFrames, row arrays, `{ records }`, HighTable-style frames, column maps, and `AsyncDataSource`.
- New helpers: `querySquirreling`, `streamSquirreling`, `dataSourceFromRecords`, `isAsyncDataSource`.
- Fully cross-browser (pure JS); API auto-documented via existing snapshot pipeline.


## 2.2.0

- HighTable-compatible data model (`arrayDataFrame`, `sortableDataFrame`, `asyncDataFrame`, `parquetHighTable`, `fetchRows`) inspired by [hightable](https://github.com/hyparam/hightable) (MIT), no React dependency.


## 2.1.0

- Internalize [hyparquet](https://github.com/hyparam/hyparquet) (MIT) as zero-dep Parquet reader under `src/parquet/hy/`.
- `createInternalParquetAdapter()`, `ensureParquetAdapter()`, `asyncBufferFromBytes` / URL helpers, `parquetReadObjects`, `parquetMetadata`.
- `scanParquetBatches` falls back gracefully; internal adapter supports column + row projection and simple filters.


## 2.1.0

- SQLite: prefer Node.js built-in `node:sqlite` when available; fall back to an internally maintained pure-JavaScript compatibility engine for older Node.js and browsers.
- No external SQLite runtime dependencies; `sql.js` remains test-only interoperability reference.
- All GeoPackage and other SQLite consumers continue to route through `@pymath/io`.
- Performance regression benchmarks (`npm run bench` / `bench:check` / `bench:update`) with configurable warn/fail ratios and GitHub Actions integration.
- Documented reproducible local verification and baseline updates in `docs/SQLITE.md` and `docs/TESTING.md`.

## 2.0.0

- First release as a standalone package, split from pymath 1.20.0. Source code was moved with import paths rewritten; behaviour is unchanged.
