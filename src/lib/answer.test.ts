import { describe, expect, it } from 'vitest';
import { checkMeaning, checkReading, editDistance, maxTypos, normalizeMeaning } from './answer';

describe('normalizeMeaning', () => {
  it('lowercases, trims, collapses spaces and punctuation', () => {
    expect(normalizeMeaning('  Big   Dog! ')).toBe('big dog');
    expect(normalizeMeaning('well-known')).toBe('well known');
  });
  it('ignores a leading "to" and articles', () => {
    expect(normalizeMeaning('to eat')).toBe('eat');
    expect(normalizeMeaning('a person')).toBe('person');
    expect(normalizeMeaning('the mountain')).toBe('mountain');
    expect(normalizeMeaning('to')).toBe('to');
  });
});

describe('editDistance', () => {
  it('counts insert, delete, substitute and adjacent swap as one', () => {
    expect(editDistance('mountain', 'mountian')).toBe(1);
    expect(editDistance('mountain', 'mountan')).toBe(1);
    expect(editDistance('mountain', 'mountaim')).toBe(1);
    expect(editDistance('abc', 'abc')).toBe(0);
    expect(editDistance('', 'abc')).toBe(3);
  });
});

describe('maxTypos', () => {
  it('scales with length', () => {
    expect([1, 3, 4, 6, 7, 12].map(maxTypos)).toEqual([0, 0, 1, 1, 2, 2]);
  });
});

describe('checkMeaning', () => {
  const accepted = ['mountain', 'hill'];

  it('is case-insensitive and ignores surrounding whitespace', () => {
    expect(checkMeaning('MOUNTAIN', accepted).correct).toBe(true);
    expect(checkMeaning('  Mountain  ', accepted).correct).toBe(true);
  });
  it('accepts any listed synonym', () => {
    expect(checkMeaning('hill', accepted)).toMatchObject({ correct: true, typo: false, match: 'hill' });
  });
  it('tolerates small typos on longer words and flags them', () => {
    expect(checkMeaning('mountian', accepted)).toMatchObject({ correct: true, typo: true, match: 'mountain' });
    expect(checkMeaning('mountan', accepted).correct).toBe(true);
  });
  it('allows no typos on short words', () => {
    expect(checkMeaning('te', ['ten']).correct).toBe(false);
    expect(checkMeaning('tan', ['ten']).correct).toBe(false);
    expect(checkMeaning('ten', ['ten']).correct).toBe(true);
  });
  it('rejects clearly wrong answers and empty input', () => {
    expect(checkMeaning('river', accepted).correct).toBe(false);
    expect(checkMeaning('', accepted).correct).toBe(false);
    expect(checkMeaning('   ', accepted).correct).toBe(false);
  });
  it('accepts verbs with or without "to"', () => {
    expect(checkMeaning('eat', ['to eat']).correct).toBe(true);
    expect(checkMeaning('to eat', ['to eat']).correct).toBe(true);
    expect(checkMeaning('to eat', ['eat']).correct).toBe(true);
  });
  it('never treats another item\'s exact meaning as a typo', () => {
    // "mouth" is one swap away from "month"
    expect(checkMeaning('mouth', ['month']).correct).toBe(true);
    expect(checkMeaning('mouth', ['month'], { otherMeanings: ['mouth', 'sun'] }).correct).toBe(false);
    expect(checkMeaning('fire', ['five'], { otherMeanings: ['fire'] }).correct).toBe(false);
  });
  it('still accepts its own meaning when another item shares it', () => {
    expect(checkMeaning('one', ['one'], { otherMeanings: ['one'] }).correct).toBe(true);
  });
});

describe('checkReading', () => {
  it('accepts exact kana', () => {
    expect(checkReading('やま', ['やま'])).toBe('correct');
  });
  it('converts romaji, including a trailing n', () => {
    expect(checkReading('yama', ['やま'])).toBe('correct');
    expect(checkReading('hon', ['ほん'])).toBe('correct');
    expect(checkReading('kyou', ['きょう'])).toBe('correct');
  });
  it('accepts any listed reading', () => {
    expect(checkReading('nichi', ['にち', 'じつ'])).toBe('correct');
    expect(checkReading('jitsu', ['にち', 'じつ'])).toBe('correct');
  });
  it('is an exact match, not fuzzy', () => {
    expect(checkReading('yamaa', ['やま'])).toBe('incorrect');
    expect(checkReading('yam', ['やま'])).toBe('incorrect');
    expect(checkReading('', ['やま'])).toBe('incorrect');
  });
  it('treats leftover romaji as wrong', () => {
    expect(checkReading('yamk', ['やま'])).toBe('incorrect');
  });
  it('treats katakana as the same as hiragana', () => {
    expect(checkReading('ヤマ', ['やま'])).toBe('correct');
    expect(checkReading('やま', ['ヤマ'])).toBe('correct');
  });
  it('returns retry for a valid but unasked reading', () => {
    expect(checkReading('san', ['やま'], ['さん', 'せん'])).toBe('retry');
    expect(checkReading('さん', ['やま'], ['さん'])).toBe('retry');
  });
  it('asked reading wins over alternates; unknown stays incorrect', () => {
    expect(checkReading('shi', ['し'], ['し'])).toBe('correct');
    expect(checkReading('ku', ['やま'], ['さん'])).toBe('incorrect');
  });
});
