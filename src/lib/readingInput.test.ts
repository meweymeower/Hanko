import { describe, expect, it } from 'vitest';
import { romajiToKana } from './romaji';
import { nextRaw } from './readingInput';

/** Simulate typing one character at a time into the reading box. */
function type(text: string) {
  let raw = '';
  for (const ch of text) raw = nextRaw(raw, { inputType: 'insertText', data: ch, value: '' });
  return raw;
}

describe('nextRaw', () => {
  it('lets natural typing of 三人 work (the case converting the box text would break)', () => {
    expect(romajiToKana(type('sannin'), { flush: true })).toBe('さんにん');
  });
  it('appends typed characters and removes the last one on backspace', () => {
    expect(type('kyo')).toBe('kyo');
    expect(nextRaw('kyo', { inputType: 'deleteContentBackward', data: null, value: 'きょ' })).toBe('ky');
    expect(nextRaw('', { inputType: 'deleteContentBackward', data: null, value: '' })).toBe('');
  });
  it('trusts the box for paste and other edits', () => {
    expect(nextRaw('ka', { inputType: 'insertFromPaste', data: null, value: 'やま' })).toBe('やま');
  });
});
