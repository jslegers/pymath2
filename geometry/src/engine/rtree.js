/** Static Hilbert-packed R-tree held in SharedStorage, so workers can read it without copying. */
import { SharedStorage } from '@pymath/storage/storage';

function hilbert(x, y) {
  let d = 0;
  for (let s = 32768; s > 0; s >>>= 1) {
    const rx = x & s ? 1 : 0, ry = y & s ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (!ry) {
      if (rx) { x = 65535 - x; y = 65535 - y; }
      const t = x; x = y; y = t;
    }
  }
  return d;
}

export class PackedRTree {
  /**
   * @param {ArrayLike<number>} boxes flat [minX, minY, maxX, maxY, ...]; boxes containing NaN are skipped.
   */
  constructor(boxes, { nodeSize = 16, shared = false } = {}) {
    const total = boxes.length / 4;
    const ids = [];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < total; i++) {
      if (Number.isNaN(boxes[4 * i])) continue;
      ids.push(i);
      x0 = Math.min(x0, boxes[4 * i]); y0 = Math.min(y0, boxes[4 * i + 1]);
      x1 = Math.max(x1, boxes[4 * i + 2]); y1 = Math.max(y1, boxes[4 * i + 3]);
    }
    const n = ids.length;
    this.size = n;
    this.nodeSize = nodeSize;
    if (n > nodeSize) {
      const sx = x1 > x0 ? 65535 / (x1 - x0) : 0, sy = y1 > y0 ? 65535 / (y1 - y0) : 0;
      const keys = new Float64Array(total);
      for (const i of ids) {
        keys[i] = hilbert(Math.floor(((boxes[4 * i] + boxes[4 * i + 2]) / 2 - x0) * sx),
          Math.floor(((boxes[4 * i + 1] + boxes[4 * i + 3]) / 2 - y0) * sy));
      }
      ids.sort((a, b) => keys[a] - keys[b]);
    }
    const levels = [n];
    let count = n;
    do { count = Math.ceil(count / nodeSize); levels.push(levels.at(-1) + count); } while (count > 1);
    const nodes = levels.at(-1);
    this.levels = levels;
    this.boxStorage = new SharedStorage({ dtype: 'float64', length: nodes * 4, shared });
    this.idStorage = new SharedStorage({ dtype: 'uint32', length: nodes, shared });
    const b = this.boxStorage.data, id = this.idStorage.data;
    ids.forEach((item, k) => {
      for (let j = 0; j < 4; j++) b[4 * k + j] = boxes[4 * item + j];
      id[k] = item;
    });
    for (let level = 0, pos = 0, out = n; level < levels.length - 1; level++) {
      while (pos < levels[level]) {
        const first = pos;
        let a = Infinity, c = Infinity, d = -Infinity, e = -Infinity;
        for (let k = 0; k < nodeSize && pos < levels[level]; k++, pos++) {
          a = Math.min(a, b[4 * pos]); c = Math.min(c, b[4 * pos + 1]);
          d = Math.max(d, b[4 * pos + 2]); e = Math.max(e, b[4 * pos + 3]);
        }
        b[4 * out] = a; b[4 * out + 1] = c; b[4 * out + 2] = d; b[4 * out + 3] = e;
        id[out++] = first;
      }
    }
  }

  /** Call visit(item) for each item box meeting the query box; a `true` return stops the search. */
  search(minX, minY, maxX, maxY, visit) {
    if (!this.size) return false;
    const b = this.boxStorage.data, id = this.idStorage.data, levels = this.levels;
    const stack = [levels.at(-1) - 1, levels.length - 1];
    while (stack.length) {
      const level = stack.pop(), node = stack.pop();
      const first = id[node], end = Math.min(first + this.nodeSize, levels[level - 1]);
      for (let c = first; c < end; c++) {
        if (maxX < b[4 * c] || maxY < b[4 * c + 1] || minX > b[4 * c + 2] || minY > b[4 * c + 3]) continue;
        if (level === 1) { if (visit(id[c]) === true) return true; }
        else stack.push(c, level - 1);
      }
    }
    return false;
  }

  /** Ascending indices of the items whose boxes meet [minX, minY, maxX, maxY]. */
  query([minX, minY, maxX, maxY]) {
    const out = [];
    this.search(minX, minY, maxX, maxY, i => { out.push(i); });
    return out.sort((a, b) => a - b);
  }
}
