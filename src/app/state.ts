import { decodeSpec, encodeSpec, MAX_SEED } from '../core/code.ts';
import { firstPicks, generateSheet, MAX_QUESTIONS } from '../core/generate.ts';
import { change, fillValues, findSkill, sameValue, skillCodes } from '../core/packs.ts';
import type { Level, SheetSpec, SubjectPack, Value, Values } from '../core/types.ts';

/** What a volunteer has chosen for one skill. Kept, so coming back to a sheet finds it as it was left. */
export interface Setup {
  level: Level;
  count: number;
  /** The sheet stays within this many pages when other settings change. */
  pages: number;
  /** Set when pages were asked for, not a number of questions: they are then kept full. */
  full: boolean;
  values: Values;
}

export interface State {
  skill: string;
  setups: Record<string, Setup>;
  /** Set once questions have been swapped, removed or chosen by hand. */
  picks?: number[];
  /** The content version those questions were picked from. The same places in a newer version hold other questions. */
  version?: number;
  /** Questions chosen by hand on sheets that are not open now, by skill. */
  kept: Record<string, Pick<State, 'picks' | 'version' | 'seed'>>;
  seed: number;
  devanagariDigits: boolean;
  example: boolean;
  withKey: boolean;
  /** The skill last used in each subject, e.g. "hindi", and in each of its levels, e.g. "hindi:3", so switching back returns to it. */
  last: Record<string, string>;
  /** Ticks by subject and the first of the levels that share them, e.g. "hindi:4". Never anything about a child. */
  taught: Record<string, string[]>;
  /** Set while showing a sheet opened from its code. */
  pinned?: SheetSpec;
}

const STORE = 'nirmaan-worksheets';
export const newSeed = () => Math.floor(Math.random() * (MAX_SEED + 1));

export const freshState = (): State => ({
  skill: 'M01', setups: {}, seed: newSeed(), devanagariDigits: false, example: true, withKey: true, last: {}, taught: {}, kept: {},
});

export function loadState(): State {
  const fresh = freshState();
  try {
    const { code, ...stored } = JSON.parse(localStorage.getItem(STORE) ?? '{}');
    const saved: State = { ...fresh, ...stored, pinned: (typeof code === 'string' && decodeSpec(code)) || undefined };
    // A sheet that no longer exists: start at the first one, but keep the ticks.
    if (!skillCodes.includes(saved.skill)) Object.assign(saved, { skill: fresh.skill, seed: fresh.seed, picks: undefined, version: undefined });
    // Damaged data must never stop the app from opening, so anything that makes no sense is dropped.
    const isMap = (x: unknown) => typeof x === 'object' && x !== null && !Array.isArray(x);
    const keep = <T>(map: Record<string, T>, ok: (value: T, id: string) => boolean): Record<string, T> =>
      (isMap(map) ? Object.fromEntries(Object.entries(map).filter(([id, value]) => ok(value, id))) : {});
    const isSeed = (x: unknown) => Number.isInteger(x) && Number(x) >= 0 && Number(x) <= MAX_SEED;
    const isPicks = (x: unknown) => Array.isArray(x) && x.length > 0 && x.length <= MAX_QUESTIONS && x.every((n) => Number.isInteger(n) && n >= 0 && n < 1024);
    const isVersion = (x: unknown, skill: string) => x === undefined || (Number.isInteger(x) && Number(x) >= 2 && Number(x) <= findSkill(skill).pack.contentVersion);
    saved.setups = keep(saved.setups, (x, id) => skillCodes.includes(id) && isMap(x) && isMap(x.values) && ['easier', 'harder'].includes(x.level) && x.count > 0 && x.pages > 0);
    saved.last = keep(saved.last, (x) => skillCodes.includes(x));
    saved.taught = keep(saved.taught, (x) => Array.isArray(x));
    fromGroups(saved);
    // A skill may have moved to another level since.
    saved.last = keep(saved.last, (code, id) => { const { pack, skill } = findSkill(code); return id === pack.id || id === key(pack, skill.rung); });
    saved.kept = keep(saved.kept, (x, id) => skillCodes.includes(id) && isMap(x) && isSeed(x.seed) && isPicks(x.picks) && isVersion(x.version, id));
    if (!isSeed(saved.seed)) saved.seed = newSeed();
    if (!isPicks(saved.picks) || !isVersion(saved.version, saved.skill)) saved.picks = saved.version = undefined;
    return saved;
  } catch {
    return fresh;
  }
}

/** Phones used before there were levels kept ticks for Group B and Group C. */
function fromGroups(s: State) {
  for (const [group, rung] of [['C', 1], ['B', 4]] as const) {
    const ticks = s.taught[`hindi:${group}`];
    if (ticks) s.taught[`hindi:${rung}`] ??= ticks;
    delete s.taught[`hindi:${group}`];
  }
}

export function saveState(s: State) {
  try {
    localStorage.setItem(STORE, JSON.stringify({ ...s, pinned: undefined, code: s.pinned && encodeSpec(s.pinned) }));
  } catch { /* Private browsing: the app still works, it just forgets. */ }
}

const key = (pack: SubjectPack, rung: number) => `${pack.id}:${rung}`;
/** Notes the skill as the one to return to, in its subject and in its level. */
export function remember(s: State, code: string) {
  const { pack, skill } = findSkill(code);
  s.last[pack.id] = s.last[key(pack, skill.rung)] = code;
}

/** The ticks a level uses, which it may share with others. */
export const ticksOf = (pack: SubjectPack, rung: number) => pack.taught!.ticks.find((t) => t.rungs.includes(rung))!;
export function taughtFor(s: State, pack: SubjectPack, rung: number): string[] {
  if (!pack.taught) return [];
  const { rungs, start } = ticksOf(pack, rung);
  return s.taught[key(pack, rungs[0])] ?? start;
}

export function setTaught(s: State, pack: SubjectPack, rung: number, tokens: Iterable<string>) {
  const { rungs } = ticksOf(pack, rung);
  s.taught[key(pack, rungs[0])] = [...new Set(tokens)];
  s.picks = undefined;
  // Other ticks line up other questions, so places kept in the old line mean nothing now.
  for (const k of pack.skills) if (rungs.includes(k.rung)) delete s.kept[k.code];
}

export function startFrom(skill: string, level: Level): Setup {
  return { level, count: findSkill(skill).skill.count[level], pages: findSkill(skill).skill.pages ?? 1, full: false, values: fillValues(skill, level) };
}

export function setupFor(s: State): Setup {
  const saved = s.setups[s.skill];
  if (!saved) return startFrom(s.skill, 'easier');
  // Saved values are tidied, in case an update changed what a skill allows.
  let values = fillValues(s.skill, saved.level, saved.values);
  // Question types take turns in the order they are listed, so tidying must not change that order.
  for (const id of Object.keys(values)) if (sameChoice(values[id], saved.values[id])) values[id] = saved.values[id];
  // Saved before a setting was added: let anything that follows it catch up.
  for (const x of findSkill(s.skill).settings) if (x.like && !(x.id in saved.values) && x.like in saved.values) values = change(s.skill, saved.level, values, x.id, values[x.id]);
  return { ...startFrom(s.skill, saved.level), ...saved, values };
}

/** The same, whatever order the choices are in. */
const sameChoice = (a: Value, b: Value | undefined) =>
  b !== undefined && (sameValue(a, b) || (Array.isArray(a) && Array.isArray(b) && typeof a[0] === 'string' && sameValue([...a].sort() as Value, [...b].sort() as Value)));

/** "easier" or "harder" while the settings are still as that starting point left them. */
export function presetOf(skill: string, values: Values): Level | undefined {
  return (['easier', 'harder'] as const).find((level) => {
    const start = fillValues(skill, level);
    return Object.keys(start).every((id) => sameChoice(start[id], values[id]));
  });
}

export function specFor(s: State): SheetSpec {
  if (s.pinned) return s.pinned;
  const { pack, skill } = findSkill(s.skill);
  const { level, count, pages, full, values } = setupFor(s);
  const spec: SheetSpec = {
    skill: s.skill, level, values, picks: [0], seed: s.seed, devanagariDigits: s.devanagariDigits, example: s.example,
    contentVersion: (s.picks && s.version) || pack.contentVersion, taught: taughtFor(s, pack, skill.rung),
  };
  const picks = s.picks ?? firstPicks(spec, full ? MAX_QUESTIONS : count, pages);
  return { ...spec, picks: picks.length ? picks : [0] };
}

/** Leaves "opened from code" mode, keeping what was on screen as the starting point. */
export function unpin(s: State) {
  const p = s.pinned;
  if (!p) return;
  const { pack, skill } = findSkill(p.skill);
  s.setups[p.skill] = { level: p.level, count: p.picks.length, pages: generateSheet(p).pages.length || 1, full: false, values: p.values };
  if (pack.taught) setTaught(s, pack, skill.rung, p.taught);
  remember(s, p.skill);
  Object.assign(s, { skill: p.skill, picks: p.picks, version: p.contentVersion, seed: p.seed, devanagariDigits: p.devanagariDigits, example: p.example, pinned: undefined });
}

export const skillsFor = (pack: SubjectPack, rung: number) => pack.skills.filter((k) => k.rung === rung);
