import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('Compatibility layer helpers', () => {
  it('compat module exports apiParity', async () => {
    const compat = await import('@pymath/interop/compat');
    assert.ok(compat.apiParity);
    assert.ok(compat.apiParity.namespaces.includes('np'));
  });
});
