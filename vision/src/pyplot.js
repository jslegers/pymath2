/**
 * Matplotlib-compatible pyplot-style API on top of @pymath/vision.
 *
 * Works on backend (returns PNG / RGBA) and frontend (Canvas when available).
 * Subset: figure, plot, scatter, hist, imshow, title, xlabel, ylabel, legend,
 * savefig, show, close, style. Not a full matplotlib port.
 */
import { encodePNG } from './encode.js';
import { createCanvas, putRGBA, isCanvasAvailable } from './canvas.js';
import { toRGBA } from './generate.js';

const DEFAULT_W = 640;
const DEFAULT_H = 480;
const MARGIN = { l: 56, r: 20, t: 40, b: 48 };

let _figCounter = 0;
const _figures = new Map();
let _current = null;

function asArray(x) {
  if (x == null) return [];
  if (x instanceof Float64Array || x instanceof Float32Array) return Array.from(x);
  if (ArrayBuffer.isView(x)) return Array.from(x);
  if (typeof x === 'number') return [x];
  if (x.data) return asArray(x.data);
  return Array.from(x);
}

function niceTicks(min, max, count = 5) {
  if (!(max > min)) return [min];
  const span = max - min;
  const step = Math.pow(10, Math.floor(Math.log10(span / count)));
  const err = (count * step) / span;
  let s = step;
  if (err <= 0.15) s = step / 10;
  else if (err <= 0.35) s = step / 5;
  else if (err <= 0.75) s = step / 2;
  const start = Math.ceil(min / s) * s;
  const ticks = [];
  for (let v = start; v <= max + s * 0.5; v += s) ticks.push(v);
  return ticks;
}

function lerp(a, b, t) { return a + (b - a) * t; }

const COLORS = [
  '#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd',
  '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf',
];

function parseColor(c, fallback = '#1f77b4') {
  if (!c) return fallback;
  if (c.startsWith('#') && (c.length === 7 || c.length === 4)) return c;
  const named = { b: '#1f77b4', g: '#2ca02c', r: '#d62728', c: '#17becf', m: '#e377c2', y: '#bcbd22', k: '#000000', w: '#ffffff' };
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

  plot(x, y, fmt, kwargs = {}) {
    if (y == null || typeof y === 'string' || (typeof y === 'object' && !Array.isArray(y) && !(y instanceof Float64Array) && !y.data && !ArrayBuffer.isView(y))) {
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
    const color = parseColor(kwargs.color || kwargs.c || (typeof fmt === 'string' && fmt.match(/[bgrcmykw]/)?.[0]), COLORS[this.series.length % COLORS.length]);
    const label = kwargs.label ?? null;
    const linewidth = kwargs.linewidth ?? kwargs.lw ?? 1.5;
    this.series.push({ type: 'line', x: xs, y: ys, color, linewidth, label });
    if (label) this.legendLabels.push({ label, color });
    return this;
  }

  scatter(x, y, kwargs = {}) {
    const xs = asArray(x), ys = asArray(y);
    const n = Math.min(xs.length, ys.length);
    const color = parseColor(kwargs.color || kwargs.c, COLORS[this.series.length % COLORS.length]);
    const size = kwargs.s ?? kwargs.size ?? 12;
    this.series.push({ type: 'scatter', x: xs.slice(0, n), y: ys.slice(0, n), color, size, label: kwargs.label ?? null });
    if (kwargs.label) this.legendLabels.push({ label: kwargs.label, color });
    return this;
  }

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
    this.series.push({ type: 'bar', x: centers, y: counts, width: width * 0.9, color, label: kwargs.label ?? null });
    return this;
  }

  /** imshow(image) — image is {data,width,height,channels} or 2D array or RGBA flat. */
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
      for (const row of img) for (const v of row) { if (v < lo) lo = v; if (v > hi) hi = v; }
      if (!(hi > lo)) { lo = 0; hi = 1; }
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const t = (img[y][x] - lo) / (hi - lo);
          const v = Math.max(0, Math.min(255, Math.round(t * 255)));
          const i = (y * width + x) * 4;
          rgba[i] = v; rgba[i + 1] = v; rgba[i + 2] = v; rgba[i + 3] = 255;
        }
      }
    } else {
      throw new TypeError('imshow expects vision image or 2D array');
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
            // thickness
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
          const base = yToPx(0);
          const y0 = Math.min(top, base), y1 = Math.max(top, base);
          for (let y = y0; y <= y1; y++) {
            for (let x = cx - half; x <= cx + half; x++) setPx(x, y, cr, cg, cb);
          }
        }
      }
    }

    // title / labels — simple 5x7 bitmap font would be large; stamp contrast bar as placeholder text via pixel pattern
    // Minimal: dark pixels along top for title presence
    if (ax.titleText) {
      for (let x = MARGIN.l; x < MARGIN.l + Math.min(plotW, ax.titleText.length * 8); x++) {
        setPx(x, 16, 20, 20, 20);
        setPx(x, 17, 20, 20, 20);
      }
    }

    return { rgba, width: w, height: h };
  }

  /** PNG ArrayBuffer (backend-friendly). */
  toPNG() {
    const { rgba, width, height } = this.render();
    return encodePNG(rgba, width, height);
  }

  /** savefig(pathOrOpts) — in pure JS returns PNG buffer; path is recorded for callers. */
  savefig(fname, opts = {}) {
    const png = this.toPNG();
    const result = { png, filename: typeof fname === 'string' ? fname : 'figure.png', format: opts.format ?? 'png' };
    // Browser: optional download if document exists
    if (typeof fname === 'string' && typeof globalThis.document !== 'undefined') {
      try {
        const a = globalThis.document.createElement('a');
        a.href = URL.createObjectURL(new Blob([png], { type: 'image/png' }));
        a.download = fname;
        a.click();
      } catch { /* ignore */ }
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
export function hist(...args) { return gca().hist(...args); }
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

export const plt = Object.freeze({
  figure,
  plot,
  scatter,
  hist,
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
});

export default plt;
