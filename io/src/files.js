/**
 * Cross-platform file I/O utilities modeled on Python's built-in open(),
 * json.load/dump, numpy.save/load, and pandas.read_csv/to_csv.
 *
 * Browser-safe: uses Blob/URL downloads, File/Blob readers, and in-memory
 * virtual buffers with no static `node:` imports. For filesystem paths in
 * Node.js, use `pymath/node` (`src/node/io.js`).
 */
import { asarray, encodeNPY, decodeNPY } from "@pymath/numpy/ndarray";
import { DataFrame, readCSV } from "@pymath/pandas/dataframe";
import {
  encodeArrayJSON,
  decodeArrayJSON,
  encodeDataFrameJSON,
  decodeDataFrameJSON, decodeNPZ, encodeNPZ } from "./serialization.js";
import { compress, decompress, detectCompression } from "./compression.js";

/**
 * Read text from a File/Blob, string, or ArrayBuffer/TypedArray.
 * Gzip and Zstandard input is detected and decompressed; name other codecs in `compression`.
 */
export async function readText(source, { encoding = "utf-8", compression = "auto", outputLength } = {}) {
  if (typeof source === "string") return source;
  if (source && typeof source.text === "function") {
    // Peek at the magic bytes so that uncompressed Blobs are still read with text()
    if (typeof source.arrayBuffer !== "function") return source.text();
    if (compression === "auto" && !detectCompression(await readBytes(source.slice(0, 4)))) return source.text();
    if (compression === null) return source.text();
  } else if (!(source instanceof ArrayBuffer) && !ArrayBuffer.isView(source)) {
    throw new TypeError("readText expects a string, File/Blob, ArrayBuffer, or TypedArray");
  }
  const bytes = await readBytes(source, { compression, outputLength });
  return new TextDecoder(encoding).decode(bytes);
}

/**
 * Read bytes (Uint8Array) from a File/Blob, ArrayBuffer, or TypedArray.
 * Bytes are returned as stored unless `compression` is "auto" or a codec name.
 */
export async function readBytes(source, { compression = null, outputLength } = {}) {
  let bytes;
  if (source instanceof Uint8Array) bytes = source;
  else if (ArrayBuffer.isView(source)) bytes = new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
  else if (source instanceof ArrayBuffer) bytes = new Uint8Array(source);
  else if (source && typeof source.arrayBuffer === "function") bytes = new Uint8Array(await source.arrayBuffer());
  else throw new TypeError("readBytes expects a File/Blob, ArrayBuffer, or TypedArray");
  return compression === null ? bytes : decompress(bytes, compression, { outputLength });
}

/** Trigger a browser download for a Blob/text/Uint8Array (no-op return outside DOM). */
export function downloadBlob(data, filename, { mimeType = "application/octet-stream" } = {}) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType });
  if (typeof document === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) {
    return blob;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return blob;
}

/** Hand text or bytes to the caller (and optionally download), compressing when asked. */
function emit(data, filename, mimeType, { compression = null, ...options } = {}) {
  if (compression !== null) {
    data = compress(typeof data === "string" ? new TextEncoder().encode(data) : data, compression, options);
    mimeType = "application/octet-stream";
  }
  if (filename) downloadBlob(data, filename, { mimeType });
  return data;
}

/** Python json.load()-style reader for plain JSON, pymath arrays, or DataFrames. */
export async function loadJSON(source, options) {
  const text = await readText(source, options);
  return JSON.parse(text);
}

/**
 * Python json.dump()-style serializer (returns string; optionally triggers browser download).
 * Like the other savers, it returns compressed bytes when `compression` is "gzip", "zlib" or "deflate".
 */
export function dumpJSON(value, { space = 2, filename = null, ...compressing } = {}) {
  return emit(JSON.stringify(value, null, space), filename, "application/json", compressing);
}

/** Python numpy.load()-style reader for .npy byte buffers or File/Blob objects. */
export async function loadNPY(source, { compression = "auto", outputLength } = {}) {
  const bytes = await readBytes(source, { compression, outputLength });
  return decodeNPY(bytes);
}

/** Python numpy.save()-style encoder for .npy v1 byte buffers. */
export function saveNPY(arr, { filename = null, ...compressing } = {}) {
  return emit(encodeNPY(asarray(arr)), filename, "application/octet-stream", compressing);
}

/** Python np.load() for .npz: every array in the archive, keyed by name. */
export async function loadNPZ(source, { compression = "auto", outputLength } = {}) {
  return decodeNPZ(await readBytes(source, { compression, outputLength }));
}

/** Python np.savez(); pass `compressed: true` for np.savez_compressed(). */
export function saveNPZ(arrays, { filename = null, compressed, level, ...compressing } = {}) {
  return emit(encodeNPZ(arrays, { compressed, level }), filename, "application/zip", compressing);
}

/** Python pandas.read_csv()-style reader from string, File/Blob, or bytes. */
export async function loadCSV(source, { compression, outputLength, ...options } = {}) {
  const text = await readText(source, { compression, outputLength });
  return readCSV(text, options);
}

/** Python DataFrame.to_csv()-style serializer. */
export function saveCSV(df, { filename = null, compression, level, ...options } = {}) {
  if (!(df instanceof DataFrame)) df = new DataFrame(df);
  return emit(df.toCSV(options), filename, "text/csv", { compression, level });
}

export async function loadArrayJSON(source, options) {
  return decodeArrayJSON(await readText(source, options));
}

export function saveArrayJSON(arr, { filename = null, ...compressing } = {}) {
  return emit(encodeArrayJSON(arr), filename, "application/json", compressing);
}

export async function loadDataFrameJSON(source, options) {
  return decodeDataFrameJSON(await readText(source, options));
}

export function saveDataFrameJSON(df, { filename = null, orient = "records", ...compressing } = {}) {
  return emit(encodeDataFrameJSON(df, { orient }), filename, "application/json", compressing);
}

export const files = Object.freeze({
  readText,
  readBytes,
  downloadBlob,
  loadJSON,
  dumpJSON,
  loadNPY,
  saveNPY,
  loadNPZ,
  saveNPZ,
  loadCSV,
  saveCSV,
  loadArrayJSON,
  saveArrayJSON,
  loadDataFrameJSON,
  saveDataFrameJSON,
});

export default files;
