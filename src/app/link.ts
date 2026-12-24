import { fillValues, findSkill, packs, sameValue, skillCodes } from '../core/packs.ts';
import type { Paper } from '../core/generate.ts';
import type { Level, Values } from '../core/types.ts';
import { freshState, isPicks, isSeed, remember, tickKey, tidied, type State } from './state.ts';

// A sheet in a link. There is no server, so the link holds everything needed to make the sheet again. It comes after
// a #, which browsers never send anywhere. Like a saved sheet, it does not have to survive an update to the app.
export const MARK = '#sheet=';

type Sent = [flags: number, seed: number, pages: number, topics: [skill: string, level: 0 | 1, picks: number[], values: Values][], taught: Record<string, string>];
const LEVELS: Level[] = ['easier', 'harder'];

// A Hindi letter takes one character's room here, not three, as a link can hold every letter that is ticked.
const pack64 = (json: string) => btoa(json
  .replace(/[\u0080-\u08ff\u0980-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)
  .replace(/[\u0900-\u097f]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x880))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack64 = (text: string) => atob(text.replace(/-/g, '+').replace(/_/g, '/')).replace(/[\u0080-\u00ff]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x880));

/** Topics with no questions are not printed, so they are not sent. */
export function writeLink(paper: Paper, withKey: boolean): string {
  const taught: Sent[4] = {};
  const topics = paper.topics.map(({ spec }): Sent[3][number] => {
    const { pack, skill } = findSkill(spec.skill);
    if (pack.taught) taught[tickKey(pack, skill.rung)] = spec.taught.join(' ');
    // Only what differs from the starting point, to keep the link short.
    const start = fillValues(spec.skill, spec.level);
    return [spec.skill, spec.level === 'harder' ? 1 : 0, spec.picks, Object.fromEntries(Object.entries(spec.values).filter(([id, v]) => !sameValue(v, start[id])))];
  });
  const { spec } = paper.topics[0];
  const sent: Sent = [Number(spec.devanagariDigits) + 2 * Number(spec.example) + 4 * Number(withKey), spec.seed, paper.pages.length, topics, taught];
  return MARK + pack64(JSON.stringify(sent));
}

/** The sheet in a link, or nothing if it makes no sense. Anyone can write a link, so nothing in it is used unchecked. */
export function readLink(hash: string): State | undefined {
  try {
    const [flags, seed, pages, topics, taught] = JSON.parse(unpack64(hash.slice(MARK.length))) as Sent;
    const codes = topics.map(([code]) => code);
    if (!codes.length || new Set(codes).size < codes.length || !codes.every((c) => skillCodes.includes(c))) return undefined;
    if (!isSeed(seed) || !Number.isInteger(pages) || pages < 1 || pages > 200 || !topics.every(([, , picks]) => isPicks(picks))) return undefined;
    const state: State = { ...freshState(), skill: codes[0], seed, devanagariDigits: Boolean(flags & 1), example: Boolean(flags & 2), withKey: Boolean(flags & 4) };
    for (const pack of packs) for (const { rungs } of pack.taught?.ticks ?? []) {
      const id = tickKey(pack, rungs[0]);
      if (typeof taught[id] !== 'string') continue;
      const known = new Set(pack.taught!.sections.flatMap((s) => s.sets.flatMap((x) => x.tokens.map((t) => t.id))));
      state.taught[id] = [...new Set(taught[id].split(' '))].filter((t) => known.has(t));
    }
    const made = topics.map(([skill, harder, picks, values]) => {
      const level = LEVELS[harder ? 1 : 0];
      return { skill, level, picks, count: picks.length, values: tidied(skill, level, { ...fillValues(skill, level), ...values }) };
    });
    for (const code of [...codes].reverse()) remember(state, code);
    if (made.length > 1) return { ...state, mixed: true, mix: { seed, pages, topics: made } };
    const [{ level, count, values, picks }] = made;
    return { ...state, picks, setups: { [codes[0]]: { level, count, pages, full: false, values } } };
  } catch {
    return undefined;
  }
}
