import { describe, expect, it } from 'vitest';
import type { Item, Progress } from '../types';
import { dueItems, levelBreakdown, upcomingByDay, upcomingByHour } from './stats';

const H = 3600_000;
const NOW = 1_000_000_000_000;
const p = (id: string, stage: number, nextReview: number | null): Progress => ({ id, stage, nextReview, passedAt: null, startedAt: 0 });
const map = (...ps: Progress[]) => new Map(ps.map((x) => [x.id, x]));

describe('dueItems', () => {
  it('returns due items oldest first, excluding future and burned', () => {
    const m = map(p('a', 1, NOW - 1), p('b', 1, NOW - 5 * H), p('c', 1, NOW + 1), p('d', 9, null));
    expect(dueItems(m, NOW).map((x) => x.id)).toEqual(['b', 'a']);
  });
});

describe('forecast', () => {
  const m = map(
    p('due', 1, NOW - H),
    p('h0', 1, NOW + 10),
    p('h0b', 1, NOW + H - 1),
    p('h1', 1, NOW + H),
    p('h23', 1, NOW + 24 * H - 1),
    p('d1', 1, NOW + 24 * H),
    p('d6', 1, NOW + 7 * 24 * H - 1),
    p('far', 1, NOW + 7 * 24 * H),
    p('burned', 9, null),
  );
  it('buckets by hour, ignoring already-due, far-future and burned', () => {
    const h = upcomingByHour(m, NOW);
    expect(h).toHaveLength(24);
    expect(h[0]).toBe(2);
    expect(h[1]).toBe(1);
    expect(h[23]).toBe(1);
    expect(h.reduce((a, b) => a + b, 0)).toBe(4);
  });
  it('buckets by 24h window', () => {
    const d = upcomingByDay(m, NOW);
    expect(d).toHaveLength(7);
    expect(d[0]).toBe(4);
    expect(d[1]).toBe(1);
    expect(d[6]).toBe(1);
  });
});

describe('levelBreakdown', () => {
  const items = [
    { id: 'r:a', level: 1 }, { id: 'k:a', level: 1 }, { id: 'k:b', level: 1 }, { id: 'v:a', level: 1 }, { id: 'k:c', level: 2 },
  ] as Item[];
  it('counts by stage group, including not started', () => {
    const m = map(p('r:a', 2, 0), p('k:a', 5, 0), p('k:b', 9, null), p('k:c', 7, 0));
    expect(levelBreakdown(items, m, 1)).toEqual({ notStarted: 1, apprentice: 1, guru: 1, master: 0, enlightened: 0, burned: 1 });
    expect(levelBreakdown(items, m, 2).master).toBe(1);
  });
});

import { stageTotals, troubleItems } from './stats';

describe('stageTotals / troubleItems', () => {
  const q = (id: string, stage: number, reviews?: number, lapses?: number): Progress => ({ id, stage, nextReview: 0, passedAt: null, startedAt: 0, reviews, lapses });
  it('totals by group', () => {
    expect(stageTotals(map(q('a', 1), q('b', 5), q('c', 9)))).toEqual({ apprentice: 1, guru: 1, master: 0, enlightened: 0, burned: 1 });
  });
  it('lists items with many reviews and a high lapse ratio, worst first, skipping burned and old data', () => {
    const m = map(q('ok', 3, 10, 1), q('bad', 3, 10, 6), q('worse', 3, 5, 5), q('few', 2, 2, 2), q('old', 3), q('burned', 9, 10, 9));
    expect(troubleItems(m).map((x) => x.id)).toEqual(['worse', 'bad']);
  });
});
