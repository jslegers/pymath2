import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const allowed = new Set([
  pkg.name,
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
  ...Object.keys(pkg.optionalDependencies ?? {}),
]);

function stripComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function isVendored(file) {
  const rel = path.relative(path.join(root, 'src'), file);
  return rel.split(path.sep).includes('hy') || rel.includes(`parquet${path.sep}hy`);
}

function isWorkspacePackage(name) {
  return name === '@pymath' || name.startsWith('@pymath/');
}

const sources = fs.readdirSync(path.join(root, 'src'), { recursive: true })
  .filter(f => f.endsWith('.js') && !f.includes('pkg' + path.sep))
  .map(f => path.join(root, 'src', f));

test('source files only import declared dependencies and stay inside the package', () => {
  for (const file of sources) {
    const code = stripComments(fs.readFileSync(file, 'utf8'));

    // Relative imports must stay under src/
    for (const [, specifier] of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.[^'"\n]*)['"]/g)) {
      const target = path.resolve(path.dirname(file), specifier);
      const srcRoot = path.join(root, 'src');
      assert.ok(
        target.startsWith(srcRoot) || isVendored(file),
        `${file} reaches outside src: ${specifier}`,
      );
    }

    // Static package imports: `from 'pkg'` / `import 'pkg'` (not dynamic import())
    // Dynamic import() is allowed for optional features (e.g. apache-arrow when installed for tests).
    for (const [, specifier] of code.matchAll(/(?:^|[^\w$.])import\s+[\s\S]*?\bfrom\s*['"]([^'"\n]+)['"]/gm)) {
      if (specifier.startsWith('.') || specifier.startsWith('node:')) continue;
      const name = specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
      if (isWorkspacePackage(name)) continue;
      if (isVendored(file)) {
        assert.fail(`${file} has static external import ${specifier} — vendored code must be dependency-free`);
      }
      assert.ok(allowed.has(name), `${file} imports undeclared dependency ${specifier}`);
    }
    // bare import 'pkg'
    for (const [, specifier] of code.matchAll(/(?:^|[^\w$.])import\s*['"]([^'"\n]+)['"]/gm)) {
      if (specifier.startsWith('.') || specifier.startsWith('node:')) continue;
      const name = specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
      if (isWorkspacePackage(name)) continue;
      assert.ok(allowed.has(name), `${file} imports undeclared dependency ${specifier}`);
    }
  }
});
