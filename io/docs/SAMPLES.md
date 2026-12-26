# @pymath/io samples

Short runnable recipes for serialization, files, and SQLite storage.

## Array JSON round-trip

```js
import assert from 'node:assert/strict';
import { encodeArrayJSON, decodeArrayJSON } from '@pymath/io';

const restored = decodeArrayJSON(encodeArrayJSON([[1, 2], [3, 4]]));
assert.deepEqual(restored.toArray(), [[1, 2], [3, 4]]);
```

## SQLite (native or pure-JS compat)

```js
import {
  createSQLiteDatabase,
  openSQLiteDatabase,
  isNativeSQLiteAvailable,
} from '@pymath/io/sqlite';

const db = await createSQLiteDatabase(); // auto: node:sqlite when available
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

console.log('native available:', await isNativeSQLiteAvailable());
```

## See also

- [API reference](API.md)
- [SQLite backends](SQLITE.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
