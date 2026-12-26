# Testing @pymath/io

| Layer | Location | What it protects |
| --- | --- | --- |
| Behaviour | `tests/unit/` | Numerical and API behaviour, including both SQLite backends (`sqlite.test.js`, `sqlite-coverage.test.js`). |
| Export contract | `tests/contract/api.test.js` | Accidental additions or removals, and a stale API reference. |
| Boundaries | `tests/contract/boundaries.test.js` | Undeclared dependencies and imports that escape `src/`. |
| Documentation | `tests/contract/docs.test.js` | README examples that no longer run. |
| Performance | `benchmarks/sqlite-bench.mjs` | SQLite regression vs checked-in baseline. |

```sh
npm test               # all Node layers
npm run test:coverage  # with coverage floors (Node 22.8+)
npm run bench          # SQLite timings
npm run bench:check    # fail on regression (also used in CI)
npm run bench:update   # refresh benchmarks/sqlite-baseline.json
npm run check          # syntax
npm run api:update     # after an intentional public API change
```

`sql.js` is optional and used only by the interoperability test that checks
native-backend export bytes. Install workspace devDependencies to enable it;
otherwise that test skips.

Reproducible local verification matches CI: same Node major versions (18+ for
compat backend, 22.5+ for native), `npm test`, and `npm run bench:check`.

## Automatic API docs on commit

The monorepo pre-commit hook regenerates every component's `docs/API.md` from
exports and stages the files before tests run. After changing public exports,
a normal `git commit` is enough; you do not need a separate docs commit. Use
`git commit --no-verify` only when you intentionally skip the hook.



## API reference is always generated

`docs/API.md` is **never** hand-maintained. It is rewritten from package exports by:

1. `npm run docs` / `npm pretest` / the start of `npm test`
2. The monorepo pre-commit hook (stages the file into the commit)
3. The contract test `docs/API.md is regenerated from live exports`

After changing public exports, run tests or commit as usual — API.md updates automatically.

## Dead code

`npm run dead-code` scans `src/` for unused private fields/methods (`#x`, `_x`). Default is warn; set `PYMATH_DEAD_CODE=error` to fail. See root `DEAD-CODE.md`.


## Coverage

`npm run test:coverage` excludes vendored `src/parquet/hy/**` (hyparquet internal copy). First-party `src/**` must meet the line/branch/function thresholds in `package.json`.

