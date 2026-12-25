import test from 'node:test';
import assert from 'node:assert/strict';
import { scipy } from '@pymath/scipy/scipy';

test('v21 scipy stats and numerical routines',()=>{
 assert.equal(scipy.stats.describe([1,2,3]).mean,2);
 assert.ok(Math.abs(scipy.stats.pearsonr([1,2,3],[2,4,6]).statistic-1)<1e-12);
 assert.ok(Math.abs(scipy.integrate.quad(Math.sin,0,Math.PI)-2)<1e-7);
 assert.ok(Math.abs(scipy.optimize.brentq(x=>x*x-2,0,2)-Math.sqrt(2))<1e-9);
 assert.ok(Math.abs(scipy.interpolate.interp1d([0,1],[0,2])(0.5)-1)<1e-12);
 assert.ok(Math.abs(scipy.special.erf(1)-0.84270079)<1e-6);
});
