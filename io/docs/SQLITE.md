# SQLite storage

`@pymath/io` provides optional-in-practice, in-memory SQLite database access
through `sql.js` (SQLite compiled to WebAssembly). It is suitable for structured
local storage, querying imported data, and serializing a database to bytes.

```js
import { createSQLiteDatabase, openSQLiteDatabase } from '@pymath/io/sqlite';

const db = await createSQLiteDatabase();
try {
  db.run('CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT)');
  db.run('INSERT INTO items (name) VALUES (?)', ['example']);
  const rows = db.exec('SELECT * FROM items');
  const bytes = db.export();

  const reopened = await openSQLiteDatabase(bytes);
  try {
    console.log(reopened.exec('SELECT * FROM items'));
  } finally {
    reopened.close();
  }
} finally {
  db.close();
}
```

The returned database is the normal `sql.js` Database instance. Close databases
when finished. `sql.js` is a dependency of `@pymath/io`; packages such as
`@pymath/geometry` consume this shared storage API instead of declaring or
bundling their own SQLite runtime.
