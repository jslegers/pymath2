import test from 'node:test';
import assert from 'node:assert/strict';
import { createSQLiteDatabase, openSQLiteDatabase } from '@pymath/io/sqlite';

test('creates an in-memory SQLite database and executes SQL', async () => {
  const db = await createSQLiteDatabase();
  try {
    db.run('CREATE TABLE places (name TEXT, population INTEGER)');
    db.run('INSERT INTO places VALUES (?, ?)', ['Antwerp', 530000]);
    assert.deepEqual(db.exec('SELECT name, population FROM places')[0].values, [['Antwerp', 530000]]);
  } finally {
    db.close();
  }
});

test('exports and reopens a SQLite database', async () => {
  const original = await createSQLiteDatabase();
  let bytes;
  try {
    original.run('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)');
    original.run('INSERT INTO settings VALUES (?, ?)', ['theme', 'dark']);
    bytes = original.export();
  } finally {
    original.close();
  }

  const reopened = await openSQLiteDatabase(bytes);
  try {
    assert.deepEqual(reopened.exec('SELECT value FROM settings WHERE key = ?', ['theme'])[0].values, [['dark']]);
  } finally {
    reopened.close();
  }
});

test('rejects unsupported database input types', async () => {
  await assert.rejects(() => openSQLiteDatabase('not bytes'), {
    name: 'TypeError',
    message: 'SQLite database input must be a Uint8Array, ArrayBuffer, or undefined',
  });
});
