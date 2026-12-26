import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MemoryStore,
  MapStore,
  FetchStore,
  ZarrArray,
  Group,
  create,
  open,
  open_array,
  createGroup,
  zarr,
} from '../../src/zarr.js';
import { slice, get, set, resolveSelection } from '../../src/zarr-ops.js';

test('MemoryStore / MapStore basic IO', () => {
  const s = new MapStore();
  s.set('a', 1);
  assert.equal(s.get('a'), 1);
  assert.equal(s.has('a'), true);
  assert.deepEqual(s.keys(), ['a']);
  s.delete('a');
  assert.equal(s.has('a'), false);
});

test('create / fromArray / toArray / open_array', () => {
  const store = new MemoryStore();
  const z = create([4, 3], { chunks: [2, 3], store, path: 'data' });
  const data = Float64Array.from({ length: 12 }, (_, i) => i + 1);
  z.fromArray(data);
  assert.deepEqual([...z.toArray()], [...data]);
  assert.equal(z.get(0, 0), 1);
  assert.equal(z.get(3, 2), 12);
  z.set(1, 1, 99);
  assert.equal(z.get(1, 1), 99);
  const z2 = open_array(store, 'data');
  assert.deepEqual(z2.shape, [4, 3]);
});

test('slice helper and resolveSelection', () => {
  const s = slice(1, 5, 2);
  assert.equal(s.start, 1);
  assert.equal(s.step, 2);
  const { outShape, axes } = resolveSelection([10, 4], [slice(0, 5), 2]);
  assert.deepEqual(outShape, [5]);
  assert.equal(axes[1].keep, false);
});

test('region get/set (zarrita-style)', () => {
  const store = new MemoryStore();
  const z = create([4, 4], { chunks: [2, 2], store, path: 'r' });
  z.fromArray(Float64Array.from({ length: 16 }, (_, i) => i));

  const full = get(z);
  assert.deepEqual(full.shape, [4, 4]);
  assert.equal(full.data[0], 0);
  assert.equal(full.data[15], 15);

  const row = get(z, [1, null]);
  assert.deepEqual(row.shape, [4]);
  assert.deepEqual([...row.data], [4, 5, 6, 7]);

  const col = get(z, [null, 2]);
  assert.deepEqual([...col.data], [2, 6, 10, 14]);

  const block = get(z, [slice(1, 3), slice(1, 3)]);
  assert.deepEqual(block.shape, [2, 2]);
  assert.deepEqual([...block.data], [5, 6, 9, 10]);

  set(z, [slice(0, 2), slice(0, 2)], Float64Array.from([100, 101, 102, 103]));
  assert.equal(z.get(0, 0), 100);
  assert.equal(z.get(1, 1), 103);

  set(z, [3, 3], 7);
  assert.equal(z.get(3, 3), 7);
});

test('Group hierarchy createArray / listChildren', () => {
  const store = new MemoryStore();
  const root = createGroup(store, '', { project: 'demo' });
  assert.equal(root.attrs.project, 'demo');
  const g = root.createGroup('experiment');
  const arr = g.createArray('temp', [6], { chunks: [3] });
  arr.fromArray([1, 2, 3, 4, 5, 6]);
  assert.ok(store.has('experiment/temp/.zarray'));
  assert.ok(store.has('.zgroup'));
  const kids = root.listChildren();
  assert.ok(kids.includes('experiment'));
});

test('open kind array and group', () => {
  const store = new MemoryStore();
  const root = createGroup(store);
  root.createArray('img', [2, 2], { chunks: [2, 2] }).fromArray([1, 2, 3, 4]);
  const arr = open(store, { kind: 'array', path: 'img' });
  assert.ok(arr instanceof ZarrArray);
  assert.deepEqual([...arr.toArray()], [1, 2, 3, 4]);
  const grp = open(store, { kind: 'group', path: '' });
  assert.ok(grp instanceof Group);
});

test('FetchStore get with mock fetch', async () => {
  const payloads = {
    'http://example.test/z/.zarray': JSON.stringify({
      shape: [2], chunks: [2], dtype: 'float64', fill_value: 0, order: 'C', zarr_format: 2,
    }),
  };
  const store = new FetchStore('http://example.test/z', {
    fetch: async (url) => ({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      text: async () => payloads[url],
      arrayBuffer: async () => new ArrayBuffer(0),
    }),
  });
  const meta = await store.get('.zarray');
  assert.ok(String(meta).includes('shape'));
});

test('zarr namespace exports', () => {
  assert.equal(typeof zarr.open, 'function');
  assert.equal(typeof zarr.createGroup, 'function');
  assert.equal(zarr.FetchStore, FetchStore);
});
