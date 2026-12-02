import { startSrs } from '../srs/scheduler';
import { Session } from '../srs/session';
import { availableLessons } from '../srs/unlock';
import type { Item, Kanji } from '../types';
import { h, mount } from './dom';
import type { Ctx } from './context';
import { canSpeak, speak } from './audio';
import { speakText } from './item';
import { itemText, runSession } from './question';

function lessonPage(it: Item, byId: Map<string, Item>): HTMLElement[] {
  const head = h('div', { class: `prompt ${it.type}` }, h('div', { class: 'kind' }, it.type), h('div', { class: 'glyph', lang: 'ja' }, itemText(it)));
  const meaning = h('p', { class: 'meaning' }, it.meanings.join(', '));
  if (it.type === 'radical') {
    return [head, meaning, h('p', { class: 'mnemonic' }, it.mnemonic.meaning)];
  }
  if (it.type === 'kanji') {
    return [
      head, meaning,
      h('p', { class: 'parts' }, 'Radicals: ', ...it.requires.map((r) => h('span', { class: 'chip', lang: 'ja' }, `${(byId.get(r) as { char: string }).char} ${byId.get(r)!.meanings[0]}`))),
      h('p', { class: 'mnemonic' }, it.mnemonic.meaning),
      readingsBlock(it),
      h('p', { class: 'mnemonic' }, it.mnemonic.reading),
    ];
  }
  return [
    head, meaning,
    h('p', { class: 'readings', lang: 'ja' }, 'Reading: ', it.readings.join(', ')),
    h('p', { class: 'parts' }, 'Kanji: ', ...it.requires.map((k) => h('span', { class: 'chip', lang: 'ja' }, `${(byId.get(k) as Kanji).char} ${byId.get(k)!.meanings[0]}`))),
  ];
}

function readingsBlock(k: Kanji) {
  const other = k.asked === 'on' ? 'kun' : 'on';
  return h('p', { class: 'readings', lang: 'ja' },
    h('strong', null, `${k.asked}'yomi: ${k.readings[k.asked].join(', ')}`),
    k.readings[other].length ? ` (${other}: ${k.readings[other].join(', ')})` : '');
}

export function renderLessons(root: HTMLElement, ctx: Ctx) {
  const batch = availableLessons(ctx.items, ctx.progress).slice(0, ctx.settings.lessonBatch).map((r) => ctx.byId.get(r.id)!);
  if (batch.length === 0) {
    return mount(root, h('p', null, 'No lessons available right now.'), h('a', { class: 'primary', href: '#/' }, 'Back'));
  }
  let i = 0;

  const showPage = () => {
    if (ctx.settings.autoAudio && speakText(batch[i]) && batch[i].type === 'vocab') speak(speakText(batch[i])!);
    const last = i === batch.length - 1;
    mount(
      root,
      h('div', { class: 'progress' }, `Lesson ${i + 1} of ${batch.length}`),
      ...lessonPage(batch[i], ctx.byId),
      speakText(batch[i]) && canSpeak() ? h('button', { onclick: () => speak(speakText(batch[i])!) }, '🔊 Play') : null,
      h('div', { class: 'nav' },
        h('button', { onclick: () => { i--; showPage(); }, disabled: i === 0 }, 'Back'),
        h('button', { class: 'primary', onclick: () => { if (last) quiz(); else { i++; showPage(); } } }, last ? 'Start quiz' : 'Next')),
    );
  };

  const quiz = () => {
    const session = new Session(batch, { rng: ctx.rng, otherMeanings: ctx.otherMeanings });
    runSession(root, session, {
    autoAudio: ctx.settings.autoAudio,
      // wrong answers in a lesson quiz are retried but never penalised: items start at Apprentice 1
      onFinished: async (id) => ctx.save(startSrs(id, ctx.now())),
      onDone: () => mount(root, h('p', null, `Quiz complete: ${batch.length} item${batch.length === 1 ? '' : 's'} added to your reviews.`), h('a', { class: 'primary', href: '#/' }, 'Dashboard')),
    });
  };

  showPage();
}
