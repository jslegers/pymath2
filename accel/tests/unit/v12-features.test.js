import test from 'node:test';
import assert from 'node:assert/strict';
import { webgpuMatmul } from '@pymath/accel/webgpu';

test('WebGPU reports unavailable instead of pretending to accelerate',async()=>{
 if(!globalThis.navigator?.gpu) await assert.rejects(()=>webgpuMatmul([1],[1],1,1,1),/WebGPU is not available/);
});
