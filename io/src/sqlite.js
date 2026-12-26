/**
 * SQLite storage for @pymath/io.
 *
 * Prefers Node.js built-in `node:sqlite` (Node >= 22.5) when available.
 * Falls back to an internally maintained pure-JavaScript compatibility engine
 * for older Node.js versions and browsers. No external packages or WebAssembly
 * are required at runtime. `sql.js` is a workspace development dependency used
 * only by interoperability tests; it is never imported by production code.
 *
 * All GeoPackage and other SQLite consumers in the pymath family route through
 * this module (`openSQLiteDatabase` / `createSQLiteDatabase`).
 */

import { openNativeSQLite } from './sqlite/native.js';
import { openCompatSQLite } from './sqlite/compat.js';

let nativeAvailable = null;

/**
 * Detect whether `node:sqlite` can be loaded in this process.
 * Cached after the first probe.
 */
export async function isNativeSQLiteAvailable() {
  if (nativeAvailable !== null) return nativeAvailable;
  if (typeof process === 'undefined' || !process.versions?.node) {
    nativeAvailable = false;
    return false;
  }
  try {
    await import('node:sqlite');
    nativeAvailable = true;
  } catch {
    nativeAvailable = false;
  }
  return nativeAvailable;
}

/**
 * Open a SQLite database from bytes, or create an empty database.
 *
 * Uses native `node:sqlite` when available; otherwise the internal compatibility
 * engine. The returned adapter exposes `run`, `exec`, `prepare`, `export`,
 * `close`, and a `backend` string (`'native'` | `'compat'`).
 *
 * @param {Uint8Array|ArrayBuffer|undefined} [data] Existing SQLite database
 *   (native) or PYSQL1 snapshot (compat). Omit to create empty.
 * @param {{ backend?: 'native'|'compat'|'auto' }} [options]
 */
export async function openSQLiteDatabase(data, options = {}) {
  if (data !== undefined && !(data instanceof Uint8Array) && !(data instanceof ArrayBuffer)) {
    throw new TypeError('SQLite database input must be a Uint8Array, ArrayBuffer, or undefined');
  }

  const preference = options.backend ?? 'auto';

  if (preference === 'compat') {
    return openCompatSQLite(data);
  }

  if (preference === 'native') {
    return openNativeSQLite(data);
  }

  // auto
  if (await isNativeSQLiteAvailable()) {
    try {
      return await openNativeSQLite(data);
    } catch (error) {
      if (data instanceof Uint8Array && data.length >= 7) {
        const magic = String.fromCharCode(...data.subarray(0, 6));
        if (magic === 'PYSQL1') return openCompatSQLite(data);
      }
      throw error;
    }
  }

  return openCompatSQLite(data);
}

/**
 * Create a new empty SQLite database (native when available, else compat).
 * @param {{ backend?: 'native'|'compat'|'auto' }} [options]
 */
export function createSQLiteDatabase(options = {}) {
  return openSQLiteDatabase(undefined, options);
}
