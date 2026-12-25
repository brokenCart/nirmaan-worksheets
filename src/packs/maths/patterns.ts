// Patterns of shapes that repeat, and of numbers that follow a rule.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Item, Stream } from '../../core/types.ts';
import { range } from './facts.ts';
import { base, rounds } from './numbers.ts';
import type { RowItem } from './numbers.ts';

/** Easy to draw, and not mistaken for one another when drawn badly. */
export const SHAPES = ['circle', 'square', 'triangle', 'plus', 'star'] as const;
export type ShapeName = typeof SHAPES[number];
export interface ShapeItem extends Item {
  row: ShapeName[];
  /** Places in the row left for the child. */
  gaps: number[];
  choices: ShapeName[];
}

export function shapePatterns(ctx: Ctx): Stream {
  const rng = ctx.rng('shapes');
  const unit = rounds(rng, ctx.many('unit'));
  return lineUp(ctx, (kind): ShapeItem => {
    const repeat = unit();
    const chosen = rng.shuffle(SHAPES);
    const at = (i: number) => chosen['ABC'.indexOf(repeat[i % repeat.length])];
    // The part that repeats is there twice, or three times if it is short, before a child has to go on alone.
    const twice = repeat.length === 2 ? 6 : repeat.length * 2;
    const given = twice + rng.int(0, 8 - twice > 0 ? Math.min(repeat.length - 1, 8 - twice) : 0);
    const row = range(0, given + (kind === 'shapeNext' ? 1 : kind === 'shapePick' ? 0 : -1)).map(at);
    const gaps = kind === 'shapeNext' ? [given, given + 1] : kind === 'shapePick' ? [given] : [rng.int(repeat.length, given - 2)];
    // The other shapes of the pattern first, as those are the likely mistakes.
    const wrong = [...new Set([...row, ...chosen])].filter((s) => s !== row[gaps[0]]).slice(0, 2);
    return { ...base(kind, `${kind}${row.map((s) => s[0])}${kind === 'shapeGap' ? gaps : ''}`), row, gaps, choices: kind === 'shapePick' ? rng.shuffle([row[given], ...wrong]) : [] };
  });
}

const LENGTH = 6;
export interface NumberPattern extends RowItem { rule: string; by: number }

/** The row a rule makes. "grow" adds one more each time. */
const rowOf = (rule: string, start: number, by: number) => {
  const row = [start];
  for (let i = 0; i < LENGTH - 1; i++) row.push(rule === 'double' ? row[i] * 2 : rule === 'grow' ? row[i] + by + i : rule === 'take' ? row[i] - by : row[i] + by);
  return row;
};

export function numberPatterns(ctx: Ctx): Stream {
  const rng = ctx.rng('patterns');
  const [lo, hi] = ctx.range('num');
  const [least, most] = ctx.range('by');
  const steps = LENGTH - 1;
  /** Adding one more each time adds 0 + 1 + 2 + 3 + 4 on top of the equal jumps. */
  const extra = (rule: string) => (rule === 'grow' ? (steps * (steps - 1)) / 2 : 0);
  const make = (rule: string) => {
    if (rule === 'double') {
      const [a, b] = [Math.max(1, lo), Math.floor(hi / 2 ** steps)];
      return a <= b ? { start: rng.int(a, b), by: 2 } : undefined;
    }
    const far = Math.min(most, Math.floor((hi - lo - extra(rule)) / steps));
    if (far < least) return undefined;
    const by = rng.int(least, far);
    const width = by * steps + extra(rule);
    return { start: rule === 'take' ? rng.int(lo + width, hi) : rng.int(lo, hi - width), by };
  };
  const rules = ctx.many('rule').filter((rule) => make(rule));
  // One that adds a different number each time has no short rule to write.
  const lines: Record<string, string[]> = { numRule: rules.filter((r) => r !== 'grow') };
  const next: Record<string, () => string> = {};
  return lineUp(ctx, (kind): NumberPattern | undefined => {
    const list = lines[kind] ?? rules;
    if (!list.length) return undefined;
    const rule = (next[kind] ??= rounds(rng, list))();
    const { start, by } = make(rule)!;
    const row = rowOf(rule, start, by);
    // The first two are always given, and four in all, so that only one rule fits.
    const gaps = kind === 'numNext' ? [4, 5] : kind === 'numGap' ? rng.shuffle([2, 3, 4]).slice(0, 2).sort() : [];
    return { ...base(kind, `${row}`), row: kind === 'numRule' ? row.slice(0, 5) : row, gaps, rule, by };
  });
}
