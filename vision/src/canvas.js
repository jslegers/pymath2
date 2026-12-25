/**
 * Browser Canvas helpers. Safe no-ops / clear errors on the backend.
 */

export function isCanvasAvailable() {
  return typeof globalThis.OffscreenCanvas === 'function'
    || (typeof globalThis.document !== 'undefined' && typeof globalThis.document.createElement === 'function');
}

/**
 * Create an OffscreenCanvas or HTMLCanvasElement when available.
 * @returns {{ canvas: any, ctx: CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D } | null}
 */
export function createCanvas(width, height) {
  if (typeof globalThis.OffscreenCanvas === 'function') {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    return { canvas, ctx };
  }
  if (typeof globalThis.document !== 'undefined') {
    const canvas = globalThis.document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    return { canvas, ctx };
  }
  return null;
}

/** Put RGBA uint8 into a canvas ImageData (browser only). */
export function putRGBA(ctx, rgba, width, height) {
  if (!ctx || typeof ImageData === 'undefined') {
    throw new Error('putRGBA requires a browser CanvasRenderingContext2D');
  }
  const img = new ImageData(new Uint8ClampedArray(rgba), width, height);
  ctx.putImageData(img, 0, 0);
  return img;
}
