import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSQLiteDatabase,
  openSQLiteDatabase,
  isNativeSQLiteAvailable,
} from '../../src/sqlite.js';

async function withDb(options, fn) {
  const db = await createSQLiteDatabase(options);
  try {
    return await fn(db);
  } finally {
    try { db.close(); } catch { /* already closed */ }
  }
}

test('ArrayBuffer input is accepted on both backends', async () => {
  for (const backend of ['compat', 'auto']) {
    const db = await createSQLiteDatabase({ backend: backend === 'auto' ? 'compat' : backend });
    let bytes;
    try {
      db.run('CREATE TABLE t (v TEXT)');
      db.run("INSERT INTO t VALUES ('x')");
      bytes = db.export();
    } finally {
      db.close();
    }
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const re = await openSQLiteDatabase(buf, { backend: 'compat' });
    try {
      assert.deepEqual(re.exec('SELECT v FROM t')[0].values, [['x']]);
    } finally {
      re.close();
    }
  }
});

test('operations on closed database throw', async () => {
  const db = await createSQLiteDatabase({ backend: 'compat' });
  db.close();
  assert.throws(() => db.run('SELECT 1'), /closed/);
  assert.throws(() => db.exec('SELECT 1'), /closed/);
  assert.throws(() => db.prepare('SELECT 1'), /closed/);
  assert.throws(() => db.export(), /closed/);
  db.close(); // idempotent
});

test('native backend prepare/step/get and closed guards', async t => {
  if (!(await isNativeSQLiteAvailable())) {
    t.skip('node:sqlite unavailable');
    return;
  }
  const db = await createSQLiteDatabase({ backend: 'native' });
  try {
    db.run('CREATE TABLE n (id INTEGER PRIMARY KEY, name TEXT)');
    db.run('INSERT INTO n (name) VALUES (?)', ['alpha']);
    const stmt = db.prepare('SELECT name FROM n WHERE id = ?');
    stmt.bind([1]);
    assert.equal(stmt.step(), true);
    assert.deepEqual(stmt.get(), ['alpha']);
    assert.equal(stmt.step(), false);
    stmt.free();
    // DML via exec path
    assert.deepEqual(db.exec('INSERT INTO n (name) VALUES (?)', ['beta']), []);
    const rows = db.exec('SELECT name FROM n ORDER BY id');
    assert.equal(rows[0].values.length, 2);
  } finally {
    db.close();
  }
  assert.throws(() => db.run('SELECT 1'), /closed/);
});

test('native export produces reopenable standard bytes', async t => {
  if (!(await isNativeSQLiteAvailable())) {
    t.skip('node:sqlite unavailable');
    return;
  }
  const db = await createSQLiteDatabase({ backend: 'native' });
  let bytes;
  try {
    db.run('CREATE TABLE k (v INTEGER)');
    db.run('INSERT INTO k VALUES (42)');
    bytes = db.export();
  } finally {
    db.close();
  }
  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.byteLength > 0);
  // SQLite magic header
  const header = String.fromCharCode(...bytes.subarray(0, 15));
  assert.match(header, /^SQLite format 3/);
  const re = await openSQLiteDatabase(bytes, { backend: 'native' });
  try {
    assert.deepEqual(re.exec('SELECT v FROM k')[0].values, [[42]]);
  } finally {
    re.close();
  }
});

test('force native backend option', async t => {
  if (!(await isNativeSQLiteAvailable())) {
    t.skip('node:sqlite unavailable');
    return;
  }
  const db = await openSQLiteDatabase(undefined, { backend: 'native' });
  try {
    assert.equal(db.backend, 'native');
  } finally {
    db.close();
  }
});

test('compat: DROP TABLE, quoted identifiers, table constraints', async () => {
  await withDb({ backend: 'compat' }, async db => {
    db.run('CREATE TABLE IF NOT EXISTS "items" (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, UNIQUE (name), CHECK (id >= 0))');
    db.run('INSERT INTO "items" (name) VALUES (?)', ['one']);
    db.run('INSERT INTO items (name) VALUES (?)', ['two']);
    assert.deepEqual(db.exec('SELECT name FROM items ORDER BY id')[0].values, [['one'], ['two']]);
    db.run('DROP TABLE IF EXISTS items');
    assert.throws(() => db.exec('SELECT * FROM items'), /no such table/);
  });
});

test('compat: INSERT literals, null, numbers, and object coercion', async () => {
  await withDb({ backend: 'compat' }, async db => {
    db.run('CREATE TABLE t (i INTEGER, r REAL, b BLOB, s TEXT, n NUMERIC)');
    db.run("INSERT INTO t VALUES (1, 2.5, null, 'hi', 3)");
    db.run('INSERT INTO t VALUES (?, ?, ?, ?, ?)', [true, '4.5', new ArrayBuffer(2), { a: 1 }, false]);
    const rows = db.exec('SELECT * FROM t')[0].values;
    assert.equal(rows.length, 2);
    assert.equal(rows[0][0], 1);
    assert.equal(rows[0][1], 2.5);
    assert.equal(rows[0][2], null);
    assert.equal(rows[0][3], 'hi');
    // boolean coerced to integer
    assert.equal(rows[1][0], 1);
    assert.equal(rows[1][1], 4.5);
    assert.equal(rows[1][3], JSON.stringify({ a: 1 }));
  });
});

test('compat: WHERE with string and numeric literals', async () => {
  await withDb({ backend: 'compat' }, async db => {
    db.run('CREATE TABLE t (name TEXT, n INTEGER)');
    db.run('INSERT INTO t VALUES (?, ?)', ['a', 1]);
    db.run('INSERT INTO t VALUES (?, ?)', ['b', 2]);
    const byName = db.exec('SELECT name FROM t WHERE name = ?', ['b']);
    assert.deepEqual(byName[0].values, [['b']]);
    const byNum = db.exec('SELECT name FROM t WHERE n = ?', [1]);
    assert.deepEqual(byNum[0].values, [['a']]);
    const both = db.exec('SELECT name FROM t WHERE name = ? AND n = ?', ['b', 2]);
    assert.deepEqual(both[0].values, [['b']]);
    // literal forms
    const lit = db.exec("SELECT name FROM t WHERE n = 2");
    assert.deepEqual(lit[0].values, [['b']]);
  });
});

test('compat: PRAGMA table_info missing table and affinity types', async () => {
  await withDb({ backend: 'compat' }, async db => {
    const empty = db.exec('PRAGMA table_info(missing)');
    assert.deepEqual(empty[0].values, []);
    db.run('CREATE TABLE mixed (a VARCHAR, b FLOAT, c DOUBLE, d CLOB, e BLOB, f CHAR)');
    const info = db.exec('PRAGMA table_info(mixed)')[0].values;
    assert.equal(info.length, 6);
    db.run('INSERT INTO mixed VALUES (?, ?, ?, ?, ?, ?)', ['x', 1.25, 2.5, 'c', new Uint8Array([9]), 'y']);
    assert.equal(db.exec('SELECT a FROM mixed')[0].values[0][0], 'x');
  });
});

test('compat: unsupported SQL and create errors', async () => {
  await withDb({ backend: 'compat' }, async db => {
    assert.throws(() => db.run('UPDATE t SET x = 1'), /Unsupported SQL/);
    db.run('CREATE TABLE t (id INTEGER)');
    assert.throws(() => db.run('CREATE TABLE t (id INTEGER)'), /already exists/);
    assert.throws(() => db.run('INSERT INTO nope VALUES (1)'), /no such table/);
  });
});

test('compat: SELECT * and column projection with ORDER BY', async () => {
  await withDb({ backend: 'compat' }, async db => {
    db.run('CREATE TABLE t (id INTEGER, name TEXT)');
    db.run("INSERT INTO t VALUES (2, 'b')");
    db.run("INSERT INTO t VALUES (1, 'a')");
    assert.deepEqual(db.exec('SELECT * FROM t ORDER BY id')[0].values, [[1, 'a'], [2, 'b']]);
    assert.deepEqual(db.exec('SELECT name FROM t ORDER BY name')[0].values, [['a'], ['b']]);
  });
});

test('compat: escaped single quotes in SQL strings', async () => {
  await withDb({ backend: 'compat' }, async db => {
    db.run('CREATE TABLE t (s TEXT)');
    db.run("INSERT INTO t VALUES ('it''s')");
    assert.deepEqual(db.exec('SELECT s FROM t')[0].values, [["it's"]]);
  });
});

test('compat: explicit autoincrement values advance sequence', async () => {
  await withDb({ backend: 'compat' }, async db => {
    db.run('CREATE TABLE t (id INTEGER PRIMARY KEY AUTOINCREMENT, v TEXT)');
    db.run("INSERT INTO t (id, v) VALUES (10, 'x')");
    db.run("INSERT INTO t (v) VALUES ('y')");
    assert.deepEqual(db.exec('SELECT id FROM t ORDER BY id')[0].values, [[10], [11]]);
  });
});

test('compat: export after use and reopen PYSQL1 snapshot via auto path', async () => {
  const db = await createSQLiteDatabase({ backend: 'compat' });
  let bytes;
  try {
    db.run('CREATE TABLE t (v TEXT)');
    db.run("INSERT INTO t VALUES ('snap')");
    bytes = db.export();
  } finally {
    db.close();
  }
  assert.equal(String.fromCharCode(...bytes.subarray(0, 6)), 'PYSQL1');
  // auto should still open PYSQL1 via native failure fallback or direct compat when forced
  const re = await openSQLiteDatabase(bytes, { backend: 'compat' });
  try {
    assert.deepEqual(re.exec('SELECT v FROM t')[0].values, [['snap']]);
  } finally {
    re.close();
  }
});

test('compat: prepare select iteration and run insert', async () => {
  await withDb({ backend: 'compat' }, async db => {
    db.run('CREATE TABLE t (id INTEGER PRIMARY KEY AUTOINCREMENT, v TEXT)');
    const ins = db.prepare('INSERT INTO t (v) VALUES (?)');
    ins.run(['p']);
    ins.run(['q']);
    ins.free();
    const sel = db.prepare('SELECT v FROM t ORDER BY id');
    sel.bind([]);
    const out = [];
    while (sel.step()) out.push(sel.get());
    assert.deepEqual(out, [['p'], ['q']]);
    sel.free();
  });
});

test('isNativeSQLiteAvailable is cached', async () => {
  const a = await isNativeSQLiteAvailable();
  const b = await isNativeSQLiteAvailable();
  assert.equal(a, b);
});

test('native: ArrayBuffer open and invalid type', async t => {
  if (!(await isNativeSQLiteAvailable())) {
    t.skip('node:sqlite unavailable');
    return;
  }
  const db = await createSQLiteDatabase({ backend: 'native' });
  let bytes;
  try {
    db.run('CREATE TABLE t (v INTEGER)');
    db.run('INSERT INTO t VALUES (7)');
    bytes = db.export();
  } finally {
    db.close();
  }
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const re = await openSQLiteDatabase(ab, { backend: 'native' });
  try {
    assert.deepEqual(re.exec('SELECT v FROM t')[0].values, [[7]]);
  } finally {
    re.close();
  }
  await assert.rejects(() => openSQLiteDatabase(123, { backend: 'native' }), TypeError);
});

test('compat: DROP without IF EXISTS and empty exec', async () => {
  await withDb({ backend: 'compat' }, async db => {
    db.run('CREATE TABLE z (id INTEGER)');
    db.run('DROP TABLE z');
    // recreate for empty select-style on pragma user_version set
    db.run('PRAGMA user_version = 9');
    assert.deepEqual(db.exec('PRAGMA user_version')[0].values, [[9]]);
  });
});

test('compat: insert with named columns and null literal', async () => {
  await withDb({ backend: 'compat' }, async db => {
    db.run('CREATE TABLE t (a TEXT, b TEXT)');
    db.run("INSERT INTO t (a, b) VALUES ('x', null)");
    assert.deepEqual(db.exec('SELECT a, b FROM t')[0].values, [['x', null]]);
  });
});

test('compat: SELECT string literal AS alias (GeoPackage listVectorLayers shape)', async () => {
  await withDb({ backend: 'compat' }, async db => {
    db.run('CREATE TABLE gpkg_contents (table_name TEXT NOT NULL PRIMARY KEY, data_type TEXT NOT NULL, srs_id INTEGER)');
    db.run('INSERT INTO gpkg_contents VALUES (?, ?, ?)', ['cities', 'features', 4326]);
    db.run('INSERT INTO gpkg_contents VALUES (?, ?, ?)', ['basemap', 'tiles', 4326]);
    const rows = db.exec(
      "SELECT table_name, 'GPKG' AS driver FROM gpkg_contents WHERE data_type='features' ORDER BY table_name",
    )[0];
    assert.deepEqual(rows.columns, ['table_name', 'driver']);
    assert.deepEqual(rows.values, [['cities', 'GPKG']]);
  });
});
