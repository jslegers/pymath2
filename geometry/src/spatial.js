/**
 * Spatial indexing primitives adapted as dependency-free numerical utilities.
 * Includes Morton/Z-order encoding, binary heaps and geographic tile addressing.
 */

function integerInRange(value, min, max, name) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} must be an integer in [${min}, ${max}]`);
  }
}

function spread16(value) {
  value &= 0xffff;
  value = (value | (value << 8)) & 0x00ff00ff;
  value = (value | (value << 4)) & 0x0f0f0f0f;
  value = (value | (value << 2)) & 0x33333333;
  return (value | (value << 1)) & 0x55555555;
}
function compact16(value) {
  value &= 0x55555555;
  value = (value | (value >>> 1)) & 0x33333333;
  value = (value | (value >>> 2)) & 0x0f0f0f0f;
  value = (value | (value >>> 4)) & 0x00ff00ff;
  return (value | (value >>> 8)) & 0xffff;
}

/** Encode two unsigned 16-bit coordinates into a 32-bit Morton code. */
export function mortonEncode2D(x, y) {
  integerInRange(x, 0, 65535, 'x');
  integerInRange(y, 0, 65535, 'y');
  return (spread16(x) | (spread16(y) << 1)) >>> 0;
}

/** Decode a 32-bit Morton code into `[x, y]`. */
export function mortonDecode2D(code) {
  integerInRange(code, 0, 0xffffffff, 'code');
  return [compact16(code), compact16(code >>> 1)];
}

/** Encode three unsigned 10-bit coordinates into a 30-bit Morton code. */
export function mortonEncode3D(x, y, z) {
  for (const [v, n] of [[x,'x'],[y,'y'],[z,'z']]) integerInRange(v, 0, 1023, n);
  let spread = v => {
    v &= 0x3ff;
    v = (v | (v << 16)) & 0x030000ff;
    v = (v | (v << 8)) & 0x0300f00f;
    v = (v | (v << 4)) & 0x030c30c3;
    return (v | (v << 2)) & 0x09249249;
  };
  return (spread(x) | (spread(y) << 1) | (spread(z) << 2)) >>> 0;
}

/** Decode a 30-bit Morton code into `[x, y, z]`. */
export function mortonDecode3D(code) {
  integerInRange(code, 0, 0x3fffffff, 'code');
  let compact = v => {
    v &= 0x09249249;
    v = (v ^ (v >>> 2)) & 0x030c30c3;
    v = (v ^ (v >>> 4)) & 0x0300f00f;
    v = (v ^ (v >>> 8)) & 0x030000ff;
    return (v ^ (v >>> 16)) & 0x3ff;
  };
  return [compact(code), compact(code >>> 1), compact(code >>> 2)];
}

/** Comparator-driven binary min-heap. */
export class BinaryHeap {
  constructor(comparator = (a, b) => a - b, options = {}) {
    if (typeof comparator !== 'function') throw new TypeError('comparator must be a function');
    this.comparator = comparator;
    this.maximumLength = options.maximumLength ?? Infinity;
    if (!(this.maximumLength === Infinity || (Number.isInteger(this.maximumLength) && this.maximumLength >= 0))) throw new RangeError('maximumLength must be a non-negative integer or Infinity');
    this.items = [];
  }
  get length() { return this.items.length; }
  peek() { return this.items[0]; }
  push(value) {
    if (this.maximumLength === 0) return this;
    this.items.push(value);
    let i = this.items.length - 1;
    while (i > 0) {
      const p = (i - 1) >>> 1;
      if (this.comparator(this.items[i], this.items[p]) >= 0) break;
      [this.items[i], this.items[p]] = [this.items[p], this.items[i]];
      i = p;
    }
    if (this.items.length > this.maximumLength) this.pop();
    return this;
  }
  pop() {
    if (!this.items.length) return undefined;
    const root = this.items[0], last = this.items.pop();
    if (this.items.length) {
      this.items[0] = last;
      let i = 0;
      while (true) {
        let c = i * 2 + 1;
        if (c >= this.items.length) break;
        if (c + 1 < this.items.length && this.comparator(this.items[c + 1], this.items[c]) < 0) c++;
        if (this.comparator(this.items[c], this.items[i]) >= 0) break;
        [this.items[i], this.items[c]] = [this.items[c], this.items[i]];
        i = c;
      }
    }
    return root;
  }
  clear() { this.items.length = 0; }
  toArray() { return this.items.slice().sort(this.comparator); }
}

/**
 * Geographic quadtree tiling scheme using longitude/latitude degrees.
 * Level zero defaults to two tiles across and one tile vertically.
 */
export class GeographicTilingScheme {
  constructor(options = {}) {
    this.rectangle = options.rectangle ?? [-180, -90, 180, 90];
    this.numberOfLevelZeroTilesX = options.numberOfLevelZeroTilesX ?? 2;
    this.numberOfLevelZeroTilesY = options.numberOfLevelZeroTilesY ?? 1;
    if (!(this.rectangle[0] < this.rectangle[2] && this.rectangle[1] < this.rectangle[3])) {
      throw new RangeError('rectangle must be [west, south, east, north] with positive area');
    }
    if (!Number.isInteger(this.numberOfLevelZeroTilesX) || this.numberOfLevelZeroTilesX < 1 ||
        !Number.isInteger(this.numberOfLevelZeroTilesY) || this.numberOfLevelZeroTilesY < 1) {
      throw new RangeError('level-zero tile counts must be positive integers');
    }
  }
  getNumberOfXTilesAtLevel(level) { integerInRange(level, 0, 30, 'level'); return this.numberOfLevelZeroTilesX * 2 ** level; }
  getNumberOfYTilesAtLevel(level) { integerInRange(level, 0, 30, 'level'); return this.numberOfLevelZeroTilesY * 2 ** level; }
  positionToTileXY(position, level) {
    const [lon, lat] = position, [west, south, east, north] = this.rectangle;
    const nx = this.getNumberOfXTilesAtLevel(level), ny = this.getNumberOfYTilesAtLevel(level);
    if (lon < west || lon > east || lat < south || lat > north) return undefined;
    return {
      x: Math.min(nx - 1, Math.floor((lon - west) / (east - west) * nx)),
      y: Math.min(ny - 1, Math.floor((north - lat) / (north - south) * ny))
    };
  }
  tileXYToRectangle(x, y, level) {
    const nx = this.getNumberOfXTilesAtLevel(level), ny = this.getNumberOfYTilesAtLevel(level);
    integerInRange(x, 0, nx - 1, 'x'); integerInRange(y, 0, ny - 1, 'y');
    const [west, south, east, north] = this.rectangle;
    const w = (east - west) / nx, h = (north - south) / ny;
    return [west + x * w, north - (y + 1) * h, west + (x + 1) * w, north - y * h];
  }
}

/** Bounding rectangle of a list of `[longitude, latitude]` positions. */
export function geographicBounds(positions) {
  if (!positions.length) return undefined;
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const p of positions) {
    if (!Array.isArray(p) || p.length < 2 || !p.every(Number.isFinite)) throw new TypeError('positions must contain finite coordinate pairs');
    west = Math.min(west, p[0]); east = Math.max(east, p[0]);
    south = Math.min(south, p[1]); north = Math.max(north, p[1]);
  }
  return [west, south, east, north];
}
