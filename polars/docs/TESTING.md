# Testing @pymath/polars

| Layer | Location | What it protects |
| --- | --- | --- |
| Behaviour | `tests/unit/` | Numerical and API behaviour, carried over from pymath 1.x. |
| Export contract | `tests/contract/api.test.js` | Accidental additions or removals, and a stale API reference. |
| Boundaries | `tests/contract/boundaries.test.js` | Undeclared dependencies and imports that escape `src/`. |
| Documentation | `tests/contract/docs.test.js` | README examples that no longer run. |

```sh
npm test               # all Node layers
npm run test:coverage  # with coverage floors (Node 22.8+)
npm run check          # syntax
npm run api:update     # after an intentional API change
```

Coverage floors are set just below the value measured at the split. Raise them as tests are added; they show what is exercised, not that results are correct.


## API reference is always generated

`docs/API.md` is **never** hand-maintained. It is rewritten from package exports by:

1. `npm run docs` / `npm pretest` / the start of `npm test`
2. The monorepo pre-commit hook (stages the file into the commit)
3. The contract test `docs/API.md is regenerated from live exports`

After changing public exports, run tests or commit as usual — API.md updates automatically.

## Dead code

`npm run dead-code` scans `src/` for unused private fields/methods (`#x`, `_x`). Default is warn; set `PYMATH_DEAD_CODE=error` to fail. See root `DEAD-CODE.md`.

