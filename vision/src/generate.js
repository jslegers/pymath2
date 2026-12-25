/**
 * Image generation utilities — pure numeric + optional Canvas.
 * Frontend: draw to canvas / download PNG.
 * Backend: return RGBA buffers or PNG ArrayBuffers for fs.writeFile.
 */
import { noiseField, fbm2D, mulberry32 } from './noise.js';
import { encodePNG, encodeFloatRGB } from './encode.js';
import { createCanvas, putRGBA, isCanvasAvailable } from './canvas.js';

/** Linear gradient RGB image as Float64Array length w*h*3 in [0,1]. */
export function gradient(width, height, { from = [0.1, 0.2, 0.6], to = [0.9, 0.5, 0.2], axis = 'y' } = {}) {
  const out = new Float64Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = axis === 'x' ? x / (width - 1 || 1) : y / (height - 1 || 1);
      const i = (y * width + x) * 3;
      out[i] = from[0] + (to[0] - from[0]) * t;
      out[i + 1] = from[1] + (to[1] - from[1]) * t;
      out[i + 2] = from[2] + (to[2] - from[2]) * t;
    }
  }
  return { data: out, width, height, channels: 3 };
}

/** Checkerboard pattern. */
export function checkerboard(width, height, { cell = 16, a = [0, 0, 0], b = [1, 1, 1] } = {}) {
  const out = new Float64Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const on = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0;
      const c = on ? a : b;
      const i = (y * width + x) * 3;
      out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2];
    }
  }
  return { data: out, width, height, channels: 3 };
}

/** Fractal noise grayscale field. */
export function plasma(width, height, opts = {}) {
  const field = noiseField(width, height, opts);
  return { data: field, width, height, channels: 1 };
}

/**
 * Simple procedural "latent diffusion-ish" sample:
 * multi-octave noise coloured by a palette — educational, not a trained model.
 */
export function proceduralSample(width, height, { seed = 42, scale = 0.03, palette } = {}) {
  const rand = mulberry32(seed);
  const pal = palette ?? [
    [0.05, 0.05, 0.15],
    [0.2, 0.3, 0.8],
    [0.9, 0.4, 0.2],
    [1.0, 0.95, 0.8],
  ];
  const out = new Float64Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const n = fbm2D(x * scale, y * scale, { seed, octaves: 5 });
      const n2 = fbm2D(x * scale * 2 + 100, y * scale * 2, { seed: seed + 7, octaves: 3 });
      const t = Math.min(0.999, Math.max(0, n * 0.7 + n2 * 0.3));
      const idx = t * (pal.length - 1);
      const i0 = Math.floor(idx), i1 = Math.min(pal.length - 1, i0 + 1);
      const f = idx - i0;
      const i = (y * width + x) * 3;
      out[i] = pal[i0][0] + (pal[i1][0] - pal[i0][0]) * f;
      out[i + 1] = pal[i0][1] + (pal[i1][1] - pal[i0][1]) * f;
      out[i + 2] = pal[i0][2] + (pal[i1][2] - pal[i0][2]) * f;
      // slight grain
      const g = (rand() - 0.5) * 0.03;
      out[i] = Math.min(1, Math.max(0, out[i] + g));
      out[i + 1] = Math.min(1, Math.max(0, out[i + 1] + g));
      out[i + 2] = Math.min(1, Math.max(0, out[i + 2] + g));
    }
  }
  return { data: out, width, height, channels: 3 };
}

/** Convert float image {data,width,height,channels} → RGBA uint8. */
export function toRGBA(img) {
  const { data, width, height, channels } = img;
  const rgba = new Uint8ClampedArray(width * height * 4);
  if (channels === 1) {
    for (let i = 0; i < width * height; i++) {
      const v = Math.max(0, Math.min(255, Math.round(data[i] * 255)));
      rgba[i * 4] = v; rgba[i * 4 + 1] = v; rgba[i * 4 + 2] = v; rgba[i * 4 + 3] = 255;
    }
  } else {
    for (let i = 0; i < width * height; i++) {
      rgba[i * 4] = Math.max(0, Math.min(255, Math.round(data[i * 3] * 255)));
      rgba[i * 4 + 1] = Math.max(0, Math.min(255, Math.round(data[i * 3 + 1] * 255)));
      rgba[i * 4 + 2] = Math.max(0, Math.min(255, Math.round(data[i * 3 + 2] * 255)));
      rgba[i * 4 + 3] = 255;
    }
  }
  return rgba;
}

/** PNG ArrayBuffer from a generated image. */
export function toPNG(img) {
  return encodePNG(toRGBA(img), img.width, img.height);
}

/**
 * Render to canvas when available (frontend); otherwise returns { rgba, png }.
 */
export function render(img) {
  const rgba = toRGBA(img);
  const png = encodePNG(rgba, img.width, img.height);
  const surface = createCanvas(img.width, img.height);
  if (surface?.ctx) {
    try { putRGBA(surface.ctx, rgba, img.width, img.height); } catch { /* */ }
  }
  return { rgba, png, canvas: surface?.canvas ?? null, backend: isCanvasAvailable() ? 'canvas' : 'buffer' };
}
