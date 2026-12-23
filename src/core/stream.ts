import type { Ctx, Item } from './types.ts';

/**
 * Lines up questions by taking the chosen kinds in turn. "make" returns the next question of a kind, or
 * nothing when that kind has run out. Questions that have already appeared are skipped.
 */
export function lineUp(ctx: Ctx, make: (kind: string) => Item | undefined): { items: Item[]; examples: Item[] } {
  const seen = new Set<string>();
  const done = new Set<string>();
  const next = (kind: string): Item | undefined => {
    if (done.has(kind)) return undefined;
    for (let tries = 0; tries < 60; tries++) {
      const item = make(kind);
      if (!item) break;
      if (!seen.has(item.key)) { seen.add(item.key); return item; }
    }
    done.add(kind);
    return undefined;
  };
  const { kinds } = ctx;
  const examples = kinds.map(next).filter((i) => i !== undefined);
  const items: Item[] = [];
  while (items.length < ctx.want) {
    const at = items.length;
    const order = kinds.map((_, k) => kinds[(at + k) % kinds.length]);
    let item: Item | undefined;
    for (const kind of order) if ((item = next(kind))) break;
    if (!item) break;
    items.push(item);
  }
  // With only one question to give, it is worth more as a question than as the example.
  if (!items.length && examples.length) return { items: examples, examples: [] };
  return { items, examples };
}
