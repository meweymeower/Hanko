import { describe, expect, it } from 'vitest';
import type { Kanji, LevelData, Radical, Vocab } from '../types';
import { validateLevels } from './validate';

const radical = (char: string, level = 1, over: Partial<Radical> = {}): Radical => ({
  id: `r:${char}`, type: 'radical', level, char, meanings: ['thing'], requires: [], mnemonic: { meaning: 'm' }, ...over,
});
const kanji = (char: string, level = 1, requires: string[] = ['r:a'], over: Partial<Kanji> = {}): Kanji => ({
  id: `k:${char}`, type: 'kanji', level, char, jlpt: 5, meanings: [`m-${char}`], requires,
  readings: { on: ['あ'], kun: [] }, asked: 'on', mnemonic: { meaning: 'm', reading: 'r' }, ...over,
});
const vocab = (word: string, level = 1, requires: string[] = ['k:日'], over: Partial<Vocab> = {}): Vocab => ({
  id: `v:${word}`, type: 'vocab', level, word, meanings: ['m'], readings: ['ひ'], jmdict: 1, requires, ...over,
});

const good = (): LevelData[] => [
  { level: 1, radicals: [radical('a')], kanji: [kanji('日')], vocab: [vocab('日')] },
  { level: 2, radicals: [radical('b', 2)], kanji: [kanji('月', 2, ['r:a', 'r:b'])], vocab: [vocab('日月', 2, ['k:日', 'k:月'])] },
];

describe('validateLevels', () => {
  it('accepts valid data', () => {
    expect(validateLevels(good())).toEqual([]);
  });

  it('fails when two kanji share a primary meaning (alternatives may overlap)', () => {
    const d = good();
    d[1].kanji[0].meanings = ['M-日 ', 'other'];
    expect(validateLevels(d).join('\n')).toMatch(/share the primary meaning/);
    d[1].kanji[0].meanings = ['other', 'm-日'];
    expect(validateLevels(d)).toEqual([]);
  });
  it('fails when a vocab word uses a kanji taught in a later level', () => {
    const l = good();
    l[0].vocab.push(vocab('月', 1, ['k:月']));
    expect(validateLevels(l).join('\n')).toMatch(/v:月 \(level 1\) uses kanji 月 not taught until level 2/);
  });

  it('fails when a vocab word uses a kanji that is not taught at all', () => {
    const l = good();
    l[0].vocab.push(vocab('日火', 1, ['k:日']));
    expect(validateLevels(l).join('\n')).toMatch(/uses kanji 火 which is not taught/);
  });

  it('fails when a kanji uses an untaught (later-level) radical', () => {
    const l = good();
    l[0].kanji[0].requires = ['r:a', 'r:b'];
    expect(validateLevels(l).join('\n')).toMatch(/k:日 \(level 1\) uses untaught radical r:b \(level 2\)/);
  });

  it('fails when a kanji uses a radical that does not exist', () => {
    const l = good();
    l[0].kanji[0].requires = ['r:zzz'];
    expect(validateLevels(l).join('\n')).toMatch(/unknown radical r:zzz/);
  });

  it('fails when a kanji has no radicals', () => {
    const l = good();
    l[0].kanji[0].requires = [];
    expect(validateLevels(l).join('\n')).toMatch(/k:日 has no radicals/);
  });

  it('fails when an item has no meaning', () => {
    for (const bad of [[], ['  ']]) {
      const l = good();
      l[0].radicals[0].meanings = bad;
      expect(validateLevels(l).join('\n')).toMatch(/r:a has no meaning/);
    }
    const l2 = good();
    l2[0].kanji[0].meanings = [];
    expect(validateLevels(l2).join('\n')).toMatch(/k:日 has no meaning/);
    const l3 = good();
    l3[0].vocab[0].meanings = [];
    expect(validateLevels(l3).join('\n')).toMatch(/v:日 has no meaning/);
  });

  it('fails when a kanji has no reading of the asked type', () => {
    const l = good();
    l[0].kanji[0].readings = { on: [], kun: ['ひ'] };
    expect(validateLevels(l).join('\n')).toMatch(/k:日 has no on reading/);
  });

  it('fails when a vocab word has no reading', () => {
    const l = good();
    l[0].vocab[0].readings = [];
    expect(validateLevels(l).join('\n')).toMatch(/v:日 has no reading/);
  });

  it('fails on repeated ids, within and across levels', () => {
    const l = good();
    l[0].kanji.push(kanji('日'));
    expect(validateLevels(l).join('\n')).toMatch(/duplicate id k:日/);
    const l2 = good();
    l2[1].vocab.push(vocab('日', 2));
    expect(validateLevels(l2).join('\n')).toMatch(/duplicate id v:日/);
  });

  it('fails when mnemonics are missing', () => {
    const l = good();
    l[0].radicals[0].mnemonic.meaning = '';
    l[0].kanji[0].mnemonic = { meaning: '', reading: ' ' };
    const msg = validateLevels(l).join('\n');
    expect(msg).toMatch(/r:a has no meaning mnemonic/);
    expect(msg).toMatch(/k:日 has no meaning mnemonic/);
    expect(msg).toMatch(/k:日 has no reading mnemonic/);
  });

  it('fails on empty levels and bad numbering', () => {
    const l = good();
    l[1].kanji = [];
    expect(validateLevels(l).join('\n')).toMatch(/level 2 has no kanji/);
    const l2 = good();
    l2[1].level = 5;
    expect(validateLevels(l2).join('\n')).toMatch(/numbered 1\.\.n/);
  });

  it('reports every problem, not just the first', () => {
    const l = good();
    l[0].radicals[0].meanings = [];
    l[0].vocab[0].readings = [];
    expect(validateLevels(l).length).toBeGreaterThanOrEqual(2);
  });
});
