import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseExecutionBackend } from '@pymath/kernels/adaptive';

test('backend policy is explicit and capability-aware',()=>{
 assert.equal(chooseExecutionBackend({size:1e7,gpuAvailable:true}).backend,'gpu');
 assert.equal(chooseExecutionBackend({size:1e7,wasmAvailable:true}).backend,'wasm');
 assert.equal(chooseExecutionBackend({size:1}).backend,'cpu');
 assert.throws(()=>chooseExecutionBackend({prefer:'gpu'}),/unavailable/);
});
