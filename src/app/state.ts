import { MAX_SEED } from '../core/code.ts';
import { firstPicks, generateSheet, MAX_QUESTIONS } from '../core/generate.ts';
import { change, fillValues, findSkill, packs, sameValue, skillCodes } from '../core/packs.ts';
import type { Level, SheetSpec, SubjectPack, Values } from '../core/types.ts';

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
  seed: number;
  devanagariDigits: boolean;
  example: boolean;
  withKey: boolean;
  /** The skill last used for each subject and group, so switching back returns to it. */
  last: Record<string, string>;
  /** Ticks per subject and group, e.g. "hindi:C". Never anything about a child. */
  taught: Record<string, string[]>;
  /** Set while showing a sheet opened from its code. */
  pinned?: SheetSpec;
}

const STORE = 'worksheet-maker';
export const newSeed = () => Math.floor(Math.random() * (MAX_SEED + 1));

export function loadState(): State {
  const fresh: State = {
    skill: 'MC01', setups: {}, seed: newSeed(), devanagariDigits: false, example: true, withKey: true, last: {}, taught: {},
  };
  try {
    const saved = { ...fresh, ...JSON.parse(localStorage.getItem(STORE) ?? '{}') };
    return skillCodes.includes(saved.skill) ? saved : fresh;
  } catch {
    return fresh;
  }
}

export function saveState(s: State) {
  try {
    localStorage.setItem(STORE, JSON.stringify({ ...s, pinned: undefined }));
  } catch { /* Private browsing: the app still works, it just forgets. */ }
}

const key = (pack: SubjectPack, group: string) => `${pack.id}:${group}`;
export const taughtFor = (s: State, pack: SubjectPack, group: string): string[] =>
  pack.taught ? s.taught[key(pack, group)] ?? pack.taught.defaults[group] ?? [] : [];

export function setTaught(s: State, pack: SubjectPack, group: string, tokens: Iterable<string>) {
  s.taught[key(pack, group)] = [...new Set(tokens)];
  s.picks = undefined;
}

export function startFrom(skill: string, level: Level): Setup {
  return { level, count: findSkill(skill).skill.count[level], pages: findSkill(skill).skill.pages ?? 1, full: false, values: fillValues(skill, level) };
}

export function setupFor(s: State): Setup {
  const saved = s.setups[s.skill];
  if (!saved) return startFrom(s.skill, 'easier');
  // Saved values are tidied, in case an update changed what a skill allows.
  let values = fillValues(s.skill, saved.level, saved.values);
  // Saved before a setting was added: let anything that follows it catch up.
  for (const x of findSkill(s.skill).settings) if (x.like && !(x.id in saved.values) && x.like in saved.values) values = change(s.skill, saved.level, values, x.id, values[x.id]);
  return { ...startFrom(s.skill, saved.level), ...saved, values };
}

/** "easier" or "harder" while the settings are still as that starting point left them. */
export function presetOf(skill: string, values: Values): Level | undefined {
  return (['easier', 'harder'] as const).find((level) => {
    const start = fillValues(skill, level);
    return Object.keys(start).every((id) => sameValue(start[id], values[id]));
  });
}

export function specFor(s: State): SheetSpec {
  if (s.pinned) return s.pinned;
  const { pack, skill } = findSkill(s.skill);
  const { level, count, pages, full, values } = setupFor(s);
  const spec: SheetSpec = {
    skill: s.skill, level, values, picks: [0], seed: s.seed, devanagariDigits: s.devanagariDigits, example: s.example,
    contentVersion: pack.contentVersion, taught: taughtFor(s, pack, skill.group),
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
  if (pack.taught) setTaught(s, pack, skill.group, p.taught);
  Object.assign(s, { skill: p.skill, picks: p.picks, seed: p.seed, devanagariDigits: p.devanagariDigits, example: p.example, pinned: undefined });
}

export const skillsFor = (packId: string, group: string) =>
  packs.find((p) => p.id === packId)!.skills.filter((k) => k.group === group);
