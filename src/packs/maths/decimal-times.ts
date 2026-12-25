// Multiplying and dividing decimals.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Fmt, Item, KindView, Stream } from '../../core/types.ts';
import { box } from '../../sheet/parts.ts';
import type { Decimal } from './decimals.ts';
import { base, rounds } from './numbers.ts';
import { op, SIGN, view } from './views.ts';

export interface DecimalTimes extends Item { a: Decimal; b: Decimal; r: Decimal; sign: '*' | '/' }

/** Without spare zeros at the end: 2.50 is 2.5, and 3.0 is 3. */
const trim = ({ n, places }: Decimal): Decimal => { let d = { n, places }; while (d.places && d.n % 10 === 0) d = { n: d.n / 10, places: d.places - 1 }; return d; };
const show = ({ n, places }: Decimal, f: Fmt) => f.n((n / 10 ** places).toFixed(places));

export function decimalTimes(ctx: Ctx): Stream {
  const rng = ctx.rng('decimalTimes');
  const [lo, hi] = ctx.range('num');
  const places = ctx.many('places').map(Number);
  const how: Record<string, () => string> = {};
  const long: Record<string, () => number> = {};
  /** A number with this many digits after the point, the last of them not 0. */
  const make = (at: number, from = lo, to = hi): Decimal => ({ n: 10 ** at * rng.int(from, to) + (at === 1 ? rng.int(1, 9) : 10 * rng.int(0, 9) + rng.int(1, 9)), places: at });
  return lineUp(ctx, (kind): DecimalTimes | undefined => {
    const at = (long[kind] ??= rounds(rng, places))();
    const whole = (n: number): Decimal => ({ n, places: 0 });
    let made: Pick<DecimalTimes, 'a' | 'b' | 'r' | 'sign'>;
    if (kind === 'decShift') {
      const by = rng.one([1, 2]);
      const sign = (how.decShift ??= rounds(rng, ['*', '/']))() as '*' | '/';
      const a = make(at);
      const r = sign === '/' ? { n: a.n, places: a.places + by } : a.places >= by ? { n: a.n, places: a.places - by } : { n: a.n * 10 ** (by - a.places), places: 0 };
      made = { a, b: whole(10 ** by), r, sign };
    } else if (kind === 'decTimes') {
      const byWhole = (how.decTimes ??= rounds(rng, ctx.many('with')))() === 'whole';
      // Three digits after the point in the answer is only for those who asked for nothing shorter.
      const a = make(byWhole || !places.includes(1) ? at : 1);
      const b = byWhole ? whole(rng.int(2, 9)) : make(1, 0, 3);
      made = { a, b, r: trim({ n: a.n * b.n, places: a.places + b.places }), sign: '*' };
    } else {
      // Built backwards, so that it always comes out.
      const r = make(at);
      const b = whole(rng.int(2, 9));
      made = { a: trim({ n: r.n * b.n, places: at }), b, r, sign: '/' };
    }
    return { ...base(kind, `${made.sign}${[made.a, made.b].map((d) => show(d, { n: String }))}`), ...made };
  });
}

const sum = view<DecimalTimes>((i, f, s) => `<div class="sum tight packed"><b>${show(i.a, f)}</b>${op(SIGN[i.sign])}<b>${show(i.b, f)}</b>${op('=')}${box(s ? show(i.r, f) : '', 'huge')}</div>`,
  (i, f) => `${show(i.a, f)} ${SIGN[i.sign]} ${show(i.b, f)} = ${show(i.r, f)}`);
export const decimalTimesViews: Record<string, KindView> = { decShift: sum, decTimes: sum, decDivide: sum };
