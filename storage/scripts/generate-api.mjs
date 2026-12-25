/** Regenerates docs/API.md from the package's real export surface. Run: npm run docs */
import fs from 'node:fs';
import { renderApi } from './api-surface.mjs';

fs.writeFileSync(new URL('../docs/API.md', import.meta.url), await renderApi());
