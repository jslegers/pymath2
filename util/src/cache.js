/** Least-recently-used cache built on Map insertion order. */
import { InvalidArgumentError } from './errors.js';

export class LRUCache {
  #entries = new Map();

  constructor(maxSize, { onEvict } = {}) {
    if (!Number.isInteger(maxSize) || maxSize < 1) throw new InvalidArgumentError('maxSize must be a positive integer');
    this.maxSize = maxSize;
    this.onEvict = onEvict;
  }
  get size() { return this.#entries.size; }
  has(key) { return this.#entries.has(key); }
  /** Read without changing recency. */
  peek(key) { return this.#entries.get(key); }
  get(key) {
    if (!this.#entries.has(key)) return undefined;
    const value = this.#entries.get(key);
    this.#entries.delete(key);
    this.#entries.set(key, value);
    return value;
  }
  set(key, value) {
    this.#entries.delete(key);
    this.#entries.set(key, value);
    while (this.#entries.size > this.maxSize) {
      const [oldKey, oldValue] = this.#entries.entries().next().value;
      this.#entries.delete(oldKey);
      this.onEvict?.(oldKey, oldValue);
    }
    return this;
  }
  delete(key) { return this.#entries.delete(key); }
  clear() { this.#entries.clear(); }
  /** Keys from least to most recently used. */
  keys() { return this.#entries.keys(); }
}
