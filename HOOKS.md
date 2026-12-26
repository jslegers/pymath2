# Git hooks

## pre-commit (required)

`.githooks/pre-commit` — install with `node scripts/install-hooks.mjs` (or `npm install`).

**Every commit** regenerates **all** API snapshots from the live export surface:

1. Runs `node scripts/update-all-api-snapshots.mjs`
   - For each package with `package.json` exports:
     - `import()` every export entry (file URL / workspace)
     - Writes `tests/contract/api-snapshot.json` from `Object.keys(module)`
     - Writes `docs/API.md` from the same surface
   - **Fails the commit** if any package cannot be imported
2. Stages all `docs/API.md` and `tests/contract/api-snapshot.json` files
3. Runs `npm run check` and `npm test` in **strict** mode (no auto-update)

Skip only with `git commit --no-verify` (not recommended).

## Manual regeneration

```sh
node scripts/update-all-api-snapshots.mjs
# or one package:
UPDATE_API_SNAPSHOT=1 npm test -w @pymath/io
```

## Contract tests

Without `UPDATE_API_SNAPSHOT=1` / `PYMATH_AUTO_UPDATE_SNAPSHOT=1` (CI and post-hook tests):

- Fail on any snapshot drift
- Print `+ / -` export diffs and fix instructions
