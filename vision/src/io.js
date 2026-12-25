/**
 * Convenience I/O helpers for PNG ArrayBuffers produced by @pymath/vision.
 *
 * - Node / Bun / Deno: writePNG → fs.promises.writeFile (or sync variant)
 * - Browser: toObjectURL / downloadPNG → URL.createObjectURL + optional <a> click
 *
 * All functions accept either a raw PNG ArrayBuffer / Uint8Array, or an object
 * that has a `.png` property (e.g. the return value of plt.show() / savefig()).
 */

function asPNGBytes(input) {
  if (input == null) throw new TypeError('PNG input is required');
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (input.png) return asPNGBytes(input.png);
  if (typeof Buffer !== 'undefined' && Buffer.isBuffer?.(input)) return new Uint8Array(input);
  throw new TypeError('Expected PNG ArrayBuffer, Uint8Array, Buffer, or { png }');
}

/**
 * Create a browser object URL for a PNG (revocable).
 * @param {ArrayBuffer|Uint8Array|{png:ArrayBuffer}} png
 * @returns {string} blob: URL
 */
export function toObjectURL(png) {
  if (typeof URL === 'undefined' || typeof Blob === 'undefined') {
    throw new Error('toObjectURL requires a browser (or Node 20+ with undici/blob polyfill)');
  }
  const bytes = asPNGBytes(png);
  return URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
}

/**
 * Trigger a browser download of a PNG file.
 * @param {ArrayBuffer|Uint8Array|{png:ArrayBuffer}} png
 * @param {string} [filename='figure.png']
 * @returns {{ url: string, filename: string }}
 */
export function downloadPNG(png, filename = 'figure.png') {
  const url = toObjectURL(png);
  if (typeof document !== 'undefined') {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // Revoke after a short delay so the download can start
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch { /* */ } }, 4_000);
  }
  return { url, filename };
}

/**
 * Write PNG bytes to disk (Node / Bun). Uses dynamic import so the module
 * stays browser-safe when this function is never called.
 * @param {string} path
 * @param {ArrayBuffer|Uint8Array|{png:ArrayBuffer}} png
 * @returns {Promise<{ path: string, bytes: number }>}
 */
export async function writePNG(path, png) {
  const bytes = asPNGBytes(png);
  // Dynamic import keeps the vision package free of a hard `fs` dependency
  // for browser bundlers.
  const fs = await import('node:fs/promises').catch(() => import('fs/promises'));
  await fs.writeFile(path, bytes);
  return { path, bytes: bytes.byteLength };
}

/**
 * Synchronous write (Node). Prefer writePNG in async code.
 * @param {string} path
 * @param {ArrayBuffer|Uint8Array|{png:ArrayBuffer}} png
 * @returns {{ path: string, bytes: number }}
 */
export function writePNGSync(path, png) {
  const bytes = asPNGBytes(png);
  // eslint-disable-next-line global-require
  const fs = typeof require === 'function'
    ? require('fs')
    : null;
  if (!fs?.writeFileSync) {
    throw new Error('writePNGSync requires Node.js fs.writeFileSync');
  }
  fs.writeFileSync(path, bytes);
  return { path, bytes: bytes.byteLength };
}

/**
 * Convert PNG ArrayBuffer → Node Buffer when available, else Uint8Array.
 * Useful for APIs that expect Buffer.
 */
export function toNodeBuffer(png) {
  const bytes = asPNGBytes(png);
  if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
    return Buffer.from(bytes);
  }
  return bytes;
}

export default {
  toObjectURL,
  downloadPNG,
  writePNG,
  writePNGSync,
  toNodeBuffer,
};
