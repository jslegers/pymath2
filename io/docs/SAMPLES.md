# @pymath/io samples

Serialization and storage (JSON, NPY, CSV, Arrow, Parquet, SQLite).

## NumPy-style NPY round-trip

```js
import { array } from '@pymath/numpy';
import { encodeNPY, decodeNPY } from '@pymath/io';

const a = array([[1, 2], [3, 4]], { dtype: 'float64' });
const bytes = encodeNPY(a);
const restored = decodeNPY(bytes);
console.log(restored.toArray());
```

## DataFrame JSON

```js
import { DataFrame } from '@pymath/pandas';
import { encodeDataFrameJSON, decodeDataFrameJSON } from '@pymath/io';

const df = new DataFrame({ x: [1, 2], y: ['a', 'b'] });
const text = encodeDataFrameJSON(df);
const back = decodeDataFrameJSON(text);
console.log(back);
```

## SQLite (native node:sqlite or pure-JS compat)

```js
import {
  createSQLiteDatabase,
  openSQLiteDatabase,
  isNativeSQLiteAvailable,
} from '@pymath/io/sqlite';

const db = await createSQLiteDatabase();
try {
  db.run('CREATE TABLE cities (name TEXT, pop INTEGER)');
  db.run('INSERT INTO cities VALUES (?, ?)', ['Antwerp', 530000]);
  console.log(db.exec('SELECT * FROM cities'));
  const bytes = db.export();
  const re = await openSQLiteDatabase(bytes);
  try {
    console.log(re.exec('SELECT name FROM cities'));
  } finally {
    re.close();
  }
} finally {
  db.close();
}
console.log('native:', await isNativeSQLiteAvailable());
```

## Geometry + SQLite (GeoPackage path)

GeoPackage vector I/O in `@pymath/geometry` routes all SQLite work through `@pymath/io/sqlite` — same adapter, native or compat backend.

## Parquet via internalized hyparquet

```js
import {
  ensureParquetAdapter,
  readParquetBatches,
  parquetMetadata,
  asyncBufferFromBytes,
} from '@pymath/io';

await ensureParquetAdapter();

// const bytes = await fetch(url).then(r => r.arrayBuffer());
// const meta = await parquetMetadata(bytes);
// for await (const batch of readParquetBatches(new Uint8Array(bytes), { columns: ['id', 'name'] })) {
//   console.log(batch);
// }
```


## HighTable viewport

```js
import { arrayDataFrame, fetchRows } from '@pymath/io';

const df = arrayDataFrame(Array.from({ length: 1000 }, (_, i) => ({ i, x: i * 2 })));
const window = await fetchRows(df, { rowStart: 100, rowEnd: 120 });
```


## Squirreling async SQL

```js
import { querySquirreling, executeSquirreling, collectSquirreling } from '@pymath/io/squirreling';

const users = [
  { id: 1, name: 'Ada', active: true },
  { id: 2, name: 'Grace', active: false },
];

const rows = await querySquirreling({
  tables: { users },
  query: 'SELECT name FROM users WHERE active = true',
});

const streaming = executeSquirreling({
  tables: { users },
  query: 'SELECT name FROM users ORDER BY name',
});
for await (const row of streaming.rows()) {
  console.log(await row.cells.name());
}
```
