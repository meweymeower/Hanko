import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildLevels } from '../src/data/build';
import { loadContent } from '../src/data/load';
import { validateLevels } from '../src/data/validate';

const root = resolve(import.meta.dirname, '..');

let levels;
try {
  levels = buildLevels(loadContent(root));
} catch (e) {
  console.error(`\nDATA BUILD FAILED: ${(e as Error).message}\n`);
  process.exit(1);
}

const errors = validateLevels(levels);
if (errors.length > 0) {
  console.error(`\nDATA VALIDATION FAILED (${errors.length} problem${errors.length === 1 ? '' : 's'}):`);
  for (const e of errors) console.error(`  - ${e}`);
  console.error('');
  process.exit(1);
}

const out = join(root, 'public', 'data');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const l of levels) {
  writeFileSync(join(out, `level-${String(l.level).padStart(2, '0')}.json`), JSON.stringify(l));
}
writeFileSync(join(out, 'manifest.json'), JSON.stringify({ levels: levels.map((l) => l.level) }));

for (const l of levels) {
  console.log(`level ${l.level}: ${l.radicals.length} radicals, ${l.kanji.length} kanji, ${l.vocab.length} vocab`);
}
console.log(`ok: wrote ${levels.length} levels to public/data/`);
