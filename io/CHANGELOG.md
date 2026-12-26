# Changelog

## 2.1.0

- SQLite: prefer Node.js built-in `node:sqlite` when available; fall back to an internally maintained pure-JavaScript compatibility engine for older Node.js and browsers.
- No external SQLite runtime dependencies; `sql.js` remains test-only interoperability reference.
- All GeoPackage and other SQLite consumers continue to route through `@pymath/io`.
- Performance regression benchmarks (`npm run bench` / `bench:check` / `bench:update`) with configurable warn/fail ratios and GitHub Actions integration.
- Documented reproducible local verification and baseline updates in `docs/SQLITE.md` and `docs/TESTING.md`.

## 2.0.0

- First release as a standalone package, split from pymath 1.20.0. Source code was moved with import paths rewritten; behaviour is unchanged.
