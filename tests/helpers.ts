import { firstPicks, generateSheet, type Sheet } from '../src/core/generate.ts';
import { fillValues, findSkill, packs, skillCodes } from '../src/core/packs.ts';
import { makeRng } from '../src/core/rng.ts';
import type { Level, SheetSpec, Values } from '../src/core/types.ts';

export const LEVELS: Level[] = ['easier', 'harder'];
export const hindi = packs.find((p) => p.id === 'hindi')!;
export const allTokens = hindi.taught!.sections.flatMap((s) => s.sets.flatMap((x) => x.tokens.map((t) => t.id)));

/** A sheet as the app would make it: settings filled in, questions fitted to the page. */
export function spec(skill: string, { count, pages, values, ...extra }: Partial<Omit<SheetSpec, 'values'>> & { count?: number; pages?: number; values?: Values } = {}): SheetSpec {
  const level = extra.level ?? 'easier';
  const made: SheetSpec = {
    skill, level, values: fillValues(skill, level, values), picks: [0], seed: 1, devanagariDigits: false, example: true,
    taught: findSkill(skill).pack.taught ? allTokens : [], ...extra,
  };
  if (extra.picks) return made;
  const picks = firstPicks(made, count ?? findSkill(skill).skill.count[level], pages ?? findSkill(skill).skill.pages);
  return { ...made, picks: picks.length ? picks : [0] };
}
export const make = (...args: Parameters<typeof spec>) => generateSheet(spec(...args));

/** Settings a volunteer could choose, sensible or not. */
export function anyValues(code: string, seed: number): Values {
  const rng = makeRng('settings', code, seed);
  const out: Values = {};
  for (const s of findSkill(code).settings) {
    if (s.type === 'range') { const [a, b] = [rng.int(s.min, s.max), rng.int(s.min, s.max)]; out[s.id] = [Math.min(a, b), Math.max(a, b)]; }
    else if (s.type === 'one') out[s.id] = rng.one(s.options).id;
    else out[s.id] = s.options.map((o) => o.id).filter(() => rng.next() < 0.5);
  }
  return out;
}

/** Every skill whose code starts with prefix: both starting points, then random settings, over many seeds. */
export function* everySheet(prefix: string, seeds: number, extra: Parameters<typeof spec>[1] = {}, random = true): Generator<Sheet> {
  for (const code of skillCodes.filter((c) => c.startsWith(prefix))) for (let seed = 1; seed <= seeds; seed++) {
    for (const level of LEVELS) yield make(code, { level, seed: seed * 7919, ...extra });
    if (random) yield make(code, { level: 'harder', seed: seed * 104, count: 30, values: anyValues(code, seed), ...extra });
  }
}
/** Says which sheet a failure is about, so it can be made again. */
export const called = ({ spec: { skill, level, seed, values } }: Sheet) => `${skill} ${level} seed ${seed} ${JSON.stringify(values)}`;
/** Questions and examples, as printed. */
export const itemsOf = (s: Sheet) => s.groups.flatMap((g) => g.parts.flatMap((p) => [...p.slots.map((x) => x.item), ...(p.example ? [p.example] : [])].map((item) => ({ item: item as any, view: p.view, kind: p.kind }))));
export const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
/** What word problems from class 6 on are about. */
export const SCHOOL_ASKS = ['hcf', 'lcm', 'share', 'discount', 'interest', 'compound', 'speed', 'pythagoras', 'rim', 'area', 'volume', 'equation'];
