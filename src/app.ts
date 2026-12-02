import { makeOtherMeanings } from './srs/session';
import type { ProgressStore } from './store/db';
import type { Item, Progress } from './types';
import { renderAbout } from './ui/about';
import type { Ctx } from './ui/context';
import { renderDashboard } from './ui/dashboard';
import { h, mount } from './ui/dom';
import { renderLessons } from './ui/lesson';
import { renderReviews } from './ui/review';

export interface Deps {
  items: Item[];
  store: ProgressStore;
  now?: () => number;
  rng?: () => number;
}

export async function startApp(root: HTMLElement, deps: Deps) {
  const progress = new Map((await deps.store.getAll()).map((p) => [p.id, p]));
  const page = h('main');
  const ctx: Ctx = {
    items: deps.items,
    byId: new Map(deps.items.map((i) => [i.id, i])),
    progress,
    now: deps.now ?? Date.now,
    rng: deps.rng ?? Math.random,
    otherMeanings: makeOtherMeanings(deps.items),
    async save(...ps: Progress[]) {
      for (const p of ps) progress.set(p.id, p);
      await deps.store.putMany(ps);
    },
    async replaceAll(ps: Progress[]) {
      await deps.store.replaceAll(ps);
      progress.clear();
      for (const p of ps) progress.set(p.id, p);
    },
    refresh: () => render(),
  };

  const render = () => {
    const route = location.hash.replace(/^#/, '') || '/';
    if (route === '/lessons') renderLessons(page, ctx);
    else if (route === '/reviews') renderReviews(page, ctx);
    else if (route === '/about') renderAbout(page);
    else renderDashboard(page, ctx);
    window.scrollTo?.(0, 0);
  };

  mount(root,
    h('header', null, h('a', { href: '#/', class: 'brand' }, '判子 Hanko'), h('a', { href: '#/about', class: 'about' }, 'About')),
    page);
  window.addEventListener('hashchange', render);
  render();
  return { ctx, render };
}
