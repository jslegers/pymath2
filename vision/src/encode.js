/**
 * Minimal pure-JS PNG encoder (RGBA8). Works in Node and browsers — no native deps.
 * Produces a valid PNG ArrayBuffer for download or fs.writeFile.
 */

function crcTable() {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c;
  }
  return table;
}
const CRC_TABLE = crcTable();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(buf) {
  let a = 1, b = 0;
  for (let i = 0; i < buf.length; i++) {
    a = (a + buf[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

/** Store-only DEFLATE block (no compression) — simple and portable. */
function deflateStore(data) {
  const blocks = [];
  let offset = 0;
  const max = 65535;
  while (offset < data.length) {
    const len = Math.min(max, data.length - offset);
    const isLast = offset + len >= data.length;
    const header = new Uint8Array(5);
    header[0] = isLast ? 1 : 0;
    header[1] = len & 0xff;
    header[2] = (len >>> 8) & 0xff;
    header[3] = (~len) & 0xff;
    header[4] = ((~len) >>> 8) & 0xff;
    blocks.push(header, data.subarray(offset, offset + len));
    offset += len;
  }
  const total = blocks.reduce((s, b) => s + b.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const b of blocks) { out.set(b, o); o += b.length; }
  return out;
}

function chunk(type, data) {
  const typeBytes = new TextEncoder().encode(type);
  const len = data.length;
  const out = new Uint8Array(4 + 4 + len + 4);
  const view = new DataView(out.buffer);
  view.setUint32(0, len);
  out.set(typeBytes, 4);
  out.set(data, 8);
  const crcBuf = new Uint8Array(4 + len);
  crcBuf.set(typeBytes, 0);
  crcBuf.set(data, 4);
  view.setUint32(8 + len, crc32(crcBuf));
  return out;
}

/**
 * Encode RGBA uint8 pixel buffer to PNG ArrayBuffer.
 * @param {Uint8ClampedArray|Uint8Array} rgba length width*height*4
 * @param {number} width
 * @param {number} height
 */
export function encodePNG(rgba, width, height) {
  if (rgba.length < width * height * 4) throw new RangeError('RGBA buffer too small');
  // Filter type 0 per scanline
  const raw = new Uint8Array((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), rowStart + 1);
  }
  const zlib = new Uint8Array(2 + deflateStore(raw).length + 4);
  zlib[0] = 0x78; zlib[1] = 0x01; // DEFLATE, no dict, fastest
  const deflated = deflateStore(raw);
  zlib.set(deflated, 2);
  const view = new DataView(zlib.buffer);
  view.setUint32(2 + deflated.length, adler32(raw));

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width);
  ihdrView.setUint32(4, height);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const parts = [signature, chunk('IHDR', ihdr), chunk('IDAT', zlib), chunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((s, p) => s + p.length, 0);
  const png = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { png.set(p, o); o += p.length; }
  return png.buffer;
}

/** Encode RGB float [0,1] field (length w*h or w*h*3) to PNG. */
export function encodeFloatRGB(field, width, height, { channels = 1, grayscale = true } = {}) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  if (channels === 1 || grayscale) {
    for (let i = 0; i < width * height; i++) {
      const v = Math.max(0, Math.min(255, Math.round((field[i] ?? 0) * 255)));
      rgba[i * 4] = v;
      rgba[i * 4 + 1] = v;
      rgba[i * 4 + 2] = v;
      rgba[i * 4 + 3] = 255;
    }
  } else {
    for (let i = 0; i < width * height; i++) {
      rgba[i * 4] = Math.max(0, Math.min(255, Math.round((field[i * 3] ?? 0) * 255)));
      rgba[i * 4 + 1] = Math.max(0, Math.min(255, Math.round((field[i * 3 + 1] ?? 0) * 255)));
      rgba[i * 4 + 2] = Math.max(0, Math.min(255, Math.round((field[i * 3 + 2] ?? 0) * 255)));
      rgba[i * 4 + 3] = 255;
    }
  }
  return encodePNG(rgba, width, height);
}
