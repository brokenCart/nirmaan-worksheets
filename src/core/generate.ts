import { encodeSpec } from './code.ts';
import { findSkill } from './packs.ts';
import { makeRng } from './rng.ts';
import type { Bilingual, Fmt, Item, KindSpec, KindView, SheetSpec, Skill, Stream } from './types.ts';

export interface Slot { slot: number; item: Item }
/** One kind's questions. rows holds the least height of each printed row, in mm. */
export interface Part { kind: string; spec: KindSpec; view: KindView; rows: number[]; cols: number; slots: Slot[]; example?: Item }
/** Kinds that share an instruction, printed under one heading. */
export interface Group { instruction: Bilingual; parts: Part[] }

/** What is printed on one side of paper. Groups that run on are split between pages. */
export interface Page { intro: boolean; groups: Group[] }

export interface Sheet {
  spec: SheetSpec;
  skill: Skill;
  stream: Stream;
  groups: Group[];
  pages: Page[];
  code: string;
  reviewed: boolean;
  fmt: Fmt;
}

export const MAX_QUESTIONS = 60;
/** Questions lined up beyond the last one used, so there is always something to swap in. */
const SPARE = 24;

/** Heights in mm, matching sheet.css. */
const PAGE = 254;
const HEADING = 20;
const EXAMPLE = 11;
const GAP = 2;

export function streamFor(spec: SheetSpec, want: number): Stream {
  const { pack, skill } = findSkill(spec.skill);
  return pack.generators[skill.generator]({
    params: skill.params ?? {},
    kinds: spec.values.kinds as string[],
    range: (id) => spec.values[id] as [number, number],
    one: (id) => spec.values[id] as string,
    many: (id) => spec.values[id] as string[],
    want,
    rng: (label) => makeRng(spec.seed, skill.code, label),
    taught: new Set(spec.taught),
    live: (e) => (e.since ?? 1) <= spec.contentVersion && (e.until === undefined || spec.contentVersion < e.until),
  });
}

function group(spec: SheetSpec, stream: Stream, picks: number[]): Group[] {
  const { pack, skill } = findSkill(spec.skill);
  const slots = picks.map((at, slot) => ({ slot, item: stream.items[at] })).filter((s) => s.item);
  const groups: Group[] = [];
  for (const kind of skill.kinds.options) {
    const mine = slots.filter((s) => s.item.kind === kind);
    if (!mine.length) continue;
    const k = pack.kinds[kind];
    const example = spec.example ? stream.examples.find((e) => e.kind === kind) : undefined;
    const cols = Math.min(...mine.map((s) => s.item.cols ?? k.cols), example?.cols ?? k.cols);
    const rows: number[] = [];
    mine.forEach((s, i) => { const r = Math.floor(i / cols); rows[r] = Math.max(rows[r] ?? 0, s.item.tall ?? k.row); });
    const part: Part = { kind, spec: k, view: pack.views[kind], slots: mine, example, cols, rows };
    const instruction = { hi: k.instruction.hi.replace('{skill}', skill.name.hi), en: k.instruction.en.replace('{skill}', skill.name.en) };
    const same = groups.find((g) => g.instruction.hi === instruction.hi);
    if (same) same.parts.push(part);
    else groups.push({ instruction, parts: [part] });
  }
  return groups;
}

/** Examples sit side by side when their kinds do. */
function exampleHeight(parts: Part[]): number {
  let [height, used, tallest] = [0, 1, 0];
  for (const p of parts.filter((x) => x.example)) {
    if (used + 1 / p.cols > 1.01) { height += tallest; used = 0; tallest = 0; }
    used += 1 / p.cols;
    tallest = Math.max(tallest, (p.example!.tall ?? p.spec.row) * 0.9);
  }
  return height + tallest;
}

const height = (groups: Group[]) => groups.reduce((sum, g) => sum + HEADING
  + (g.parts.some((p) => p.example) ? EXAMPLE + exampleHeight(g.parts) : 0)
  + g.parts.reduce((s, p) => s + GAP + p.rows.reduce((a, b) => a + b, 0), 0), 0);

/**
 * Fills pages from the top, row by row. A heading is printed again where its questions run on to a new
 * page, and each kind's solved example stays with its first question.
 */
function paginate(groups: Group[], stream: Stream): Page[] {
  const intro = stream.intro?.height ?? 0;
  const pages: Page[] = [{ intro: intro > 0, groups: [] }];
  for (const g of groups) {
    let group: Group | undefined;
    for (const p of g.parts) {
      let part: Part | undefined;
      p.rows.forEach((row, r) => {
        const slots = p.slots.slice(r * p.cols, (r + 1) * p.cols);
        const place = () => {
          const page = pages[pages.length - 1];
          if (!group) page.groups.push(group = { ...g, parts: [] });
          if (!part) group.parts.push(part = { ...p, rows: [], slots: [], example: r ? undefined : p.example });
          part.rows.push(row);
          part.slots.push(...slots);
          return (page.intro ? intro : 0) + height(page.groups) <= PAGE;
        };
        if (place()) return;
        // It does not fit: take it back, and start a page unless this one is empty already.
        const page = pages[pages.length - 1];
        if (page.groups.length === 1 && page.groups[0].parts.length === 1 && part!.rows.length === 1 && !page.intro) return;
        part!.rows.pop();
        part!.slots.splice(-slots.length);
        if (!part!.rows.length) group!.parts.pop();
        if (!group!.parts.length) page.groups.pop();
        group = part = undefined;
        pages.push({ intro: Boolean(stream.intro?.everyPage), groups: [] });
        place();
      });
    }
  }
  return pages;
}

const lined = (picks: number[]) => Math.max(0, ...picks) + 1 + SPARE;
const pagesFor = (spec: SheetSpec, picks: number[], stream: Stream) => paginate(group(spec, stream, picks), stream).length;

/** Adds the next unused questions of the line until there are "count", or no more. */
function grow(picks: number[], count: number, stream: Stream): number[] {
  const used = new Set(picks);
  const more = stream.items.map((_, i) => i).filter((i) => !used.has(i));
  return [...picks, ...more.slice(0, Math.max(0, Math.min(count, MAX_QUESTIONS) - picks.length))];
}

/** Takes questions off the end until the rest fit on so many pages. */
function trim(spec: SheetSpec, picks: number[], pages: number, stream: Stream): number[] {
  const fit = [...picks];
  while (fit.length > 1 && pagesFor(spec, fit, stream) > pages) fit.pop();
  return fit;
}

/** Like trim, but passes over a question too tall for the space left and tries the ones after it. */
function fill(spec: SheetSpec, wanted: number[], count: number, pages: number, stream: Stream): number[] {
  const picks = trim(spec, wanted, pages, stream);
  if (picks.length === wanted.length || pagesFor(spec, picks, stream) > pages) return picks;
  const used = new Set(wanted);
  const later = [...wanted.slice(picks.length + 1), ...stream.items.map((_, i) => i).filter((i) => !used.has(i))];
  for (const at of later) {
    if (picks.length >= Math.min(count, MAX_QUESTIONS)) break;
    if (pagesFor(spec, [...picks, at], stream) <= pages) picks.push(at);
  }
  return picks;
}

/** The first questions in the line: as many as were asked for, or as many as exist and fit on so many pages. One too tall for the space left is passed over. */
export function firstPicks(spec: SheetSpec, count: number, pages = 1): number[] {
  const stream = streamFor(spec, count + SPARE);
  return fill(spec, grow([], count, stream), count, pages, stream);
}

/** The same questions, with some added or taken off the end to make "count". */
export function withCount(sheet: Sheet, count: number): number[] {
  const { spec } = sheet;
  count = Math.min(count, MAX_QUESTIONS);
  if (count <= spec.picks.length) return spec.picks.slice(0, Math.max(1, count));
  return grow(spec.picks, count, streamFor(spec, Math.max(lined(spec.picks), count + spec.picks.length)));
}

/** The same questions, with enough added or taken off the end to fill so many pages. */
export function withPages(sheet: Sheet, pages: number): number[] {
  const { spec } = sheet;
  const stream = streamFor(spec, lined(spec.picks) + MAX_QUESTIONS);
  return fill(spec, grow(spec.picks, MAX_QUESTIONS, stream), MAX_QUESTIONS, pages, stream);
}

/** The most pages this sheet could grow to. */
export function mostPages(sheet: Sheet): number {
  const { spec } = sheet;
  const stream = streamFor(spec, lined(spec.picks) + MAX_QUESTIONS);
  return pagesFor(spec, grow(spec.picks, MAX_QUESTIONS, stream), stream);
}

/** One more question, or null when there are no more to add. */
export function withOneMore(sheet: Sheet): number[] | null {
  const more = grow(sheet.spec.picks, sheet.spec.picks.length + 1, sheet.stream);
  return more.length > sheet.spec.picks.length ? more : null;
}

/** Swaps one question for the next unused one of the same kind. */
export function withSwap(sheet: Sheet, slot: number): number[] | null {
  const { picks } = sheet.spec;
  const { items } = sheet.stream;
  const kind = items[picks[slot]].kind;
  const free = items.map((_, i) => i).filter((i) => !picks.includes(i) && items[i].kind === kind);
  // Prefer one further along, so tapping again does not bring back the question just removed.
  const at = free.find((i) => i > picks[slot] && i >= picks.length) ?? free[0];
  if (at === undefined) return null;
  return picks.map((p, i) => (i === slot ? at : p));
}

export function generateSheet(spec: SheetSpec): Sheet {
  const { pack, skill } = findSkill(spec.skill);
  let stream = streamFor(spec, lined(spec.picks));
  if (!stream.blocked && !spec.picks.some((p) => stream.items[p])) {
    stream = { ...stream, blocked: stream.notice ?? { text: 'No questions fit these settings. Change the numbers or turn on more question types.' } };
  }
  const groups = stream.blocked ? [] : group(spec, stream, spec.picks);
  const shown = groups.flatMap((g) => g.parts.flatMap((p) => [...p.slots.map((s) => s.item), ...(p.example ? [p.example] : [])]));
  return {
    spec, skill, stream, groups,
    pages: stream.blocked ? [] : paginate(groups, stream),
    code: encodeSpec(spec),
    reviewed: skill.reviewed && groups.every((g) => g.parts.every((p) => pack.kinds[p.kind].reviewed)) && shown.every((i) => i.reviewed),
    fmt: { n: (x) => (spec.devanagariDigits ? String(x).replace(/\d/g, (d) => '०१२३४५६७८९'[+d]) : String(x)) },
  };
}
