# Dead-code detection

Lightweight static checks for unused private members (no external tools).

## What is flagged

| Kind | Pattern |
| --- | --- |
| Private field | `#name` defined, never referenced |
| Private method | `#name()` defined, never referenced |
| Underscore method | `_name()` defined as a method, never called |
| Unused property | `this._prop = …` written, never read |

Vendored trees (`src/parquet/hy`) are skipped.

## Commands

```sh
# per package (warnings by default)
npm run dead-code -w @pymath/polars

# fail the process on findings
PYMATH_DEAD_CODE=error npm run dead-code -w @pymath/io
# or
node scripts/check-dead-code.mjs --dir . --fail
```

## Tests

`tests/contract/dead-code.test.js` runs the scanner:

- `PYMATH_DEAD_CODE=warn` (default) — logs warnings, test **passes**
- `PYMATH_DEAD_CODE=error` or `PYMATH_DEAD_CODE_FAIL=1` — test **fails**
- `PYMATH_DEAD_CODE=off` — skip

## Suppress a finding

```js
this.#legacy = null; // dead-code: allow
```

## Integration

`npm run check` in wired packages also runs the dead-code scanner (warn mode).
