import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { BuildInput } from './build';
import type { LevelPlan, MnemonicFile, SourceKanji, SourceVocab } from '../types';

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;

/** Read everything the build needs from the content/ folder (Node only). */
export function loadContent(root: string): BuildInput {
  const dir = join(root, 'content');
  const mnemonics: Record<number, MnemonicFile> = {};
  for (const f of readdirSync(join(dir, 'mnemonics'))) {
    const m = /^level-(\d+)\.json$/.exec(f);
    if (m) mnemonics[Number(m[1])] = readJson<MnemonicFile>(join(dir, 'mnemonics', f));
  }
  return {
    kanji: readJson<SourceKanji[]>(join(dir, 'source', 'kanji.json')),
    vocab: readJson<SourceVocab[]>(join(dir, 'source', 'vocab.json')),
    plan: readJson<LevelPlan[]>(join(dir, 'levels.json')),
    mnemonics,
    excludeVocab: readJson<string[]>(join(dir, 'vocab-exclude.json')),
    components: existsSync(join(dir, 'components.json')) ? readJson<Record<string, string[]>>(join(dir, 'components.json')) : {},
  };
}
