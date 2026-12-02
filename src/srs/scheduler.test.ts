import { describe, expect, it } from 'vitest';
import type { Progress } from '../types';
import { applyReview, droppedStage, intervalMs, isDue, startSrs, stageInfo } from './scheduler';

const H = 3600_000;
const D = 24 * H;
const NOW = 1_000_000_000_000;
const at = (stage: number, extra: Partial<Progress> = {}): Progress => ({
  id: 'k:日', stage, nextReview: NOW, passedAt: stage >= 5 ? 1 : null, startedAt: 0, ...extra,
});

describe('intervals', () => {
  it('match the spec', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((s) => intervalMs(s))).toEqual([
      4 * H, 8 * H, 1 * D, 2 * D, 7 * D, 14 * D, 30 * D, 120 * D,
    ]);
  });
  it('burned has none; invalid stages throw', () => {
    expect(intervalMs(9)).toBeNull();
    expect(() => intervalMs(0)).toThrow();
    expect(() => intervalMs(10)).toThrow();
  });
});

describe('stageInfo', () => {
  it('names every stage', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => stageInfo(s).label)).toEqual([
      'Apprentice 1', 'Apprentice 2', 'Apprentice 3', 'Apprentice 4',
      'Guru 1', 'Guru 2', 'Master', 'Enlightened', 'Burned',
    ]);
    expect(stageInfo(6).group).toBe('guru');
    expect(() => stageInfo(0)).toThrow();
  });
});

describe('startSrs', () => {
  it('enters at Apprentice 1, due in 4 hours', () => {
    expect(startSrs('k:日', NOW)).toEqual({
      id: 'k:日', stage: 1, nextReview: NOW + 4 * H, passedAt: null, startedAt: NOW, reviews: 0, lapses: 0,
    });
  });
});

describe('applyReview: correct', () => {
  it('advances one stage and schedules from now', () => {
    const p = applyReview(at(1), 0, NOW);
    expect(p.stage).toBe(2);
    expect(p.nextReview).toBe(NOW + 8 * H);
  });
  it('walks the whole ladder to burned', () => {
    let p = startSrs('x', NOW);
    const seen = [p.stage];
    while (p.stage < 9) {
      p = applyReview(p, 0, NOW);
      seen.push(p.stage);
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(p.nextReview).toBeNull();
  });
  it('records passedAt the first time Guru is reached only', () => {
    const p = applyReview(at(4, { passedAt: null }), 0, NOW);
    expect(p.stage).toBe(5);
    expect(p.passedAt).toBe(NOW);
    expect(applyReview(p, 0, NOW + 1).passedAt).toBe(NOW);
  });
  it('leaves burned items alone', () => {
    const b = at(9, { nextReview: null });
    expect(applyReview(b, 3, NOW)).toBe(b);
  });
});

describe('droppedStage', () => {
  it('drops one step per two wrong answers (rounded up) below Guru', () => {
    expect(droppedStage(4, 1)).toBe(3);
    expect(droppedStage(4, 2)).toBe(3);
    expect(droppedStage(4, 3)).toBe(2);
  });
  it('drops twice as much at Guru and above', () => {
    expect(droppedStage(5, 1)).toBe(3);
    expect(droppedStage(6, 1)).toBe(4);
    expect(droppedStage(7, 1)).toBe(5);
    expect(droppedStage(8, 1)).toBe(6);
    expect(droppedStage(8, 3)).toBe(4);
  });
  it('never goes below Apprentice 1', () => {
    expect(droppedStage(1, 1)).toBe(1);
    expect(droppedStage(2, 5)).toBe(1);
    expect(droppedStage(5, 10)).toBe(1);
  });
  it('is unchanged with no wrong answers', () => {
    expect(droppedStage(5, 0)).toBe(5);
  });
});

describe('applyReview: incorrect', () => {
  it('drops and reschedules from the new stage', () => {
    const p = applyReview(at(6), 1, NOW);
    expect(p.stage).toBe(4);
    expect(p.nextReview).toBe(NOW + 2 * D);
  });
  it('keeps passedAt after dropping below Guru', () => {
    const p = applyReview(at(5, { passedAt: 123 }), 4, NOW);
    expect(p.stage).toBe(1);
    expect(p.passedAt).toBe(123);
  });
  it('does not mutate its input', () => {
    const before = at(3);
    const copy = { ...before };
    applyReview(before, 1, NOW);
    expect(before).toEqual(copy);
  });
  it('rejects items that were never started', () => {
    expect(() => applyReview(at(0), 0, NOW)).toThrow();
  });
});

describe('isDue', () => {
  it('is due at or after nextReview, never when burned', () => {
    expect(isDue(at(1, { nextReview: NOW }), NOW)).toBe(true);
    expect(isDue(at(1, { nextReview: NOW + 1 }), NOW)).toBe(false);
    expect(isDue(at(9, { nextReview: null }), NOW)).toBe(false);
  });
});

describe('review counters', () => {
  it('counts reviews and lapses; works on old records without counters', () => {
    const p1 = applyReview(at(2), 0, NOW);
    expect([p1.reviews, p1.lapses]).toEqual([1, 0]);
    const p2 = applyReview(p1, 2, NOW);
    expect([p2.reviews, p2.lapses]).toEqual([2, 1]);
  });
});
