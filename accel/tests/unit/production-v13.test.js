import test from 'node:test';
import assert from 'node:assert/strict';
import { webgpuFFT, createGPUResidentBuffer } from '@pymath/accel/webgpu';

test('GPU APIs fail explicitly when WebGPU is unavailable',async()=>{
 if(!globalThis.navigator?.gpu){await assert.rejects(()=>webgpuFFT([1,2,3]),/WebGPU is not available/);assert.throws(()=>createGPUResidentBuffer(null,16),/device/);}
});
