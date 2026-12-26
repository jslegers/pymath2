import { access, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const geometry = JSON.parse(await readFile(path.join(root, 'geometry/package.json'), 'utf8'));
if (!geometry.dependencies?.['sql.js']) {
  console.error('sql.js is not declared as a production dependency of @pymath/geometry.');
  process.exitCode = 1;
} else if (!(geometry.bundledDependencies ?? []).includes('sql.js')) {
  console.error('sql.js is not listed in bundledDependencies; published geometry packages may omit the SQLite runtime.');
  process.exitCode = 1;
} else {
  try {
    const packageJson = path.join(root, 'node_modules/sql.js/package.json');
    const pkg = JSON.parse(await readFile(packageJson, 'utf8'));
    await access(path.join(root, 'node_modules/sql.js/dist/sql-wasm.js'));
    await access(path.join(root, 'node_modules/sql.js/dist/sql-wasm.wasm'));
    console.log(`sql.js ${pkg.version} is installed; JavaScript and WebAssembly runtime files are present.`);
    console.log('The dependency is configured to be included when @pymath/geometry is packed for distribution.');
  } catch {
    console.error('sql.js is declared and configured for bundling, but is not installed locally. Run npm ci, then npm run verify:sqljs-bundle.');
    process.exitCode = 1;
  }
}
