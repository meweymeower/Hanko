import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, sanitizeSettings, saveSettings } from './settings';

describe('settings', () => {
  it('defaults for missing or junk data', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings('x')).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings({ lessonBatch: 'many', reviewOrder: 'chaos', autoAudio: 1, reviewBatch: -3 })).toEqual(DEFAULT_SETTINGS);
  });
  it('keeps valid values and rejects out-of-range ones', () => {
    expect(sanitizeSettings({ lessonBatch: 8, reviewBatch: 0, reviewOrder: 'weakest', autoAudio: true })).toEqual({
      lessonBatch: 8, reviewBatch: 0, reviewOrder: 'weakest', autoAudio: true,
    });
    expect(sanitizeSettings({ lessonBatch: 99 }).lessonBatch).toBe(DEFAULT_SETTINGS.lessonBatch);
  });
  it('round-trips through storage and survives corrupt storage', () => {
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    saveSettings({ ...DEFAULT_SETTINGS, lessonBatch: 3 }, st);
    expect(loadSettings(st).lessonBatch).toBe(3);
    mem.set('hanko.settings', '{not json');
    expect(loadSettings(st)).toEqual(DEFAULT_SETTINGS);
  });
});
