import test from 'node:test';
import assert from 'node:assert/strict';
import { scipy } from '@pymath/scipy/scipy';

test('v22 scipy statistics, integration and scalar optimization',()=>{
 assert.equal(scipy.stats.median_abs_deviation([1,2,3,100]),1);
 assert.equal(scipy.stats.percentileofscore([1,2,3,4],3),75);
 assert.equal(scipy.stats.linregress([1,2,3],[3,5,7]).slope,2);
 assert.deepEqual(scipy.integrate.cumulative_trapezoid([0,1,2]),[0.5,2]);
 const r=scipy.optimize.minimize_scalar(x=>(x-3)**2,{bounds:[0,6]});
 assert.ok(Math.abs(r.x-3)<1e-4);
});
