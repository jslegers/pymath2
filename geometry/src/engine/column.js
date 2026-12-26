/**
 * Columnar geometry on the shared storage engine (GeoArrow-style offsets):
 * geometry -> parts -> rings -> coordinates.
 */
import {
  SharedStorage, serializeSharedStorageForTransfer, hydrateSharedStorageFromTransfer,
} from '@pymath/storage/storage';
import { PackedRTree } from './rtree.js';

export const GEOMETRY_TYPES = Object.freeze(['Point', 'MultiPoint', 'LineString', 'MultiLineString', 'Polygon', 'MultiPolygon']);
const NULL_TYPE = 255;
const BUFFERS = ['types', 'geomOffsets', 'partOffsets', 'ringOffsets', 'x', 'y', 'boxes'];

function partsOf(type, c) {
  switch (type) {
    case 'Point': return [[[c]]];
    case 'MultiPoint': return c.map(p => [[p]]);
    case 'LineString': case 'LinearRing': return [[c]];
    case 'MultiLineString': return c.map(line => [line]);
    case 'Polygon': return c.length ? [c] : [];
    case 'MultiPolygon': return c;
    default: throw new TypeError(`GeometryColumn does not support ${type}`);
  }
}

export class GeometryColumn {
  constructor(buffers) {
    for (const name of BUFFERS) this[name] = buffers[name];
    this.length = this.types.length;
    this._index = null;
  }

  /** Build from GeoJSON-like geometries (or null). Only X and Y are stored. */
  static from(geometries, { shared = false } = {}) {
    const types = [], geomOffsets = [0], partOffsets = [0], ringOffsets = [0], x = [], y = [], boxes = [];
    for (let g of geometries) {
      if (g?.type === 'Feature') g = g.geometry;
      if (g == null) {
        types.push(NULL_TYPE); geomOffsets.push(partOffsets.length - 1); boxes.push(NaN, NaN, NaN, NaN);
        continue;
      }
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const rings of partsOf(g.type, g.coordinates)) {
        for (const ring of rings) {
          for (const p of ring) {
            if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) throw new TypeError('coordinates must be finite');
            x.push(p[0]); y.push(p[1]);
            x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
          }
          ringOffsets.push(x.length);
        }
        partOffsets.push(ringOffsets.length - 1);
      }
      types.push(GEOMETRY_TYPES.indexOf(g.type === 'LinearRing' ? 'LineString' : g.type));
      geomOffsets.push(partOffsets.length - 1);
      if (x0 === Infinity) boxes.push(NaN, NaN, NaN, NaN);
      else boxes.push(x0, y0, x1, y1);
    }
    const store = (values, dtype) => SharedStorage.fromValues(values, dtype, { shared });
    return new GeometryColumn({
      types: store(types, 'uint8'), geomOffsets: store(geomOffsets, 'int32'),
      partOffsets: store(partOffsets, 'int32'), ringOffsets: store(ringOffsets, 'int32'),
      x: store(x, 'float64'), y: store(y, 'float64'), boxes: store(boxes, 'float64'),
    });
  }

  get shared() { return this.x.shared; }
  typeAt(i) { return GEOMETRY_TYPES[this.types.data[i]] ?? null; }
  bounds(i) {
    const b = this.boxes.data;
    return Number.isNaN(b[4 * i]) ? null : [b[4 * i], b[4 * i + 1], b[4 * i + 2], b[4 * i + 3]];
  }

  /** Spatial index over feature bounds, built once on first use. */
  get index() { return this._index ??= new PackedRTree(this.boxes.data, { shared: this.shared }); }

  /** Call visit(start, end, ringNumberWithinPart) with coordinate ranges for each ring of feature i. */
  forEachRing(i, visit) {
    const g = this.geomOffsets.data, p = this.partOffsets.data, r = this.ringOffsets.data;
    for (let part = g[i]; part < g[i + 1]; part++) {
      for (let ring = p[part]; ring < p[part + 1]; ring++) visit(r[ring], r[ring + 1], ring - p[part]);
    }
  }

  /** Nested [part][ring][vertex][x, y] arrays of feature i. */
  parts(i) {
    const g = this.geomOffsets.data, p = this.partOffsets.data, r = this.ringOffsets.data;
    const x = this.x.data, y = this.y.data, out = [];
    for (let part = g[i]; part < g[i + 1]; part++) {
      const rings = [];
      for (let ring = p[part]; ring < p[part + 1]; ring++) {
        const points = [];
        for (let k = r[ring]; k < r[ring + 1]; k++) points.push([x[k], y[k]]);
        rings.push(points);
      }
      out.push(rings);
    }
    return out;
  }

  /** Feature i as GeoJSON, or null. */
  geometry(i) {
    if (i < 0 || i >= this.length) throw new RangeError('geometry index out of range');
    const type = this.typeAt(i);
    if (type === null) return null;
    const parts = this.parts(i);
    const coordinates = {
      Point: () => parts[0][0][0],
      MultiPoint: () => parts.map(p => p[0][0]),
      LineString: () => parts[0][0],
      MultiLineString: () => parts.map(p => p[0]),
      Polygon: () => parts[0] ?? [],
      MultiPolygon: () => parts,
    }[type]();
    return { type, coordinates };
  }

  toArray() { return Array.from({ length: this.length }, (_, i) => this.geometry(i)); }

  take(indices, options = { shared: this.shared }) {
    return GeometryColumn.from(Array.from(indices, i => (i < 0 ? null : this.geometry(i))), options);
  }

  /** Planar area of every feature as a float64 SharedStorage (NaN for null). */
  areas() {
    const out = new SharedStorage({ dtype: 'float64', length: this.length, shared: this.shared });
    const x = this.x.data, y = this.y.data;
    for (let i = 0; i < this.length; i++) {
      const type = this.typeAt(i);
      if (type === null) { out.data[i] = NaN; continue; }
      if (type !== 'Polygon' && type !== 'MultiPolygon') continue;
      let total = 0;
      this.forEachRing(i, (start, end, ring) => {
        let sum = 0;
        for (let k = start + 1; k + 1 < end; k++) {
          sum += (x[k] - x[start]) * (y[k + 1] - y[start]) - (x[k + 1] - x[start]) * (y[k] - y[start]);
        }
        total += (ring === 0 ? 1 : -1) * Math.abs(sum / 2);
      });
      out.data[i] = total;
    }
    return out;
  }

  /** Message payload for workers. Shared columns are not copied; others are cloned by postMessage. */
  toTransfer() {
    const pack = s => serializeSharedStorageForTransfer(s, { transfer: false }).payload;
    return Object.fromEntries(BUFFERS.map(name => [name, pack(this[name])]));
  }

  static fromTransfer(payload) {
    return new GeometryColumn(Object.fromEntries(BUFFERS.map(name => [name, hydrateSharedStorageFromTransfer(payload[name])])));
  }
}
