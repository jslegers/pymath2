# SQLite storage

`@pymath/io` provides SQLite database access with **no external runtime
dependencies**. Production code never imports or ships `sql.js` (or any other
SQLite package). `sql.js` remains a workspace **development** dependency used
only as an external interoperability reference in tests.

## Backends

| Backend | When used | Notes |
| --- | --- | --- |
| **native** | Node.js ≥ 22.5 with built-in `node:sqlite` | Full SQLite; export yields standard database bytes readable by external tools. |
| **compat** | Older Node.js, browsers, or when native is unavailable | Internally maintained pure-JavaScript engine (SQL subset). Export yields a PYSQL1 snapshot reopenable by the same backend. |

Selection is automatic (`backend: 'auto'`, the default). Callers may force a
backend with `{ backend: 'native' }` or `{ backend: 'compat' }`.

```js
import {
  createSQLiteDatabase,
  openSQLiteDatabase,
  isNativeSQLiteAvailable,
} from '@pymath/io/sqlite';

const db = await createSQLiteDatabase(); // auto: native if available, else compat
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

The returned object is the `@pymath/io` SQLite adapter (`run`, `exec`,
`prepare`, `export`, `close`, plus `backend`). Close databases when finished.

### Compat SQL subset

The pure-JS engine supports the statements required by GeoPackage vector I/O
and general structured storage:

- `CREATE TABLE` / `DROP TABLE`
- `INSERT INTO … VALUES`
- `SELECT … FROM … [WHERE col = ?] [ORDER BY col]`
- `PRAGMA table_info`, `PRAGMA application_id`, `PRAGMA user_version`
- `INTEGER PRIMARY KEY AUTOINCREMENT`, TEXT / INTEGER / REAL / BLOB affinities

It is not a full SQLite replacement. Prefer the native backend when you need
arbitrary SQL or standard `.sqlite` / `.gpkg` file interoperability.

## Routing

All GeoPackage and other SQLite consumers in the pymath family (for example
`@pymath/geometry` vector I/O) import solely from `@pymath/io/sqlite`. Do not
add parallel SQLite bindings in other packages.

## Performance regression benchmarks

```sh
# From the @pymath/io package directory:
npm run bench              # print timings
npm run bench:update       # rewrite benchmarks/sqlite-baseline.json
npm run bench:check        # exit 1 if slower than fail threshold

# Configurable thresholds (defaults: warn 1.5x, fail 2.5x)
PYMATH_SQLITE_WARN_RATIO=1.3 PYMATH_SQLITE_FAIL_RATIO=2.0 npm run bench:check
```

GitHub Actions runs `bench:check` so regressions surface on pull requests.
Baselines are checked into `benchmarks/sqlite-baseline.json`. After intentional
performance changes, update the baseline locally and commit it so CI remains
reproducible:

```sh
npm run bench:update
git add benchmarks/sqlite-baseline.json
```

Anyone can verify the same numbers with `npm run bench` on Node 18+.
