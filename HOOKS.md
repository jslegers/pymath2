# Git hooks

## pre-commit

Located at `.githooks/pre-commit`. Enabled by `npm install` via
`scripts/install-hooks.mjs` (`core.hooksPath=.githooks`).

On every commit it:

1. Runs `npm run docs` in each component that has `scripts/generate-api.mjs`
   and a `docs` script, regenerating `docs/API.md` from live exports.
2. Stages any updated `docs/API.md` files so they are included in the commit.
3. Runs `npm run check` and `npm test` across the monorepo.

Skip with `git commit --no-verify` (not recommended for export changes).

If you installed with `--ignore-scripts`:

```sh
git config core.hooksPath .githooks
```
