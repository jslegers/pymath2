# Squirreling integration

`@pymath/io/squirreling` ships an internalized copy of
[Squirreling](https://github.com/hyparam/squirreling) (MIT), a pure-JavaScript
streaming async SQL engine. There is **no external runtime dependency**: the
engine lives under `src/squirreling/hy/` and works in browsers and Node.

## Quick start

```js
import {
  executeSquirreling,
  collectSquirreling,
  querySquirreling,
} from '@pymath/io/squirreling';

const users = [
  { id: 1, name: 'Ada' },
  { id: 2, name: 'Grace' },
];

// One-shot: run SQL and materialize rows
const rows = await querySquirreling({
  tables: { users },
  query: 'SELECT name FROM users WHERE id > 1',
});
// => [{ name: 'Grace' }]

// Or keep streaming / lazy cells
const result = executeSquirreling({
  tables: { users },
  query: 'SELECT name FROM users WHERE id > 1',
});
for await (const row of result.rows()) {
  console.log(await row.cells.name());
}

const records = await collectSquirreling(result);
```

## Table inputs

`toSquirrelingTables()` / `executeSquirreling({ tables })` accept:

| Input | Notes |
| --- | --- |
| Array of row objects | `{ id: 1, name: 'Ada' }` |
| DataFrame (`toRecords()`) | e.g. `@pymath/pandas` |
| `{ records: [...] }` | Wrapper form |
| `{ rows }` / `{ data }` | HighTable-style frames |
| `{ columns, values }` | Column-oriented map |
| AsyncDataSource | `{ columns, scan() }` for push-down |

```js
import { dataSourceFromRecords, isAsyncDataSource } from '@pymath/io/squirreling';

const source = dataSourceFromRecords(users);
// source is a ScannableDataSource (limit/offset applied at scan time)
```

## Engine APIs

Re-exported from the internalized engine:

- `executeSql`, `collect`, `streamRowBatches`
- `parseSql`, `planSql`, `tokenizeSql`, `extractTables`
- `asyncRow`, `cachedDataSource`

Override the engine for tests by passing `executeSql` in options, or the
legacy two-argument form `executeSquirreling(customExecuteSql, options)`.

## Cross-browser

The vendored engine is pure ES modules with no Node builtins, `Buffer`, or
`process` usage. The same module works under browsers, workers, and Node 18+.

## License notice

Source under `src/squirreling/hy/` is derived from
https://github.com/hyparam/squirreling (MIT). See `NOTICE` in that directory.
