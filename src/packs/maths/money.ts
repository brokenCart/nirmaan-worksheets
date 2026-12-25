// Notes and coins: counting them, picking some, and making an amount.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Item, Stream } from '../../core/types.ts';
import { base, rounds } from './numbers.ts';

export interface MoneyItem extends Item {
  amount: number;
  /** The notes and coins printed, by value. */
  cash: number[];
  /** Which of them make the amount. */
  chosen: boolean[];
  /** Two ways to make the amount, for the key. */
  ways: number[][];
}

const total = (list: number[]) => list.reduce((a, b) => a + b, 0);
const largestFirst = (list: number[]) => [...list].sort((a, b) => b - a);

/** Every handful of up to "most" notes and coins, largest first, by what it is worth. */
function handfuls(values: number[], most: number): Map<number, number[][]> {
  const found = new Map<number, number[][]>();
  const add = (hand: number[], from: number) => {
    if (hand.length) { const sum = total(hand); found.set(sum, [...(found.get(sum) ?? []), hand]); }
    if (hand.length < most) for (let i = from; i < values.length; i++) add([...hand, values[i]], i);
  };
  add([], 0);
  return found;
}

/** The different handfuls that can be picked from these to make the amount. */
export function picksFor(cash: number[], amount: number): Set<string> {
  const found = new Set<string>();
  for (let bits = 1; bits < 2 ** cash.length; bits++) {
    const some = cash.filter((_, i) => bits & (1 << i));
    if (total(some) === amount) found.add(String(largestFirst(some)));
  }
  return found;
}

export function money(ctx: Ctx): Stream {
  const rng = ctx.rng('money');
  const [lo, hi] = ctx.range('amount');
  const values = largestFirst(ctx.many('cash').map(Number));
  const hands = handfuls(values, 6);
  const amounts = [...hands.keys()].filter((n) => n >= lo && n <= hi).sort((a, b) => a - b);
  const amountFor = (fits: (hand: number[][]) => boolean) => {
    const list = amounts.filter((n) => fits(hands.get(n)!));
    return list.length ? rounds(rng, list) : () => undefined;
  };
  const next: Record<string, () => number | undefined> = {
    moneyCount: amountFor((all) => all.some((h) => h.length > 1)),
    moneyPick: amountFor((all) => all.some((h) => h.length > 1 && h.length < 5)),
    moneyMake: amountFor((all) => all.length > 1),
  };
  const stream = lineUp(ctx, (kind): MoneyItem | undefined => {
    for (let tries = 0; tries < 40; tries++) {
      const amount = next[kind]();
      if (amount === undefined) return undefined;
      const all = hands.get(amount)!;
      if (kind === 'moneyMake') {
        // The key shows the shortest way and one other.
        const [short, ...others] = [...all].sort((a, b) => a.length - b.length);
        return { ...base(kind, `make${amount}`), amount, cash: [], chosen: [], ways: [short, rng.one(others)] };
      }
      if (kind === 'moneyCount') {
        const several = all.filter((h) => h.length > 2);
        const cash = rng.one(several.length ? several : all.filter((h) => h.length > 1));
        return { ...base(kind, `count${cash}`), amount, cash, chosen: [], ways: [] };
      }
      const right = rng.one(all.filter((h) => h.length > 1 && h.length < 5));
      const cash = rng.shuffle([...right, rng.one(values), rng.one(values)]);
      // With two right answers, a child could be marked wrong for the one not in the key.
      if (picksFor(cash, amount).size > 1) continue;
      const left = [...right];
      const chosen = cash.map((c) => { const at = left.indexOf(c); if (at >= 0) left.splice(at, 1); return at >= 0; });
      return { ...base(kind, `pick${amount}:${largestFirst(cash)}`), amount, cash, chosen, ways: [] };
    }
    return undefined;
  });
  return stream.items.length ? stream : { ...stream, blocked: { text: 'These notes and coins cannot make these amounts. Tick smaller ones, or change the amounts.' } };
}
