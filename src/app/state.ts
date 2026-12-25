import { firstPicks, makePaper, MAX_QUESTIONS, shareOut, stillThere, type Sheet } from '../core/generate.ts';
import { fillValues, findSkill, packs, sameValue, skillCodes } from '../core/packs.ts';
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

/** One topic of a sheet that has several. Its settings are its own, so mixing topics never changes the ordinary sheets. */
export interface Topic {
  skill: string;
  level: Level;
  values: Values;
  /** The most questions it may have. Left out, it is the usual number for the skill. */
  count?: number;
  /** Set once the questions are settled. Until then they are chosen to fit the pages. */
  picks?: number[];
  /** Set once questions have been swapped, removed or chosen by hand. */
  byHand?: boolean;
  /** The picks are only what to prefer: as many are used as there is room for. */
  loose?: boolean;
}
export interface Mix {
  topics: Topic[];
  seed: number;
  /** Left out until someone chooses: the sheet then takes the fewest pages that suit its topics. */
  pages?: number;
  /** Set when pages were asked for, not a number of questions: they are then kept full. */
  full?: boolean;
}

export interface State {
  skill: string;
  setups: Record<string, Setup>;
  /** Set once questions have been swapped, removed or chosen by hand. */
  picks?: number[];
  /** Questions chosen by hand on sheets that are not open now, by skill. */
  kept: Record<string, Pick<State, 'picks' | 'seed'>>;
  seed: number;
  devanagariDigits: boolean;
  example: boolean;
  withKey: boolean;
  /** The skill last used in each subject, e.g. "hindi", so switching back returns to it. */
  last: Record<string, string>;
  /** Ticks by subject and set, e.g. "hindi:4". Never anything about a child. */
  taught: Record<string, string[]>;
  /** Headings in the list of topics that have been collapsed, e.g. "maths:shapes". */
  folded: string[];
  /** The sheet with several topics. Kept while single sheets are made, and the other way round. */
  mix?: Mix;
  /** True while the sheet with several topics is the one being made. */
  mixed?: boolean;
}

const STORE = 'nirmaan-worksheets';
const MAX_SEED = 2 ** 20 - 1;
export const isSeed = (x: unknown) => Number.isInteger(x) && Number(x) >= 0 && Number(x) <= MAX_SEED;
export const isPicks = (x: unknown) => Array.isArray(x) && x.length > 0 && x.length <= MAX_QUESTIONS && x.every((n) => Number.isInteger(n) && n >= 0 && n < 1024);
export const newSeed = () => Math.floor(Math.random() * (MAX_SEED + 1));

export const freshState = (): State => ({
  skill: 'M01', setups: {}, seed: newSeed(), devanagariDigits: false, example: true, withKey: true, last: {}, taught: {}, kept: {}, folded: [],
});

export function loadState(): State {
  const fresh = freshState();
  try {
    // Earlier versions of the app also kept the code of a sheet that was open, and a content version.
    const { code, version, ...stored } = JSON.parse(localStorage.getItem(STORE) ?? '{}');
    const saved: State = { ...fresh, ...stored };
    // A sheet that no longer exists: start at the first one, but keep the ticks.
    if (!skillCodes.includes(saved.skill)) Object.assign(saved, { skill: fresh.skill, seed: fresh.seed, picks: undefined });
    // Damaged data must never stop the app from opening, so anything that makes no sense is dropped.
    const isMap = (x: unknown) => typeof x === 'object' && x !== null && !Array.isArray(x);
    const keep = <T>(map: Record<string, T>, ok: (value: T, id: string) => boolean): Record<string, T> =>
      (isMap(map) ? Object.fromEntries(Object.entries(map).filter(([id, value]) => ok(value, id))) : {});
    saved.setups = keep(saved.setups, (x, id) => skillCodes.includes(id) && isMap(x) && isMap(x.values) && ['easier', 'harder'].includes(x.level) && x.count > 0 && x.pages > 0);
    saved.last = keep(saved.last, (x) => skillCodes.includes(x));
    saved.taught = keep(saved.taught, (x) => Array.isArray(x));
    saved.folded = Array.isArray(saved.folded) ? packs.flatMap(headingsOf).filter((h) => saved.folded.includes(h)) : [];
    fromGroups(saved);
    // Older versions also kept one for each level.
    saved.last = keep(saved.last, (code, id) => id === findSkill(code).pack.id);
    saved.kept = keep(saved.kept, (x, id) => skillCodes.includes(id) && isMap(x) && isSeed(x.seed) && isPicks(x.picks));
    const isSetup = (x: Pick<Setup, 'level' | 'values'>) => isMap(x) && isMap(x.values) && ['easier', 'harder'].includes(x.level);
    const isCount = (x: unknown) => x === undefined || (Number.isInteger(x) && Number(x) > 0);
    const { mix } = saved;
    // Every topic may have been taken off, so an empty list is kept.
    const codes = isMap(mix) && Array.isArray(mix!.topics) ? mix!.topics.map((t) => t?.skill) : undefined;
    if (codes && new Set(codes).size === codes.length && isSeed(mix!.seed) && isCount(mix!.pages)
      && mix!.topics.every((t) => skillCodes.includes(t.skill) && isSetup(t) && isCount(t.count))) {
      for (const t of mix!.topics) if (!isPicks(t.picks)) unsettle(t);
    } else saved.mix = undefined;
    saved.mixed = Boolean(saved.mixed && saved.mix);
    if (!isSeed(saved.seed)) saved.seed = newSeed();
    if (!isPicks(saved.picks)) saved.picks = undefined;
    return saved;
  } catch {
    return fresh;
  }
}

/** Phones used long ago kept ticks for Group B and Group C. */
function fromGroups(s: State) {
  for (const [group, id] of [['C', '1'], ['B', '4']]) {
    const ticks = s.taught[`hindi:${group}`];
    if (ticks) s.taught[`hindi:${id}`] ??= ticks;
    delete s.taught[`hindi:${group}`];
  }
}

export function saveState(s: State) {
  try {
    localStorage.setItem(STORE, JSON.stringify(s));
  } catch { /* Private browsing: the app still works, it just forgets. */ }
}

/** What each heading of a subject is kept as when it is collapsed. */
export const headingsOf = (pack: SubjectPack) => pack.areas.map((a) => `${pack.id}:${a.id}`);

/** Where a set of ticks is kept. */
export const tickKey = (pack: SubjectPack, ticks: string) => `${pack.id}:${ticks}`;
/** Notes the skill as the one to return to in its subject. */
export function remember(s: State, code: string) {
  s.last[findSkill(code).pack.id] = code;
}

export const ticksOf = (pack: SubjectPack, ticks: string) => pack.taught!.ticks.find((t) => t.id === ticks)!;
/** What is ticked in a skill's set, or nothing if it has none. */
export function taughtFor(s: State, pack: SubjectPack, ticks?: string): string[] {
  return ticks ? s.taught[tickKey(pack, ticks)] ?? ticksOf(pack, ticks).start : [];
}

export function setTaught(s: State, pack: SubjectPack, ticks: string, tokens: Iterable<string>) {
  s.taught[tickKey(pack, ticks)] = [...new Set(tokens)];
  s.picks = undefined;
  // Other ticks line up other questions, so places kept in the old line mean nothing now.
  for (const k of pack.skills) if (k.ticks === ticks) delete s.kept[k.code];
  for (const t of s.mix?.topics ?? []) if (pack.skills.includes(findSkill(t.skill).skill) && findSkill(t.skill).skill.ticks === ticks) unsettle(t);
}

export function startFrom(skill: string, level: Level): Setup {
  return { level, count: findSkill(skill).skill.count[level], pages: findSkill(skill).skill.pages ?? 1, full: false, values: fillValues(skill, level) };
}

export function setupFor(s: State): Setup {
  const saved = s.setups[s.skill];
  if (!saved) return startFrom(s.skill, 'easier');
  return { ...startFrom(s.skill, saved.level), ...saved, values: tidied(s.skill, saved.level, saved.values) };
}

/** Saved values are tidied, in case an update changed what a skill allows. */
export function tidied(skill: string, level: Level, saved: Values): Values {
  const values = fillValues(skill, level, saved);
  // Question types take turns in the order they are listed, so tidying must not change that order.
  for (const id of Object.keys(values)) if (sameChoice(values[id], saved[id])) values[id] = saved[id];
  return values;
}

/** The same, whatever order the choices are in. */
const sameChoice = (a: Value, b: Value | undefined) =>
  b !== undefined && (sameValue(a, b) || (Array.isArray(a) && Array.isArray(b) && typeof a[0] === 'string' && sameValue([...a].sort() as Value, [...b].sort() as Value)));

/** Where a topic starts on a sheet with others: one type of question, as each type takes a heading and an example of its own. */
export function sharedStart(skill: string, level: Level): Values {
  const values = fillValues(skill, level);
  return findSkill(skill).skill.kinds.together ? values : { ...values, kinds: (values.kinds as string[]).slice(0, 1) };
}

/** "easier" or "harder" while the settings are still as that starting point left them. */
export function presetOf(skill: string, values: Values, begin = fillValues as (skill: string, level: Level) => Values): Level | undefined {
  return (['easier', 'harder'] as const).find((level) => {
    const start = begin(skill, level);
    return Object.keys(start).every((id) => sameChoice(start[id], values[id]));
  });
}

/** The sheet with one topic. */
export function specFor(s: State): SheetSpec {
  const { pack, skill } = findSkill(s.skill);
  const { level, count, pages, full, values } = setupFor(s);
  const spec: SheetSpec = {
    skill: s.skill, level, values, picks: s.picks ?? [0], seed: s.seed, devanagariDigits: s.devanagariDigits, example: s.example,
    taught: taughtFor(s, pack, skill.ticks),
  };
  const kept = s.picks ? stillThere(spec) : [];
  const picks = kept.length ? kept : firstPicks({ ...spec, picks: [0] }, full ? MAX_QUESTIONS : count, pages);
  return { ...spec, picks: picks.length ? picks : [0] };
}

/** Whatever is on the screen: one entry for each topic. */
export function specsFor(s: State): SheetSpec[] {
  if (!s.mixed || !s.mix) return [specFor(s)];
  const { topics, seed, pages, full } = s.mix;
  const specs = topics.map((t): SheetSpec => {
    const { pack, skill } = findSkill(t.skill);
    const spec: SheetSpec = {
      skill: t.skill, level: t.level, values: tidied(t.skill, t.level, t.values), picks: t.picks ?? [], seed, devanagariDigits: s.devanagariDigits,
      example: s.example, taught: taughtFor(s, pack, skill.ticks),
    };
    return t.picks ? { ...spec, picks: stillThere(spec) } : spec;
  });
  if (topics.some((t, i) => !specs[i].picks.length || t.loose)) {
    const usual = (t: Topic) => t.count ?? findSkill(t.skill).skill.count[t.level];
    const picks = shareOut(specs.map((spec, i) => {
      const keep = topics[i].loose ? 0 : spec.picks.length;
      return { spec, keep, limit: keep || (full ? MAX_QUESTIONS : usual(topics[i])) };
    }), pages);
    specs.forEach((spec, i) => { spec.picks = picks[i]; });
  }
  return specs.map((spec) => ({ ...spec, picks: spec.picks.length ? spec.picks : [0] }));
}

/** Lets a topic's questions be chosen again. */
export function unsettle(t: Topic) {
  t.picks = t.loose = t.byHand = undefined;
}
/** Keeps the questions of every topic as they are on the screen, so that changing one topic leaves the others alone. */
export function settle(mix: Mix, sheets: Sheet[]) {
  mix.pages = makePaper(sheets).pages.length || undefined;
  sheets.forEach(({ spec, stream }, i) => {
    if (!stream.blocked) Object.assign(mix.topics[i], { picks: spec.picks, count: spec.picks.length, loose: undefined });
  });
}

/** Lets topics share the pages afresh, after one has come or gone. Questions swapped by hand are used first. */
function relax(mix: Mix) {
  if (!mix.full) mix.pages = undefined;
  for (const t of mix.topics) {
    t.count = undefined;
    if (t.byHand) { t.loose = true; continue; }
    unsettle(t);
    // Settings nobody has changed are swapped for the ones that suit a sheet with, or without, other topics.
    const [from, to] = mix.topics.length > 1 ? [fillValues, sharedStart] : [sharedStart, fillValues];
    const preset = presetOf(t.skill, t.values, from);
    if (preset) Object.assign(t, { level: preset, values: to(t.skill, preset) });
  }
}
export function addTopic(mix: Mix, skill: string) {
  if (mix.topics.some((t) => t.skill === skill)) return;
  mix.topics.push({ skill, level: 'easier', values: sharedStart(skill, 'easier') });
  relax(mix);
}
/** All of them can go. There is then nothing to print until another is added. */
export function removeTopic(mix: Mix, skill: string) {
  mix.topics = mix.topics.filter((t) => t.skill !== skill);
  relax(mix);
}
/** Starts a sheet with several topics from the single sheet being made. */
export function startMix(s: State) {
  const { level, count, pages, full, values } = setupFor(s);
  s.mix = { seed: s.seed, topics: [{ skill: s.skill, level, values, count, picks: s.picks, byHand: s.picks?.some((p, i) => p !== i) }], pages, full };
}

export const skillsFor = (pack: SubjectPack, area: string) => pack.skills.filter((k) => k.area === area);
