/**
 * Embedded WebAssembly kernels for @pymath/numpy (numpy-ts-inspired architecture).
 * Shared-style memory: write inputs into WASM memory, run kernel, read results.
 * Falls back to pure JS when WebAssembly is missing or init fails.
 * No external packages — kernels are internalized base64 modules.
 */
import * as js from './js-engine.js';
import { hasWebAssembly } from './detect.js';

export const name = 'wasm';

const MODULES = {
  sum_f64: 'AGFzbQEAAAABBwFgAn9/AXwDAgEABQMBAAEHFAIGbWVtb3J5AgAHc3VtX2Y2NAAACjABLgIBfwF8AkADQCACIAFPDQEgACACQQN0aisDACADoCEDIAJBAWohAgwACwsgAws=',
  add_f64: 'AGFzbQEAAAABCAFgBH9/f38AAwIBAAUDAQABBxQCBm1lbW9yeQIAB2FkZF9mNjQAAAo+ATwBAX8CQANAIAQgA08NASACIARBA3RqIAAgBEEDdGorAwAgASAEQQN0aisDAKA5AwAgBEEBaiEEDAALCws=',
  mul_f64: 'AGFzbQEAAAABCAFgBH9/f38AAwIBAAUDAQABBxQCBm1lbW9yeQIAB211bF9mNjQAAAo+ATwBAX8CQANAIAQgA08NASACIARBA3RqIAAgBEEDdGorAwAgASAEQQN0aisDAKI5AwAgBEEBaiEEDAALCws=',
};

let exportsMap = null;

function decodeB64(b64) {
  if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(b64, 'base64'));
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function init() {
  if (exportsMap) return true;
  if (!hasWebAssembly()) return false;
  try {
    exportsMap = {};
    for (const [key, b64] of Object.entries(MODULES)) {
      const { instance } = await WebAssembly.instantiate(decodeB64(b64));
      exportsMap[key] = instance.exports;
    }
    return true;
  } catch {
    exportsMap = null;
    return false;
  }
}

function ensure(mem, bytes) {
  const need = Math.ceil(bytes / 65536) || 1;
  const have = mem.buffer.byteLength / 65536;
  if (need > have) mem.grow(need - have);
  return mem;
}

export function sumF64(values) {
  if (!exportsMap) return js.sumF64(values);
  const n = values.length;
  const exp = exportsMap.sum_f64;
  const mem = ensure(exp.memory, n * 8);
  const view = new Float64Array(mem.buffer, 0, n);
  view.set(values);
  return exp.sum_f64(0, n);
}

export function addF64(a, b, out) {
  if (!exportsMap) return js.addF64(a, b, out);
  const n = a.length;
  const exp = exportsMap.add_f64;
  const mem = ensure(exp.memory, n * 24);
  const va = new Float64Array(mem.buffer, 0, n);
  const vb = new Float64Array(mem.buffer, n * 8, n);
  const vo = new Float64Array(mem.buffer, n * 16, n);
  va.set(a); vb.set(b);
  exp.add_f64(0, n * 8, n * 16, n);
  if (out) out.set(vo);
  return out ?? new Float64Array(vo);
}

export function mulF64(a, b, out) {
  if (!exportsMap) return js.mulF64(a, b, out);
  const n = a.length;
  const exp = exportsMap.mul_f64;
  const mem = ensure(exp.memory, n * 24);
  const va = new Float64Array(mem.buffer, 0, n);
  const vb = new Float64Array(mem.buffer, n * 8, n);
  const vo = new Float64Array(mem.buffer, n * 16, n);
  va.set(a); vb.set(b);
  exp.mul_f64(0, n * 8, n * 16, n);
  if (out) out.set(vo);
  return out ?? new Float64Array(vo);
}

export const matmulF64 = js.matmulF64;
