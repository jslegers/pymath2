import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { builtinModules } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const allowed = new Set([pkg.name, ...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.peerDependencies ?? {})]);
const sources = fs.readdirSync(path.join(root, 'src'), { recursive: true })
  .filter(f => f.endsWith('.js') && !f.includes('pkg' + path.sep))
  .map(f => path.join(root, 'src', f));

test('source files only import declared dependencies and stay inside the package', () => {
  for (const file of sources) {
    const code = fs.readFileSync(file, 'utf8');
    for (const [, specifier] of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"]([^'"\n]+)['"]/g)) {
      if (specifier.startsWith('node:') || builtinModules.includes(specifier)) continue;
      if (specifier.startsWith('.')) {
        const target = path.resolve(path.dirname(file), specifier);
        assert.ok(target.startsWith(path.join(root, 'src')), `${file} reaches outside src: ${specifier}`);
        continue;
      }
      const name = specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
      assert.ok(allowed.has(name), `${file} imports undeclared dependency ${specifier}`);
    }
  }
});
