/** Regenerates docs/API.md from the package's real export surface. Always run before tests/commit. */
import fs from 'node:fs';
import { renderApi } from './api-surface.mjs';

const target = new URL('../docs/API.md', import.meta.url);
const text = await renderApi();
fs.mkdirSync(new URL('.', target), { recursive: true });
fs.writeFileSync(target, text);
const rel = target.pathname.split('/').slice(-3).join('/');
console.log(`docs: wrote ${rel} (${text.split('\n').length} lines)`);
