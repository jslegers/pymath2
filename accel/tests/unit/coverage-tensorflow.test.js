import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TFTensor, tensor, scalar, tensor1d, tensor2d, zeros, ones, eye,
  randomNormal, randomUniform, add, sub, mul, div, square, neg, abs,
  relu, sigmoid, tanh, sum, mean, matMul, tidy, dispose, memory,
  backend, setBackend, getBackend, fromTorch, toTorch, layers,
} from '../../src/tensorflow.js';
import { tensor as torchTensor } from '../../src/torch.js';

test('TensorFlow tensor constructors, shape inference and elementwise operators', () => {
  assert.ok(tensor(2) instanceof TFTensor);
  assert.deepEqual(scalar(2).shape, []);
  assert.deepEqual(tensor1d([1,2]).shape, [2]);
  assert.deepEqual(tensor2d([1,2,3,4], [2,2]).shape, [2,2]);
  assert.deepEqual(zeros(2).data, new Float64Array(2));
  assert.deepEqual(Array.from(ones([2]).data), [1,1]);
  assert.deepEqual(Array.from(eye(2).data), [1,0,0,1]);
  assert.equal(randomNormal([4]).size, 4);
  const uniform = randomUniform([5], -2, 2);
  assert.equal(uniform.size, 5);
  assert.ok(Array.from(uniform.data).every(x=>x>=-2&&x<=2));
  assert.deepEqual(Array.from(add([1,2], 2).data), [3,4]);
  assert.deepEqual(Array.from(sub([3,4], [1,2]).data), [2,2]);
  assert.deepEqual(Array.from(mul([2,3], [4,5]).data), [8,15]);
  assert.deepEqual(Array.from(div([4,6], 2).data), [2,3]);
  assert.deepEqual(Array.from(square([2,-3]).data), [4,9]);
  assert.deepEqual(Array.from(neg([2,-3]).data), [-2,3]);
  assert.deepEqual(Array.from(abs([-2,3]).data), [2,3]);
  assert.deepEqual(Array.from(sigmoid([0]).data), [0.5]);
  assert.deepEqual(Array.from(tanh([0]).data), [0]);
});

test('TensorFlow reductions, errors, lifecycle helpers and dense layers', async () => {
  const x = tensor([[1,2],[3,4]]);
  assert.deepEqual(Array.from(sum(x, 0).data), [4,6]);
  assert.deepEqual(Array.from(sum(x, 1).data), [3,7]);
  assert.deepEqual(Array.from(sum(x, -1).data), [3,7]);
  assert.throws(() => sum(tensor([1,2]), 0), /rank-2/);
  assert.throws(() => sum(x, 2), /unsupported axis/);
  assert.equal(mean(x, 0).data[0], 2);
  assert.equal(mean(x).data[0], 2.5);
  await assert.rejects(() => matMul(tensor([[1,2]]), tensor([[1,2]])), /shape mismatch/);
  const dense = await layers.dense(tensor([[1,2]]), tensor([[1],[2]]), tensor([1]));
  assert.deepEqual(Array.from(dense.data), [6]);
  assert.equal(tidy(() => x), x);
  dispose([x, [tensor(1)]]);
  assert.equal(memory().numTensors, 0);
  assert.equal(setBackend('webgpu'), backend() === 'cpu' ? 'cpu' : 'gpu');
  assert.equal(getBackend(), backend());
});

test('TensorFlow and Torch conversion round trips', () => {
  const torch = torchTensor([1,2,3]);
  const converted = fromTorch(torch);
  assert.deepEqual(Array.from(converted.data), [1,2,3]);
  const back = toTorch(converted);
  assert.deepEqual(Array.from(back.data), [1,2,3]);
});
