import fs from 'node:fs';
const src = fs.readFileSync(new URL('../web/overlay.js', import.meta.url), 'utf8');
export const { chunk } = await import('data:text/javascript,' + encodeURIComponent(src.replace(/^import .*$/m, '')));
