/** Regenerates docs/API.md from the package's real export surface. Run: npm run docs */
import fs from 'node:fs';
import { renderApi } from './api-surface.mjs';

const target = new URL('../docs/API.md', import.meta.url);
const text = await renderApi();
fs.writeFileSync(target, text);
console.log(`Wrote ${target.pathname}`);
