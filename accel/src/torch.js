/**
 * PyTorch-inspired Tensor API for pymath (frontend + backend).
 *
 * Pure JavaScript; GPU path uses WebGPU when available (browser or Node with
 * a WebGPU polyfill). Native CUDA can be plugged in via registerCudaBackend
 * from ./cuda.js. This is a subset of torch.Tensor — not a drop-in.
 */
import { NDArray, asarray, zeros as npZeros, ones as npOnes, add, subtract, multiply, divide, matmul as npMatmul, sum as npSum, mean as npMean } from '@pymath/numpy/ndarray';
import { isWebGPUAvailable, webgpuMatmul, webgpuAdd, webgpuMul } from './webgpu.js';
import { isCudaAvailable, cudaMatmul, cudaAdd } from './cuda.js';
import { asContiguousF32, asContiguousF64 } from '@pymath/kernels/buffers';

function normalizeDevice(d) {
  if (d == null || d === 'cpu') return 'cpu';
  if (d === 'cuda' || d === 'cuda:0' || d === 'gpu' || d === 'gpu:0') {
    if (isCudaAvailable()) return 'cuda';
    if (isWebGPUAvailable()) return 'gpu';
    return 'cpu';
  }
  if (typeof d === 'string' && (d.startsWith('cuda') || d.startsWith('gpu'))) {
    if (isCudaAvailable()) return 'cuda';
    if (isWebGPUAvailable()) return 'gpu';
    return 'cpu';
  }
  throw new TypeError(`unsupported device: ${d}`);
}

function toFlat(x) {
  if (x instanceof Tensor) return Float64Array.from(x.data);
  if (x instanceof Float64Array) return x;
  if (ArrayBuffer.isView(x)) return Float64Array.from(x);
  if (typeof x === 'number') return Float64Array.of(x);
  if (x?.data) return toFlat(x.data);
  return Float64Array.from(asarray(x).data ?? x);
}

function shapeOf(x) {
  if (x instanceof Tensor) return x.shape.slice();
  if (x?.shape) return Array.from(x.shape);
  if (ArrayBuffer.isView(x) || Array.isArray(x)) return [x.length];
  return [];
}

export class Tensor {
  /**
   * @param {Array|TypedArray|NDArray|number} data
   * @param {{ device?: string, dtype?: string, requiresGrad?: boolean, shape?: number[] }} [opts]
   */
  constructor(data, { device = 'cpu', dtype = 'float64', requiresGrad = false, shape = null } = {}) {
    this.device = normalizeDevice(device);
    this.dtype = dtype;
    this.requiresGrad = Boolean(requiresGrad);
    this.grad = null;
    if (data instanceof NDArray) {
      this._data = Float64Array.from(data.data ?? data);
      this.shape = shape ? shape.slice() : (data.shape ? Array.from(data.shape) : [this._data.length]);
    } else if (typeof data === 'number') {
      this._data = Float64Array.of(data);
      this.shape = shape ? shape.slice() : [];
    } else {
      const nd = asarray(data);
      this._data = Float64Array.from(nd.data ?? data);
      this.shape = shape ? shape.slice() : (nd.shape ? Array.from(nd.shape) : [this._data.length]);
    }
  }

  get data() { return this._data; }
  get numel() { return this._data.length; }
  get ndim() { return this.shape.length; }

  /** torch.Tensor.cpu / .cuda / .to */
  to(device) {
    const target = normalizeDevice(device);
    if (target === this.device) return this;
    return new Tensor(this._data, { device: target, dtype: this.dtype, requiresGrad: this.requiresGrad, shape: this.shape });
  }
  cpu() { return this.to('cpu'); }
  cuda() { return this.to('cuda'); }
  gpu() { return this.to('gpu'); }

  numpy() {
    return asarray(this._data).reshape?.(this.shape) ?? { data: this._data, shape: this.shape.slice() };
  }

  detach() {
    return new Tensor(this._data, { device: this.device, dtype: this.dtype, requiresGrad: false, shape: this.shape });
  }

  clone() {
    return new Tensor(this._data.slice(), { device: this.device, dtype: this.dtype, requiresGrad: this.requiresGrad, shape: this.shape });
  }

  reshape(...shape) {
    const s = shape.length === 1 && Array.isArray(shape[0]) ? shape[0] : shape;
    const size = s.reduce((a, b) => a * (b < 0 ? 1 : b), 1);
    let neg = s.findIndex(x => x < 0);
    const known = s.reduce((a, b) => a * (b < 0 ? 1 : b), 1);
    const out = s.slice();
    if (neg >= 0) out[neg] = this.numel / known;
    if (out.reduce((a, b) => a * b, 1) !== this.numel) throw new RangeError('reshape size mismatch');
    return new Tensor(this._data, { device: this.device, dtype: this.dtype, requiresGrad: this.requiresGrad, shape: out });
  }

  view(...shape) { return this.reshape(...shape); }

  item() {
    if (this.numel !== 1) throw new Error('item() only for single-element tensors');
    return this._data[0];
  }

  sum() {
    let s = 0;
    for (let i = 0; i < this._data.length; i++) s += this._data[i];
    return new Tensor(s, { device: this.device, dtype: this.dtype });
  }

  mean() {
    return new Tensor(this.sum().item() / (this.numel || 1), { device: this.device, dtype: this.dtype });
  }

  add(other) { return addT(this, other); }
  sub(other) { return subT(this, other); }
  mul(other) { return mulT(this, other); }
  div(other) { return divT(this, other); }
  matmul(other) { return matmulT(this, other); }

  /** In-place-style API that returns a new tensor (immutable style for frontend safety). */
  zero_() {
    this._data.fill(0);
    return this;
  }

  toString() {
    return `tensor([${Array.from(this._data.slice(0, 8)).map(x => x.toPrecision(4)).join(', ')}${this.numel > 8 ? ', ...' : ''}], shape=${JSON.stringify(this.shape)}, device='${this.device}')`;
  }
}

function broadcastBinary(a, b, op) {
  const A = a instanceof Tensor ? a : tensor(a);
  const B = typeof b === 'number' ? null : (b instanceof Tensor ? b : tensor(b));
  const out = new Float64Array(A.numel);
  if (B == null) {
    for (let i = 0; i < out.length; i++) out[i] = op(A._data[i], b);
  } else {
    const n = Math.max(A.numel, B.numel);
    const o = new Float64Array(n);
    for (let i = 0; i < n; i++) o[i] = op(A._data[i % A.numel], B._data[i % B.numel]);
    return new Tensor(o, { device: A.device === B.device ? A.device : 'cpu', dtype: A.dtype, shape: A.numel >= B.numel ? A.shape : B.shape });
  }
  return new Tensor(out, { device: A.device, dtype: A.dtype, shape: A.shape });
}

export function addT(a, b) { return broadcastBinary(a, b, (x, y) => x + y); }
export function subT(a, b) { return broadcastBinary(a, b, (x, y) => x - y); }
export function mulT(a, b) { return broadcastBinary(a, b, (x, y) => x * y); }
export function divT(a, b) { return broadcastBinary(a, b, (x, y) => x / y); }

export async function matmulT(a, b) {
  const A = a instanceof Tensor ? a : tensor(a);
  const B = b instanceof Tensor ? b : tensor(b);
  const shapeA = A.shape.length >= 2 ? A.shape : [1, A.numel];
  const shapeB = B.shape.length >= 2 ? B.shape : [B.numel, 1];
  const m = shapeA[shapeA.length - 2];
  const k = shapeA[shapeA.length - 1];
  const n = shapeB[shapeB.length - 1];
  if (k !== shapeB[shapeB.length - 2]) throw new RangeError(`matmul shape mismatch: ${k} vs ${shapeB[shapeB.length - 2]}`);

  if ((A.device === 'cuda' || B.device === 'cuda') && isCudaAvailable()) {
    const out = await cudaMatmul(A._data, B._data, m, k, n);
    return new Tensor(out, { device: 'cuda', shape: [m, n] });
  }
  if ((A.device === 'gpu' || B.device === 'gpu') && isWebGPUAvailable()) {
    try {
      const out = await webgpuMatmul(asContiguousF32(A._data), asContiguousF32(B._data), m, k, n);
      return new Tensor(Float64Array.from(out), { device: 'gpu', shape: [m, n] });
    } catch { /* fall through */ }
  }
  const outData = new Float64Array(m * n);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (let t = 0; t < k; t++) s += A._data[i * k + t] * B._data[t * n + j];
      outData[i * n + j] = s;
    }
  }
  return new Tensor(outData, { device: 'cpu', shape: [m, n] });
}

export function tensor(data, opts) {
  return new Tensor(data, opts);
}

export function zeros(shape, opts = {}) {
  const s = Array.isArray(shape) ? shape : [shape];
  const n = s.reduce((a, b) => a * b, 1);
  return new Tensor(new Float64Array(n), { ...opts, shape: s });
}

export function ones(shape, opts = {}) {
  const t = zeros(shape, opts);
  t._data.fill(1);
  return t;
}

export function eye(n, opts = {}) {
  const t = zeros([n, n], opts);
  for (let i = 0; i < n; i++) t._data[i * n + i] = 1;
  return t;
}

/** torch.randn — Box–Muller */
export function randn(shape, opts = {}) {
  const s = Array.isArray(shape) ? shape : [shape];
  const n = s.reduce((a, b) => a * b, 1);
  const data = new Float64Array(n);
  for (let i = 0; i < n; i += 2) {
    const u = 1 - Math.random();
    const v = Math.random();
    const r = Math.sqrt(-2 * Math.log(u));
    const theta = 2 * Math.PI * v;
    data[i] = r * Math.cos(theta);
    if (i + 1 < n) data[i + 1] = r * Math.sin(theta);
  }
  return new Tensor(data, { ...opts, shape: s });
}

export function rand(shape, opts = {}) {
  const s = Array.isArray(shape) ? shape : [shape];
  const n = s.reduce((a, b) => a * b, 1);
  const data = new Float64Array(n);
  for (let i = 0; i < n; i++) data[i] = Math.random();
  return new Tensor(data, { ...opts, shape: s });
}

export function arange(start, end, step = 1, opts = {}) {
  if (end == null) { end = start; start = 0; }
  const n = Math.max(0, Math.ceil((end - start) / step));
  const data = new Float64Array(n);
  for (let i = 0; i < n; i++) data[i] = start + i * step;
  return new Tensor(data, { ...opts, shape: [n] });
}

export function from_numpy(nd, opts = {}) {
  return new Tensor(nd, opts);
}

export function no_grad(fn) {
  return function (...args) {
    return fn(...args);
  };
}

/** Capability probe for frontend/backend. */
export function backends() {
  return Object.freeze({
    cpu: true,
    cuda: isCudaAvailable(),
    gpu: isWebGPUAvailable(),
    mps: false,
    preferred: isCudaAvailable() ? 'cuda' : isWebGPUAvailable() ? 'gpu' : 'cpu',
  });
}

export const torch = Object.freeze({
  Tensor,
  tensor,
  zeros,
  ones,
  eye,
  randn,
  rand,
  arange,
  from_numpy,
  no_grad,
  backends,
  add: addT,
  sub: subT,
  mul: mulT,
  div: divT,
  matmul: matmulT,
});

export default torch;
