# Git hooks

## pre-commit

`.githooks/pre-commit` (enabled via `npm install` → `scripts/install-hooks.mjs`).

On every commit:

1. **Regenerate `docs/API.md`** in each component that has `scripts/generate-api.mjs`
2. **Stage** the updated files so API docs cannot be committed stale
3. Run `npm run check` and `npm test`

Skip only with `git commit --no-verify`.

## Package-level guarantees

Each component that publishes an API reference also:

- Defines `"pretest": "node scripts/generate-api.mjs"` so **every `npm test` rewrites `docs/API.md`**
- Runs the same generator at the start of the `test` script
- Has a contract test that regenerates `docs/API.md` from live exports

Hand-editing `docs/API.md` is unsupported; it will be overwritten on the next test or commit.

## Umbrella package (`pymath`)

The `pymath` package re-exports every component. Its `docs/API.md` is large and changes whenever a leaf package adds exports. It is covered by the same pipeline:

1. `pymath/scripts/generate-api.mjs` via `npm run docs` / `pretest`
2. Contract test that rewrites `docs/API.md` before asserting
3. Monorepo pre-commit (any `*/scripts/generate-api.mjs`, including `pymath/`)
