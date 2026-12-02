import { applyReview } from '../srs/scheduler';
import { Session } from '../srs/session';
import { orderReviews } from '../srs/order';
import { dueItems } from '../srs/stats';
import { h, mount } from './dom';
import type { Ctx } from './context';
import { runSession } from './question';

export function renderReviews(root: HTMLElement, ctx: Ctx) {
  const due = dueItems(ctx.progress, ctx.now());
  const all = due.map((p) => ctx.byId.get(p.id)).filter((x): x is NonNullable<typeof x> => !!x);
  const limit = ctx.settings.reviewBatch;
  // take the most overdue items first, then apply the chosen session order
  const items = orderReviews(limit > 0 ? all.slice(0, limit) : all, ctx.progress, ctx.settings.reviewOrder, ctx.rng);
  if (items.length === 0) {
    return mount(root, h('p', null, 'No reviews due.'), h('a', { class: 'primary', href: '#/' }, 'Back'));
  }
  let perfect = 0;
  const session = new Session(items, { rng: ctx.rng, otherMeanings: ctx.otherMeanings });
  runSession(root, session, {
    autoAudio: ctx.settings.autoAudio,
    onFinished: async (id, wrong) => {
      if (wrong === 0) perfect++;
      await ctx.save(applyReview(ctx.progress.get(id)!, wrong, ctx.now()));
    },
    onDone: () => mount(
      root,
      h('p', null, `Reviews complete: ${items.length} item${items.length === 1 ? '' : 's'}, ${perfect} with no mistakes.`),
      h('a', { class: 'primary', href: '#/' }, 'Dashboard'),
    ),
  });
}
