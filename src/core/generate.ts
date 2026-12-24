import { findSkill } from './packs.ts';
import { hash, makeRng } from './rng.ts';
import type { Bilingual, Fmt, Item, KindSpec, KindView, SheetSpec, Skill, Stream } from './types.ts';

export interface Slot { slot: number; item: Item }
/** One kind's questions from one topic, named by its skill code. rows holds the least height of each printed row, in mm. */
export interface Part { topic: string; kind: string; spec: KindSpec; view: KindView; rows: number[]; cols: number; slots: Slot[]; example?: Item }
/** Kinds that share an instruction, printed under one heading. */
export interface Group { instruction: Bilingual; parts: Part[] }

type Intro = NonNullable<Stream['intro']>;
/** Groups printed one after another, below what they share, such as a story. */
export interface Block { intro?: Intro; groups: Group[] }
/** What is printed on one side of paper. Groups that run on are split between pages. */
export interface Page { blocks: Block[] }

export interface Sheet {
  spec: SheetSpec;
  skill: Skill;
  stream: Stream;
  groups: Group[];
  pages: Page[];
  /** A few characters printed on a sheet and its answer key, so the two can be matched. */
  label: string;
  reviewed: boolean;
  fmt: Fmt;
}

/** What is printed: one topic, or several on the same pages. */
export interface Paper extends Pick<Sheet, 'groups' | 'pages' | 'label' | 'reviewed' | 'fmt'> { topics: Sheet[] }

/** For each topic. */
export const MAX_QUESTIONS = 60;
/** Questions lined up beyond the last one used, so there is always something to swap in. */
const SPARE = 24;

/** Heights in mm, matching sheet.css. */
const PAGE = 254;
const HEADING = 20;
const EXAMPLE = 11;
const GAP = 2;

/** Letters and numbers that are not mistaken for one another. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
/** The same for the same questions, and different for nearly any others. */
function labelFor(specs: SheetSpec[]): string {
  let n = hash(JSON.stringify(specs));
  return Array.from({ length: 4 }, () => { const c = ALPHABET[n % ALPHABET.length]; n = Math.floor(n / ALPHABET.length); return c; }).join('');
}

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
    const part: Part = { topic: skill.code, kind, spec: k, view: pack.views[kind], slots: mine, example, cols, rows };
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

/** Puts topics one after another. Questions with the same instruction share its heading, unless a story comes between them. */
function inBlocks(topics: { intro?: Intro; groups: Group[] }[]): Block[] {
  const blocks: Block[] = [];
  for (const { intro, groups } of topics) {
    let last = blocks[blocks.length - 1];
    if (!last || intro || last.intro) blocks.push(last = { intro, groups: [] });
    for (const g of groups) {
      const same = last.groups.find((x) => x.instruction.hi === g.instruction.hi);
      if (same) same.parts.push(...g.parts);
      else last.groups.push({ ...g, parts: [...g.parts] });
    }
  }
  return blocks;
}

/**
 * Fills pages from the top, row by row. A heading is printed again where its questions run on to a new
 * page, and each kind's solved example stays with its first question.
 */
function paginate(blocks: Block[]): Page[] {
  const pages: Page[] = [{ blocks: [] }];
  for (const { intro, groups } of blocks) {
    let block: Block = { intro, groups: [] };
    pages[pages.length - 1].blocks.push(block);
    for (const g of groups) {
      let group: Group | undefined;
      for (const p of g.parts) {
        let part: Part | undefined;
        p.rows.forEach((row, r) => {
          const slots = p.slots.slice(r * p.cols, (r + 1) * p.cols);
          const place = () => {
            if (!group) block.groups.push(group = { ...g, parts: [] });
            if (!part) group.parts.push(part = { ...p, rows: [], slots: [], example: r ? undefined : p.example });
            part.rows.push(row);
            part.slots.push(...slots);
            return pages[pages.length - 1].blocks.reduce((sum, b) => sum + (b.intro?.height ?? 0) + height(b.groups), 0) <= PAGE;
          };
          if (place()) return;
          // It does not fit: take it back, and start a page unless this one is empty already.
          const page = pages[pages.length - 1];
          const alone = page.blocks.length === 1;
          if (alone && block.groups.length === 1 && block.groups[0].parts.length === 1 && part!.rows.length === 1 && !block.intro) return;
          part!.rows.pop();
          part!.slots.splice(-slots.length);
          if (!part!.rows.length) group!.parts.pop();
          if (!group!.parts.length) block.groups.pop();
          group = part = undefined;
          // A story goes to the new page with its first question, rather than being left at the foot of another topic.
          const moved = !alone && !block.groups.length;
          if (moved) page.blocks.pop();
          block = { intro: moved || intro?.everyPage ? block.intro ?? intro : undefined, groups: [] };
          pages.push({ blocks: [block] });
          place();
        });
      }
    }
  }
  return pages;
}

const lined = (picks: number[]) => Math.max(0, ...picks) + 1 + SPARE;
const pagesFor = (spec: SheetSpec, picks: number[], stream: Stream) => paginate([{ intro: stream.intro, groups: group(spec, stream, picks) }]).length;

/** Whether two places in the line hold questions about the same thing, such as one letter, which must not come one after the other. */
export function alike({ items }: Stream, a: number, b: number): boolean {
  return a === b || (items[a]?.apart !== undefined && items[a].apart === items[b]?.apart);
}
const canFollow = (stream: Stream, picks: number[], at: number) => !picks.length || !alike(stream, picks[picks.length - 1], at);

/**
 * The same picks, moved as little as possible so that no two alike are together. When there are too many
 * alike to keep apart, the extra ones are left out.
 */
function spaced(picks: number[], stream: Stream): number[] {
  const out: number[] = [];
  const left = [...picks];
  while (left.length) {
    const next = left.findIndex((p) => canFollow(stream, out, p));
    if (next >= 0) { out.push(...left.splice(next, 1)); continue; }
    // Only ones like the last are left, so look for a gap further back.
    const p = left.shift()!;
    const gap = out.findIndex((q, i) => !alike(stream, p, q) && (!i || !alike(stream, p, out[i - 1])));
    if (gap >= 0) out.splice(gap, 0, p);
  }
  return out;
}

/** Adds the next unused questions of the line until there are "count", or no more. */
function grow(picks: number[], count: number, stream: Stream): number[] {
  const used = new Set(picks);
  const more = stream.items.map((_, i) => i).filter((i) => !used.has(i));
  const out = [...picks];
  while (out.length < Math.min(count, MAX_QUESTIONS)) {
    const next = more.findIndex((i) => canFollow(stream, out, i));
    if (next < 0) break;
    out.push(...more.splice(next, 1));
  }
  return out;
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
    if (canFollow(stream, picks, at) && pagesFor(spec, [...picks, at], stream) <= pages) picks.push(at);
  }
  return picks;
}

/** The picks that still have a question. An update to the app can make a line shorter than it was when they were saved. */
export function stillThere(spec: SheetSpec): number[] {
  const { items } = streamFor(spec, lined(spec.picks));
  return spec.picks.filter((p) => items[p]);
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
  return grow(spec.picks, count, streamFor(spec, Math.max(lined(spec.picks), count + spec.picks.length + SPARE)));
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
  const { spec: { picks }, stream, fmt } = sheet;
  const { items } = stream;
  const now = items[picks[slot]];
  const view = findSkill(sheet.spec.skill).pack.views[now.kind];
  const beside = [picks[slot - 1], picks[slot + 1]].filter((p) => p !== undefined);
  const fits = items.map((_, i) => i).filter((i) => !picks.includes(i) && items[i].kind === now.kind && !beside.some((p) => alike(stream, p, i))
    // Another question about the same letter is only a swap if it looks different.
    && !(alike(stream, picks[slot], i) && view.question(items[i], fmt) === view.question(now, fmt)));
  // Best is something not on the sheet yet, then at least something else.
  const fresh = fits.filter((i) => !picks.some((p) => alike(stream, p, i)));
  const other = fits.filter((i) => !alike(stream, picks[slot], i));
  const free = [fresh, other, fits].find((list) => list.length) ?? [];
  // Prefer one further along, so tapping again does not bring back the question just removed.
  const at = free.find((i) => i > picks[slot] && i >= picks.length) ?? free[0];
  if (at === undefined) return null;
  return picks.map((p, i) => (i === slot ? at : p));
}

/** Takes one question off. The rest stay, and move only if two alike would otherwise come together. */
export function without(sheet: Sheet, slot: number): number[] {
  const { spec: { picks }, stream } = sheet;
  const rest = spaced(picks.filter((_, i) => i !== slot), stream);
  // One that had to be left out is made up for, but not with the thing just taken off.
  while (rest.length < picks.length - 1) {
    const next = stream.items.findIndex((_, i) => !picks.includes(i) && !alike(stream, picks[slot], i) && canFollow(stream, rest, i));
    if (next < 0) break;
    rest.push(next);
  }
  return rest;
}

/** Puts things chosen by hand on the sheet, or takes them off with every question about them. */
export function withChosen({ stream }: Sheet, picks: number[], chosen: number[], on: boolean): number[] {
  const has = (list: number[], at: number) => list.some((p) => alike(stream, p, at));
  if (on) return [...picks, ...chosen.filter((at) => !has(picks, at))].slice(0, MAX_QUESTIONS);
  return spaced(picks.filter((p) => !has(chosen, p)), stream);
}

export function generateSheet(spec: SheetSpec): Sheet {
  const { pack, skill } = findSkill(spec.skill);
  let stream = streamFor(spec, lined(spec.picks));
  if (!stream.blocked && !spec.picks.some((p) => stream.items[p])) {
    stream = { ...stream, blocked: stream.notice ?? { text: 'No questions fit these settings. Change the numbers or tick more question types.' } };
  }
  const groups = stream.blocked ? [] : group(spec, stream, spec.picks);
  const shown = groups.flatMap((g) => g.parts.flatMap((p) => [...p.slots.map((s) => s.item), ...(p.example ? [p.example] : [])]));
  return {
    spec, skill, stream, groups,
    pages: stream.blocked ? [] : paginate([{ intro: stream.intro, groups }]),
    label: labelFor([spec]),
    reviewed: skill.reviewed && groups.every((g) => g.parts.every((p) => pack.kinds[p.kind].reviewed)) && shown.every((i) => i.reviewed),
    fmt: { n: (x) => (spec.devanagariDigits ? String(x).replace(/\d/g, (d) => '०१२३४५६७८९'[+d]) : String(x)) },
  };
}

/** Prints topics together, numbered straight through. Topics with no questions yet are left out. */
export function makePaper(sheets: Sheet[]): Paper {
  if (!sheets.length) return { topics: [], groups: [], pages: [], label: '', reviewed: true, fmt: { n: String } };
  const topics = sheets.filter((s) => !s.stream.blocked);
  if (topics.length < 2) {
    const only = topics[0] ?? sheets[0];
    return { ...only, topics };
  }
  const blocks = inBlocks(topics.map((s) => ({ intro: s.stream.intro, groups: s.groups })));
  return {
    topics,
    groups: blocks.flatMap((b) => b.groups),
    pages: paginate(blocks),
    label: labelFor(topics.map((s) => s.spec)),
    reviewed: topics.every((s) => s.reviewed),
    fmt: topics[0].fmt,
  };
}

/** One topic's claim on a shared sheet: the most questions it may have, and how many of its picks are certain to stay. */
export interface Share { spec: SheetSpec; limit: number; keep: number }
/** A topic with fewer questions than this is hardly practised, so the sheet starts with one more page. */
const ENOUGH = 3;

/**
 * Gives topics on one sheet a question each in turn, for as long as they fit on so many pages. Without a number
 * of pages, it takes the fewest that give every topic enough. The same question is not given to two topics.
 * A topic that has no questions gets no picks.
 */
export function shareOut(shares: Share[], pages?: number): number[][] {
  const topics = shares.map(({ spec, limit, keep }) => {
    const stream = streamFor(spec, lined(spec.picks) + limit);
    const items = stream.blocked ? [] : stream.items;
    const had = spec.picks.filter((p) => items[p]);
    const { generator } = findSkill(spec.skill).skill;
    const name = (i: Item) => `${generator} ${i.kind} ${i.key}`;
    return { spec, stream, limit: Math.min(limit, items.length), keep, had, items, name, line: [...had, ...items.map((_, i) => i).filter((i) => !had.includes(i))] };
  });
  const attempt = (most: number) => {
    const picks = topics.map((t) => t.had.slice(0, t.keep));
    const used = new Set(topics.flatMap((t, i) => [...t.stream.examples, ...picks[i].map((p) => t.items[p])].map(t.name)));
    const lay = (i: number) => group(topics[i].spec, topics[i].stream, picks[i]);
    const next = (i: number) => topics[i].line.find((p) => !picks[i].includes(p) && !used.has(topics[i].name(topics[i].items[p])) && canFollow(topics[i].stream, picks[i], p));
    const give = (i: number, at: number) => { picks[i].push(at); used.add(topics[i].name(topics[i].items[at])); };
    // Everyone gets one, whatever the room, so that no topic is missing from the sheet.
    topics.forEach((t, i) => { if (!picks[i].length && t.line.length) give(i, next(i) ?? t.line[0]); });
    // Only the topic that gets a question is laid out again.
    const laid = topics.map((_, i) => lay(i));
    const count = () => paginate(inBlocks(topics.flatMap((t, i) => (picks[i].length ? [{ intro: t.stream.intro, groups: laid[i] }] : [])))).length;
    const least = count();
    const dry = new Set<number>();
    let going = least > most ? [] : topics.map((_, i) => i);
    while (going.length) {
      going = going.filter((i) => {
        if (picks[i].length >= topics[i].limit) return false;
        const at = next(i);
        if (at === undefined) { dry.add(i); return false; }
        const before = laid[i];
        picks[i].push(at);
        laid[i] = lay(i);
        const fits = count() <= most;
        picks[i].pop();
        if (fits) give(i, at); else laid[i] = before;
        return fits;
      });
    }
    return { picks, least, enough: topics.every((t, i) => t.keep >= ENOUGH || dry.has(i) || picks[i].length >= Math.min(ENOUGH, t.limit)) };
  };
  if (pages) return attempt(pages).picks;
  for (let most = 1; ;) {
    const { picks, least, enough } = attempt(most);
    if (enough || most >= topics.length * 2) return picks;
    most = Math.max(most + 1, least);
  }
}

/** The same questions, with some added or taken off in turn to fill so many pages. */
export function sharePages(sheets: Sheet[], pages: number): number[][] {
  const picks = sheets.map((s) => [...s.spec.picks]);
  const count = () => paginate(inBlocks(sheets.map((s, i) => ({ intro: s.stream.intro, groups: group(s.spec, s.stream, picks[i]) })))).length;
  while (count() > pages) {
    const longest = picks.reduce((a, b) => (b.length > a.length ? b : a));
    if (longest.length < 2) break;
    longest.pop();
  }
  return shareOut(sheets.map((s, i) => ({ spec: { ...s.spec, picks: picks[i] }, limit: MAX_QUESTIONS, keep: picks[i].length })), pages);
}
