/**
 * Backend selector for @pymath/polars.
 *
 * Order of preference (async init):
 *   1. WebGPU — when navigator.gpu is available
 *   2. WebAssembly — embedded numeric kernels
 *   3. Pure JavaScript — always available (browser + Node)
 *
 * nodejs-polars (https://github.com/pola-rs/nodejs-polars) binds native Rust via N-API.
 * This package internalizes a Polars-inspired API without shipping native addons or
 * external crates; hot numeric paths use WASM / WebGPU when present.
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
    engine = js;
    label = 'js';
    initialized = true;
    return label;
  }

  if (preference === 'webgpu' || preference === 'auto') {
    if (await webgpu.init()) {
      engine = webgpu;
      label = 'webgpu';
      initialized = true;
      if (preference === 'webgpu') return label;
      // auto: still try wasm for scalar kernels; webgpu marks capability
    }
  }

  if (preference === 'wasm' || preference === 'auto') {
    if (hasWebAssembly() && await wasm.init()) {
      // Prefer wasm kernels even if webgpu was detected (more complete today)
      engine = wasm;
      label = label === 'webgpu' ? 'webgpu+wasm' : 'wasm';
      initialized = true;
      return label;
    }
  }

  engine = js;
  label = 'js';
  initialized = true;
  return label;
}

/** Ensure a backend is ready (sync path uses JS until initBackend resolves). */
export function getBackend() {
  return engine;
}

export function backendName() {
  return label;
}

export function isInitialized() {
  return initialized;
}

export { preferredBackendSync, hasWebAssembly };
