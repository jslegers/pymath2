/**
 * Numeric interpolation and time-sampled properties.
 * Times are finite numbers in caller-defined units (commonly seconds).
 */

function validateTable(x, y, stride = 1) {
  if (!Array.isArray(x) || !Array.isArray(y) || !Number.isInteger(stride) || stride < 1 ||
      x.length < 1 || y.length !== x.length * stride) throw new TypeError('incompatible interpolation tables');
  for (let i = 0; i < x.length; i++) {
    if (!Number.isFinite(x[i]) || (i && x[i] <= x[i - 1])) throw new RangeError('xTable must be finite and strictly increasing');
  }
}

function interval(x, table) {
  if (x <= table[0]) return 0;
  if (x >= table[table.length - 1]) return table.length - 2;
  let lo = 0, hi = table.length - 1;
  while (lo + 1 < hi) { const mid = (lo + hi) >>> 1; if (table[mid] <= x) lo = mid; else hi = mid; }
  return lo;
}

/** Piecewise linear interpolation for scalar or strided vector values. */
export function linearInterpolate(x, xTable, yTable, stride = 1) {
  validateTable(xTable, yTable, stride);
  if (!Number.isFinite(x)) throw new TypeError('x must be finite');
  if (xTable.length === 1) return yTable.slice(0, stride);
  const i = interval(x, xTable), t = (x - xTable[i]) / (xTable[i + 1] - xTable[i]);
  return Array.from({length: stride}, (_, j) => yTable[i * stride + j] * (1 - t) + yTable[(i + 1) * stride + j] * t);
}

/** Cubic Hermite interpolation with endpoint values and tangents. */
export function cubicHermiteInterpolate(t, p0, m0, p1, m1, duration = 1) {
  if (![t,p0,m0,p1,m1,duration].every(Number.isFinite) || duration <= 0) throw new TypeError('Hermite inputs must be finite and duration positive');
  const u = Math.max(0, Math.min(1, t));
  const h00 = 2*u**3 - 3*u**2 + 1, h10 = u**3 - 2*u**2 + u;
  const h01 = -2*u**3 + 3*u**2, h11 = u**3 - u**2;
  return h00*p0 + h10*duration*m0 + h01*p1 + h11*duration*m1;
}

/** Lagrange polynomial interpolation over a finite set of samples. */
export function lagrangeInterpolate(x, xTable, yTable) {
  validateTable(xTable, yTable);
  if (!Number.isFinite(x)) throw new TypeError('x must be finite');
  let result = 0;
  for (let i = 0; i < xTable.length; i++) {
    let basis = 1;
    for (let j = 0; j < xTable.length; j++) if (i !== j) basis *= (x - xTable[j]) / (xTable[i] - xTable[j]);
    result += yTable[i] * basis;
  }
  return result;
}

/**
 * Sorted mutable time series with replacement on duplicate timestamps.
 * Extrapolation defaults to holding the nearest endpoint value.
 */
export class SampledProperty {
  constructor(options = {}) {
    this.times = [];
    this.values = [];
    this.stride = options.stride ?? 1;
    this.extrapolation = options.extrapolation ?? 'hold';
    if (!Number.isInteger(this.stride) || this.stride < 1) throw new RangeError('stride must be a positive integer');
    if (!['hold','none','linear'].includes(this.extrapolation)) throw new RangeError('unsupported extrapolation mode');
  }
  get length() { return this.times.length; }
  addSample(time, value) {
    if (!Number.isFinite(time)) throw new TypeError('time must be finite');
    const v = Array.isArray(value) || ArrayBuffer.isView(value) ? Array.from(value) : [value];
    if (v.length !== this.stride || !v.every(Number.isFinite)) throw new TypeError(`value must contain ${this.stride} finite number(s)`);
    let lo = 0, hi = this.times.length;
    while (lo < hi) { const mid = (lo + hi) >>> 1; if (this.times[mid] < time) lo = mid + 1; else hi = mid; }
    if (this.times[lo] === time) this.values[lo] = v;
    else { this.times.splice(lo, 0, time); this.values.splice(lo, 0, v); }
    return this;
  }
  addSamples(times, values) {
    if (times.length !== values.length) throw new TypeError('times and values must have equal lengths');
    for (let i = 0; i < times.length; i++) this.addSample(times[i], values[i]);
    return this;
  }
  removeSample(time) {
    const i = this.times.indexOf(time);
    if (i < 0) return false;
    this.times.splice(i, 1); this.values.splice(i, 1); return true;
  }
  getValue(time) {
    if (!this.length || !Number.isFinite(time)) return undefined;
    if (this.length === 1) return this.extrapolation === 'none' && time !== this.times[0] ? undefined : this.values[0].slice();
    if (time < this.times[0] || time > this.times[this.length - 1]) {
      if (this.extrapolation === 'none') return undefined;
      if (this.extrapolation === 'hold') return (time < this.times[0] ? this.values[0] : this.values.at(-1)).slice();
      const i = time < this.times[0] ? 0 : this.length - 2;
      return linearInterpolate(time, this.times.slice(i, i + 2), this.values.slice(i, i + 2).flat(), this.stride);
    }
    return linearInterpolate(time, this.times, this.values.flat(), this.stride);
  }
  clear() { this.times.length = 0; this.values.length = 0; }
}
