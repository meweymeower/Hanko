import { stageInfo } from '../srs/scheduler';
import { dueItems, levelBreakdown, stageTotals, upcomingByDay, upcomingByHour } from '../srs/stats';
import { availableLessons, levelProgress, unlockedLevels } from '../srs/unlock';
import { parseBackup, serializeBackup } from '../store/backup';
import { h, mount } from './dom';
import type { Ctx } from './context';

const GROUPS = ['apprentice', 'guru', 'master', 'enlightened', 'burned', 'notStarted'] as const;
const GROUP_LABEL = { apprentice: 'Apprentice', guru: 'Guru', master: 'Master', enlightened: 'Enlightened', burned: 'Burned', notStarted: 'Not started' };

export function renderDashboard(root: HTMLElement, ctx: Ctx) {
  const now = ctx.now();
  const lessons = availableLessons(ctx.items, ctx.progress).length;
  const due = dueItems(ctx.progress, now).length;

  const actions = h('div', { class: 'actions' },
    h('a', { class: `big ${lessons ? '' : 'disabled'}`, href: lessons ? '#/lessons' : null, 'aria-disabled': lessons ? null : 'true' },
      h('span', { class: 'count', id: 'lesson-count' }, String(lessons)), 'Lessons'),
    h('a', { class: `big ${due ? '' : 'disabled'}`, href: due ? '#/reviews' : null, 'aria-disabled': due ? null : 'true' },
      h('span', { class: 'count', id: 'review-count' }, String(due)), 'Reviews'));

  const totals = stageTotals(ctx.progress);
  const hourly = upcomingByHour(ctx.progress, now);
  const daily = upcomingByDay(ctx.progress, now);
  const fmtHour = (i: number) => new Date(now + i * 3600_000).toLocaleTimeString([], { hour: 'numeric' });
  const fmtDay = (i: number) => new Date(now + i * 86400_000).toLocaleDateString([], { weekday: 'short', day: 'numeric' });
  const rows = (counts: number[], label: (i: number) => string) => {
    const shown = counts.map((c, i) => [c, i] as const).filter(([c]) => c > 0);
    return shown.length
      ? shown.map(([c, i]) => h('div', { class: 'row' }, h('span', null, label(i)), h('b', null, `+${c}`)))
      : [h('div', { class: 'row muted' }, 'Nothing scheduled')];
  };

  const open = unlockedLevels(ctx.items, ctx.progress);
  const allLevels = [...new Set(ctx.items.map((i) => i.level))].sort((a, b) => a - b);
  // Show every open level plus the next two locked ones; 200+ rows would bury the page.
  const lastShown = Math.max(0, ...open) + 2;
  const levels = allLevels.filter((lv) => lv <= lastShown).map((lv) => {
    const b = levelBreakdown(ctx.items, ctx.progress, lv);
    const total = GROUPS.reduce((s, g) => s + b[g], 0);
    const kp = levelProgress(ctx.items, ctx.progress, lv);
    return h('div', { class: `level ${open.has(lv) ? '' : 'locked'}` },
      h('div', { class: 'row' }, h('b', null, `Level ${lv}`), h('span', null, open.has(lv) ? `${kp.passed}/${kp.total} kanji at Guru` : 'Locked')),
      h('div', { class: 'bar', role: 'img', 'aria-label': GROUPS.filter((g) => b[g]).map((g) => `${GROUP_LABEL[g]} ${b[g]}`).join(', ') },
        ...GROUPS.filter((g) => b[g]).map((g) => h('span', { class: `seg ${g}`, style: `flex:${b[g] / total}`, title: `${GROUP_LABEL[g]}: ${b[g]}` }))));
  });

  const importInput = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  const status = h('div', { class: 'message', role: 'status' });
  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    try {
      const list = parseBackup(await file.text());
      if (!confirm(`Replace ALL current progress with this backup (${list.length} items)?`)) return;
      await ctx.replaceAll(list);
      ctx.refresh();
    } catch (e) {
      status.textContent = `Import failed: ${(e as Error).message}`;
    }
    importInput.value = '';
  });
  const exportJson = () => {
    const blob = new Blob([serializeBackup([...ctx.progress.values()], now)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `hanko-backup-${new Date(now).toISOString().slice(0, 10)}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    status.textContent = 'Backup downloaded.';
  };

  mount(
    root,
    actions,
    h('section', null, h('h2', null, 'Progress'), h('div', { class: 'totals' }, ...(['apprentice', 'guru', 'master', 'enlightened', 'burned'] as const).map((g) => h('div', { class: `total ${g}` }, h('b', null, String(totals[g])), GROUP_LABEL[g])))),
    h('section', null, h('h2', null, 'Next 24 hours'), ...rows(hourly, fmtHour)),
    h('section', null, h('h2', null, 'Next 7 days'), ...rows(daily, fmtDay)),
    h('section', null, h('h2', null, 'Levels'), ...levels),
    h('section', null, h('h2', null, 'Backup'),
      h('div', { class: 'nav' },
        h('button', { onclick: exportJson, id: 'export' }, 'Export progress'),
        h('button', { onclick: () => importInput.click(), id: 'import' }, 'Import progress')),
      importInput, status),
  );
}

export { stageInfo };
