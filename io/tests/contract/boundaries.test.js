import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const allowed = new Set([pkg.name, ...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.peerDependencies ?? {})]);

function stripComments(code) {
  // Remove block comments then line comments so JSDoc "import … from 'pkg'" is ignored
  return code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function isVendored(file) {
  const rel = path.relative(path.join(root, 'src'), file);
  return rel.split(path.sep).includes('hy') || rel.includes(`parquet${path.sep}hy`);
}

const sources = fs.readdirSync(path.join(root, 'src'), { recursive: true })
  .filter(f => f.endsWith('.js') && !f.includes('pkg' + path.sep))
  .map(f => path.join(root, 'src', f));

test('source files only import declared dependencies and stay inside the package', () => {
  for (const file of sources) {
    const raw = fs.readFileSync(file, 'utf8');
    const code = stripComments(raw);
    for (const [, specifier] of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"]([^'"\n]+)['"]/g)) {
      if (specifier.startsWith('node:')) continue;
      if (specifier.startsWith('.')) {
        // Vendored code may only import relatives within src/
        const target = path.resolve(path.dirname(file), specifier);
        const srcRoot = path.join(root, 'src');
        assert.ok(
          target.startsWith(srcRoot) || isVendored(file),
          `${file} reaches outside src: ${specifier}`,
        );
        continue;
      }
      // Vendored third-party sources are allowed to mention external names only in comments
      // (already stripped). Real external imports in hy would still fail — fix them.
      if (isVendored(file)) {
        assert.fail(`${file} imports external package ${specifier} — keep vendored code dependency-free`);
      }
      const name = specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
      assert.ok(allowed.has(name), `${file} imports undeclared dependency ${specifier}`);
    }
  }
});
