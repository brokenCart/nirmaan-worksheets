// Finds every subject pack by folder. Adding src/packs/english/index.ts is enough to add English.
import type { Level, Setting, Skill, SubjectPack, Value, Values } from './types.ts';

const found = import.meta.glob<SubjectPack>('../packs/*/index.ts', { eager: true, import: 'default' });
export const packs: SubjectPack[] = Object.values(found).sort((a, b) => a.order - b.order);

const index = new Map<string, { pack: SubjectPack; skill: Skill; settings: Setting[] }>();
for (const pack of packs) {
  for (const skill of pack.skills) {
    if (index.has(skill.code)) throw new Error(`Skill code used twice: ${skill.code}`);
    const { options, easier, harder } = skill.kinds;
    const kinds: Setting = {
      id: 'kinds', label: 'Question types', type: 'many', easier, harder,
      options: options.map((id) => ({ id, label: pack.kinds[id].label })),
    };
    index.set(skill.code, { pack, skill, settings: [kinds, ...skill.settings] });
  }
}

export function findSkill(code: string) {
  const hit = index.get(code);
  if (!hit) throw new Error(`No skill with code ${code}`);
  return hit;
}
export const skillCodes = [...index.keys()];

/** Makes a value safe to use: inside its limits, in a fixed order, never empty. */
export function tidy(s: Setting, level: Level, value: Value | undefined, version = Infinity): Value {
  const start: Value = s.was && version < s.was.before ? s.was[level] : s[level];
  if (s.type === 'range') {
    if (!Array.isArray(value) || value.length !== 2 || !value.every((v) => Number.isInteger(v))) return start;
    const [a, b] = (value as [number, number]).map((v) => Math.min(s.max, Math.max(s.min, v)));
    return a <= b ? [a, b] : [b, a];
  }
  if (s.type === 'one') return s.options.some((o) => o.id === value) ? value as string : start;
  const on = s.options.map((o) => o.id).filter((id) => Array.isArray(value) && (value as string[]).includes(id));
  return on.length ? on : start;
}
export const fillValues = (code: string, level: Level, values: Values = {}, version?: number): Values =>
  Object.fromEntries(findSkill(code).settings.map((s) => [s.id, tidy(s, level, values[s.id] ?? (s.like ? values[s.like] : undefined), version)]));

/** The widest range a following setting can have with these values. */
export function widest(code: string, s: Setting, values: Values): [number, number] | undefined {
  if (s.type !== 'range' || !s.follows) return undefined;
  const [lo, hi] = findSkill(code).pack.rules![s.follows.rule](values);
  return [Math.max(s.min, lo), Math.min(s.max, hi)];
}
/** Changes one setting, and lets those that follow it catch up. */
export function change(code: string, level: Level, values: Values, id: string, value: Value): Values {
  const { settings } = findSkill(code);
  const next = { ...values, [id]: tidy(settings.find((s) => s.id === id)!, level, value) };
  for (const s of settings) {
    const wide = widest(code, s, next);
    if (!wide) continue;
    const [lo, hi] = next[s.id] as [number, number];
    // Set by hand, it stays within what is possible.
    next[s.id] = s.type === 'range' && s.follows!.of.includes(id) ? wide : [Math.min(Math.max(lo, wide[0]), wide[1]), Math.max(Math.min(hi, wide[1]), wide[0])];
  }
  return next;
}
export const sameValue = (a: Value, b: Value) => JSON.stringify(a) === JSON.stringify(b);
