// Finding x, and working out an expression.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Fmt, Item, KindView, Stream } from '../../core/types.ts';
import { box } from '../../sheet/parts.ts';
import { base, rounds } from './numbers.ts';
import { op, view } from './views.ts';

/** One side of an equation: "times" lots of x, or x shared by "by", and "plus" more. */
export interface Side { times: number; by: number; plus: number }
export interface EquationItem extends Item { x: number; left: Side; right: Side }

const at = ({ times, by, plus }: Side, x: number) => (times * x) / by + plus;

export function algebra(ctx: Ctx): Stream {
  const rng = ctx.rng('algebra');
  const [lo, hi] = ctx.range('num');
  const turns: Record<string, () => string> = {};
  /** The one-step equations take turns too: x + 5, x − 5, 5x and x ÷ 5. */
  const oneStep = rounds(rng, ['+', '-', '*', '/']);
  return lineUp(ctx, (kind): EquationItem | undefined => {
    const form = (turns[kind] ??= rounds(rng, ctx.many('forms').filter((f) => kind === 'solveX' || f !== 'both')));
    for (let tries = 0; tries < 100; tries++) {
      const shape = form();
      if (!shape) return undefined;
      const x = rng.int(lo, hi);
      const times = rng.int(2, 9);
      const plus = rng.int(1, 12) * (rng.next() < 0.5 ? -1 : 1);
      let left: Side = { times, by: 1, plus };
      let right: Side = { times: 0, by: 1, plus: 0 };
      if (shape === 'one') {
        const sign = oneStep();
        left = sign === '*' ? { times, by: 1, plus: 0 } : sign === '/' ? { times: 1, by: times, plus: 0 } : { times: 1, by: 1, plus: sign === '+' ? Math.abs(plus) : -Math.abs(plus) };
      }
      if (shape === 'both') right = { times: rng.int(1, times - 1), by: 1, plus: 0 };
      right = { ...right, plus: at(left, x) - at(right, x) };
      // Shared equally with nothing over, and nothing below zero for a child to trip on.
      if (!Number.isInteger(right.plus) || right.plus < 0 || (shape === 'both' && !right.plus) || at(left, x) < 1) continue;
      return { ...base(kind, `${kind}${[left, right].map((s) => `${s.times}/${s.by}+${s.plus}`)}${kind === 'solveX' ? '' : `@${x}`}`), x, left, right };
    }
    return undefined;
  });
}

const X = '<i class="unknown">x</i>';
const write = ({ times, by, plus }: Side, f: Fmt, x = X) => {
  const start = times ? `${times > 1 ? f.n(times) : ''}${x}${by > 1 ? ` ÷ ${f.n(by)}` : ''}` : '';
  return !start ? f.n(plus) : plus ? `${start} ${plus < 0 ? '−' : '+'} ${f.n(Math.abs(plus))}` : start;
};
const equation = (i: EquationItem, f: Fmt, x?: string) => `${write(i.left, f, x)} = ${write(i.right, f, x)}`;

export const algebraViews: Record<string, KindView> = {
  valueX: view<EquationItem>((i, f, s) => `<div class="equation"><p>${X} = ${f.n(i.x)}</p><p class="sum"><b>${write(i.left, f)}</b>${op('=')}${box(s ? f.n(at(i.left, i.x)) : '', 'wide')}</p></div>`, (i, f) => `<b>${f.n(at(i.left, i.x))}</b> <small>${write(i.left, f, 'x')}, x = ${f.n(i.x)}</small>`),
  solveX: view<EquationItem>((i, f, s) => `<div class="equation"><p>${equation(i, f)}</p><p class="sum"><b>${X}</b>${op('=')}${box(s ? f.n(i.x) : '', 'wide')}</p></div>`, (i, f) => `<b>x = ${f.n(i.x)}</b> <small>${equation(i, f, 'x')}</small>`),
};
