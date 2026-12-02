import { describe, expect, it } from 'vitest';
import type { Progress } from '../types';
import { availableLessons, levelProgress, unlockedLevels, type ItemRef } from './unlock';

const item = (id: string, type: ItemRef['type'], level: number, requires: string[] = []): ItemRef => ({
  id, type, level, requires,
});

// level 1: radicals r1, r2; kanji k1 (r1), k2 (r2); vocab v1 (k1, k2)
// level 2: radical r3; kanji k3 (r3, r1); vocab v2 (k3)
const items: ItemRef[] = [
  item('v1', 'vocab', 1, ['k1', 'k2']),
  item('k2', 'kanji', 1, ['r2']),
  item('k1', 'kanji', 1, ['r1']),
  item('r2', 'radical', 1),
  item('r1', 'radical', 1),
  item('r3', 'radical', 2),
  item('k3', 'kanji', 2, ['r3', 'r1']),
  item('v2', 'vocab', 2, ['k3']),
];

const prog = (passed: string[] = [], started: string[] = []) => {
  const m = new Map<string, Progress>();
  for (const id of started) m.set(id, { id, stage: 2, nextReview: 0, passedAt: null, startedAt: 0 });
  for (const id of passed) m.set(id, { id, stage: 5, nextReview: 0, passedAt: 1, startedAt: 0 });
  return m;
};
const ids = (xs: ItemRef[]) => xs.map((x) => x.id);

describe('availableLessons', () => {
  it('at the start only the first level radicals are available, in order', () => {
    expect(ids(availableLessons(items, prog()))).toEqual(['r2', 'r1']);
  });
  it('a kanji unlocks only when ALL its radicals reached Guru', () => {
    expect(ids(availableLessons(items, prog(['r1'], ['r2'])))).toEqual(['k1']);
    expect(ids(availableLessons(items, prog(['r1', 'r2'])))).toEqual(['k2', 'k1']);
  });
  it('apprentice radicals do not unlock kanji', () => {
    expect(ids(availableLessons(items, prog([], ['r1', 'r2'])))).toEqual([]);
  });
  it('vocab unlocks when all its kanji reached Guru', () => {
    const p = prog(['r1', 'r2', 'k1'], []);
    expect(ids(availableLessons(items, p))).toEqual(['k2']);
    // all level 1 kanji passed => level 2 radical r3 opens too
    expect(ids(availableLessons(items, prog(['r1', 'r2', 'k1', 'k2'])))).toEqual(['v1', 'r3']);
  });
  it('does not offer started items again', () => {
    expect(ids(availableLessons(items, prog([], ['r1'])))).toEqual(['r2']);
  });
  it('a dropped Guru item stays passed (no re-lock)', () => {
    const p = prog(['r1']);
    p.set('r1', { ...p.get('r1')!, stage: 2 }); // dropped, but passedAt is kept
    expect(ids(availableLessons(items, p))).toContain('r2');
    expect(ids(availableLessons(items, prog(['r1', 'r2'])))).toContain('k1');
  });
  it('level 2 stays closed below 90% of level 1 kanji', () => {
    const p = prog(['r1', 'r2', 'k1']); // 1 of 2 level-1 kanji passed
    expect(ids(availableLessons(items, p))).toEqual(['k2']);
    expect(ids(availableLessons(items, p))).not.toContain('r3');
  });
});

describe('level unlock', () => {
  const nine = Array.from({ length: 9 }, (_, i) => item(`k${i}`, 'kanji', 1, ['r']));
  const two = [...nine, item('r', 'radical', 1), item('x', 'radical', 2)];

  it('the first level is always open', () => {
    expect([...unlockedLevels(two, prog())]).toEqual([1]);
  });
  it('needs 90%: 8 of 9 is not enough, 9 of 9 is', () => {
    const eight = nine.slice(0, 8).map((k) => k.id);
    expect(unlockedLevels(two, prog(eight)).has(2)).toBe(false);
    expect(unlockedLevels(two, prog([...eight, 'k8'])).has(2)).toBe(true);
  });
  it('10 kanji: 9 is exactly 90% and opens the next level', () => {
    const ten = Array.from({ length: 10 }, (_, i) => item(`t${i}`, 'kanji', 1, ['r']));
    const all = [...ten, item('x', 'radical', 2)];
    expect(unlockedLevels(all, prog(ten.slice(0, 8).map((k) => k.id))).has(2)).toBe(false);
    expect(unlockedLevels(all, prog(ten.slice(0, 9).map((k) => k.id))).has(2)).toBe(true);
  });
  it('level 2 radicals appear once level 1 is at 90%', () => {
    const p = prog(nine.map((k) => k.id));
    expect(ids(availableLessons(two, p))).toContain('x');
    expect(ids(availableLessons(two, prog()))).not.toContain('x');
  });
  it('levels open in sequence only', () => {
    const three = [...two, item('k-l2', 'kanji', 2, ['x']), item('k-l3', 'kanji', 3, ['x']), item('y', 'radical', 3)];
    expect(unlockedLevels(three, prog()).has(3)).toBe(false);
    expect(unlockedLevels(three, prog(nine.map((k) => k.id))).has(3)).toBe(false); // level 2 has no kanji passed
  });
});

describe('levelProgress', () => {
  it('counts passed kanji only', () => {
    expect(levelProgress(items, prog(['k1', 'r1']), 1)).toEqual({ total: 2, passed: 1 });
    expect(levelProgress(items, prog(), 2)).toEqual({ total: 1, passed: 0 });
  });
});
