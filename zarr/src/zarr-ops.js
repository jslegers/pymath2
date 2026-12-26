/**
 * Region get/set and slice helpers inspired by zarrita.js indexing.
 * Pure JS, zero dependencies. Works with ZarrArray from ./zarr.js.
 *
 * Selection items:
 *   - number → integer index (dimension dropped)
 *   - null / ":" → full axis
 *   - { start, stop, step } from slice()
 *   - [start, stop] shorthand
 */

/** Create a slice object (zarrita-style). */
export function slice(start = null, stop = null, step = 1) {
  return { start, stop, step: step ?? 1, __slice: true };
}

function isSlice(x) {
  return x && typeof x === 'object' && (x.__slice === true || ('start' in x && 'stop' in x));
}

/** Normalize one axis selection into { start, stop, step, keep }. */
export function normalizeAxis(sel, size) {
  if (sel == null || sel === ':' || sel === '...') {
    return { start: 0, stop: size, step: 1, keep: true };
  }
  if (typeof sel === 'number') {
    let i = sel | 0;
    if (i < 0) i += size;
    if (i < 0 || i >= size) throw new RangeError(`index ${sel} out of bounds for size ${size}`);
    return { start: i, stop: i + 1, step: 1, keep: false };
  }
  if (Array.isArray(sel) && sel.length <= 3) {
    return normalizeAxis(slice(sel[0], sel[1], sel[2]), size);
  }
  if (isSlice(sel)) {
    let step = Number(sel.step ?? 1) || 1;
    if (step === 0) throw new RangeError('slice step cannot be 0');
    let start = sel.start == null ? (step > 0 ? 0 : size - 1) : Number(sel.start);
    let stop = sel.stop == null ? (step > 0 ? size : -1) : Number(sel.stop);
    if (start < 0) start += size;
    if (stop < 0 && sel.stop != null) stop += size;
    if (step > 0) {
      start = Math.max(0, Math.min(size, start));
      stop = Math.max(0, Math.min(size, stop));
    } else {
      start = Math.max(-1, Math.min(size - 1, start));
      stop = Math.max(-1, Math.min(size - 1, stop));
    }
    return { start, stop, step, keep: true };
  }
  throw new TypeError(`unsupported selection: ${sel}`);
}

/** Resolve full selection → per-axis ranges + output shape. */
export function resolveSelection(shape, selection) {
  const sels = selection == null ? shape.map(() => null) : [...selection];
  while (sels.length < shape.length) sels.push(null);
  if (sels.length > shape.length) throw new RangeError('selection rank exceeds array rank');
  const axes = sels.map((s, i) => normalizeAxis(s, shape[i]));
  const outShape = axes.filter((a) => a.keep).map((a) => {
    if (a.step > 0) return Math.max(0, Math.ceil((a.stop - a.start) / a.step));
    return Math.max(0, Math.ceil((a.start - a.stop) / (-a.step)));
  });
  return { axes, outShape };
}

function product(shape) {
  return shape.reduce((a, b) => a * b, 1);
}

/**
 * Read a region from a ZarrArray (zarrita `get`).
 * @returns {{ data: Float64Array, shape: number[], stride: number[] }}
 */
export function get(arr, selection = null) {
  const { axes, outShape } = resolveSelection(arr.shape, selection);
  const out = new Float64Array(product(outShape.length ? outShape : [1]));
  const stride = new Array(outShape.length);
  let s = 1;
  for (let i = outShape.length - 1; i >= 0; i--) {
    stride[i] = s;
    s *= outShape[i] || 1;
  }

  // Iterate output linear indices → multi-index → source coords
  const nOut = out.length;
  for (let linear = 0; linear < nOut; linear++) {
    const outCoords = [];
    let rem = linear;
    for (let d = outShape.length - 1; d >= 0; d--) {
      const size = outShape[d] || 1;
      outCoords[d] = rem % size;
      rem = Math.floor(rem / size);
    }
    // Map to source indices
    const src = [];
    let kept = 0;
    for (let d = 0; d < axes.length; d++) {
      const a = axes[d];
      if (!a.keep) {
        src[d] = a.start;
      } else {
        src[d] = a.start + outCoords[kept] * a.step;
        kept++;
      }
    }
    out[linear] = arr.get(...src);
  }

  if (!outShape.length) {
    return { data: out, shape: [], stride: [], item: out[0] };
  }
  return { data: out, shape: outShape, stride };
}

/**
 * Write a region into a ZarrArray (zarrita `set`).
 * `value` is a scalar or flat Float64Array matching the selection shape.
 */
export function set(arr, selection, value) {
  const { axes, outShape } = resolveSelection(arr.shape, selection);
  const nOut = product(outShape.length ? outShape : [1]);
  const flat = typeof value === 'number'
    ? null
    : (value instanceof Float64Array ? value : Float64Array.from(value));
  if (flat && flat.length !== nOut) {
    throw new RangeError(`value length ${flat.length} != selection size ${nOut}`);
  }

  for (let linear = 0; linear < nOut; linear++) {
    const outCoords = [];
    let rem = linear;
    for (let d = outShape.length - 1; d >= 0; d--) {
      const size = outShape[d] || 1;
      outCoords[d] = rem % size;
      rem = Math.floor(rem / size);
    }
    const src = [];
    let kept = 0;
    for (let d = 0; d < axes.length; d++) {
      const a = axes[d];
      if (!a.keep) src[d] = a.start;
      else {
        src[d] = a.start + outCoords[kept] * a.step;
        kept++;
      }
    }
    const v = flat ? flat[linear] : value;
    arr.set(...src, v);
  }
  return arr;
}

export const ops = Object.freeze({ slice, get, set, resolveSelection, normalizeAxis });
export default ops;
