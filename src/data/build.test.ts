import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { SourceKanji, SourceVocab } from '../types';
import { buildLevels } from './build';
import { loadContent } from './load';
import { validateLevels } from './validate';

const sk = (char: string, components: string[]): SourceKanji => ({
  char, jlpt: 5, strokes: 1, meanings: [`m-${char}`], on: ['あ'], kun: [], components,
});
const sv = (word: string, nf = 1): SourceVocab => ({ seq: word.charCodeAt(0), word, readings: ['あ'], meanings: ['m'], nf });

const kanji = [sk('日', ['日']), sk('月', ['月']), sk('明', ['日', '月'])];

describe('buildLevels', () => {
  const plan = [{ level: 1, kanji: ['日', '月'] }, { level: 2, kanji: ['明'] }];

  it('introduces each radical once, in the first level that uses it', () => {
    const lv = buildLevels({ kanji, vocab: [], plan, mnemonics: {} });
    expect(lv[0].radicals.map((r) => r.char)).toEqual(['日', '月']);
    expect(lv[1].radicals).toEqual([]);
    expect(lv[1].kanji[0].requires).toEqual(['r:日', 'r:月']);
  });

  it('puts a word in the level where its last kanji is taught', () => {
    const lv = buildLevels({ kanji, vocab: [sv('日'), sv('日月'), sv('明日')], plan, mnemonics: {} });
    expect(lv[0].vocab.map((v) => v.word)).toEqual(['日', '日月']);
    expect(lv[1].vocab.map((v) => v.word)).toEqual(['明日']);
  });

  it('never picks words with kanji outside the plan', () => {
    const lv = buildLevels({ kanji, vocab: [sv('日火')], plan, mnemonics: {} });
    expect(lv.flatMap((l) => l.vocab)).toEqual([]);
  });

  it('honours the vocab blocklist and uses authored text', () => {
    const lv = buildLevels({
      kanji, vocab: [sv('日'), sv('月')], plan,
      excludeVocab: ['日'],
      mnemonics: { 1: { 'r:日': { meanings: ['sun'], meaning: 'sun radical' }, 'k:日': { meanings: ['day'], asked: 'kun', meaning: 'a', reading: 'b' } } },
    });
    expect(lv[0].vocab.map((v) => v.word)).toEqual(['月']);
    expect(lv[0].radicals[0]).toMatchObject({ meanings: ['sun'], mnemonic: { meaning: 'sun radical' } });
    expect(lv[0].kanji[0]).toMatchObject({ meanings: ['day'], asked: 'kun', mnemonic: { meaning: 'a', reading: 'b' } });
  });

  it('leaves missing authored text empty so validation catches it', () => {
    const lv = buildLevels({ kanji, vocab: [], plan, mnemonics: {} });
    expect(validateLevels(lv).join('\n')).toMatch(/r:日 has no meaning/);
  });

  it('throws on unknown or repeated kanji in the plan', () => {
    expect(() => buildLevels({ kanji, vocab: [], plan: [{ level: 1, kanji: ['火'] }], mnemonics: {} })).toThrow(/not in the source/);
    expect(() => buildLevels({ kanji, vocab: [], plan: [{ level: 1, kanji: ['日'] }, { level: 2, kanji: ['日'] }], mnemonics: {} })).toThrow(/twice/);
  });
});

describe('real content', () => {
  const levels = buildLevels(loadContent(resolve(import.meta.dirname, '../..')));

  it('builds and validates with zero problems', () => {
    expect(validateLevels(levels)).toEqual([]);
  });
  it('has the expected shape', () => {
    expect(levels.map((l) => l.level)).toEqual(levels.map((_, i) => i + 1));
    expect(levels.length).toBeGreaterThanOrEqual(2);
    for (const l of levels) {
      expect(l.kanji.length).toBeGreaterThanOrEqual(8);
      expect(l.kanji.length).toBeLessThanOrEqual(10);
      if (l.level <= 27) expect(l.vocab.length).toBeGreaterThan(0); // later levels have rarer kanji and can have none
    }
    expect(levels.flatMap((l) => l.vocab).length).toBeGreaterThan(1000);
  });
});
