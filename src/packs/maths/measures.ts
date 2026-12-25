// Measuring with a ruler, choosing a unit, and changing one unit into another.
import type { Rng } from '../../core/rng.ts';
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Item, Stream } from '../../core/types.ts';
import { range } from './facts.ts';
import list from './measures.json';
import { base, rounds } from './numbers.ts';

export type Unit = 'mm' | 'cm' | 'm' | 'km' | 'g' | 'kg' | 'ml' | 'l';
/** What is measured is "long" mm, and starts "from" mm along the ruler. */
export interface RulerItem extends Item { from: number; long: number; mm: boolean }
export interface UnitPick extends Item { text: string; unit: Unit; choices: Unit[] }
/** "whole" of the big unit and "rest" of the small one. For comparing, "other" is the small-unit side, and "flip" puts it first. */
export interface UnitItem extends Item { big: Unit; small: Unit; times: number; whole: number; rest: number; other: number; flip: boolean }

/** What the printed ruler has room for, in cm. */
export const RULER = 10;

export function ruler(ctx: Ctx): Stream {
  const rng = ctx.rng('ruler');
  const [lo, hi] = ctx.range('long');
  const mm = ctx.one('to') === 'mm';
  const lengths = range(lo * 10, hi * 10).filter((n) => (mm ? n % 10 > 0 : n % 10 === 0));
  // Reading 7 cm and drawing 7 cm on one sheet would only be the same again.
  const line = rng.shuffle(lengths.length ? lengths : [lo * 10]);
  return lineUp(ctx, (kind): RulerItem | undefined => {
    const long = line.pop();
    if (!long) return undefined;
    const room = RULER - Math.ceil(long / 10);
    const from = kind === 'rulerRead' && ctx.one('start') === 'any' && room ? 10 * rng.int(1, room) : 0;
    return { ...base(kind, `${long}`), long, from, mm };
  });
}

export function chooseUnit(ctx: Ctx): Stream {
  const rng = ctx.rng('units');
  const line = rng.shuffle(list.filter((x) => ctx.many('what').includes(x.what)));
  return lineUp(ctx, (kind): UnitPick | undefined => {
    const x = line.pop();
    return x && { ...base(kind, x.id), reviewed: x.reviewed, text: x.text, unit: x.unit as Unit, choices: rng.shuffle([x.unit, ...x.wrong]) as Unit[] };
  });
}

const PAIRS: Record<string, [Unit, Unit, number]> = { cm: ['cm', 'mm', 10], m: ['m', 'cm', 100], km: ['km', 'm', 1000], kg: ['kg', 'g', 1000], l: ['l', 'ml', 1000] };
/** Some of the small unit, less than one of the big one. 50 g is there too, as 2 kg 50 g is so often written 250 g. */
const part = (rng: Rng, times: number) => (times === 1000 ? 50 * rng.int(1, 19) : rng.int(1, times - 1));

export function changeUnits(ctx: Ctx): Stream {
  const rng = ctx.rng('changeUnits');
  const [lo, hi] = ctx.range('num');
  // Each kind of question goes round the units by itself, so that none of them always gets the same one.
  const next: Record<string, () => string> = {};
  return lineUp(ctx, (kind): UnitItem => {
    const [big, small, times] = PAIRS[(next[kind] ??= rounds(rng, ctx.many('units')))()];
    const whole = rng.int(lo, hi);
    const rest = kind === 'unitMixed' || kind === 'unitSplit' ? part(rng, times) : 0;
    const exact = whole * times;
    // One in five is equal. The others are near, or what a child gets who multiplies by 10 too few.
    const other = kind !== 'unitBigger' ? 0 : rng.next() < 0.2 ? exact : rng.one([exact - times / 2, exact + times / 2, exact + times / 10, exact - times / 10, exact / 10].filter((n) => Number.isInteger(n) && n > 0 && n !== exact));
    // Asking for 3 m in cm and 300 cm in m on one sheet would give one of them away.
    return { ...base(kind, `${big}${whole}:${rest}${kind === 'unitBigger' ? `?${other}` : ''}`), big, small, times, whole, rest, other, flip: rng.next() < 0.5 };
  });
}
