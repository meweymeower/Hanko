import { h, mount } from './dom';

export function renderAbout(root: HTMLElement) {
  mount(
    root,
    h('h2', null, 'About'),
    h('p', null, 'Hanko is a personal kanji spaced-repetition app. Radical names and mnemonics are original.'),
    h('p', null,
      'This app uses the KANJIDIC2, JMdict and KRADFILE files, which are the property of the Electronic Dictionary Research and Development Group, and are used in conformance with the Group\'s ',
      h('a', { href: 'https://www.edrdg.org/edrdg/licence.html', target: '_blank', rel: 'noopener' }, 'licence'), '.'),
    h('p', null, 'JLPT levels: the jlpt_new field of ',
      h('a', { href: 'https://github.com/davidluzgouveia/kanji-data', target: '_blank', rel: 'noopener' }, 'davidluzgouveia/kanji-data'), '.'),
    h('a', { class: 'primary', href: '#/' }, 'Back'),
  );
}
