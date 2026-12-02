import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import type { Progress } from '../types';
import { parseBackup, serializeBackup } from './backup';
import { openProgressStore } from './db';

const p = (id: string, stage = 1, over: Partial<Progress> = {}): Progress => ({
  id, stage, nextReview: stage === 9 ? null : 5, passedAt: stage >= 5 ? 3 : null, startedAt: 1, ...over,
});

describe('IndexedDB store', () => {
  it('starts empty, stores and updates records', async () => {
    const s = await openProgressStore('t1', new IDBFactory());
    expect(await s.getAll()).toEqual([]);
    await s.put(p('k:a'));
    await s.putMany([p('k:b', 2), p('r:c', 5)]);
    await s.put(p('k:a', 3));
    const all = (await s.getAll()).sort((a, b) => a.id.localeCompare(b.id));
    expect(all.map((x) => [x.id, x.stage])).toEqual([['k:a', 3], ['k:b', 2], ['r:c', 5]]);
  });
  it('persists across reopen', async () => {
    const f = new IDBFactory();
    await (await openProgressStore('t2', f)).put(p('k:a', 4));
    expect((await (await openProgressStore('t2', f)).getAll())[0]).toMatchObject({ id: 'k:a', stage: 4 });
  });
  it('replaceAll removes records not in the new set', async () => {
    const s = await openProgressStore('t3', new IDBFactory());
    await s.putMany([p('k:a'), p('k:b')]);
    await s.replaceAll([p('k:z', 9)]);
    expect((await s.getAll()).map((x) => x.id)).toEqual(['k:z']);
  });
});

describe('backup', () => {
  const data = [p('v:日本', 6), p('k:日', 9), p('r:一')];

  it('round-trips exactly', async () => {
    const back = parseBackup(serializeBackup(data, 0));
    expect(back).toEqual([...data].sort((a, b) => a.id.localeCompare(b.id)));
  });
  it('round-trips through the store (export -> wipe -> import)', async () => {
    const s = await openProgressStore('t4', new IDBFactory());
    await s.putMany(data);
    const text = serializeBackup(await s.getAll(), 0);
    await s.replaceAll([]);
    expect(await s.getAll()).toEqual([]);
    await s.replaceAll(parseBackup(text));
    expect((await s.getAll()).length).toBe(3);
  });
  it('rejects junk with readable messages', () => {
    expect(() => parseBackup('nope')).toThrow(/valid JSON/);
    expect(() => parseBackup('{}')).toThrow(/not a Hanko backup/);
    expect(() => parseBackup('{"app":"hanko","version":9,"progress":[]}')).toThrow(/version/);
    expect(() => parseBackup('{"app":"hanko","version":1}')).toThrow(/no progress/);
  });
  it('keeps optional review counters and rejects bad ones', () => {
    const withCounts = [p('k:a', 3, { reviews: 5, lapses: 2 })];
    expect(parseBackup(serializeBackup(withCounts, 0))).toEqual(withCounts);
    const wrap = (e: unknown) => JSON.stringify({ app: 'hanko', version: 1, progress: [e] });
    expect(() => parseBackup(wrap({ ...p('k:a'), lapses: -1 }))).toThrow(/bad lapses/);
  });
  it('rejects bad entries', () => {
    const wrap = (e: unknown) => JSON.stringify({ app: 'hanko', version: 1, progress: [e] });
    const ok = p('k:a');
    expect(() => parseBackup(wrap({ ...ok, id: 'x' }))).toThrow(/bad id/);
    expect(() => parseBackup(wrap({ ...ok, stage: 0 }))).toThrow(/bad stage/);
    expect(() => parseBackup(wrap({ ...ok, stage: 2.5 }))).toThrow(/bad stage/);
    expect(() => parseBackup(wrap({ ...ok, nextReview: 'soon' }))).toThrow(/review time/);
    expect(() => parseBackup(wrap({ ...ok, nextReview: null }))).toThrow(/not burned/);
    expect(() => parseBackup(wrap({ ...ok, startedAt: undefined }))).toThrow(/start time/);
    expect(() => parseBackup(JSON.stringify({ app: 'hanko', version: 1, progress: [ok, ok] }))).toThrow(/twice/);
  });
});
