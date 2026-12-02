import { stageInfo } from '../srs/scheduler';
import { usedBy } from '../lib/search';
import type { Item, Kanji } from '../types';
import { canSpeak, speak } from './audio';
import { h, mount } from './dom';
import type { Ctx } from './context';
import { itemChip } from './browse';
import { itemText } from './question';

export function speakText(it: Item): string | null {
  if (it.type === 'vocab') return it.readings[0];
  if (it.type === 'kanji') return it.readings[it.asked][0] ?? null;
  return null;
}

function chips(items: Item[], ctx: Ctx) {
  return h('div', { class: 'tiles' }, ...items.map((i) => itemChip(i, ctx)));
}

export function renderItem(root: HTMLElement, ctx: Ctx, id: string) {
  const it = ctx.byId.get(id);
  if (!it) return mount(root, h('p', null, 'Item not found.'), h('a', { class: 'primary', href: '#/browse' }, 'Browse'));
  const p = ctx.progress.get(id);
  const say = speakText(it);
  const parts: (HTMLElement | null)[] = [
    h('div', { class: `prompt ${it.type}` }, h('div', { class: 'kind' }, `${it.type} · level ${it.level}`), h('div', { class: 'glyph', lang: 'ja' }, itemText(it))),
    h('p', { class: 'meaning' }, it.meanings.join(', ')),
    say && canSpeak() ? h('button', { onclick: () => speak(say) }, '🔊 Play') : null,
  ];
  if (it.type === 'kanji') {
    const k = it as Kanji;
    parts.push(h('p', { class: 'readings', lang: 'ja' }, h('strong', null, `${k.asked}'yomi: ${k.readings[k.asked].join(', ')}`), ` (${k.asked === 'on' ? 'kun' : 'on'}: ${k.readings[k.asked === 'on' ? 'kun' : 'on'].join(', ') || '-'})`));
    parts.push(h('p', { class: 'mnemonic' }, k.mnemonic.meaning), h('p', { class: 'mnemonic' }, k.mnemonic.reading));
  } else if (it.type === 'radical') {
    parts.push(h('p', { class: 'mnemonic' }, it.mnemonic.meaning));
  } else {
    parts.push(h('p', { class: 'readings', lang: 'ja' }, `Reading: ${it.readings.join(', ')}`));
  }
  const reqs = it.requires.map((r) => ctx.byId.get(r)).filter((x): x is Item => !!x);
  if (reqs.length) parts.push(h('h2', null, it.type === 'kanji' ? 'Radicals' : 'Kanji'), chips(reqs, ctx));
  const users = usedBy(ctx.items, it);
  if (users.length) parts.push(h('h2', null, it.type === 'radical' ? 'Used in kanji' : 'Used in words'), chips(users, ctx));
  parts.push(h('h2', null, 'SRS'), h('p', null, p
    ? `${stageInfo(p.stage).label}${p.nextReview ? `, next review ${new Date(p.nextReview).toLocaleString()}` : ''}${p.reviews ? `. ${p.reviews} reviews, ${p.lapses ?? 0} with mistakes.` : ''}`
    : 'Not started yet.'));
  parts.push(h('a', { class: 'primary', href: '#/browse' }, 'Back to browse'));
  mount(root, ...parts);
}
