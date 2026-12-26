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
    db.close();
  }
}

for (const backend of ['auto', 'compat']) {
  test(`creates an in-memory SQLite database and executes SQL (${backend})`, async () => {
    await withDb({ backend }, async db => {
      db.run('CREATE TABLE places (name TEXT, population INTEGER)');
      db.run('INSERT INTO places VALUES (?, ?)', ['Antwerp', 530000]);
      assert.deepEqual(db.exec('SELECT name, population FROM places')[0].values, [['Antwerp', 530000]]);
    });
  });

  test(`exports and reopens a SQLite database (${backend})`, async () => {
    const original = await createSQLiteDatabase({ backend });
    let bytes;
    try {
      original.run('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)');
      original.run('INSERT INTO settings VALUES (?, ?)', ['theme', 'dark']);
      bytes = original.export();
    } finally {
      original.close();
    }

    const reopened = await openSQLiteDatabase(bytes, { backend });
    try {
      assert.deepEqual(
        reopened.exec('SELECT value FROM settings WHERE key = ?', ['theme'])[0].values,
        [['dark']],
      );
    } finally {
      reopened.close();
    }
  });
}

test('rejects unsupported database input types', async () => {
  await assert.rejects(() => openSQLiteDatabase('not bytes'), {
    name: 'TypeError',
    message: 'SQLite database input must be a Uint8Array, ArrayBuffer, or undefined',
  });
});

test('compat backend supports GeoPackage-style DDL and PRAGMA', async () => {
  await withDb({ backend: 'compat' }, async db => {
    db.run('PRAGMA application_id=1196444487; PRAGMA user_version=10300');
    db.run('CREATE TABLE gpkg_contents (table_name TEXT NOT NULL PRIMARY KEY, data_type TEXT NOT NULL, srs_id INTEGER)');
    db.run('INSERT INTO gpkg_contents VALUES (?, ?, ?)', ['layer1', 'features', 4326]);
    const rows = db.exec("SELECT table_name, srs_id FROM gpkg_contents WHERE data_type='features'")[0].values;
    assert.deepEqual(rows, [['layer1', 4326]]);
    const info = db.exec('PRAGMA table_info(gpkg_contents)')[0].values;
    assert.equal(info.length, 3);
    assert.equal(info[0][1], 'table_name');
  });
});

test('prepare/bind/step/get/run/free on compat backend', async () => {
  await withDb({ backend: 'compat' }, async db => {
    db.run('CREATE TABLE t (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT)');
    const stmt = db.prepare('INSERT INTO t (name) VALUES (?)');
    stmt.run(['a']);
    stmt.run(['b']);
    stmt.free();
    const sel = db.prepare('SELECT name FROM t ORDER BY id');
    sel.bind([]);
    assert.equal(sel.step(), true);
    assert.deepEqual(sel.get(), ['a']);
    assert.equal(sel.step(), true);
    assert.deepEqual(sel.get(), ['b']);
    assert.equal(sel.step(), false);
    sel.free();
  });
});

test('isNativeSQLiteAvailable reports a boolean', async () => {
  const available = await isNativeSQLiteAvailable();
  assert.equal(typeof available, 'boolean');
});

test('exports standard SQLite bytes readable by the test-only sql.js engine', async t => {
  if (!(await isNativeSQLiteAvailable())) {
    t.skip('native node:sqlite required for sql.js interoperability bytes');
    return;
  }
  const db = await createSQLiteDatabase({ backend: 'native' });
  let bytes;
  try {
    db.run('CREATE TABLE interoperability (value TEXT)');
    db.run('INSERT INTO interoperability VALUES (?)', ['sqlite-file']);
    bytes = db.export();
  } finally {
    db.close();
  }

  let initSqlJs;
  try {
    initSqlJs = (await import('sql.js')).default;
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND') {
      t.skip('Install workspace devDependencies to run sql.js interoperability coverage');
      return;
    }
    throw error;
  }
  const SQL = await initSqlJs();
  const independent = new SQL.Database(bytes);
  try {
    assert.deepEqual(independent.exec('SELECT value FROM interoperability')[0].values, [['sqlite-file']]);
  } finally {
    independent.close();
  }
});
