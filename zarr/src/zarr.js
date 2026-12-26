/**
 * Zarr-inspired chunked array store for pymath.
 *
 * Architecture inspired by zarrita.js (https://github.com/manzt/zarrita.js):
 *   - Pluggable stores (MemoryStore, MapStore, FetchStore)
 *   - Unified open(store, { kind, path })
 *   - Groups with attributes
 *   - Region get/set via ./zarr-ops.js (slice selections)
 *
 * Zero external packages. Codecs live in ./zarr-codecs.js.
 */

function product(shape) {
  return shape.reduce((a, b) => a * b, 1);
}

function chunkIndexFor(shape, chunks, flatIndex) {
  // map linear element index to chunk multi-index + offset within chunk
  const ndim = shape.length;
  const coords = new Array(ndim);
  let rem = flatIndex;
  for (let d = ndim - 1; d >= 0; d--) {
    coords[d] = rem % shape[d];
    rem = Math.floor(rem / shape[d]);
  }
  const cidx = coords.map((c, d) => Math.floor(c / chunks[d]));
  const offsets = coords.map((c, d) => c % chunks[d]);
  return { cidx, offsets };
}

export class MemoryStore {
  constructor() {
    this.map = new Map();
  }
  get(key) {
    return this.map.get(key);
  }
  set(key, value) {
    this.map.set(key, value);
  }
  has(key) {
    return this.map.has(key);
  }
  delete(key) {
    return this.map.delete(key);
  }
  keys() {
    return [...this.map.keys()];
  }
}

export class ZarrArray {
  /**
   * @param {object} meta
   * @param {number[]} meta.shape
   * @param {number[]} meta.chunks
   * @param {string} [meta.dtype]
   * @param {MemoryStore} [meta.store]
   * @param {string} [meta.path]
   * @param {number} [meta.fill_value]
   */
  constructor({ shape, chunks, dtype = 'float64', store = null, path = 'arr', fill_value = 0, compressor = 'bytes', filters = [] } = {}) {
    if (!shape?.length) throw new RangeError('shape required');
    this.shape = shape.map(Number);
    this.chunks = (chunks ?? this.shape).map(Number);
    if (this.chunks.length !== this.shape.length) throw new RangeError('chunks rank must match shape');
    this.dtype = dtype;
    this.store = store ?? new MemoryStore();
    this.path = path;
    this.fill_value = fill_value;
    this.compressor = compressor;
    this.filters = filters;
    this.attrs = {};
    // write zarray metadata
    this.store.set(`${path}/.zarray`, JSON.stringify({
      shape: this.shape,
      chunks: this.chunks,
      dtype: this.dtype,
      fill_value: this.fill_value,
      order: 'C',
      zarr_format: 2,
      compressor: this.compressor,
      filters: this.filters,
    }));
  }

  _chunkKey(cidx) {
    return `${this.path}/${cidx.join('.')}`;
  }

  _numChunks() {
    return this.shape.map((s, i) => Math.ceil(s / this.chunks[i]));
  }

  _chunkShape(cidx) {
    return this.chunks.map((c, d) => {
      const start = cidx[d] * c;
      return Math.min(c, this.shape[d] - start);
    });
  }

  getChunk(cidx) {
    const key = this._chunkKey(cidx);
    if (this.store.has(key)) return this.store.get(key);
    const size = product(this._chunkShape(cidx));
    return new Float64Array(size).fill(this.fill_value);
  }

  setChunk(cidx, data) {
    const size = product(this._chunkShape(cidx));
    const buf = data instanceof Float64Array ? data : Float64Array.from(data);
    if (buf.length !== size) throw new RangeError(`chunk size ${buf.length} != ${size}`);
    this.store.set(this._chunkKey(cidx), buf);
  }

  async setChunkEncoded(cidx, data) {
    const { encodePipeline } = await import('./zarr-codecs.js');
    const size = product(this._chunkShape(cidx));
    const buf = data instanceof Float64Array ? data : Float64Array.from(data);
    if (buf.length !== size) throw new RangeError(`chunk size ${buf.length} != ${size}`);
    const encoded = await encodePipeline(buf, { filters: this.filters, compressor: this.compressor });
    this.store.set(this._chunkKey(cidx), encoded);
  }

  async getChunkDecoded(cidx) {
    const { decodePipeline } = await import('./zarr-codecs.js');
    const key = this._chunkKey(cidx);
    if (!this.store.has(key)) {
      const size = product(this._chunkShape(cidx));
      return new Float64Array(size).fill(this.fill_value);
    }
    const raw = this.store.get(key);
    if (raw instanceof Float64Array) return raw;
    return decodePipeline(raw, { filters: this.filters, compressor: this.compressor });
  }

  /** Read a single scalar by multi-index. */
  get(...indices) {
    if (indices.length !== this.shape.length) throw new RangeError('index rank mismatch');
    const cidx = indices.map((i, d) => Math.floor(i / this.chunks[d]));
    const offsets = indices.map((i, d) => i % this.chunks[d]);
    const chunk = this.getChunk(cidx);
    const cshape = this._chunkShape(cidx);
    let offset = 0;
    for (let d = 0; d < cshape.length; d++) {
      offset = offset * cshape[d] + offsets[d];
    }
    return chunk[offset];
  }

  /** Assemble full dense array (row-major). */
  toArray() {
    const out = new Float64Array(product(this.shape));
    const nChunks = this._numChunks();
    const totalChunks = product(nChunks);
    for (let linear = 0; linear < totalChunks; linear++) {
      const cidx = [];
      let rem = linear;
      for (let d = nChunks.length - 1; d >= 0; d--) {
        cidx[d] = rem % nChunks[d];
        rem = Math.floor(rem / nChunks[d]);
      }
      const chunk = this.getChunk(cidx);
      const cshape = this._chunkShape(cidx);
      const csize = product(cshape);
      for (let ci = 0; ci < csize; ci++) {
        const local = [];
        let r = ci;
        for (let d = cshape.length - 1; d >= 0; d--) {
          local[d] = r % cshape[d];
          r = Math.floor(r / cshape[d]);
        }
        const global = local.map((o, d) => cidx[d] * this.chunks[d] + o);
        let goff = 0;
        for (let d = 0; d < this.shape.length; d++) {
          goff = goff * this.shape[d] + global[d];
        }
        out[goff] = chunk[ci];
      }
    }
    return out;
  }


  /** Write a single scalar by multi-index. */
  set(...args) {
    if (args.length !== this.shape.length + 1) throw new RangeError('set expects indices + value');
    const value = args[args.length - 1];
    const indices = args.slice(0, -1);
    const cidx = indices.map((i, d) => Math.floor(i / this.chunks[d]));
    const offsets = indices.map((i, d) => i % this.chunks[d]);
    const chunk = Float64Array.from(this.getChunk(cidx));
    const cshape = this._chunkShape(cidx);
    let offset = 0;
    for (let d = 0; d < cshape.length; d++) {
      offset = offset * cshape[d] + offsets[d];
    }
    chunk[offset] = Number(value);
    this.setChunk(cidx, chunk);
    return this;
  }

  /** Write dense data into chunks. */
  fromArray(data) {
    const flat = data instanceof Float64Array ? data : Float64Array.from(data);
    if (flat.length !== product(this.shape)) throw new RangeError('data size mismatch');
    const nChunks = this._numChunks();
    const totalChunks = product(nChunks);
    for (let linear = 0; linear < totalChunks; linear++) {
      const cidx = [];
      let rem = linear;
      for (let d = nChunks.length - 1; d >= 0; d--) {
        cidx[d] = rem % nChunks[d];
        rem = Math.floor(rem / nChunks[d]);
      }
      const cshape = this._chunkShape(cidx);
      const buf = new Float64Array(product(cshape));
      for (let ci = 0; ci < buf.length; ci++) {
        const local = [];
        let r = ci;
        for (let d = cshape.length - 1; d >= 0; d--) {
          local[d] = r % cshape[d];
          r = Math.floor(r / cshape[d]);
        }
        const global = local.map((o, d) => cidx[d] * this.chunks[d] + o);
        let goff = 0;
        for (let d = 0; d < this.shape.length; d++) {
          goff = goff * this.shape[d] + global[d];
        }
        buf[ci] = flat[goff];
      }
      this.setChunk(cidx, buf);
    }
    return this;
  }
}

export function create(shape, { chunks, dtype, store, path, fill_value } = {}) {
  return new ZarrArray({ shape, chunks, dtype, store, path, fill_value });
}

export function open_array(store, path = 'arr') {
  const meta = JSON.parse(store.get(`${path}/.zarray`));
  return new ZarrArray({ ...meta, store, path });
}



/** Alias used by zarrita-style code. */
export class MapStore extends MemoryStore {}

/**
 * HTTP(S) store inspired by zarrita FetchStore.
 * Keys are joined onto base URL. get() is async; sync has() always false.
 */
export class FetchStore {
  /**
   * @param {string} url base URL (directory of the zarr hierarchy)
   * @param {{ fetch?: typeof fetch, headers?: Record<string,string> }} [options]
   */
  constructor(url, { fetch: fetchImpl = globalThis.fetch, headers = {} } = {}) {
    this.url = String(url).replace(/\/+$/, '');
    this.fetchImpl = fetchImpl;
    this.headers = headers;
    this._cache = new Map();
  }

  _href(key) {
    const k = String(key).replace(/^\/+/, '');
    return `${this.url}/${k}`;
  }

  async get(key) {
    if (this._cache.has(key)) return this._cache.get(key);
    const res = await this.fetchImpl(this._href(key), { headers: this.headers });
    if (res.status === 404 || res.status === 403) return undefined;
    if (!res.ok) throw new Error(`FetchStore GET ${key}: HTTP ${res.status}`);
    const ct = res.headers?.get?.('content-type') || '';
    if (ct.includes('json') || String(key).includes('.z')) {
      const text = await res.text();
      this._cache.set(key, text);
      return text;
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    this._cache.set(key, buf);
    return buf;
  }

  /** Optional write when the remote allows PUT (often unsupported). */
  async set(key, value) {
    const body = typeof value === 'string' ? value : value;
    const res = await this.fetchImpl(this._href(key), {
      method: 'PUT',
      headers: this.headers,
      body,
    });
    if (!res.ok) throw new Error(`FetchStore PUT ${key}: HTTP ${res.status}`);
    this._cache.set(key, value);
  }

  has(key) {
    return this._cache.has(key);
  }

  delete(key) {
    return this._cache.delete(key);
  }

  keys() {
    return [...this._cache.keys()];
  }
}

/**
 * Zarr group (hierarchy node) with attributes — zarrita Group analogue.
 */
export class Group {
  constructor(store, path = '', attrs = {}) {
    this.store = store;
    this.path = path.replace(/^\/+|\/+$/g, '');
    this.attrs = { ...attrs };
    const zgroupKey = this.path ? `${this.path}/.zgroup` : '.zgroup';
    const zattrsKey = this.path ? `${this.path}/.zattrs` : '.zattrs';
    if (!store.has?.(zgroupKey) && typeof store.set === 'function') {
      store.set(zgroupKey, JSON.stringify({ zarr_format: 2 }));
    }
    if (Object.keys(this.attrs).length && typeof store.set === 'function') {
      store.set(zattrsKey, JSON.stringify(this.attrs));
    }
  }

  _childPath(name) {
    return this.path ? `${this.path}/${name}` : name;
  }

  createGroup(name, attrs = {}) {
    return new Group(this.store, this._childPath(name), attrs);
  }

  createArray(name, shape, options = {}) {
    return create(shape, { ...options, store: this.store, path: this._childPath(name) });
  }

  listChildren() {
    const prefix = this.path ? `${this.path}/` : '';
    const names = new Set();
    for (const key of this.store.keys?.() ?? []) {
      if (!key.startsWith(prefix)) continue;
      const rest = key.slice(prefix.length);
      const name = rest.split('/')[0];
      if (name && !name.startsWith('.')) names.add(name);
    }
    return [...names];
  }
}

export function createGroup(store = new MemoryStore(), path = '', attrs = {}) {
  return new Group(store, path, attrs);
}

/**
 * Unified open entry (zarrita-style).
 * @param {object} store
 * @param {{ kind?: 'array'|'group'|'any', path?: string }} [options]
 */
export function open(store, { kind = 'any', path = 'arr' } = {}) {
  const base = path.replace(/^\/+|\/+$/g, '');
  const zarrayKey = base ? `${base}/.zarray` : '.zarray';
  const zgroupKey = base ? `${base}/.zgroup` : '.zgroup';

  const hasArray = store.has?.(zarrayKey) || store.get?.(zarrayKey) != null;
  const hasGroup = store.has?.(zgroupKey) || store.get?.(zgroupKey) != null;

  if (kind === 'array' || (kind === 'any' && hasArray)) {
    return open_array(store, base || 'arr');
  }
  if (kind === 'group' || (kind === 'any' && hasGroup)) {
    let attrs = {};
    const zattrsKey = base ? `${base}/.zattrs` : '.zattrs';
    try {
      const raw = store.get?.(zattrsKey);
      if (raw) attrs = JSON.parse(raw);
    } catch { /* ignore */ }
    return new Group(store, base, attrs);
  }
  if (kind === 'array') throw new Error(`no array metadata at ${zarrayKey}`);
  if (kind === 'group') throw new Error(`no group metadata at ${zgroupKey}`);
  throw new Error(`nothing to open at path '${base || '/'}'`);
}

/** Async open for stores whose get() returns a Promise (FetchStore). */
export async function openAsync(store, { kind = 'any', path = 'arr' } = {}) {
  const base = path.replace(/^\/+|\/+$/g, '');
  const zarrayKey = base ? `${base}/.zarray` : '.zarray';
  const zgroupKey = base ? `${base}/.zgroup` : '.zgroup';

  const arrayMeta = await Promise.resolve(store.get(zarrayKey));
  const groupMeta = await Promise.resolve(store.get(zgroupKey));

  if (kind === 'array' || (kind === 'any' && arrayMeta != null)) {
    if (arrayMeta == null) throw new Error(`no array metadata at ${zarrayKey}`);
    const meta = typeof arrayMeta === 'string' ? JSON.parse(arrayMeta) : arrayMeta;
    // Adapt async store into sync-ish wrapper for ZarrArray
    const syncStore = {
      map: new Map(),
      get(key) { return this.map.get(key); },
      set(key, value) { this.map.set(key, value); },
      has(key) { return this.map.has(key); },
      delete(key) { return this.map.delete(key); },
      keys() { return [...this.map.keys()]; },
    };
    syncStore.set(zarrayKey, typeof arrayMeta === 'string' ? arrayMeta : JSON.stringify(arrayMeta));
    // prefetch is left to the caller for chunks
    return new ZarrArray({ ...meta, store: syncStore, path: base || 'arr' });
  }
  if (kind === 'group' || (kind === 'any' && groupMeta != null)) {
    let attrs = {};
    try {
      const raw = await Promise.resolve(store.get(base ? `${base}/.zattrs` : '.zattrs'));
      if (raw) attrs = JSON.parse(raw);
    } catch { /* ignore */ }
    return new Group(store, base, attrs);
  }
  throw new Error(`nothing to open at path '${base || '/'}'`);
}

export const zarr = Object.freeze({
  create,
  open_array,
  open,
  openAsync,
  createGroup,
  ZarrArray,
  Group,
  MemoryStore,
  MapStore,
  FetchStore,
});

export default zarr;
