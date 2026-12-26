/**
 * Decompression for the codecs supported by hyparquet-compressors:
 * Snappy, Gzip, Brotli, Zstandard, LZ4 (Hadoop-framed or raw) and LZ4_RAW.
 * Pure JavaScript with no dependencies. There are no compressors here.
 */
import { brotliDecompress, decompressBrotli } from './compression/hy/brotli.js';
import { gunzip } from './compression/hy/gzip.js';
import { decompressLz4, decompressLz4Raw } from './compression/hy/lz4.js';
import { decompress as decompressZstd } from './compression/hy/zstd.js';
import { snappyUncompress } from './parquet/hy/snappy.js';

/** Use node:zlib for gzip streams when present (faster, verifies checksums). */
function inflate(input) {
  const zlib = globalThis.process?.getBuiltinModule?.('node:zlib');
  if (zlib && detectCompression(input) === 'GZIP') {
    const out = zlib.gunzipSync(input);
    return new Uint8Array(out.buffer, out.byteOffset, out.byteLength);
  }
  return gunzip(input);
}

function snappy(input, outputLength) {
  const output = new Uint8Array(outputLength);
  snappyUncompress(input, output);
  return output;
}

/** Parquet codec name to `(input, outputLength) => Uint8Array`. */
export const compressors = Object.freeze({
  SNAPPY: snappy,
  GZIP: inflate,
  BROTLI: decompressBrotli,
  ZSTD: (input) => decompressZstd(input),
  LZ4: decompressLz4,
  LZ4_RAW: decompressLz4Raw,
});

const ALIASES = { GZ: 'GZIP', BR: 'BROTLI', ZST: 'ZSTD', ZSTANDARD: 'ZSTD' };

/** Identify Gzip or Zstandard by magic bytes. The other codecs have none. */
export function detectCompression(input) {
  if (input[0] === 0x1f && input[1] === 0x8b && input[2] === 8) return 'GZIP';
  if (input[0] === 0x28 && input[1] === 0xb5 && input[2] === 0x2f && input[3] === 0xfd) return 'ZSTD';
  return null;
}

/** Snappy blocks start with the uncompressed length as a varint. */
function snappyLength(input) {
  let length = 0;
  for (let i = 0; i < 5 && i < input.length; i++) {
    length += (input[i] & 0x7f) * 2 ** (7 * i);
    if (input[i] < 128) return length;
  }
  throw new Error('invalid snappy length header');
}

/**
 * Decompress bytes.
 *
 * @param {Uint8Array|ArrayBuffer} data compressed bytes
 * @param {string} [codec] codec name (any case), or "auto" to detect Gzip/Zstandard
 *   and return other input unchanged
 * @param {{ outputLength?: number }} [options] exact uncompressed size; required for LZ4 and LZ4_RAW
 * @returns {Uint8Array}
 */
export function decompress(data, codec = 'auto', { outputLength } = {}) {
  const input = data instanceof ArrayBuffer ? new Uint8Array(data) : data;
  if (!(input instanceof Uint8Array)) throw new TypeError('decompress expects a Uint8Array or ArrayBuffer');
  let name = String(codec).toUpperCase();
  name = ALIASES[name] ?? name;
  if (name === 'AUTO') name = detectCompression(input) ?? 'UNCOMPRESSED';
  if (name === 'UNCOMPRESSED') return input;
  if (!Object.hasOwn(compressors, name)) throw new RangeError(`unsupported compression codec: ${codec}`);
  const sized = outputLength !== undefined;
  if (!sized && (name === 'LZ4' || name === 'LZ4_RAW')) {
    throw new TypeError(`${name} does not record its size: pass outputLength`);
  }
  if (!input.length) throw new Error(`empty ${name} input`);
  let output;
  if (name === 'SNAPPY') output = snappy(input, sized ? outputLength : snappyLength(input));
  // Brotli does not record its output size either, but its decoder can grow the buffer
  else if (name === 'BROTLI' && !sized) output = brotliDecompress(input, input.length * 4);
  else output = compressors[name](input, outputLength);
  if (sized && output.length !== outputLength) {
    throw new Error(`decompressed ${output.length} bytes, expected ${outputLength}`);
  }
  return output;
}
