/**
 * Matplotlib-compatible pyplot-style API on top of @pymath/vision.
 *
 * Works on backend (returns PNG / RGBA) and frontend (Canvas when available).
 *
 * Supported:
 *   figure, plot, scatter, bar, hist, stem, errorbar, imshow,
 *   title, xlabel, ylabel, xlim, ylim, legend, grid,
 *   savefig, show, close, clf, style
 *
 * Data inputs accept:
 *   - plain Arrays / TypedArrays
 *   - objects with `.data` (pymath ndarray / Tensor-like)
 *   - nested 2D arrays (imshow)
 *
 * Not a full matplotlib port — focused pure-JS subset for notebooks,
 * demos, and Node/browser pipelines.
 *
 * @example
 * import { plt } from '@pymath/vision/pyplot';
 * import { writePNG } from '@pymath/vision/io';
 *
 * plt.figure({ width: 480, height: 320 });
 * plt.plot([0,1,2,3], [0,1,0,1], { label: 'wave', color: 'b' });
 * plt.title('demo');
 * const { png } = plt.show();
 * // Node: await writePNG('out.png', png);
 * // Browser: plt.savefig('out.png') triggers download when document exists
 */

import { encodePNG } from './encode.js';
import { createCanvas, putRGBA, isCanvasAvailable } from './canvas.js';
import { toRGBA } from './generate.js';
import { writePNG, writePNGSync, downloadPNG, toObjectURL, toNodeBuffer } from './io.js';

const DEFAULT_W = 640;
const DEFAULT_H = 480;
const MARGIN = { l: 56, r: 24, t: 44, b: 52 };

let _figCounter = 0;
const _figures = new Map();
let _current = null;

/* ------------------------------------------------------------------ */
/*  Data coercion                                                      */
/* ------------------------------------------------------------------ */

/**
 * Coerce pymath / numpy-like / TypedArray / scalar into a plain number[].
 * Recognises `.data`, `.array`, `.values`, and ArrayBuffer views.
 */
export function asArray(x) {
  if (x == null) return [];
  if (typeof x === 'number' && Number.isFinite(x)) return [x];
  if (x instanceof Float64Array || x instanceof Float32Array ||
      x instanceof Int32Array || x instanceof Uint8Array ||
      x instanceof Int16Array || x instanceof Uint16Array) {
    return Array.from(x);
  }
  if (ArrayBuffer.isView(x)) return Array.from(x);
  if (Array.isArray(x)) {
    // flatten 1-level nested numeric matrix
    if (x.length && Array.isArray(x[0]) && typeof x[0][0] === 'number') {
      return x.flat();
    }
    return x.map(Number);
  }
  // pymath ndarray / Tensor / DeviceArray / pandas-like
  if (x.data != null && (ArrayBuffer.isView(x.data) || Array.isArray(x.data))) {
    return asArray(x.data);
  }
  if (x.array != null && typeof x.array !== 'function') return asArray(x.array);
  if (x.values != null && typeof x.values !== 'function') return asArray(x.values);
  if (typeof x.toArray === 'function') return asArray(x.toArray());
  try { return Array.from(x); } catch { return []; }
}

function niceTicks(min, max, count = 5) {
  if (!(max > min)) return [min];
  const span = max - min;
  const step0 = Math.pow(10, Math.floor(Math.log10(span / count)));
  const err = (count * step0) / span;
  let s = step0;
  if (err <= 0.15) s = step0 / 10;
  else if (err <= 0.35) s = step0 / 5;
  else if (err <= 0.75) s = step0 / 2;
  const start = Math.ceil(min / s) * s;
  const ticks = [];
  for (let v = start; v <= max + s * 0.5; v += s) ticks.push(+v.toPrecision(12));
  return ticks;
}

function lerp(a, b, t) { return a + (b - a) * t; }

const COLORS = [
  '#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd',
  '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf',
];

function parseColor(c, fallback = '#1f77b4') {
  if (!c) return fallback;
  if (typeof c !== 'string') return fallback;
  if (c.startsWith('#') && (c.length === 7 || c.length === 4)) return c;
  const named = {
    b: '#1f77b4', g: '#2ca02c', r: '#d62728', c: '#17becf',
    m: '#e377c2', y: '#bcbd22', k: '#000000', w: '#ffffff',
    blue: '#1f77b4', green: '#2ca02c', red: '#d62728', cyan: '#17becf',
    magenta: '#e377c2', yellow: '#bcbd22', black: '#000000', white: '#ffffff',
    orange: '#ff7f0e', purple: '#9467bd',
  };
  if (named[c]) return named[c];
  return fallback;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(ch => ch + ch).join('') : h;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

/* ------------------------------------------------------------------ */
/*  Tiny 5×7 bitmap font (digits, letters, common symbols)             */
/* ------------------------------------------------------------------ */

const FONT5x7 = {
  ' ': [0x00,0x00,0x00,0x00,0x00],
  '0': [0x3E,0x51,0x49,0x45,0x3E], '1': [0x00,0x42,0x7F,0x40,0x00],
  '2': [0x42,0x61,0x51,0x49,0x46], '3': [0x21,0x41,0x45,0x4B,0x31],
  '4': [0x18,0x14,0x12,0x7F,0x10], '5': [0x27,0x45,0x45,0x45,0x39],
  '6': [0x3C,0x4A,0x49,0x49,0x30], '7': [0x01,0x71,0x09,0x05,0x03],
  '8': [0x36,0x49,0x49,0x49,0x36], '9': [0x06,0x49,0x49,0x29,0x1E],
  'A': [0x7E,0x11,0x11,0x11,0x7E], 'B': [0x7F,0x49,0x49,0x49,0x36],
  'C': [0x3E,0x41,0x41,0x41,0x22], 'D': [0x7F,0x41,0x41,0x22,0x1C],
  'E': [0x7F,0x49,0x49,0x49,0x41], 'F': [0x7F,0x09,0x09,0x09,0x01],
  'G': [0x3E,0x41,0x49,0x49,0x7A], 'H': [0x7F,0x08,0x08,0x08,0x7F],
  'I': [0x00,0x41,0x7F,0x41,0x00], 'J': [0x20,0x40,0x41,0x3F,0x01],
  'K': [0x7F,0x08,0x14,0x22,0x41], 'L': [0x7F,0x40,0x40,0x40,0x40],
  'M': [0x7F,0x02,0x0C,0x02,0x7F], 'N': [0x7F,0x04,0x08,0x10,0x7F],
  'O': [0x3E,0x41,0x41,0x41,0x3E], 'P': [0x7F,0x09,0x09,0x09,0x06],
  'Q': [0x3E,0x41,0x51,0x21,0x5E], 'R': [0x7F,0x09,0x19,0x29,0x46],
  'S': [0x46,0x49,0x49,0x49,0x31], 'T': [0x01,0x01,0x7F,0x01,0x01],
  'U': [0x3F,0x40,0x40,0x40,0x3F], 'V': [0x1F,0x20,0x40,0x20,0x1F],
  'W': [0x3F,0x40,0x38,0x40,0x3F], 'X': [0x63,0x14,0x08,0x14,0x63],
  'Y': [0x07,0x08,0x70,0x08,0x07], 'Z': [0x61,0x51,0x49,0x45,0x43],
  'a': [0x20,0x54,0x54,0x54,0x78], 'b': [0x7F,0x48,0x44,0x44,0x38],
  'c': [0x38,0x44,0x44,0x44,0x20], 'd': [0x38,0x44,0x44,0x48,0x7F],
  'e': [0x38,0x54,0x54,0x54,0x18], 'f': [0x08,0x7E,0x09,0x01,0x02],
  'g': [0x08,0x54,0x54,0x54,0x3C], 'h': [0x7F,0x08,0x04,0x04,0x78],
  'i': [0x00,0x44,0x7D,0x40,0x00], 'j': [0x20,0x40,0x44,0x3D,0x00],
  'k': [0x7F,0x10,0x28,0x44,0x00], 'l': [0x00,0x41,0x7F,0x40,0x00],
  'm': [0x7C,0x04,0x18,0x04,0x78], 'n': [0x7C,0x08,0x04,0x04,0x78],
  'o': [0x38,0x44,0x44,0x44,0x38], 'p': [0x7C,0x14,0x14,0x14,0x08],
  'q': [0x08,0x14,0x14,0x18,0x7C], 'r': [0x7C,0x08,0x04,0x04,0x08],
  's': [0x48,0x54,0x54,0x54,0x20], 't': [0x04,0x3F,0x44,0x40,0x20],
  'u': [0x3C,0x40,0x40,0x20,0x7C], 'v': [0x1C,0x20,0x40,0x20,0x1C],
  'w': [0x3C,0x40,0x30,0x40,0x3C], 'x': [0x44,0x28,0x10,0x28,0x44],
  'y': [0x0C,0x50,0x50,0x50,0x3C], 'z': [0x44,0x64,0x54,0x4C,0x44],
  '.': [0x00,0x60,0x60,0x00,0x00], ',': [0x00,0x80,0x60,0x00,0x00],
  '-': [0x08,0x08,0x08,0x08,0x08], '+': [0x08,0x08,0x3E,0x08,0x08],
  '=': [0x14,0x14,0x14,0x14,0x14], '_': [0x40,0x40,0x40,0x40,0x40],
  '(': [0x00,0x1C,0x22,0x41,0x00], ')': [0x00,0x41,0x22,0x1C,0x00],
  '/': [0x20,0x10,0x08,0x04,0x02], ':': [0x00,0x36,0x36,0x00,0x00],
  '!': [0x00,0x00,0x5F,0x00,0x00], '?': [0x02,0x01,0x51,0x09,0x06],
  '%': [0x23,0x13,0x08,0x64,0x62], '*': [0x14,0x08,0x3E,0x08,0x14],
};

function drawText(rgba, w, h, text, x0, y0, rgb = [20, 20, 20], scale = 1) {
  const s = String(text ?? '');
  let cx = Math.round(x0);
  const cy = Math.round(y0);
  for (const ch of s) {
    const glyph = FONT5x7[ch] || FONT5x7[ch.toUpperCase()] || FONT5x7['?'];
    for (let col = 0; col < 5; col++) {
      const bits = glyph[col] ?? 0;
      for (let row = 0; row < 7; row++) {
        if (bits & (1 << row)) {
          for (let dy = 0; dy < scale; dy++) {
            for (let dx = 0; dx < scale; dx++) {
              const px = cx + col * scale + dx;
              const py = cy + row * scale + dy;
              if (px < 0 || py < 0 || px >= w || py >= h) continue;
              const i = (py * w + px) * 4;
              rgba[i] = rgb[0]; rgba[i + 1] = rgb[1]; rgba[i + 2] = rgb[2]; rgba[i + 3] = 255;
            }
          }
        }
      }
    }
    cx += 6 * scale;
  }
  return cx;
}

function textWidth(text, scale = 1) {
  return String(text ?? '').length * 6 * scale;
}

/* ------------------------------------------------------------------ */
/*  Axes                                                               */
/* ------------------------------------------------------------------ */

class Axes {
  constructor(fig) {
    this.fig = fig;
    this.series = [];
    this.images = [];
    this.titleText = '';
    this.xlabelText = '';
    this.ylabelText = '';
    this._xlim = null;
    this._ylim = null;
    this.legendLabels = [];
    this.gridOn = false;
  }

  /**
   * Line plot. Matplotlib-style overloads:
   *   plot(y)
   *   plot(x, y)
   *   plot(x, y, fmt)
   *   plot(x, y, { color, label, linewidth, linestyle })
   */
  plot(x, y, fmt, kwargs = {}) {
    if (y == null || typeof y === 'string' ||
        (typeof y === 'object' && !Array.isArray(y) && !(y instanceof Float64Array) &&
         !y.data && !ArrayBuffer.isView(y) && typeof y !== 'number')) {
      kwargs = typeof y === 'object' && y && !Array.isArray(y) ? y : (typeof fmt === 'object' ? fmt : kwargs);
      fmt = typeof y === 'string' ? y : fmt;
      y = x;
      x = null;
    }
    if (typeof fmt === 'object') { kwargs = fmt; fmt = null; }
    let xs = x == null ? null : asArray(x);
    let ys = asArray(y);
    if (xs == null) xs = ys.map((_, i) => i);
    if (xs.length !== ys.length) {
      const n = Math.min(xs.length, ys.length);
      xs = xs.slice(0, n);
      ys = ys.slice(0, n);
    }
    const color = parseColor(
      kwargs.color || kwargs.c ||
      (typeof fmt === 'string' && fmt.match(/[bgrcmykw]/)?.[0]),
      COLORS[this.series.length % COLORS.length],
    );
    const label = kwargs.label ?? null;
    const linewidth = kwargs.linewidth ?? kwargs.lw ?? 1.5;
    this.series.push({ type: 'line', x: xs, y: ys, color, linewidth, label });
    if (label) this.legendLabels.push({ label, color });
    return this;
  }

  /** Scatter plot. scatter(x, y, { s, color, label }) */
  scatter(x, y, kwargs = {}) {
    const xs = asArray(x), ys = asArray(y);
    const n = Math.min(xs.length, ys.length);
    const color = parseColor(kwargs.color || kwargs.c, COLORS[this.series.length % COLORS.length]);
    const size = kwargs.s ?? kwargs.size ?? 12;
    this.series.push({
      type: 'scatter',
      x: xs.slice(0, n), y: ys.slice(0, n),
      color, size, label: kwargs.label ?? null,
    });
    if (kwargs.label) this.legendLabels.push({ label: kwargs.label, color });
    return this;
  }

  /**
   * Bar chart. bar(x, height, { width, color, label })
   * If only one array is given it is treated as heights with integer x.
   */
  bar(x, height, kwargs = {}) {
    let xs, hs;
    if (height == null || typeof height === 'object' && !Array.isArray(height) && !ArrayBuffer.isView(height) && !height?.data) {
      kwargs = typeof height === 'object' ? height : kwargs;
      hs = asArray(x);
      xs = hs.map((_, i) => i);
    } else {
      xs = asArray(x);
      hs = asArray(height);
    }
    const n = Math.min(xs.length, hs.length);
    const color = parseColor(kwargs.color || kwargs.c, COLORS[this.series.length % COLORS.length]);
    const width = kwargs.width ?? 0.8;
    this.series.push({
      type: 'bar',
      x: xs.slice(0, n), y: hs.slice(0, n),
      width, color, label: kwargs.label ?? null,
    });
    if (kwargs.label) this.legendLabels.push({ label: kwargs.label, color });
    return this;
  }

  /** Histogram. hist(data, { bins, color, label }) */
  hist(data, kwargs = {}) {
    const vals = asArray(data).filter(Number.isFinite);
    const bins = kwargs.bins ?? 10;
    let min = Math.min(...vals), max = Math.max(...vals);
    if (!(max > min)) { max = min + 1; }
    const width = (max - min) / bins;
    const counts = new Array(bins).fill(0);
    for (const v of vals) {
      let i = Math.floor((v - min) / width);
      if (i === bins) i = bins - 1;
      if (i >= 0 && i < bins) counts[i]++;
    }
    const centers = counts.map((_, i) => min + (i + 0.5) * width);
    const color = parseColor(kwargs.color || kwargs.c, COLORS[0]);
    this.series.push({
      type: 'bar',
      x: centers, y: counts,
      width: width * 0.9, color, label: kwargs.label ?? null,
    });
    return this;
  }

  /** Stem plot (discrete sequence with baselines). */
  stem(x, y, kwargs = {}) {
    if (y == null || typeof y === 'object' && !Array.isArray(y) && !ArrayBuffer.isView(y) && !y?.data) {
      kwargs = typeof y === 'object' ? y : kwargs;
      y = x;
      x = null;
    }
    let xs = x == null ? null : asArray(x);
    const ys = asArray(y);
    if (xs == null) xs = ys.map((_, i) => i);
    const n = Math.min(xs.length, ys.length);
    const color = parseColor(kwargs.color || kwargs.c, COLORS[this.series.length % COLORS.length]);
    this.series.push({
      type: 'stem',
      x: xs.slice(0, n), y: ys.slice(0, n),
      color, label: kwargs.label ?? null,
    });
    if (kwargs.label) this.legendLabels.push({ label: kwargs.label, color });
    return this;
  }

  /**
   * Error-bar plot. errorbar(x, y, yerr, { color, label })
   * yerr may be a scalar, array, or [lower, upper] pair of arrays.
   */
  errorbar(x, y, yerr, kwargs = {}) {
    if (typeof yerr === 'object' && !Array.isArray(yerr) && !ArrayBuffer.isView(yerr) && yerr != null && !yerr.data) {
      kwargs = yerr;
      yerr = kwargs.yerr ?? 0;
    }
    const xs = asArray(x), ys = asArray(y);
    const n = Math.min(xs.length, ys.length);
    let lo, hi;
    if (Array.isArray(yerr) && Array.isArray(yerr[0])) {
      lo = asArray(yerr[0]);
      hi = asArray(yerr[1]);
    } else {
      const e = asArray(yerr);
      lo = e.length === 1 ? ys.map(() => e[0]) : e;
      hi = lo;
    }
    const color = parseColor(kwargs.color || kwargs.c, COLORS[this.series.length % COLORS.length]);
    this.series.push({
      type: 'errorbar',
      x: xs.slice(0, n), y: ys.slice(0, n),
      yerrLo: lo.slice(0, n), yerrHi: hi.slice(0, n),
      color, label: kwargs.label ?? null,
    });
    if (kwargs.label) this.legendLabels.push({ label: kwargs.label, color });
    return this;
  }

  /**
   * imshow(image) — image is {data,width,height,channels}, 2D array, or RGBA flat.
   */
  imshow(img, kwargs = {}) {
    let width, height, rgba;
    if (img && img.data && img.width && img.height) {
      width = img.width;
      height = img.height;
      rgba = toRGBA(img);
    } else if (Array.isArray(img) && Array.isArray(img[0])) {
      height = img.length;
      width = img[0].length;
      rgba = new Uint8ClampedArray(width * height * 4);
      let lo = Infinity, hi = -Infinity;
      for (const row of img) for (const v of row) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      if (!(hi > lo)) { lo = 0; hi = 1; }
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const t = (img[y][x] - lo) / (hi - lo);
          const v = Math.max(0, Math.min(255, Math.round(t * 255)));
          const i = (y * width + x) * 4;
          rgba[i] = v; rgba[i + 1] = v; rgba[i + 2] = v; rgba[i + 3] = 255;
        }
      }
    } else if (img && img.data && ArrayBuffer.isView(img.data) && img.shape) {
      // ndarray-like HxW
      const [h, w] = img.shape;
      height = h; width = w;
      const data = asArray(img.data);
      rgba = new Uint8ClampedArray(width * height * 4);
      let lo = Infinity, hi = -Infinity;
      for (const v of data) { if (v < lo) lo = v; if (v > hi) hi = v; }
      if (!(hi > lo)) { lo = 0; hi = 1; }
      for (let i = 0; i < width * height; i++) {
        const v = Math.max(0, Math.min(255, Math.round(((data[i] - lo) / (hi - lo)) * 255)));
        rgba[i * 4] = v; rgba[i * 4 + 1] = v; rgba[i * 4 + 2] = v; rgba[i * 4 + 3] = 255;
      }
    } else {
      throw new TypeError('imshow expects vision image, 2D array, or ndarray-like {data, shape}');
    }
    this.images.push({ rgba, width, height, extent: kwargs.extent ?? null });
    return this;
  }

  set_title(t) { this.titleText = String(t ?? ''); return this; }
  set_xlabel(t) { this.xlabelText = String(t ?? ''); return this; }
  set_ylabel(t) { this.ylabelText = String(t ?? ''); return this; }
  set_xlim(a, b) {
    if (Array.isArray(a)) this._xlim = [a[0], a[1]];
    else this._xlim = [a, b];
    return this;
  }
  set_ylim(a, b) {
    if (Array.isArray(a)) this._ylim = [a[0], a[1]];
    else this._ylim = [a, b];
    return this;
  }
  grid(on = true) { this.gridOn = Boolean(on); return this; }
  legend(labels) {
    if (Array.isArray(labels)) {
      labels.forEach((label, i) => {
        if (this.series[i]) {
          this.series[i].label = label;
          this.legendLabels[i] = { label, color: this.series[i].color };
        }
      });
    }
    return this;
  }
}

/* ------------------------------------------------------------------ */
/*  Figure                                                             */
/* ------------------------------------------------------------------ */

class Figure {
  constructor(opts = {}) {
    this.number = ++_figCounter;
    this.width = opts.figsize ? Math.round(opts.figsize[0] * 80) : (opts.width ?? DEFAULT_W);
    this.height = opts.figsize ? Math.round(opts.figsize[1] * 80) : (opts.height ?? DEFAULT_H);
    this.dpi = opts.dpi ?? 100;
    this.axes = new Axes(this);
    this._closed = false;
    _figures.set(this.number, this);
    _current = this;
  }

  gca() { return this.axes; }

  /** Render to RGBA buffer. */
  render() {
    const w = this.width, h = this.height;
    const rgba = new Uint8ClampedArray(w * h * 4);
    // white background
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = 255; rgba[i * 4 + 1] = 255; rgba[i * 4 + 2] = 255; rgba[i * 4 + 3] = 255;
    }

    const ax = this.axes;
    const plotW = w - MARGIN.l - MARGIN.r;
    const plotH = h - MARGIN.t - MARGIN.b;

    // images first (imshow)
    for (const im of ax.images) {
      for (let y = 0; y < plotH; y++) {
        for (let x = 0; x < plotW; x++) {
          const sx = Math.min(im.width - 1, Math.floor((x / plotW) * im.width));
          const sy = Math.min(im.height - 1, Math.floor((y / plotH) * im.height));
          const si = (sy * im.width + sx) * 4;
          const di = ((MARGIN.t + y) * w + (MARGIN.l + x)) * 4;
          rgba[di] = im.rgba[si];
          rgba[di + 1] = im.rgba[si + 1];
          rgba[di + 2] = im.rgba[si + 2];
          rgba[di + 3] = 255;
        }
      }
    }

    // data bounds
    let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
    for (const s of ax.series) {
      for (const v of s.x) { if (v < xmin) xmin = v; if (v > xmax) xmax = v; }
      for (const v of s.y) { if (v < ymin) ymin = v; if (v > ymax) ymax = v; }
      if (s.type === 'errorbar') {
        for (let i = 0; i < s.y.length; i++) {
          const lo = s.y[i] - (s.yerrLo[i] ?? 0);
          const hi = s.y[i] + (s.yerrHi[i] ?? 0);
          if (lo < ymin) ymin = lo;
          if (hi > ymax) ymax = hi;
        }
      }
    }
    if (ax._xlim) { xmin = ax._xlim[0]; xmax = ax._xlim[1]; }
    if (ax._ylim) { ymin = ax._ylim[0]; ymax = ax._ylim[1]; }
    if (!(xmax > xmin)) { xmin = 0; xmax = 1; }
    if (!(ymax > ymin)) { ymin = 0; ymax = 1; }
    // pad
    const xpad = (xmax - xmin) * 0.02 || 0.5;
    const ypad = (ymax - ymin) * 0.05 || 0.5;
    if (!ax._xlim) { xmin -= xpad; xmax += xpad; }
    if (!ax._ylim) { ymin -= ypad; ymax += ypad; }

    const xToPx = x => MARGIN.l + ((x - xmin) / (xmax - xmin)) * plotW;
    const yToPx = y => MARGIN.t + plotH - ((y - ymin) / (ymax - ymin)) * plotH;

    const setPx = (px, py, r, g, b, a = 255) => {
      const xi = Math.round(px), yi = Math.round(py);
      if (xi < 0 || yi < 0 || xi >= w || yi >= h) return;
      const i = (yi * w + xi) * 4;
      rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = a;
    };

    // axes box
    const box = (x0, y0, x1, y1, rgb = [40, 40, 40]) => {
      for (let x = Math.round(x0); x <= Math.round(x1); x++) {
        setPx(x, y0, ...rgb);
        setPx(x, y1, ...rgb);
      }
      for (let y = Math.round(y0); y <= Math.round(y1); y++) {
        setPx(x0, y, ...rgb);
        setPx(x1, y, ...rgb);
      }
    };
    box(MARGIN.l, MARGIN.t, MARGIN.l + plotW, MARGIN.t + plotH);

    // grid
    if (ax.gridOn) {
      for (const tx of niceTicks(xmin, xmax)) {
        const px = xToPx(tx);
        for (let y = MARGIN.t; y < MARGIN.t + plotH; y++) setPx(px, y, 220, 220, 220);
      }
      for (const ty of niceTicks(ymin, ymax)) {
        const py = yToPx(ty);
        for (let x = MARGIN.l; x < MARGIN.l + plotW; x++) setPx(x, py, 220, 220, 220);
      }
    }

    // series
    for (const s of ax.series) {
      const [cr, cg, cb] = hexToRgb(s.color);
      if (s.type === 'line') {
        for (let i = 1; i < s.x.length; i++) {
          const x0 = xToPx(s.x[i - 1]), y0 = yToPx(s.y[i - 1]);
          const x1 = xToPx(s.x[i]), y1 = yToPx(s.y[i]);
          const steps = Math.max(1, Math.hypot(x1 - x0, y1 - y0) | 0);
          for (let t = 0; t <= steps; t++) {
            const u = t / steps;
            setPx(lerp(x0, x1, u), lerp(y0, y1, u), cr, cg, cb);
            if (s.linewidth > 1.2) {
              setPx(lerp(x0, x1, u) + 1, lerp(y0, y1, u), cr, cg, cb);
              setPx(lerp(x0, x1, u), lerp(y0, y1, u) + 1, cr, cg, cb);
            }
          }
        }
      } else if (s.type === 'scatter') {
        const r = Math.max(1, Math.sqrt(s.size) / 2);
        for (let i = 0; i < s.x.length; i++) {
          const cx = xToPx(s.x[i]), cy = yToPx(s.y[i]);
          for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
              if (dx * dx + dy * dy <= r * r) setPx(cx + dx, cy + dy, cr, cg, cb);
            }
          }
        }
      } else if (s.type === 'bar') {
        for (let i = 0; i < s.x.length; i++) {
          const cx = xToPx(s.x[i]);
          const half = (s.width / (xmax - xmin)) * plotW / 2;
          const top = yToPx(s.y[i]);
          const base = yToPx(Math.max(0, ymin));
          const y0 = Math.min(top, base), y1 = Math.max(top, base);
          for (let y = y0; y <= y1; y++) {
            for (let x = cx - half; x <= cx + half; x++) setPx(x, y, cr, cg, cb);
          }
        }
      } else if (s.type === 'stem') {
        const baseY = yToPx(Math.max(0, ymin));
        for (let i = 0; i < s.x.length; i++) {
          const cx = xToPx(s.x[i]), cy = yToPx(s.y[i]);
          // stem line
          const steps = Math.max(1, Math.abs(cy - baseY) | 0);
          for (let t = 0; t <= steps; t++) {
            setPx(cx, lerp(baseY, cy, t / steps), cr, cg, cb);
          }
          // head
          for (let dy = -3; dy <= 3; dy++) {
            for (let dx = -3; dx <= 3; dx++) {
              if (dx * dx + dy * dy <= 9) setPx(cx + dx, cy + dy, cr, cg, cb);
            }
          }
        }
      } else if (s.type === 'errorbar') {
        for (let i = 0; i < s.x.length; i++) {
          const cx = xToPx(s.x[i]), cy = yToPx(s.y[i]);
          const yLo = yToPx(s.y[i] - (s.yerrLo[i] ?? 0));
          const yHi = yToPx(s.y[i] + (s.yerrHi[i] ?? 0));
          // vertical error line
          const steps = Math.max(1, Math.abs(yHi - yLo) | 0);
          for (let t = 0; t <= steps; t++) {
            setPx(cx, lerp(yLo, yHi, t / steps), cr, cg, cb);
          }
          // caps
          for (let dx = -4; dx <= 4; dx++) {
            setPx(cx + dx, yLo, cr, cg, cb);
            setPx(cx + dx, yHi, cr, cg, cb);
          }
          // center marker
          for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
              if (dx * dx + dy * dy <= 4) setPx(cx + dx, cy + dy, cr, cg, cb);
            }
          }
        }
      }
    }

    // tick labels (numeric)
    const tickRgb = [50, 50, 50];
    for (const tx of niceTicks(xmin, xmax, 6)) {
      const px = xToPx(tx);
      // tick mark
      for (let dy = 0; dy < 5; dy++) setPx(px, MARGIN.t + plotH + dy, 40, 40, 40);
      const label = Number.isInteger(tx) ? String(tx) : tx.toPrecision(3).replace(/\.?0+$/, '');
      drawText(rgba, w, h, label, px - textWidth(label) / 2, MARGIN.t + plotH + 8, tickRgb, 1);
    }
    for (const ty of niceTicks(ymin, ymax, 6)) {
      const py = yToPx(ty);
      for (let dx = 0; dx < 5; dx++) setPx(MARGIN.l - dx, py, 40, 40, 40);
      const label = Number.isInteger(ty) ? String(ty) : ty.toPrecision(3).replace(/\.?0+$/, '');
      drawText(rgba, w, h, label, MARGIN.l - textWidth(label) - 6, py - 3, tickRgb, 1);
    }

    // title
    if (ax.titleText) {
      const tw = textWidth(ax.titleText, 1);
      drawText(rgba, w, h, ax.titleText, MARGIN.l + (plotW - tw) / 2, 12, [15, 15, 15], 1);
    }
    // xlabel
    if (ax.xlabelText) {
      const tw = textWidth(ax.xlabelText, 1);
      drawText(rgba, w, h, ax.xlabelText, MARGIN.l + (plotW - tw) / 2, h - 18, [30, 30, 30], 1);
    }
    // ylabel (horizontal for simplicity)
    if (ax.ylabelText) {
      drawText(rgba, w, h, ax.ylabelText, 4, MARGIN.t + 4, [30, 30, 30], 1);
    }

    // legend
    if (ax.legendLabels.length) {
      const lx = MARGIN.l + plotW - 120;
      const ly = MARGIN.t + 8;
      // background
      for (let y = ly; y < ly + ax.legendLabels.length * 14 + 6; y++) {
        for (let x = lx; x < lx + 110; x++) {
          setPx(x, y, 250, 250, 250, 230);
        }
      }
      box(lx, ly, lx + 110, ly + ax.legendLabels.length * 14 + 6, [180, 180, 180]);
      ax.legendLabels.forEach((entry, i) => {
        const [cr, cg, cb] = hexToRgb(entry.color);
        const yy = ly + 4 + i * 14;
        for (let dx = 0; dx < 14; dx++) {
          setPx(lx + 6 + dx, yy + 4, cr, cg, cb);
          setPx(lx + 6 + dx, yy + 5, cr, cg, cb);
        }
        drawText(rgba, w, h, entry.label, lx + 24, yy, [30, 30, 30], 1);
      });
    }

    return { rgba, width: w, height: h };
  }

  /** PNG ArrayBuffer (backend-friendly). */
  toPNG() {
    const { rgba, width, height } = this.render();
    return encodePNG(rgba, width, height);
  }

  /**
   * savefig(pathOrOpts) — returns { png, filename, format }.
   * In the browser, a string filename triggers an automatic download.
   * On Node the caller should use writePNG / writePNGSync from @pymath/vision/io.
   */
  savefig(fname, opts = {}) {
    const png = this.toPNG();
    const filename = typeof fname === 'string' ? fname : (opts.filename ?? 'figure.png');
    const result = { png, filename, format: opts.format ?? 'png' };

    if (typeof fname === 'string' && typeof globalThis.document !== 'undefined') {
      try { downloadPNG(png, filename); } catch { /* ignore */ }
    }
    return result;
  }

  show() {
    const { rgba, width, height } = this.render();
    const surface = createCanvas(width, height);
    if (surface?.ctx) {
      try { putRGBA(surface.ctx, rgba, width, height); } catch { /* */ }
    }
    return {
      rgba,
      png: encodePNG(rgba, width, height),
      canvas: surface?.canvas ?? null,
      backend: isCanvasAvailable() ? 'canvas' : 'buffer',
      figure: this.number,
    };
  }

  close() {
    this._closed = true;
    _figures.delete(this.number);
    if (_current === this) _current = null;
  }
}

/* ------------------------------------------------------------------ */
/*  Module-level pyplot API                                            */
/* ------------------------------------------------------------------ */

export function figure(num, opts = {}) {
  if (typeof num === 'object') { opts = num; num = null; }
  if (num != null && _figures.has(num)) {
    _current = _figures.get(num);
    return _current;
  }
  return new Figure(opts);
}

function gcf() {
  if (!_current || _current._closed) return figure();
  return _current;
}
function gca() { return gcf().gca(); }

export function plot(...args) { return gca().plot(...args); }
export function scatter(...args) { return gca().scatter(...args); }
export function bar(...args) { return gca().bar(...args); }
export function hist(...args) { return gca().hist(...args); }
export function stem(...args) { return gca().stem(...args); }
export function errorbar(...args) { return gca().errorbar(...args); }
export function imshow(...args) { return gca().imshow(...args); }
export function title(t) { return gca().set_title(t); }
export function xlabel(t) { return gca().set_xlabel(t); }
export function ylabel(t) { return gca().set_ylabel(t); }
export function xlim(...a) { return gca().set_xlim(...a); }
export function ylim(...a) { return gca().set_ylim(...a); }
export function grid(on) { return gca().grid(on); }
export function legend(...a) { return gca().legend(...a); }
export function savefig(...a) { return gcf().savefig(...a); }
export function show() { return gcf().show(); }
export function close(num) {
  if (num == null) { gcf().close(); return; }
  const f = _figures.get(num);
  if (f) f.close();
}

export function clf() {
  const f = gcf();
  f.axes = new Axes(f);
}

export const style = {
  use(name) {
    // reserved for future themes
    return name;
  },
};

/** Re-export IO helpers so callers can do `import { plt, writePNG } from '@pymath/vision/pyplot'`. */
export { writePNG, writePNGSync, downloadPNG, toObjectURL, toNodeBuffer };

export const plt = Object.freeze({
  figure,
  plot,
  scatter,
  bar,
  hist,
  stem,
  errorbar,
  imshow,
  title,
  xlabel,
  ylabel,
  xlim,
  ylim,
  grid,
  legend,
  savefig,
  show,
  close,
  clf,
  style,
  Figure,
  Axes,
  asArray,
  writePNG,
  writePNGSync,
  downloadPNG,
  toObjectURL,
  toNodeBuffer,
});

export default plt;
