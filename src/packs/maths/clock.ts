// Reading a clock, drawing its hands, and how long something took.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Item, Stream } from '../../core/types.ts';
import { range } from './facts.ts';
import { base } from './numbers.ts';

/** Times are minutes from 0:00, from 1:00 to 12:59. */
export interface ClockItem extends Item { at: number; end: number }

const EVERY: Record<string, number> = { hour: 60, half: 30, quarter: 15, five: 5 };
/** Longer than this is a sum, not a time a child can picture. */
const LONGEST = 240;

export function clock(ctx: Ctx): Stream {
  const rng = ctx.rng('clock');
  const every = EVERY[ctx.one('to')];
  const times = range(60, 779).filter((t) => t % every === 0);
  // Reading 3:00 and drawing 3:00 on one sheet would give one of them away.
  const line = rng.shuffle(times);
  return lineUp(ctx, (kind): ClockItem | undefined => {
    if (kind !== 'howLong') { const at = line.pop(); return at === undefined ? undefined : { ...base(kind, `${at}`), at, end: at }; }
    const at = rng.one(times.slice(0, -1));
    const end = rng.one(times.filter((t) => t > at && t <= at + LONGEST));
    return { ...base(kind, `${at}-${end}`), at, end };
  });
}
