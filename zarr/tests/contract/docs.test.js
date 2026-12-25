import test from 'node:test';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const readme = fs.readFileSync(new URL('README.md', root), 'utf8');
const blocks = [...readme.matchAll(/```js\n([\s\S]*?)```/g)].map(m => m[1]);

test('every JavaScript example in README.md runs', async t => {
  for (const [i, code] of blocks.entries()) {
    const file = new URL(`.readme-${process.pid}-${i}.mjs`, import.meta.url);
    fs.writeFileSync(file, code);
    t.after(() => fs.rmSync(file, { force: true }));
    await import(file.href);
  }
});
