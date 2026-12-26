# Git hooks

## pre-commit

`.githooks/pre-commit` (enabled via `npm install` → `scripts/install-hooks.mjs`).

On every commit the hook:

1. Sets `PYMATH_AUTO_UPDATE_SNAPSHOT=1` and `UPDATE_API_SNAPSHOT=1`
2. Runs `node scripts/update-all-api-snapshots.mjs`
   - regenerates every `docs/API.md`
   - rewrites every `tests/contract/api-snapshot.json` from live exports
3. **Stages** those files into the commit
4. Runs `npm run check` and `npm test` (strict mode — no auto-update)

So export-surface drift cannot fail a commit: snapshots and API docs are refreshed first.

Skip only with `git commit --no-verify`.

## Manual update

```sh
node scripts/update-all-api-snapshots.mjs
# or per package:
UPDATE_API_SNAPSHOT=1 npm test -w @pymath/zarr
```

## Contract tests

`tests/contract/api.test.js` in each package:

- With `UPDATE_API_SNAPSHOT=1` or `PYMATH_AUTO_UPDATE_SNAPSHOT=1`: writes the snapshot and regenerates `docs/API.md`
- Without those env vars (CI / post-hook test): **fails** on drift with a structured `+ / -` export diff and fix instructions
