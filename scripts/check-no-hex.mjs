// Fails when a hex colour literal appears in preview or component code.
// Colours must come from CSS variables (spec roles in the preview, @theme tokens in the app).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const DIRS = ['src/preview', 'src/components'];
const EXT = new Set(['.ts', '.tsx', '.css', '.js', '.jsx']);
// Token files may define raw values. None exist today; list them here if one is ever added.
const ALLOW = new Set([]);
// '#' preceded by a word char or '&' is an anchor or HTML entity, not a colour.
const HEX = /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![\w-])/g;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (EXT.has(extname(p))) yield p;
  }
}

let found = 0;
for (const d of DIRS) {
  for (const file of walk(join(root, d))) {
    const rel = relative(root, file);
    if (ALLOW.has(rel)) continue;
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      for (const m of line.matchAll(HEX)) {
        found++;
        console.error(`${rel}:${i + 1}: hex literal ${m[0]}`);
      }
    });
  }
}
if (found) {
  console.error(`\ncheck:no-hex failed: ${found} hex literal(s). Use a CSS variable or a Tailwind token.`);
  process.exit(1);
}
console.log('check:no-hex ok: no hex literals in src/preview or src/components');
