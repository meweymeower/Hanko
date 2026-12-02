import { describe, expect, it } from 'vitest';
import type { Item, Progress } from '../types';
import { orderReviews } from './order';

const it_ = (id: string, level: number) => ({ id, level }) as Item;
const items = [it_('a', 3), it_('b', 1), it_('c', 2), it_('d', 1)];
const prog = new Map<string, Progress>([
  ['a', { id: 'a', stage: 2 } as Progress], ['b', { id: 'b', stage: 7 } as Progress],
  ['c', { id: 'c', stage: 1 } as Progress], ['d', { id: 'd', stage: 4 } as Progress],
]);

describe('orderReviews', () => {
  it('weakest first', () => {
    expect(orderReviews(items, prog, 'weakest', Math.random).map((i) => i.id)).toEqual(['c', 'a', 'd', 'b']);
  });
  it('lowest level first', () => {
    const lv = orderReviews(items, prog, 'level', Math.random).map((i) => i.level);
    expect(lv).toEqual([1, 1, 2, 3]);
  });
  it('random keeps every item once and does not mutate input', () => {
    const before = items.map((i) => i.id);
    const out = orderReviews(items, prog, 'random', Math.random);
    expect(out.map((i) => i.id).sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(items.map((i) => i.id)).toEqual(before);
  });
});
