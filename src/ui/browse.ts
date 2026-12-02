import { searchItems } from '../lib/search';
import { stageInfo } from '../srs/scheduler';
import { troubleItems } from '../srs/stats';
import type { Item } from '../types';
import { h, mount } from './dom';
import type { Ctx } from './context';
import { itemText } from './question';

export const itemHref = (it: Item) => `#/item/${encodeURIComponent(it.id)}`;

export function itemChip(it: Item, ctx: Ctx) {
  const p = ctx.progress.get(it.id);
  const group = p ? stageInfo(p.stage).group : 'notStarted';
  return h('a', { class: `tile ${it.type} ${group}`, href: itemHref(it), title: `${it.meanings[0]} (${group})` },
    h('span', { class: 'g', lang: 'ja' }, itemText(it)), h('span', { class: 'm' }, it.meanings[0]));
}

export function renderBrowse(root: HTMLElement, ctx: Ctx) {
  const results = h('div', { class: 'tiles' });
  const input = h('input', { type: 'search', class: 'answer', placeholder: 'Search: 山, mountain, yama, やま', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'Search' });
  // One collapsed section per level, filled in only when opened (there are 200+ levels).
  const levels = h('div');
  const levelNums = [...new Set(ctx.items.map((i) => i.level))].sort((a, b) => a - b);
  for (const lv of levelNums) {
    const tiles = h('div', { class: 'tiles' });
    const d = h('details', null, h('summary', null, `Level ${lv}`), tiles);
    d.addEventListener('toggle', () => {
      if (d.open && !tiles.children.length) tiles.append(...ctx.items.filter((i) => i.level === lv).map((i) => itemChip(i, ctx)));
    });
    levels.append(d);
  }
  const trouble = troubleItems(ctx.progress).map((p) => ctx.byId.get(p.id)).filter((x): x is Item => !!x).slice(0, 12);

  const body = h('div');
  const show = () => {
    const q = input.value.trim();
    if (q) mount(body, h('h2', null, 'Results'), results);
    else mount(body, trouble.length ? h('section', null, h('h2', null, 'Trouble items'), h('div', { class: 'tiles' }, ...trouble.map((i) => itemChip(i, ctx)))) : null, levels);
    results.replaceChildren(...(q ? searchItems(ctx.items, q).map((i) => itemChip(i, ctx)) : []));
    if (q && !results.children.length) results.textContent = 'No matches.';
  };
  input.addEventListener('input', show);
  mount(root, input, body);
  show();
}
