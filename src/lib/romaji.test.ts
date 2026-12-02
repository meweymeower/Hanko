import { describe, expect, it } from 'vitest';
import { romajiToKana as k } from './romaji';

const final = (s: string) => k(s, { flush: true });

describe('romajiToKana', () => {
  it('converts basic syllables', () => {
    expect(k('ka')).toBe('か');
    expect(k('sakura')).toBe('さくら');
    expect(k('watashi')).toBe('わたし');
    expect(k('wo')).toBe('を');
  });

  it('accepts both Hepburn and kunrei spellings', () => {
    expect(k('shi')).toBe('し');
    expect(k('si')).toBe('し');
    expect(k('chi')).toBe('ち');
    expect(k('ti')).toBe('ち');
    expect(k('tsu')).toBe('つ');
    expect(k('tu')).toBe('つ');
    expect(k('fu')).toBe('ふ');
    expect(k('hu')).toBe('ふ');
    expect(k('ji')).toBe('じ');
    expect(k('zi')).toBe('じ');
    expect(k('di')).toBe('ぢ');
    expect(k('du')).toBe('づ');
  });

  it('handles digraphs', () => {
    expect(k('kya')).toBe('きゃ');
    expect(k('kyu')).toBe('きゅ');
    expect(k('kyo')).toBe('きょ');
    expect(k('sho')).toBe('しょ');
    expect(k('sha')).toBe('しゃ');
    expect(k('cha')).toBe('ちゃ');
    expect(k('tyu')).toBe('ちゅ');
    expect(k('ja')).toBe('じゃ');
    expect(k('jo')).toBe('じょ');
    expect(k('nya')).toBe('にゃ');
    expect(k('ryo')).toBe('りょ');
    expect(k('pyo')).toBe('ぴょ');
    expect(k('gya')).toBe('ぎゃ');
    expect(k('byu')).toBe('びゅ');
  });

  it('handles long vowels as plain sequences', () => {
    expect(k('toukyou')).toBe('とうきょう');
    expect(k('oosaka')).toBe('おおさか');
    expect(k('yuuki')).toBe('ゆうき');
    expect(k('ii')).toBe('いい');
    expect(k('sensei')).toBe('せんせい');
    expect(k('o-')).toBe('おー');
  });

  it('makes small tsu from doubled consonants and tch', () => {
    expect(k('kitte')).toBe('きって');
    expect(k('zasshi')).toBe('ざっし');
    expect(k('gakkou')).toBe('がっこう');
    expect(k('motto')).toBe('もっと');
    expect(k('ippai')).toBe('いっぱい');
    expect(k('matcha')).toBe('まっちゃ');
    expect(k('xtsu')).toBe('っ');
    expect(k('ltu')).toBe('っ');
  });

  it('handles small kana', () => {
    expect(k('xya')).toBe('ゃ');
    expect(k('xa')).toBe('ぁ');
  });

  describe('n', () => {
    it('is ん before a consonant', () => {
      expect(final('shinbun')).toBe('しんぶん');
      expect(k('kanji')).toBe('かんじ');
      expect(k('nihongo')).toBe('にほんご');
    });
    it('is a syllable before a vowel or y', () => {
      expect(final('kinen')).toBe('きねん');
      expect(k('honya')).toBe('ほにゃ');
    });
    it('nn and n\' give ん', () => {
      expect(k('nn')).toBe('ん');
      expect(final("kin'en")).toBe('きんえん');
      expect(k('kannji')).toBe('かんじ');
    });
    it('nn before a vowel is ん + the next syllable', () => {
      expect(k('konnichiha')).toBe('こんにちは');
      expect(final('kinnen')).toBe('きんねん');
      expect(k('onna')).toBe('おんな');
    });
    it('trailing n stays pending live, becomes ん when flushed', () => {
      expect(k('kon')).toBe('こn');
      expect(final('kon')).toBe('こん');
      expect(final('hon')).toBe('ほん');
      expect(final('shinbun')).toBe('しんぶん');
      expect(final('nn')).toBe('ん');
    });
  });

  it('leaves unfinished sequences as typed while live', () => {
    expect(k('k')).toBe('k');
    expect(k('sh')).toBe('sh');
    expect(k('ky')).toBe('ky');
    expect(k('kak')).toBe('かk');
    expect(k('kk')).toBe('っk');
  });

  it('is case-insensitive and passes other characters through', () => {
    expect(k('KYOU')).toBe('きょう');
    expect(k('あa')).toBe('ああ');
    expect(k('ニホン')).toBe('ニホン');
    expect(k('')).toBe('');
  });

  it('is stable when applied to its own output', () => {
    for (const s of ['toukyou', 'konnichiha', 'zasshi', 'kyou']) {
      expect(final(final(s))).toBe(final(s));
    }
  });
});
