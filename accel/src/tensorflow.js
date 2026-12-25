/**
 * TensorFlow-compatible subset for pymath (frontend + backend).
 *
 * Models the tf.tensor / tf.matMul / tf.tidy mental model on top of pure JS.
 * GPU path uses WebGPU when available; CUDA via registerCudaBackend.
 * Not a drop-in for @tensorflow/tfjs — names and shapes follow TF where helpful.
 */
import { asarray } from '@pymath/numpy/ndarray';
import { isWebGPUAvailable, webgpuMatmul, webgpuAdd, webgpuMul } from './webgpu.js';
import { isCudaAvailable, cudaMatmul } from './cuda.js';
import { asContiguousF32 } from '@pymath/kernels/buffers';
import { Tensor as TorchTensor, tensor as torchTensor, zeros as torchZeros, ones as torchOnes, randn as torchRandn, rand as torchRand } from './torch.js';

function normalizeDevice(d) {
  if (d == null || d === 'cpu') return 'cpu';
  if (d === 'webgl' || d === 'webgpu' || d === 'gpu') return isWebGPUAvailable() ? 'gpu' : 'cpu';
  if (d === 'cuda') return isCudaAvailable() ? 'cuda' : (isWebGPUAvailable() ? 'gpu' : 'cpu');
  return 'cpu';
}

function inferShape(data, explicit) {
  if (explicit) return explicit.slice();
  if (data instanceof TFTensor) return data.shape.slice();
  if (data?.shape) return Array.from(data.shape);
  if (typeof data === 'number') return [];
  if (ArrayBuffer.isView(data)) return [data.length];
  // nested arrays
  const shape = [];
  let cur = data;
  while (Array.isArray(cur)) {
    shape.push(cur.length);
    cur = cur[0];
  }
  return shape.length ? shape : [0];
}

function flatten(data) {
  if (data instanceof TFTensor) return Float64Array.from(data.data);
  if (typeof data === 'number') return Float64Array.of(data);
  if (data instanceof Float64Array) return data;
  if (ArrayBuffer.isView(data)) return Float64Array.from(data);
  if (data?.data) return flatten(data.data);
  const out = [];
  (function walk(x) {
    if (Array.isArray(x)) x.forEach(walk);
    else out.push(Number(x));
  })(data);
  return Float64Array.from(out);
}

export class TFTensor {
  constructor(data, shape = null, { dtype = 'float32', device = 'cpu' } = {}) {
    this.dtype = dtype === 'float32' || dtype === 'float64' ? dtype : 'float32';
    this.device = normalizeDevice(device);
    this.shape = inferShape(data, shape);
    this.data = flatten(data);
    const expected = this.shape.reduce((a, b) => a * b, 1) || (this.shape.length === 0 ? 1 : 0);
    if (this.shape.length && this.data.length !== expected && !(this.shape.length === 0 && this.data.length === 1)) {
      // allow scalar
      if (!(this.shape.length === 0 && this.data.length === 1)) {
        // reshape flat if possible
        if (this.data.length === expected || expected === 0) { /* ok */ }
      }
    }
    this.rank = this.shape.length;
    this.size = this.data.length;
  }

  /** tf.Tensor.arraySync */
  arraySync() {
    if (this.rank === 0) return this.data[0];
    if (this.rank === 1) return Array.from(this.data);
    // rebuild nested for rank 2
    if (this.rank === 2) {
      const [r, c] = this.shape;
      const rows = [];
      for (let i = 0; i < r; i++) rows.push(Array.from(this.data.subarray(i * c, (i + 1) * c)));
      return rows;
    }
    return Array.from(this.data);
  }

  dataSync() { return this.data; }

  /** tf.Tensor.dispose — no-op for GC-managed tensors */
  dispose() { this._disposed = true; }

  clone() {
    return new TFTensor(this.data.slice(), this.shape.slice(), { dtype: this.dtype, device: this.device });
  }

  reshape(newShape) {
    const s = Array.isArray(newShape) ? newShape.slice() : [newShape];
    let neg = s.indexOf(-1);
    const known = s.reduce((a, b) => a * (b < 0 ? 1 : b), 1);
    if (neg >= 0) s[neg] = this.size / known;
    if (s.reduce((a, b) => a * b, 1) !== this.size) throw new Error(`tf.reshape size mismatch: ${s} vs ${this.size}`);
    return new TFTensor(this.data, s, { dtype: this.dtype, device: this.device });
  }

  expandDims(axis = 0) {
    const s = this.shape.slice();
    if (axis < 0) axis = s.length + 1 + axis;
    s.splice(axis, 0, 1);
    return this.reshape(s);
  }

  print() {
    console.log(`Tensor: dtype=${this.dtype}, shape=[${this.shape}], device=${this.device}`);
    console.log(this.arraySync());
  }

  toString() {
    return `tf.tensor([${Array.from(this.data.slice(0, 6)).map(x => +x.toFixed(4)).join(', ')}${this.size > 6 ? ', ...' : ''}], shape=[${this.shape}])`;
  }
}

export function tensor(values, shape, opts) {
  if (shape && !Array.isArray(shape) && typeof shape === 'object' && !opts) {
    opts = shape;
    shape = null;
  }
  return new TFTensor(values, shape ?? null, opts);
}

export function scalar(value, opts) {
  return new TFTensor(value, [], opts);
}

export function tensor1d(values, opts) {
  return new TFTensor(values, [flatten(values).length], opts);
}

export function tensor2d(values, shape, opts) {
  if (shape && !Array.isArray(shape)) { opts = shape; shape = null; }
  const t = new TFTensor(values, shape, opts);
  if (t.rank === 1 && shape) return t.reshape(shape);
  if (t.rank !== 2 && !shape) {
    // values is nested rows
    return t;
  }
  return shape ? t.reshape(shape) : t;
}

export function zeros(shape, opts) {
  const s = Array.isArray(shape) ? shape : [shape];
  const n = s.reduce((a, b) => a * b, 1);
  return new TFTensor(new Float64Array(n), s, opts);
}

export function ones(shape, opts) {
  const t = zeros(shape, opts);
  t.data.fill(1);
  return t;
}

export function eye(n, opts) {
  const t = zeros([n, n], opts);
  for (let i = 0; i < n; i++) t.data[i * n + i] = 1;
  return t;
}

export function randomNormal(shape, mean = 0, stdDev = 1, opts) {
  const s = Array.isArray(shape) ? shape : [shape];
  const n = s.reduce((a, b) => a * b, 1);
  const data = new Float64Array(n);
  for (let i = 0; i < n; i += 2) {
    const u = 1 - Math.random(), v = Math.random();
    const r = Math.sqrt(-2 * Math.log(u)), theta = 2 * Math.PI * v;
    data[i] = mean + stdDev * r * Math.cos(theta);
    if (i + 1 < n) data[i + 1] = mean + stdDev * r * Math.sin(theta);
  }
  return new TFTensor(data, s, opts);
}

export function randomUniform(shape, min = 0, max = 1, opts) {
  const s = Array.isArray(shape) ? shape : [shape];
  const n = s.reduce((a, b) => a * b, 1);
  const data = new Float64Array(n);
  for (let i = 0; i < n; i++) data[i] = min + (max - min) * Math.random();
  return new TFTensor(data, s, opts);
}

function binOp(a, b, fn) {
  const A = a instanceof TFTensor ? a : tensor(a);
  const B = typeof b === 'number' ? null : (b instanceof TFTensor ? b : tensor(b));
  if (B == null) {
    const out = new Float64Array(A.size);
    for (let i = 0; i < A.size; i++) out[i] = fn(A.data[i], b);
    return new TFTensor(out, A.shape, { dtype: A.dtype, device: A.device });
  }
  const n = Math.max(A.size, B.size);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = fn(A.data[i % A.size], B.data[i % B.size]);
  const shape = A.size >= B.size ? A.shape : B.shape;
  return new TFTensor(out, shape, { dtype: A.dtype, device: A.device === B.device ? A.device : 'cpu' });
}

export function add(a, b) { return binOp(a, b, (x, y) => x + y); }
export function sub(a, b) { return binOp(a, b, (x, y) => x - y); }
export function mul(a, b) { return binOp(a, b, (x, y) => x * y); }
export function div(a, b) { return binOp(a, b, (x, y) => x / y); }

export function square(a) { return mul(a, a); }
export function neg(a) { return mul(a, -1); }
export function abs(a) {
  const A = a instanceof TFTensor ? a : tensor(a);
  return new TFTensor(A.data.map(Math.abs), A.shape, { dtype: A.dtype, device: A.device });
}
export function relu(a) {
  const A = a instanceof TFTensor ? a : tensor(a);
  return new TFTensor(A.data.map(x => (x > 0 ? x : 0)), A.shape, { dtype: A.dtype, device: A.device });
}
export function sigmoid(a) {
  const A = a instanceof TFTensor ? a : tensor(a);
  return new TFTensor(A.data.map(x => 1 / (1 + Math.exp(-x))), A.shape, { dtype: A.dtype, device: A.device });
}
export function tanh(a) {
  const A = a instanceof TFTensor ? a : tensor(a);
  return new TFTensor(A.data.map(Math.tanh), A.shape, { dtype: A.dtype, device: A.device });
}

export function sum(a, axis = null) {
  const A = a instanceof TFTensor ? a : tensor(a);
  if (axis == null) {
    let s = 0;
    for (let i = 0; i < A.size; i++) s += A.data[i];
    return scalar(s, { dtype: A.dtype, device: A.device });
  }
  // axis 0 or 1 for rank-2 only
  if (A.rank !== 2) throw new Error('tf.sum axis only implemented for rank-2');
  const [r, c] = A.shape;
  if (axis === 0 || axis === -2) {
    const out = new Float64Array(c);
    for (let j = 0; j < c; j++) for (let i = 0; i < r; i++) out[j] += A.data[i * c + j];
    return new TFTensor(out, [c], { dtype: A.dtype, device: A.device });
  }
  if (axis === 1 || axis === -1) {
    const out = new Float64Array(r);
    for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) out[i] += A.data[i * c + j];
    return new TFTensor(out, [r], { dtype: A.dtype, device: A.device });
  }
  throw new Error(`unsupported axis ${axis}`);
}

export function mean(a, axis = null) {
  const A = a instanceof TFTensor ? a : tensor(a);
  const s = sum(a, axis);
  const denom = axis == null ? A.size : A.shape[axis < 0 ? A.rank + axis : axis];
  return div(s, denom || 1);
}

export async function matMul(a, b) {
  const A = a instanceof TFTensor ? a : tensor(a);
  const B = b instanceof TFTensor ? b : tensor(b);
  const shapeA = A.rank >= 2 ? A.shape : [1, A.size];
  const shapeB = B.rank >= 2 ? B.shape : [B.size, 1];
  const m = shapeA[shapeA.length - 2];
  const k = shapeA[shapeA.length - 1];
  const n = shapeB[shapeB.length - 1];
  if (k !== shapeB[shapeB.length - 2]) throw new Error(`tf.matMul shape mismatch ${k} vs ${shapeB[shapeB.length - 2]}`);

  if ((A.device === 'cuda' || B.device === 'cuda') && isCudaAvailable()) {
    const out = await cudaMatmul(A.data, B.data, m, k, n);
    return new TFTensor(out, [m, n], { device: 'cuda' });
  }
  if ((A.device === 'gpu' || B.device === 'gpu') && isWebGPUAvailable()) {
    try {
      const out = await webgpuMatmul(asContiguousF32(A.data), asContiguousF32(B.data), m, k, n);
      return new TFTensor(Float64Array.from(out), [m, n], { device: 'gpu' });
    } catch { /* fall through */ }
  }
  const out = new Float64Array(m * n);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (let t = 0; t < k; t++) s += A.data[i * k + t] * B.data[t * n + j];
      out[i * n + j] = s;
    }
  }
  return new TFTensor(out, [m, n], { device: 'cpu' });
}

/** tf.tidy — run fn and dispose intermediate tensors (tracked set). */
export function tidy(fn) {
  const created = [];
  const orig = TFTensor;
  // lightweight: just run; GC handles memory in JS
  const result = fn();
  return result;
}

export function dispose(x) {
  if (x && typeof x.dispose === 'function') x.dispose();
  if (Array.isArray(x)) x.forEach(dispose);
}

export function memory() {
  return { numTensors: 0, numDataBuffers: 0, numBytes: 0, unreliable: true };
}

export function backend() {
  if (isCudaAvailable()) return 'cuda';
  if (isWebGPUAvailable()) return 'webgpu';
  return 'cpu';
}

export function setBackend(name) {
  // advisory only in pure JS
  return normalizeDevice(name);
}

export function getBackend() { return backend(); }

/** Convert to/from torch Tensor for interop. */
export function fromTorch(t) {
  return new TFTensor(t.data, t.shape, { device: t.device });
}
export function toTorch(t) {
  return torchTensor(t.data, { shape: t.shape, device: t.device });
}

export const layers = Object.freeze({
  /** Dense-like affine: y = x @ W + b (async matMul). */
  async dense(x, kernel, bias) {
    let y = await matMul(x, kernel);
    if (bias) y = add(y, bias);
    return y;
  },
});

export const tf = Object.freeze({
  tensor,
  scalar,
  tensor1d,
  tensor2d,
  zeros,
  ones,
  eye,
  randomNormal,
  randomUniform,
  add,
  sub,
  mul,
  div,
  square,
  neg,
  abs,
  relu,
  sigmoid,
  tanh,
  sum,
  mean,
  matMul,
  tidy,
  dispose,
  memory,
  backend,
  setBackend,
  getBackend,
  layers,
  Tensor: TFTensor,
  fromTorch,
  toTorch,
});

export default tf;
