// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { startApp } from './app';
import { buildLevels } from './data/build';
import { loadContent } from './data/load';
import { openProgressStore } from './store/db';
import type { Item, Kanji, Progress } from './types';

const items: Item[] = buildLevels(loadContent(resolve(import.meta.dirname, '..'))).flatMap((l) => [...l.radicals, ...l.kanji, ...l.vocab]);
const H = 3600_000;
const tick = () => new Promise((r) => setTimeout(r, 0));
const ROMAJI: Record<string, string> = { いち: 'ichi', じん: 'jin', だい: 'dai', じゅう: 'juu', に: 'ni', さん: 'san', ひと: 'hito' };

let root: HTMLElement;
let clock: number;
let store: Awaited<ReturnType<typeof openProgressStore>>;

const q = <T extends Element>(sel: string) => root.querySelector<T>(sel);
const submit = async () => {
  q('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  await tick();
};
/** Type like a browser: the box gets each character, then fires an input event. */
const typeInto = (text: string) => {
  const input = q<HTMLInputElement>('input.answer')!;
  for (const ch of text) {
    input.value += ch;
    input.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: ch }));
  }
};
const asked = () => {
  const type = (q('.prompt')!.className.match(/radical|kanji|vocab/) as RegExpMatchArray)[0];
  const glyph = q('.glyph')!.textContent!;
  const item = items.find((i) => i.type === type && (i.type === 'vocab' ? i.word : i.char) === glyph)!;
  return { item, kind: q('.ask')!.textContent === 'Reading' ? 'reading' : 'meaning' };
};

/** Answer everything correctly until the quiz/review ends. Returns how many questions were asked. */
async function answerAll(): Promise<number> {
  let n = 0;
  while (q('.prompt')) {
    const { item, kind } = asked();
    const answer = kind === 'meaning' ? item.meanings[0] : item.type === 'kanji' ? item.readings[item.asked][0] : (item as { readings: string[] }).readings[0];
    typeInto(kind === 'reading' ? (ROMAJI[answer] ?? answer) : answer);
    await submit();
    expect(q('input.answer')!.className).toContain('correct');
    await submit(); // Next
    n++;
  }
  return n;
}

async function boot(seed: Progress[] = []) {
  store = await openProgressStore('app-test', new IDBFactory());
  await store.putMany(seed);
  root = document.createElement('div');
  document.body.replaceChildren(root);
  localStorage.clear();
  location.hash = '';
  clock = 1_000_000_000_000;
  return startApp(root, { items, store, now: () => clock, rng: () => 0.3 });
}
/** Navigate like a user: changing the hash fires hashchange, which re-renders. */
const go = async (app: Awaited<ReturnType<typeof boot>>, hash: string) => {
  if (location.hash === hash) return app.render();
  location.hash = hash;
  await new Promise((r) => setTimeout(r, 5));
};
const passed = (id: string): Progress => ({ id, stage: 5, nextReview: clock + 7 * 24 * H, passedAt: 1, startedAt: 1 });

beforeEach(() => {
  document.body.replaceChildren();
});

describe('app', () => {
  it('dashboard starts with level 1 radicals as lessons and no reviews', async () => {
    await boot();
    expect(q('#lesson-count')!.textContent).toBe('8');
    expect(q('#review-count')!.textContent).toBe('0');
    expect(root.textContent).toContain('Level 2');
    expect(root.textContent).toContain('Locked');
  });

  it('lesson -> quiz -> SRS -> review, persisted in IndexedDB', async () => {
    const app = await boot();
    await go(app, '#/lessons');
    // 5 lesson pages then the quiz
    for (let i = 0; i < 4; i++) q<HTMLButtonElement>('button.primary')!.click();
    expect(q('.progress')!.textContent).toBe('Lesson 5 of 5');
    q<HTMLButtonElement>('button.primary')!.click(); // Start quiz
    expect(await answerAll()).toBe(5); // radicals have only a meaning question
    expect(root.textContent).toContain('Quiz complete');

    const saved = await store.getAll();
    expect(saved).toHaveLength(5);
    expect(saved.every((p) => p.stage === 1 && p.nextReview === clock + 4 * H)).toBe(true);

    await go(app, '#/');
    expect(q('#review-count')!.textContent).toBe('0');
    expect(q('#lesson-count')!.textContent).toBe('3');

    clock += 4 * H + 1;
    await go(app, '#/');
    expect(q('#review-count')!.textContent).toBe('5');
    await go(app, '#/reviews');
    expect(await answerAll()).toBe(5);
    expect(root.textContent).toContain('Reviews complete');
    expect((await store.getAll()).every((p) => p.stage === 2)).toBe(true);
  });

  it('a wrong review answer is re-asked and counted, and drops the stage', async () => {
    const seed: Progress[] = [{ id: 'r:一', stage: 4, nextReview: 0, passedAt: null, startedAt: 0 }];
    const app = await boot(seed);
    await go(app, '#/reviews');
    typeInto('banana');
    await submit();
    expect(q('input.answer')!.className).toContain('incorrect');
    expect(q('.message')!.textContent).toContain('line');
    await submit(); // Next -> same question again
    expect(q('.prompt')).not.toBeNull();
    typeInto('line');
    await submit();
    await submit();
    expect((await store.getAll())[0].stage).toBe(3);
  });

  it('kanji lessons use romaji->kana input, and an unasked valid reading just shakes', async () => {
    const seed = items.filter((i) => i.type === 'radical' && i.level === 1).map((i) => passed(i.id));
    const app = await boot(seed);
    await go(app, '#/lessons');
    for (let i = 0; i < 4; i++) q<HTMLButtonElement>('button.primary')!.click();
    q<HTMLButtonElement>('button.primary')!.click();

    let sawRetry = false;
    let sawKana = false;
    let questions = 0;
    while (q('.prompt')) {
      const { item, kind } = asked();
      if (kind === 'reading' && !sawRetry) {
        const k = item as Kanji;
        const alt = k.readings.kun[0];
        if (alt && k.asked === 'on') {
          typeInto(ROMAJI[alt] ?? alt);
          if (q<HTMLInputElement>('input.answer')!.value === alt) sawKana = true;
          await submit();
          expect(q('.message')!.textContent).toContain('not the one asked for');
          expect(q('input.answer')!.className).toContain('shake');
          expect(q<HTMLInputElement>('input.answer')!.value).toBe('');
          sawRetry = true;
        }
      }
      const answer = kind === 'meaning' ? item.meanings[0] : (item as Kanji).readings[(item as Kanji).asked][0];
      typeInto(kind === 'reading' ? (ROMAJI[answer] ?? answer) : answer);
      // a trailing "n" stays visible while typing and becomes ん on submit
      if (kind === 'reading') expect(q<HTMLInputElement>('input.answer')!.value.replace(/n$/, 'ん')).toBe(answer);
      await submit();
      await submit();
      questions++;
    }
    expect(sawRetry).toBe(true);
    expect(sawKana).toBe(true);
    expect(questions).toBe(10); // 5 kanji x (meaning + reading)
    const saved = await store.getAll();
    expect(saved.filter((p) => p.id.startsWith('k:'))).toHaveLength(5);
  });

  it('shows a clear message instead of crashing when there is nothing to do', async () => {
    const app = await boot(items.map((i) => ({ id: i.id, stage: 9, nextReview: null, passedAt: 1, startedAt: 1 })));
    await go(app, '#/reviews');
    expect(root.textContent).toContain('No reviews due');
    await go(app, '#/lessons');
    expect(root.textContent).toContain('No lessons available');
    await go(app, '#/about');
    expect(root.textContent).toContain('Electronic Dictionary Research and Development Group');
  });

  it('browse: search finds items, item pages show details and links', async () => {
    const app = await boot();
    await go(app, '#/browse');
    const search = q<HTMLInputElement>('input[type=search]')!;
    search.value = 'mountain';
    search.dispatchEvent(new Event('input'));
    expect(root.querySelectorAll('.tiles .tile').length).toBeGreaterThanOrEqual(2);
    expect(root.textContent).toContain('山');
    await go(app, `#/item/${encodeURIComponent('k:山')}`);
    expect(root.textContent).toContain('mountain');
    expect(root.textContent).toContain('Not started yet');
    expect(root.textContent).toContain('Radicals');
    await go(app, '#/item/nope');
    expect(root.textContent).toContain('Item not found');
  });

  it('settings change the lesson batch size and persist', async () => {
    const app = await boot();
    await go(app, '#/settings');
    const sel = q<HTMLSelectElement>('#lessonBatch')!;
    sel.value = '3';
    sel.dispatchEvent(new Event('change'));
    expect(JSON.parse(localStorage.getItem('hanko.settings')!).lessonBatch).toBe(3);
    await go(app, '#/lessons');
    expect(q('.progress')!.textContent).toBe('Lesson 1 of 3');
  });

  it('review batch setting limits a session', async () => {
    const seed: Progress[] = items.slice(0, 6).map((i) => ({ id: i.id, stage: 1, nextReview: 0, passedAt: null, startedAt: 0 }));
    const app = await boot(seed);
    app.ctx.settings.reviewBatch = 2;
    await go(app, '#/reviews');
    expect(q('.progress')!.textContent).toBe('2 items left');
  });
});
