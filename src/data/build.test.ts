import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { SourceKanji, SourceVocab } from '../types';
import { LEGACY_VOCAB_PER_LEVEL, VOCAB_PER_KANJI, buildLevels } from './build';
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

describe('vocab cap and balance', () => {
  const chars = ['日', '月', '火', '水'];
  const ks = chars.map((c) => sk(c, [c]));
  const plan1 = [{ level: 1, kanji: chars }];

  it('exports a per-kanji cap of 3', () => {
    expect(VOCAB_PER_KANJI).toBe(3);
    expect(LEGACY_VOCAB_PER_LEVEL).toBe(12);
  });

  it('caps a level at 3 words per new kanji', () => {
    // 4 kanji -> cap 12; build 30 distinct words from kanji pairs/singles
    const words = [...chars, ...chars.flatMap((a) => chars.map((b) => a + b)), ...chars.flatMap((a) => chars.flatMap((b) => chars.map((c) => a + b + c)))];
    const unique = [...new Set(words)].map((w, i) => ({ ...sv(w, 1), seq: i + 1 }));
    const lv = buildLevels({ kanji: ks, vocab: unique, plan: plan1, mnemonics: {} });
    expect(lv[0].vocab.length).toBe(VOCAB_PER_KANJI * chars.length);
  });

  it('prefers the new kanji with the fewest words (balance)', () => {
    // 10 kanji so the cap (30) is above the legacy 12; 日 has many high-frequency words, 月 has few low ones
    const cs = ['日', '月', '火', '水', '木', '金', '土', '山', '川', '田'];
    const ks2 = cs.map((c) => sk(c, [c]));
    const vocab: SourceVocab[] = [];
    let seq = 1;
    const add = (w: string, nf: number) => vocab.push({ seq: seq++, word: w, readings: ['あ'], meanings: ['m'], nf });
    for (const b of cs) add('日' + b, 1); // lots of words containing 日 (incl. 日日)
    for (const c of cs.slice(2)) add('月' + c, 5);
    for (const c of cs.slice(2)) add('月' + c + c, 6);
    add('月月月', 7);
    const lv = buildLevels({ kanji: ks2, vocab, plan: [{ level: 1, kanji: cs }], mnemonics: {} });
    const words = lv[0].vocab.map((v) => v.word);
    const n = (ch: string) => words.filter((w) => w.includes(ch)).length;
    expect(words.length).toBeLessThanOrEqual(30);
    // 月 must not be starved by the frequent 日 words
    expect(n('月')).toBeGreaterThanOrEqual(3);
    // without balancing, the nf=1 日 words would fill the whole cap and 月 would stay at its coverage word
    expect(words.filter((w) => w.startsWith('日')).length).toBeLessThan(words.length);
  });

  it('goes above the legacy 12 up to the per-kanji cap', () => {
    const cs = ['日', '月', '火', '水', '木', '金', '土', '山', '川', '田'];
    const ks2 = cs.map((c) => sk(c, [c]));
    const vocab = cs.flatMap((a, i) => cs.map((b, j) => sv(a + b, 1 + ((i + j) % 4))).map((v, k) => ({ ...v, seq: i * 20 + k + 1 })));
    const uniq = vocab.filter((v, i, a) => a.findIndex((x) => x.word === v.word) === i);
    const lv = buildLevels({ kanji: ks2, vocab: uniq, plan: [{ level: 1, kanji: cs }], mnemonics: {} });
    expect(lv[0].vocab.length).toBe(30);
    expect(lv[0].vocab.length).toBeGreaterThan(LEGACY_VOCAB_PER_LEVEL);
  });
});

describe('component override', () => {
  const plan = [{ level: 1, kanji: ['日', '月'] }, { level: 2, kanji: ['明'] }];

  it('replaces components for radicals and requires', () => {
    const lv = buildLevels({ kanji, vocab: [], plan, mnemonics: {}, components: { '明': ['月'] } });
    expect(lv[1].kanji[0].requires).toEqual(['r:月']);
    // a curated glyph the source never lists becomes a radical at the kanji's level
    const lv2 = buildLevels({ kanji, vocab: [], plan, mnemonics: {}, components: { '明': ['日', '目'] } });
    expect(lv2[1].radicals.map((r) => r.char)).toEqual(['目']);
    expect(lv2[1].kanji[0].requires).toEqual(['r:日', 'r:目']);
  });

  it('changes nothing when there is no override', () => {
    const base = buildLevels({ kanji, vocab: [sv('日月')], plan, mnemonics: {} });
    expect(buildLevels({ kanji, vocab: [sv('日月')], plan, mnemonics: {}, components: {} })).toEqual(base);
    expect(buildLevels({ kanji, vocab: [sv('日月')], plan, mnemonics: {}, components: { '火': ['火'] } })).toEqual(base);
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
