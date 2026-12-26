/**
 * WebAssembly-backed numeric kernels for @pymath/polars.
 * Embeds a minimal internal sum_f64 module (no external packages).
 */
import * as js from './js-engine.js';
import { hasWebAssembly } from './detect.js';

export const name = 'wasm';

// minimal (ptr,len)->f64 sum kernel, base64-encoded
const WASM_B64 = 'AGFzbQEAAAABBwFgAn9/AXwDAgEABQMBAAEHFAIGbWVtb3J5AgAHc3VtX2Y2NAAACjABLgIBfwF8AkADQCACIAFPDQEgACACQQN0aisDACADoCEDIAJBAWohAgwACwsgAws=';

let ready = null;
let exports_ = null;

/** @internal exported for coverage of browser atob path */
export function decodeB64(b64) {
  if (typeof Buffer !== 'undefined' && Buffer?.from) {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** @internal reset module state between tests */
export function __resetForTests() {
  ready = null;
  exports_ = null;
}

export async function init() {
  if (ready) return ready;
  ready = (async () => {
    if (!hasWebAssembly()) return false;
    try {
      const bytes = decodeB64(WASM_B64);
      const { instance } = await WebAssembly.instantiate(bytes);
      exports_ = instance.exports;
      return true;
    } catch {
      exports_ = null;
      return false;
    }
  })();
  return ready;
}

function ensurePages(byteLength) {
  const pagesNeeded = Math.ceil(byteLength / 65536) || 1;
  const mem = exports_.memory;
  const have = mem.buffer.byteLength / 65536;
  if (pagesNeeded > have) mem.grow(pagesNeeded - have);
  return mem;
}

function writeF64(values) {
  const n = values.length;
  const mem = ensurePages(n * 8);
  const view = new Float64Array(mem.buffer, 0, n);
  let count = 0;
  for (let i = 0; i < n; i++) {
    const v = values[i];
    if (v == null || (typeof v === 'number' && Number.isNaN(v))) {
      view[i] = 0;
    } else {
      view[i] = Number(v);
      count++;
    }
  }
  return { n, count };
}

export function sum(values) {
  if (!exports_) return js.sum(values);
  const { n, count } = writeF64(values);
  const s = exports_.sum_f64(0, n);
  return { sum: s, count };
}

export function mean(values) {
  if (!exports_) return js.mean(values);
  const { sum: s, count } = sum(values);
  return count ? s / count : null;
}

export const min = js.min;
export const max = js.max;
export const filterMap = js.filterMap;
export const sortIndices = js.sortIndices;
