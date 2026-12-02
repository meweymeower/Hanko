import { describe, expect, it } from 'vitest';
import type { Item } from '../types';
import { searchItems, usedBy } from './search';

const items = [
  { id: 'r:山', type: 'radical', level: 1, char: '山', meanings: ['mountain'], requires: [], mnemonic: { meaning: '' } },
  { id: 'k:山', type: 'kanji', level: 1, char: '山', jlpt: 5, meanings: ['mountain'], requires: ['r:山'], readings: { on: ['さん'], kun: ['やま'] }, asked: 'kun', mnemonic: { meaning: '', reading: '' } },
  { id: 'k:日', type: 'kanji', level: 1, char: '日', jlpt: 5, meanings: ['day', 'sun'], requires: [], readings: { on: ['にち'], kun: ['ひ'] }, asked: 'on', mnemonic: { meaning: '', reading: '' } },
  { id: 'v:火山', type: 'vocab', level: 1, word: '火山', meanings: ['volcano'], readings: ['かざん'], requires: ['k:山'], jmdict: 1 },
  { id: 'v:日本', type: 'vocab', level: 1, word: '日本', meanings: ['Japan'], readings: ['にほん', 'にっぽん'], requires: [], jmdict: 2 },
] as Item[];
const ids = (xs: Item[]) => xs.map((x) => x.id);

describe('searchItems', () => {
  it('finds by glyph, exact first', () => {
    expect(ids(searchItems(items, '山'))).toEqual(['r:山', 'k:山', 'v:火山']);
  });
  it('finds by meaning, case-insensitively, exact before partial', () => {
    expect(ids(searchItems(items, 'Mountain'))).toEqual(['r:山', 'k:山']);
    expect(ids(searchItems(items, 'volc'))).toEqual(['v:火山']);
  });
  it('finds by romaji or kana reading', () => {
    expect(ids(searchItems(items, 'yama'))).toEqual(['k:山']);
    expect(ids(searchItems(items, 'にほ'))).toEqual(['v:日本']);
    expect(ids(searchItems(items, 'nippon'))).toEqual(['v:日本']);
    expect(ids(searchItems(items, 'nihon'))).toEqual(['v:日本']);
  });
  it('returns nothing for empty or unmatched queries', () => {
    expect(searchItems(items, '  ')).toEqual([]);
    expect(searchItems(items, 'zzzz')).toEqual([]);
  });
});

describe('usedBy', () => {
  it('lists dependants', () => {
    expect(ids(usedBy(items, items[0]))).toEqual(['k:山']);
    expect(ids(usedBy(items, items[1]))).toEqual(['v:火山']);
    expect(usedBy(items, items[4])).toEqual([]);
  });
});
