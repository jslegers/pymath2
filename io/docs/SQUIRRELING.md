# Squirreling integration

`@pymath/io/squirreling` provides adapters for using `@pymath/io` tables with
[Squirreling](https://github.com/hyparam/squirreling), without adding a runtime
dependency to this package.

The Squirreling engine itself is not bundled. Import `executeSql` from your
Squirreling installation or vendored copy, then pass it to the adapter:

```js
import { executeSql } from 'squirreling';
import { DataFrame } from '@pymath/pandas/dataframe';
import { executeSquirreling, collectSquirreling } from '@pymath/io/squirreling';

const df = new DataFrame([
  { id: 1, name: 'Ada' },
  { id: 2, name: 'Grace' },
]);

const result = executeSquirreling(executeSql, {
  tables: { users: df },
  query: 'SELECT name FROM users WHERE id > 1',
});

// Keep streaming/lazy behavior:
for await (const row of result.rows()) {
  console.log(await row.cells.name());
}

// Or explicitly materialize all results:
const records = await collectSquirreling(result);
```

`toSquirrelingTables()` accepts DataFrames (objects with `toRecords()`), arrays
of row objects, and `{ records: [...] }` wrappers. `executeSquirreling()`
passes SQL and optional UDFs through to the engine and returns its
`QueryResults` unchanged. `collectSquirreling()` awaits each selected cell and
returns an array of records.

This boundary keeps the `io` layer browser/Node portable and free of external
runtime dependencies. To make the engine available through the package without
a caller-supplied `executeSql`, its upstream source must be vendored into the
repository with its license and maintained alongside the existing internal
engines.
