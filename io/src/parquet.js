/**
 * Parquet bridge for @pymath/io.
 *
 * - Optional external adapters via registerParquetAdapter()
 * - Built-in engine internalized from hyparquet (MIT, zero deps)
 *   https://github.com/hyparam/hyparquet
 *
 * Prefer the built-in reader for browsers and HTTP range requests;
 * parquetjs-lite remains available for Node write paths when installed.
 */

let parquetAdapter = null;

export function registerParquetAdapter(adapter) {
  if (!adapter || typeof adapter.readBatches !== 'function' || typeof adapter.writeBatches !== 'function') {
    throw new TypeError('Parquet adapter must implement readBatches(source, options) and writeBatches(batches, options)');
  }
  parquetAdapter = adapter;
  return true;
}

export function clearParquetAdapter() {
  parquetAdapter = null;
}

function requireAdapter() {
  if (!parquetAdapter) {
    throw new Error(
      'Parquet support requires a registered engine adapter. ' +
      'Call registerParquetAdapter(await createInternalParquetAdapter()) or createParquetJsAdapter().',
    );
  }
  return parquetAdapter;
}

/** Coerce Buffer | Uint8Array | ArrayBuffer | AsyncBuffer into hyparquet AsyncBuffer. */
export function asyncBufferFromBytes(source) {
  if (source && typeof source.slice === 'function' && typeof source.byteLength === 'number' && !ArrayBuffer.isView(source) && !(source instanceof ArrayBuffer)) {
    return source; // already AsyncBuffer-like
  }
  let u8;
  if (typeof Buffer !== 'undefined' && Buffer.isBuffer?.(source)) {
    u8 = source;
  } else if (source instanceof ArrayBuffer) {
    u8 = new Uint8Array(source);
  } else if (ArrayBuffer.isView(source)) {
    u8 = new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
  } else {
    throw new TypeError('Parquet source must be Buffer, Uint8Array, ArrayBuffer, or AsyncBuffer');
  }
  const copy = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
  return {
    byteLength: copy.byteLength,
    slice(start, end) {
      return Promise.resolve(copy.slice(start, end ?? copy.byteLength));
    },
  };
}

/**
 * Built-in Parquet adapter powered by internalized hyparquet.
 * Supports readBatches + scanBatches (column/row projection). Write throws
 * unless a write implementation is provided later.
 */
async function loadDataFrame() {
  try {
    const mod = await import('@pymath/pandas/dataframe');
    return mod.DataFrame;
  } catch {
    return null;
  }
}

function asFrame(DataFrame, rows) {
  if (DataFrame) return new DataFrame(rows);
  return rows;
}

export async function createInternalParquetAdapter() {
  const hy = await import('./parquet/hy/index.js');

  return {
    name: 'hyparquet-internal',

    async *readBatches(source, { batchSize = 50000, columns = null, rowStart = 0, rowEnd = Infinity, ...options } = {}) {
      const DataFrame = await loadDataFrame();
      const file = asyncBufferFromBytes(source);
      const rows = await hy.parquetReadObjects({
        file,
        columns: columns ?? undefined,
        rowStart,
        rowEnd: Number.isFinite(rowEnd) ? rowEnd : undefined,
        ...options,
      });
      for (let i = 0; i < rows.length; i += batchSize) {
        yield asFrame(DataFrame, rows.slice(i, i + batchSize));
      }
    },

    async *scanBatches(source, { columns = null, filters = null, batchSize = 50000, rowStart = 0, rowEnd = Infinity, ...options } = {}) {
      const DataFrame = await loadDataFrame();
      const file = asyncBufferFromBytes(source);
      let rows = await hy.parquetReadObjects({
        file,
        columns: columns ?? undefined,
        rowStart,
        rowEnd: Number.isFinite(rowEnd) ? rowEnd : undefined,
        ...options,
      });
      if (filters && typeof filters === 'function') {
        rows = rows.filter(filters);
      } else if (Array.isArray(filters)) {
        rows = rows.filter((row) => filters.every((f) => matchPred(row, f)));
      }
      for (let i = 0; i < rows.length; i += batchSize) {
        yield asFrame(DataFrame, rows.slice(i, i + batchSize));
      }
    },

    async writeBatches() {
      throw new Error(
        'Internal hyparquet-based adapter is read-only. ' +
        'Use createParquetJsAdapter() (parquetjs-lite) for writes, or register a custom writer.',
      );
    },
  };
}

function matchPred(row, f) {
  const v = row[f.column];
  switch (f.op) {
    case 'eq': return v === f.value;
    case 'neq': return v !== f.value;
    case 'gt': return v > f.value;
    case 'gte': return v >= f.value;
    case 'lt': return v < f.value;
    case 'lte': return v <= f.value;
    case 'in': return Array.isArray(f.value) && f.value.includes(v);
    default: return true;
  }
}

/**
 * Create a Node.js adapter backed by the optional `parquetjs-lite` package (read+write).
 */
export async function createParquetJsAdapter() {
  const loaded = await import('parquetjs-lite').catch(() => null);
  const parquet = loaded?.default ?? loaded;
  if (!parquet?.ParquetReader || !parquet?.ParquetWriter) {
    throw new Error('Node Parquet support requires `parquetjs-lite` (npm install parquetjs-lite)');
  }
  const { DataFrame } = await import('@pymath/pandas/dataframe');
  const { PassThrough } = await import('node:stream');
  const infer = (frame) => Object.fromEntries(frame.columns.map((name) => {
    const value = frame.get(name).toArray().find((v) => v != null);
    const type = typeof value === 'boolean' ? 'BOOLEAN' : typeof value === 'number' ? 'DOUBLE' : 'UTF8';
    return [name, { type, optional: true }];
  }));
  return {
    name: 'parquetjs-lite',
    async *readBatches(source, { batchSize = 50000 } = {}) {
      const buffer = Buffer.isBuffer(source) ? source : Buffer.from(source);
      const reader = await parquet.ParquetReader.openBuffer(buffer);
      try {
        const cursor = reader.getCursor();
        let rows = [];
        while (true) {
          const row = await cursor.next();
          if (!row) break;
          rows.push(row);
          if (rows.length >= batchSize) {
            yield new DataFrame(rows);
            rows = [];
          }
        }
        if (rows.length) yield new DataFrame(rows);
      } finally {
        await reader.close();
      }
    },
    async writeBatches(batches) {
      const iterator = batches?.[Symbol.asyncIterator]?.() ?? batches?.[Symbol.iterator]?.();
      if (!iterator) throw new TypeError('Parquet writer expects an iterable of DataFrame batches');
      const first = await iterator.next();
      if (first.done) throw new RangeError('cannot write an empty Parquet stream without an explicit schema');
      const firstFrame = first.value instanceof DataFrame ? first.value : new DataFrame(first.value);
      const stream = new PassThrough();
      const chunks = [];
      stream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      const writer = await parquet.ParquetWriter.openStream(new parquet.ParquetSchema(infer(firstFrame)), stream);
      try {
        for (const row of firstFrame.toRecords()) await writer.appendRow(row);
        while (true) {
          const next = await iterator.next();
          if (next.done) break;
          const frame = next.value instanceof DataFrame ? next.value : new DataFrame(next.value);
          for (const row of frame.toRecords()) await writer.appendRow(row);
        }
        await writer.close();
      } catch (error) {
        stream.destroy();
        throw error;
      }
      return Buffer.concat(chunks);
    },
  };
}

export async function* readParquetBatches(source, options = {}) {
  const adapter = requireAdapter();
  const DataFrame = await loadDataFrame();
  for await (const batch of adapter.readBatches(source, options)) {
    if (!DataFrame) {
      yield batch;
      continue;
    }
    yield batch instanceof DataFrame ? batch : new DataFrame(batch);
  }
}

export async function writeParquetBatches(batches, options = {}) {
  return requireAdapter().writeBatches(batches, options);
}

/**
 * Scan Parquet with projection and optional filters.
 * Uses adapter.scanBatches when available; otherwise falls back to readBatches + projection.
 */
export async function* scanParquetBatches(source, { columns = null, filters = null, batchSize = 50000, ...options } = {}) {
  const adapter = requireAdapter();
  if (columns != null && (!Array.isArray(columns) || columns.some((c) => typeof c !== 'string'))) {
    throw new TypeError('columns must be an array of column names');
  }
  const DataFrame = await loadDataFrame();
  if (typeof adapter.scanBatches === 'function') {
    for await (const batch of adapter.scanBatches(source, { ...options, columns, filters, batchSize })) {
      if (!DataFrame) {
        yield batch;
        continue;
      }
      yield batch instanceof DataFrame ? batch : new DataFrame(batch);
    }
    return;
  }
  // Fallback: read all then project (still better than a hard fail for simple adapters)
  for await (const batch of adapter.readBatches(source, { ...options, batchSize })) {
    if (!DataFrame) {
      yield batch;
      continue;
    }
    try {
      const frame = batch instanceof DataFrame ? batch : new DataFrame(batch);
      if (columns && typeof frame.select === 'function') {
        try {
          yield frame.select(columns);
        } catch {
          yield frame;
        }
      } else {
        yield frame;
      }
    } catch {
      yield batch;
    }
  }
}

/** Convenience: register the internal hyparquet adapter if none is set. */
export async function ensureParquetAdapter() {
  if (parquetAdapter) return parquetAdapter;
  const adapter = await createInternalParquetAdapter();
  registerParquetAdapter(adapter);
  return adapter;
}

/** Re-export core hyparquet-style helpers for advanced use. */
export async function parquetReadObjects(options) {
  const hy = await import('./parquet/hy/index.js');
  return hy.parquetReadObjects(options);
}

export async function parquetMetadata(buffer, options) {
  const hy = await import('./parquet/hy/index.js');
  return hy.parquetMetadata(buffer, options);
}

export async function parquetMetadataAsync(file, options) {
  const hy = await import('./parquet/hy/index.js');
  return hy.parquetMetadataAsync(file, options);
}

export async function asyncBufferFromUrl(options) {
  const hy = await import('./parquet/hy/index.js');
  return hy.asyncBufferFromUrl(options);
}

export async function asyncBufferFromBlob(blob) {
  const hy = await import('./parquet/hy/index.js');
  return hy.asyncBufferFromBlob(blob);
}
