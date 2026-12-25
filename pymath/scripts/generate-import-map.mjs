/** Writes an import map for every @pymath export into the browser fixture. */
import fs from 'node:fs';
import path from 'node:path';

const repos = path.resolve(import.meta.dirname ?? path.dirname(new URL(import.meta.url).pathname), '../..');
const imports = {};
for (const dir of fs.readdirSync(repos)) {
  const file = path.join(repos, dir, 'package.json');
  if (dir === 'node_modules' || !fs.existsSync(file)) continue;
  const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const [key, target] of Object.entries(pkg.exports ?? {})) {
    const value = typeof target === 'string' ? target : target.browser ?? target.default;
    imports[pkg.name + key.slice(1)] = `/${dir}/${value.slice(2)}`;
  }
}
const fixture = path.join(repos, 'pymath/tests/browser/fixture.html');
const tag = `<script type="importmap">${JSON.stringify({ imports })}</script>`;
const html = fs.readFileSync(fixture, 'utf8').replace(/\n?\s*<script type="importmap">.*<\/script>/, '');
fs.writeFileSync(fixture, html.replace('</head>', `  ${tag}\n</head>`));
console.log(`import map: ${Object.keys(imports).length} entries`);
