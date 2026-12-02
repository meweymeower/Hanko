import { saveSettings, type Settings } from '../settings';
import type { ReviewOrder } from '../srs/order';
import { h, mount } from './dom';
import type { Ctx } from './context';

export function renderSettings(root: HTMLElement, ctx: Ctx) {
  const s = ctx.settings;
  const change = (patch: Partial<Settings>) => {
    Object.assign(s, patch);
    saveSettings(s);
  };
  const select = (label: string, id: string, value: string, options: [string, string][], onChange: (v: string) => void) => {
    const el = h('select', { id }, ...options.map(([v, t]) => h('option', { value: v, selected: v === value }, t)));
    el.addEventListener('change', () => onChange(el.value));
    return h('label', { class: 'row' }, h('span', null, label), el);
  };
  const nums = (xs: number[]): [string, string][] => xs.map((n) => [String(n), n === 0 ? 'All due' : String(n)]);
  mount(
    root,
    h('h2', null, 'Settings'),
    select('Lessons per batch', 'lessonBatch', String(s.lessonBatch), nums([3, 5, 8, 10, 15]), (v) => change({ lessonBatch: Number(v) })),
    select('Reviews per session', 'reviewBatch', String(s.reviewBatch), nums([20, 50, 100, 0]), (v) => change({ reviewBatch: Number(v) })),
    select('Review order', 'reviewOrder', s.reviewOrder, [['random', 'Random'], ['weakest', 'Weakest first'], ['level', 'Lowest level first']], (v) => change({ reviewOrder: v as ReviewOrder })),
    select('Auto-play vocab audio', 'autoAudio', String(s.autoAudio), [['false', 'Off'], ['true', 'On']], (v) => change({ autoAudio: v === 'true' })),
    h('p', { class: 'muted' }, 'Settings are saved on this device only. Audio uses your device\'s Japanese voice.'),
    h('a', { class: 'primary', href: '#/' }, 'Back'),
  );
}
