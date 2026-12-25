# Testing pymath

| Layer | Location | What it protects |
| --- | --- | --- |
| Behaviour | `tests/integration/` | Behaviour that spans packages, carried over from pymath 1.x. |
| Integration | `tests/browser/` | Real browsers, loading packages through an import map (`npm run test:browser`). |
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
