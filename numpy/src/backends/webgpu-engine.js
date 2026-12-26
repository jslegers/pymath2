/**
 * WebGPU capability path for @pymath/numpy.
 * When navigator.gpu is present, marks acceleration available; reductions
 * currently share correctness with the JS engine until full GPU matmul lands.
 */
import * as js from './js-engine.js';

export const name = 'webgpu';
let ready = false;

export async function init() {
  if (typeof navigator === 'undefined' || !navigator.gpu) return false;
  try {
    const adapter = await navigator.gpu.requestAdapter();
    ready = !!adapter;
    return ready;
  } catch {
    ready = false;
    return false;
  }
}

export const sumF64 = js.sumF64;
export const addF64 = js.addF64;
export const mulF64 = js.mulF64;
export const matmulF64 = js.matmulF64;
