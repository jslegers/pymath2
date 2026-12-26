/**
 * Backend selector for @pymath/numpy.
 *
 * Architecture inspired by numpy-ts (https://github.com/dupontcyborg/numpy-ts):
 *   - WASM kernels for hot elementwise / reduction paths
 *   - Shared memory write → kernel → read pattern
 *   - Pure JavaScript fallback when WASM is unavailable
 *   - Optional WebGPU capability detection
 *
 * All kernels are internalized (no npm dependency on numpy-ts).
 */

import * as js from './js-engine.js';
import * as wasm from './wasm-engine.js';
import * as webgpu from './webgpu-engine.js';
import { hasWebAssembly, preferredBackendSync } from './detect.js';

let engine = js;
let label = 'js';
let initialized = false;

export async function initBackend(preference = 'auto') {
  if (preference === 'js') {
    engine = js; label = 'js'; initialized = true; return label;
  }
  if (preference === 'webgpu' || preference === 'auto') {
    if (await webgpu.init()) {
      label = 'webgpu';
      engine = webgpu;
      if (preference === 'webgpu') { initialized = true; return label; }
    }
  }
  if (preference === 'wasm' || preference === 'auto') {
    if (hasWebAssembly() && await wasm.init()) {
      engine = wasm;
      label = label === 'webgpu' ? 'webgpu+wasm' : 'wasm';
      initialized = true;
      return label;
    }
  }
  engine = js; label = 'js'; initialized = true; return label;
}

export function getBackend() { return engine; }
export function backendName() { return label; }
export function isInitialized() { return initialized; }
export { preferredBackendSync, hasWebAssembly };
