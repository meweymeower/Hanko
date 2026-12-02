import { applyReview } from '../srs/scheduler';
import { Session } from '../srs/session';
import { dueItems } from '../srs/stats';
import { h, mount } from './dom';
import type { Ctx } from './context';
import { runSession } from './question';

export const REVIEW_BATCH = 50;

export function renderReviews(root: HTMLElement, ctx: Ctx) {
  const due = dueItems(ctx.progress, ctx.now()).slice(0, REVIEW_BATCH);
  const items = due.map((p) => ctx.byId.get(p.id)).filter((x): x is NonNullable<typeof x> => !!x);
  if (items.length === 0) {
    return mount(root, h('p', null, 'No reviews due.'), h('a', { class: 'primary', href: '#/' }, 'Back'));
  }
  let perfect = 0;
  const session = new Session(items, { rng: ctx.rng, otherMeanings: ctx.otherMeanings });
  runSession(root, session, {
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
