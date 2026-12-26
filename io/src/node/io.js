/**
 * Node.js filesystem file I/O helpers modeled on Python's open(), json.load/dump,
 * numpy.load/save, and pandas.read_csv/to_csv.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { asarray, encodeNPY, decodeNPY } from "@pymath/numpy/ndarray";
import { DataFrame, readCSV } from "@pymath/pandas/dataframe";
import {
  encodeArrayJSON,
  decodeArrayJSON,
  encodeDataFrameJSON,
  decodeDataFrameJSON,
} from "../serialization.js";
import { decompress, detectCompression } from "../compression.js";

async function ensureParent(filePath) {
  await mkdir(dirname(filePath), { recursive: true });
}

/** Gzip and Zstandard files are detected and decompressed; name other codecs in `compression`. */
export async function readTextFile(filePath, { encoding = "utf-8", compression = "auto", outputLength } = {}) {
  const bytes = await readBytesFile(filePath, { compression, outputLength });
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString(encoding);
}

export async function writeTextFile(filePath, text, { encoding = "utf-8" } = {}) {
  await ensureParent(filePath);
  await writeFile(filePath, String(text), { encoding });
}

/** Bytes are returned as stored unless `compression` is "auto" or a codec name. */
export async function readBytesFile(filePath, { compression = null, outputLength } = {}) {
  const buf = await readFile(filePath);
  const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  return compression === null ? bytes : decompress(bytes, compression, { outputLength });
}

export async function writeBytesFile(filePath, bytes) {
  await ensureParent(filePath);
  await writeFile(filePath, bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
}

export async function loadJSONFile(filePath, options) {
  return JSON.parse(await readTextFile(filePath, options));
}

export async function saveJSONFile(filePath, value, { space = 2 } = {}) {
  await writeTextFile(filePath, JSON.stringify(value, null, space));
}

export async function loadNPYFile(filePath, { compression = "auto", outputLength } = {}) {
  return decodeNPY(await readBytesFile(filePath, { compression, outputLength }));
}

export async function saveNPYFile(filePath, arr) {
  await writeBytesFile(filePath, encodeNPY(asarray(arr)));
}

export async function loadCSVFile(filePath, { compression, outputLength, ...options } = {}) {
  return readCSV(await readTextFile(filePath, { compression, outputLength }), options);
}

export async function saveCSVFile(filePath, df, options = {}) {
  if (!(df instanceof DataFrame)) df = new DataFrame(df);
  await writeTextFile(filePath, df.toCSV(options));
}

export async function loadArrayJSONFile(filePath, options) {
  return decodeArrayJSON(await readTextFile(filePath, options));
}

export async function saveArrayJSONFile(filePath, arr) {
  await writeTextFile(filePath, encodeArrayJSON(arr));
}

export async function loadDataFrameJSONFile(filePath, options) {
  return decodeDataFrameJSON(await readTextFile(filePath, options));
}

export async function saveDataFrameJSONFile(filePath, df, options = {}) {
  await writeTextFile(filePath, encodeDataFrameJSON(df, options));
}
