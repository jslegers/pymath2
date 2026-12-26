import test from 'node:test';
import assert from 'node:assert/strict';
import * as accel from '../../src/accel.js';
import * as wasm from '../../src/wasm/backend.js';
import * as cuda from '../../src/cuda.js';
import * as device from '../../src/device-array.js';
import { jit, trace, clearXLABackends, registerXLABackend } from '../../src/jit.js';

const close = (actual, expected, eps=1e-8) => {
  assert.equal(actual.length, expected.length);
  for (let i=0;i<actual.length;i++) assert.ok(Math.abs(actual[i]-expected[i]) < eps, `${actual[i]} != ${expected[i]}`);
};

test('WASM loader reports unavailable cleanly and exercises every CPU fallback', async () => {
  const status = await wasm.probeWasm();
  assert.equal(status.available, false);
  assert.equal(wasm.isWasmAvailable(), false);
  assert.equal(await wasm.hypotBatch([3,4]), 5);
  close(await wasm.polynomialBatch([1,2,3], [0,1,2]), [1,6,17]);
  close(await wasm.matmulBatch([1,2,3,4], [5,6,7,8], 2,2,2), [19,22,43,50]);
  assert.equal(await wasm.dotBatch([1,2,3],[4,5,6]), 32);
  assert.equal(await wasm.sumBatch([1,2,3]), 6);
  close(await wasm.saxpyBatch(2,[1,2],[3,4]), [5,8]);
  close(await wasm.addBatch([1,2],[3,4]), [4,6]);
  close(await wasm.mulBatch([1,2],[3,4]), [3,8]);
  await assert.rejects(() => wasm.matmulBatch([1],[1],2,2,2), /length|shape|buffer|matmul/i);
});

test('adaptive acceleration exposes CPU execution and validates matrix buffers', async () => {
  const info = await accel.probeAccelerators();
  assert.equal(info.cpu, true);
  close(await accel.acceleratedMatmul([1,2,3,4],[5,6,7,8],2,2,2,{backend:'cpu'}), [19,22,43,50]);
  assert.equal(await accel.acceleratedDot([1,2],[3,4],{backend:'cpu'}), 11);
  assert.equal(await accel.acceleratedSum([1,2,3],{backend:'cpu'}), 6);
  assert.equal(await accel.acceleratedHypot([3,4],{backend:'cpu'}), 5);
  close(await accel.acceleratedSaxpy(2,[1,2],[3,4],{backend:'cpu'}), [5,8]);
  close(await accel.acceleratedAdd([1,2],[3,4],{backend:'cpu'}), [4,6]);
  close(await accel.acceleratedMul([1,2],[3,4],{backend:'cpu'}), [3,8]);
  await assert.rejects(() => accel.acceleratedMatmul([1],[1],2,2,2,{backend:'cpu'}), /length|shape|buffer|matmul/i);
  assert.equal(typeof accel.accel.matmul, 'function');
});

test('CUDA registry validates, probes and falls back to CPU', async () => {
  cuda.clearCudaBackend();
  assert.equal(cuda.isCudaAvailable(), false);
  assert.equal(cuda.getCudaInfo().backend, 'cpu');
  assert.throws(() => cuda.registerCudaBackend('bad'), /object/);
  const info = cuda.registerCudaBackend({
    isAvailable: () => true, deviceCount: () => 1,
    matmul: (a,b,m,k,n) => new Float64Array([42]),
    axpy: () => new Float64Array([7]), add: () => new Float64Array([8]), mul: () => new Float64Array([9]),
  });
  assert.equal(info.cuda, true);
  assert.equal((await cuda.cudaMatmul([1],[1],1,1,1))[0], 42);
  assert.equal((await cuda.cudaAxpy(1,[1],[1]))[0], 7);
  assert.equal((await cuda.cudaAdd([1],[1]))[0], 8);
  assert.equal((await cuda.cudaMul([1],[1]))[0], 9);
  cuda.registerCudaBackend({ isAvailable: () => { throw new Error('probe'); } });
  assert.equal(cuda.isCudaAvailable(), false);
  cuda.clearCudaBackend();
  close(await cuda.cudaMatmul([2],[3],1,1,1), [6]);
});

test('device arrays cover placement, arithmetic, gradients and vectorization', async () => {
  const a = device.asarray_device([1,2,3]);
  const b = device.asarray_device([4,5,6]);
  assert.equal(a.device, 'cpu');
  assert.deepEqual(a.shape, [3]);
  assert.equal(a.size, 3);
  assert.deepEqual(Array.from(await device.device_get(a)), [1,2,3]);
  close((await device.deviceAdd(a,b)).data, [5,7,9]);
  close((await device.deviceSub(a,b)).data, [-3,-3,-3]);
  close((await device.deviceMul(a,b)).data, [4,10,18]);
  close((await device.deviceDiv(b,a)).data, [4,2.5,2]);
  close((await device.deviceMatmul([[1,2],[3,4]], [[5,6],[7,8]])).data, [19,22,43,50]);
  assert.equal(device.devices().cpu, true);
  assert.equal(device.zeros_device([2]).size, 2);
  assert.equal(device.ones_device([2]).size, 2);
  assert.throws(() => device.asarray_device([1], {device:'tpu'}), /unsupported device/);
  const derivative = device.grad(x => x.reduce((s,v)=>s+v*v,0))([2,3]);
  close(derivative, [4,6], 1e-4);
  assert.deepEqual(device.vmap(x=>x.reduce((s,v)=>s+v,0))({data:new Float64Array([1,2,3,4]),shape:[2,2]}), [3,7]);
  assert.deepEqual(device.vmap(x=>x.length)([1,2,3]), [1,1,1]);
});

test('JIT traces API expressions, supports constants and opaque functions', async () => {
  clearXLABackends();
  const compiled = jit((api,x,y) => api.add(api.mul(x,y), api.const([1,1])));
  close(await compiled([2,3],[4,5]), [9,16]);
  assert.ok(compiled.lower()?.ops.length);
  close(await compiled([3,4],[2,3]), [7,13]);
  compiled.clear();
  assert.deepEqual(await jit(x => x.map(v=>v*2))([2,4]), [4,8]);
  const opaque = jit((x,y)=>x+y);
  assert.equal(await opaque(2,3), 5);
  const graph = trace((api,x)=>api.neg(x), [[1,2]]);
  assert.ok(graph);
  const unregister = registerXLABackend(async ({args}) => args[0] === 'external' ? 123 : undefined);
  assert.equal(await compiled('external'), 123);
  unregister();
  clearXLABackends();
});
