import type { Rng } from '../../core/rng.ts';
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Item, Notice, Stream } from '../../core/types.ts';
import { needsOf, splitAksharas } from './akshara.ts';
import letterData from './letters.json';
import longPassageData from './long-passages.json';
import numberData from './numbers.json';
import passageData from './passages.json';
import sentenceData from './sentences.json';
import wordData from './words.json';
import pictureData from './word-pictures.json';

interface Dated { since?: number; until?: number }
export interface Entry extends Dated { needs: string[]; reviewed: boolean }
export interface Word extends Entry { hi: string; en: string }

const tokensIn = (section: number, set?: number) =>
  letterData.sections[section].sets.filter((_, i) => set === undefined || i === set).flatMap((s) => s.tokens.map((t) => t.id));
const LETTERS = tokensIn(0);
const MATRAS = tokensIn(1, 0);
const JOINED = tokensIn(2);
const showToken = new Map(letterData.sections.flatMap((s) => s.sets.flatMap((x) => x.tokens.map((t: { id: string; show?: string }) => [t.id, t.show ?? t.id]))));
const names = (tokens: string[]) => tokens.map((t) => showToken.get(t) ?? t).join(', ');

const known = (ctx: Ctx, e: Entry) => e.needs.every((n) => ctx.taught.has(n));
const missing = (ctx: Ctx, pool: Entry[]) => [...new Set(pool.flatMap((e) => e.needs.filter((n) => !ctx.taught.has(n))))];
const blocked = (text: string, tick: string[]): Stream => ({ items: [], examples: [], blocked: { text, tick } });

/** Tokens that would each unlock the most entries on their own. */
function suggest(ctx: Ctx, pool: Entry[]): string[] {
  const gain = new Map<string, number>();
  for (const e of pool) {
    const gaps = e.needs.filter((n) => !ctx.taught.has(n));
    if (gaps.length === 1) gain.set(gaps[0], (gain.get(gaps[0]) ?? 0) + 1);
  }
  if (gain.size) return [...gain].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
  // Everything needs two or more: tick what the closest few need.
  const near = pool.map((e) => missing(ctx, [e])).filter((m) => m.length).sort((a, b) => a.length - b.length).slice(0, LEAST);
  return [...new Set(near.flat())];
}

/**
 * Turns a list of entries into questions, giving each kind of question its turn. The whole list is lined up,
 * so a volunteer can also choose entries by hand. Entries that suit none of the kinds are left out.
 */
function deal<T>(ctx: Ctx, entries: T[], make: (kind: string, e: T) => Item | undefined): { items: Item[]; examples: Item[]; without: string[] } {
  const left = [...entries];
  const examples: Item[] = [];
  const without: string[] = [];
  const takeFor = (kind: string) => {
    for (let i = 0; i < left.length; i++) {
      const item = make(kind, left[i]);
      if (item) { left.splice(i, 1); return item; }
    }
    return undefined;
  };
  const items: Item[] = [];
  // Questions come first when there are few entries, then examples.
  for (const kind of ctx.kinds) {
    if (kind === 'aloud') continue;
    const item = takeFor(kind);
    if (item) examples.push(item); else without.push(kind);
  }
  const live = ctx.kinds.filter((k) => !without.includes(k));
  for (let turn = 0; live.length && left.length; turn++) {
    const item = takeFor(live[turn % live.length]);
    if (item) items.push(item);
    else live.splice(turn % live.length, 1);
  }
  return { items, examples, without };
}

export const LEAST = 4;

/** Entries that use only ticked letters, shuffled, or the reason there are too few. */
export function choose<T extends Entry>(ctx: Ctx, pool: T[], noun: string, label = 'pool'): { list: T[]; short?: Notice } {
  const live = pool.filter((e) => ctx.live(e));
  const usable = live.filter((e) => known(ctx, e));
  const text = usable.length < LEAST
    ? `${usable.length ? `Only ${usable.length} of these ${noun} can be read` : `None of these ${noun} can be read yet`} with just what you ticked. Tick more letters, matras or signs you have taught.`
    : `Only ${usable.length} ${noun} use just the ticked letters.`;
  return { list: ctx.rng(label).shuffle(usable), short: usable.length < 12 && usable.length < live.length ? { text, tick: suggest(ctx, live) } : undefined };
}

const isLetter = (t: string) => LETTERS.includes(t);
const matraCount = (w: Word) => w.needs.filter((n) => MATRAS.includes(n)).length;
const pictures = pictureData as Record<string, string>;

/** Split once at start-up: this list is searched every time a sheet is drawn. */
const WORDS = (wordData as Word[]).map((w) => ({ w, length: splitAksharas(w.hi).length }));

/** Words for a skill: plain words of one length, one matra, mixed matras, or joined letters. */
function wordPool(ctx: Ctx): Word[] {
  const { plain, matra, mixed, conjunct } = ctx.params;
  const lengths = ctx.many('len');
  return WORDS.filter(({ w, length }) => {
    if (plain) return length === plain && w.needs.every(isLetter);
    if (length < 2 || (lengths && !lengths.includes(String(Math.min(4, length))))) return false;
    if (conjunct) return w.needs.some((n) => JOINED.includes(n));
    return mixed ? matraCount(w) >= mixed : w.needs.includes(matra);
  }).map(({ w }) => w);
}

export interface WordItem extends Item { word: string; en: string; parts: string[]; choices: string[]; right: string[]; pic?: string; large: boolean }

const sorted = (w: Word) => lettersOf(w.hi);
/** Letters that spell more than one word, among the words a sheet's version knows. */
const anagramsOf = (list: Word[]) => { const [once, twice] = [new Set<string>(), new Set<string>()]; for (const s of list.map(sorted)) (once.has(s) ? twice : once).add(s); return twice; };
/** Everyday words that are not on the list, but can be made from the letters of one that is. From version 7 on. */
const ALSO_WORDS = ['पक', 'गम', 'गज', 'नम', 'नर', 'कह', 'सर', 'मना', 'जरा', 'ताप', 'हरा', 'रहा', 'दीन', 'रखी', 'बसे', 'बजे'];
const lettersOf = (word: string) => [...splitAksharas(word)].sort().join('|');
/** Words that would name the same drawing just as well, so they are never offered as a wrong choice. From version 7 on. */
const SAME_PICTURE: Record<string, string[]> = { ढोल: ['ढोलक'], पत्ता: ['पत्ती', 'पत्र'] };
/** Newest first: the word lists that content versions knew. A list never changes once sheets have been printed from it. */
const ANAGRAMS = [7, 6, 5, 1].map((since) => ({ since, set: new Set([...anagramsOf((wordData as Word[]).filter((w) => (w.since ?? 1) <= since)), ...(since === 7 ? ALSO_WORDS.map(lettersOf) : [])]) }));

const SPLIT = new Map(WORDS.map(({ w }) => [w.hi, splitAksharas(w.hi)]));
const partsOf = (word: string) => SPLIT.get(word)!;

/** How alike two words look: shared letters in the same place, and the same length. */
function likeness(a: string, b: string): number {
  const [x, y] = [partsOf(a), partsOf(b)];
  return x.filter((p, i) => p === y[i]).length * 3 + x.filter((p, i) => y[i] && p[0] === y[i][0]).length - Math.abs(x.length - y.length) * 2 - Math.abs(a.length - b.length);
}
function alike(rng: Rng, word: Word, pool: Word[], n: number): Word[] {
  return rng.shuffle(pool.filter((w) => w.hi !== word.hi)).map((w) => ({ w, s: likeness(word.hi, w.hi) })).sort((a, b) => b.s - a.s).slice(0, n).map(({ w }) => w);
}

/**
 * The same, for a word bank of well over a thousand. The pool is shuffled once, and each search starts somewhere
 * new in it and keeps only the best few, so a sheet is still made at once on a slow phone.
 */
function lookFor(rng: Rng, pool: Word[]) {
  const line = rng.shuffle(pool).map((w) => ({ w, parts: partsOf(w.hi) }));
  return (word: Word, n: number): Word[] => {
    const mine = partsOf(word.hi);
    const best: { w: Word; s: number }[] = [];
    const from = rng.int(0, line.length - 1);
    for (let i = 0; i < line.length; i++) {
      const { w, parts } = line[(from + i) % line.length];
      if (w.hi === word.hi) continue;
      let s = -2 * Math.abs(mine.length - parts.length) - Math.abs(word.hi.length - w.hi.length);
      // Even with every letter alike it could not get in.
      if (best.length === n && s + 4 * mine.length <= best[n - 1].s) continue;
      for (let k = Math.min(mine.length, parts.length) - 1; k >= 0; k--) if (mine[k] === parts[k]) s += 4; else if (mine[k][0] === parts[k][0]) s += 1;
      if (best.length === n && s <= best[n - 1].s) continue;
      let at = best.length;
      while (at > 0 && best[at - 1].s < s) at--;
      best.splice(at, 0, { w, s });
      if (best.length > n) best.pop();
    }
    return best.map(({ w }) => w);
  };
}

export function words(ctx: Ctx): Stream {
  const { matra, conjunct, plain } = ctx.params;
  // The matra or joined letters this skill teaches must be ticked first.
  if (matra && !ctx.taught.has(matra)) return blocked(`This sheet practises ${names([matra])}. Tick it once you have taught it.`, [matra]);
  if (conjunct && !JOINED.some((j) => ctx.taught.has(j))) return blocked('This sheet practises joined letters. Tick the ones you have taught.', ['क्क', 'च्च', 'त्त', 'ल्ल']);

  const rng = ctx.rng('words');
  const large = ctx.one('size') === 'large';
  const many = ctx.live({ since: 5 });
  const anagrams = ANAGRAMS.find((a) => ctx.live(a))!.set;
  const { list, short } = choose(ctx, wordPool(ctx), 'words');
  if (list.length < LEAST) return { items: [], examples: [], blocked: short ?? { text: 'Too few words fit these settings. Allow more word lengths.' } };
  /** Every word the children can read, for wrong choices. */
  const readable = WORDS.map(({ w }) => w).filter((w) => ctx.live(w) && known(ctx, w));
  // Sheets for words without matras keep the wrong choices free of them too.
  const like = plain ? readable.filter((w) => w.needs.every(isLetter)) : readable;
  const wrongPool = like.length > 8 ? like : list;
  const without = matra ? wrongPool.filter((w) => !w.needs.includes(matra)) : [];

  const [near, nearWithout] = [wrongPool, without].map((pool, i) => (many && pool.length ? lookFor(ctx.rng(`near${i}`), pool) : (w: Word, n: number) => alike(rng, w, pool, n)));

  const make = (kind: string, w: Word): WordItem | undefined => {
    const parts = partsOf(w.hi);
    const item: WordItem = { kind, key: w.hi, label: w.hi, reads: [w.hi], reviewed: w.reviewed, word: w.hi, en: w.en, parts, choices: [], right: [w.hi], large };
    const offer = (list: Word[]) => { item.choices = rng.shuffle(list.map((x) => x.hi)); item.reads = [...item.choices]; item.reviewed = list.every((x) => x.reviewed); };
    if (large && ['read', 'join', 'arrange', 'joined'].includes(kind)) item.tall = 28;
    if (kind === 'picWord' || kind === 'picWrite') {
      if (!pictures[w.hi]) return undefined;
      item.pic = pictures[w.hi];
      const same = ctx.live({ since: 7 }) ? SAME_PICTURE[w.hi] ?? [] : [];
      if (kind === 'picWord') offer([w, ...near(w, 2 + same.length).filter((x) => !same.includes(x.hi)).slice(0, 2)]);
    }
    if (kind === 'arrange') {
      // Skip words with repeated letters, or whose letters also spell another word on the list.
      if (parts.length < 2 || new Set(parts).size !== parts.length || anagrams.has(sorted(w))) return undefined;
      let mixed = parts;
      while (mixed.join() === parts.join()) mixed = rng.shuffle(parts);
      item.parts = mixed;
    }
    if (kind === 'aloud') { item.cols = large ? (parts.length > 3 ? 2 : 3) : parts.length > 2 ? 3 : undefined; if (large) item.tall = 23; }
    if (kind === 'same') {
      const others = near(w, 3);
      offer([w, ...others]);
      // The word appears twice among words that look like it.
      const again = item.choices.indexOf(w.hi) < 2 ? 4 : 0;
      item.choices.splice(again, 0, w.hi);
    }
    if (kind === 'hunt') {
      if (without.length < 3) return undefined;
      const right = many
        ? [...new Set(Array.from({ length: rng.int(0, 2) }, () => rng.one(list)))].filter((x) => x !== w)
        : rng.shuffle(list.filter((x) => x.hi !== w.hi)).slice(0, rng.int(0, 2));
      offer([w, ...right, ...nearWithout(w, 8)].slice(0, 4));
      item.right = item.choices.filter((c) => c === w.hi || right.some((x) => x.hi === c));
      item.key = `hunt ${item.choices.join(' ')}`;
    }
    return item;
  };
  const { items, examples, without: none } = deal(ctx, list, make);
  const noPictures = none.some((k) => k.startsWith('pic')) || (ctx.kinds.some((k) => k.startsWith('pic')) && items.filter((i) => i.kind.startsWith('pic')).length < 2);
  if (!items.length) return { items, examples, blocked: noPictures && ctx.kinds.every((k) => k.startsWith('pic'))
    ? { text: 'Too few of these words have a drawing. Turn on another question type.' }
    : short ?? { text: 'Too few words fit these settings. Turn on another question type.' } };
  const notice = short ?? (noPictures ? { text: 'Few of these words can be drawn, so the sheet uses other questions instead.' } : undefined);
  return { items, examples, notice, choose: 'words' };
}

const lookalike = (a: string, b: string) => letterData.lookalikes.some((g) => g.includes(a) && g.includes(b));
const needLetters = (n: number) => blocked(`Tick at least ${n} letters you have taught to make this sheet.`, LETTERS.slice(0, 5));
const cycle = <T>(list: T[], n: number) => Array.from({ length: n }, (_, i) => list[i % list.length]);

export interface LetterItem extends Item { letter: string; row: string[]; trace: number; pic?: string; hi?: string; en?: string }

export function letters(ctx: Ctx): Stream {
  const [kind] = ctx.kinds;
  const ticked = LETTERS.filter((l) => ctx.taught.has(l));
  if (ticked.length < 3) return needLetters(3);
  const rng = ctx.rng('letters');
  /** Other ticked letters to choose between, look-alikes first or last. */
  const others = (letter: string, n: number, avoid: string[] = []) => {
    const wanted = ctx.one('alike') === 'yes';
    return rng.shuffle(ticked.filter((l) => l !== letter && !avoid.includes(l)))
      .sort((a, b) => Number(lookalike(letter, b) === wanted) - Number(lookalike(letter, a) === wanted)).slice(0, n);
  };
  const base = (letter: string): LetterItem => ({ kind, key: letter, label: letter, reads: [letter], reviewed: true, letter, row: [], trace: 0 });

  let items: LetterItem[];
  if (kind === 'first') {
    const pool = letterData.pictures.filter((p) => ctx.live(p as Dated) && ctx.taught.has(p.letter));
    if (pool.length < 3) return needLetters(5);
    items = rng.shuffle(pool).map((p) => {
      const row = rng.shuffle([p.letter, ...others(p.letter, Number(ctx.one('choices')) - 1, p.notWith)]);
      return { ...base(p.letter), reads: row, reviewed: p.reviewed, pic: p.pic, hi: p.hi, en: p.en, row };
    }).filter((i) => i.row.length > 1);
  } else {
    items = rng.shuffle(ticked).map((letter) => {
      if (kind === 'traceLetter') return { ...base(letter), trace: Number(ctx.one('trace')) };
      const cells = Number(ctx.one('cells'));
      // Two or three to find, so counting to two is not enough.
      const targets = cells > 5 ? rng.int(2, 3) : 2;
      const row = rng.shuffle([...cycle([letter], targets), ...cycle(others(letter, cells - targets), cells - targets)]);
      return { ...base(letter), reads: [letter, ...row], row };
    });
  }
  const usable = items.length;
  const example = usable > 3 ? items.pop()! : items[usable - 1];
  return {
    items, choose: 'letters',
    // With so few, the example would give away one of the answers.
    examples: usable > 3 || !ctx.live({ since: 7 }) ? [example] : [],
    notice: items.length < 5 ? { text: `Only ${usable} ticked letters can be used here. Tick more to make longer sheets.` } : undefined,
  };
}

export interface NumberItem extends Item { n: number; name: string }

export function numberNames(ctx: Ctx): Stream {
  const [lo, hi] = ctx.range('num');
  const pool = (numberData as (Entry & { n: number; hi: string })[]).filter((e) => e.n >= lo && e.n <= hi && ctx.live(e));
  const list = ctx.rng('names').shuffle(pool.filter((e) => known(ctx, e)));
  const out = pool.filter((e) => !known(ctx, e));
  const gaps = missing(ctx, out);
  const leftOut = out.length ? { text: `Left out: ${out.length > 8 ? `${out.length} numbers` : out.map((e) => e.n).join(', ')}. ${out.length > 1 ? 'They need' : 'It needs'} ${names(gaps)}.`, tick: gaps } : undefined;
  if (list.length < 2) return { items: [], examples: [], blocked: leftOut ?? { text: 'Choose a wider range of numbers.' } };
  const make = (kind: string, e: typeof pool[number]): NumberItem => ({ kind, key: String(e.n), label: String(e.n), reads: [e.hi], reviewed: e.reviewed, n: e.n, name: e.hi });
  const dealt = deal(ctx, list, make);
  if (!dealt.items.length) return { ...dealt, blocked: leftOut ?? { text: 'Choose a wider range of numbers.' } };
  return { ...dealt, notice: leftOut, choose: 'numbers' };
}

const nameOf = new Map((numberData as { n: number; hi: string }[]).map((e) => [e.n, e.hi]));
/** 3564 is तीन हजार पाँच सौ चौंसठ. The names from 1 to 99 come from numbers.json. */
export function bigName(n: number): string {
  const parts = [[Math.floor(n / 1000), ' हजार'], [Math.floor(n / 100) % 10, ' सौ'], [n % 100, '']] as [number, string][];
  return parts.filter(([k]) => k).map(([k, unit]) => nameOf.get(k) + unit).join(' ');
}

export function bigNames(ctx: Ctx): Stream {
  const [lo, hi] = ctx.range('num');
  const rng = ctx.rng('names');
  const checked = (numberData as Entry[]).every((e) => e.reviewed);
  const draw = () => {
    // Short and long numbers are equally likely, and round numbers turn up now and then.
    const digits = rng.int(String(lo).length, String(hi).length);
    const n = rng.int(Math.max(lo, 10 ** (digits - 1)), Math.min(hi, 10 ** digits - 1));
    const round = rng.next() < 0.25 ? n - (n % rng.one([10, 100])) : n;
    return round >= lo ? round : n;
  };
  const short = new Set<string>();
  const stream = lineUp(ctx, (kind): NumberItem | undefined => {
    for (let tries = 0; tries < 300; tries++) {
      const n = draw();
      const name = bigName(n);
      const gaps = needsOf(name).filter((t) => !ctx.taught.has(t));
      if (!gaps.length) return { kind, key: String(n), label: String(n), reads: [name], reviewed: checked, n, name };
      if (short.size < 6) gaps.forEach((t) => short.add(t));
    }
    return undefined;
  });
  const tick = [...short];
  if (!stream.items.length) return blocked(tick.length ? `These number names need letters that are not ticked yet: ${names(tick)}.` : 'Choose a wider range of numbers.', tick);
  return { ...stream, notice: tick.length ? { text: `Numbers whose names need ${names(tick)} are left out.`, tick } : undefined };
}

interface Sentence extends Entry { level: string; text: string; answer: string; wrong: string[] }
export interface SentenceItem extends Item { text: string; full: string; answer: string; options: string[]; words: string[] }

export function sentences(ctx: Ctx): Stream {
  const rng = ctx.rng('sentences');
  const long = ctx.many('long');
  const { list, short } = choose(ctx, (sentenceData as Sentence[]).filter((s) => long.includes(s.level)), 'sentences');
  if (list.length < LEAST) return { items: [], examples: [], blocked: short };
  const make = (kind: string, s: typeof list[number]): SentenceItem | undefined => {
    const full = s.text.replace('___', s.answer);
    const bare = full.replace(/[।,]/g, '').split(' ');
    // Longer sentences can be put together in more than one right way.
    if (kind === 'jumble' && (bare.length > 6 || full.includes(','))) return undefined;
    let mixed = bare;
    while (mixed.join() === bare.join()) mixed = rng.shuffle(bare);
    return {
      kind, key: s.text, label: full, reads: [full, ...s.wrong], reviewed: s.reviewed,
      text: s.text, full, answer: s.answer, options: rng.shuffle([s.answer, ...s.wrong]), words: mixed,
      tall: kind === 'jumble' ? 34 : full.length > 46 ? (kind === 'gapWord' ? 39 : 42) : undefined,
    };
  };
  return { ...deal(ctx, list, make), notice: short, choose: 'sentences' };
}

export interface PassageItem extends Item { q: string; a: string; right?: boolean; options?: string[]; lines?: number }
interface Passage extends Entry {
  level: string; title: string; text: string; questions: { q: string; a: string }[]; facts: { text: string; right: boolean }[];
  choices?: { q: string; right: string; wrong: string[] }[]; words?: { word: string; example: string }[];
}
/** Signs above and below letters take no width. */
const width = (text: string) => text.replace(/[\u0900-\u0902\u093C\u0941-\u0948\u094D]/g, '').length;
const passagesFor = (long: boolean) => (long ? longPassageData : passageData) as Passage[];
export const storyTitles = (long: boolean) => passagesFor(long).map((p) => p.title);

export function passage(ctx: Ctx): Stream {
  const long = ctx.many('long');
  const longer = Boolean(ctx.params.long);
  const data = passagesFor(longer);
  const pool = data.filter((p) => long.includes(p.level) && ctx.live(p));
  const story = ctx.one('story');
  const wanted = pool.filter((p) => story === 'any' || story === undefined || p.title === story);
  // A story chosen by name is used whatever its length.
  const from = wanted.length ? wanted : data.filter((p) => p.title === story);
  const usable = from.filter((p) => known(ctx, p));
  // The story that needs the fewest new ticks.
  const [near] = from.filter((p) => !known(ctx, p)).sort((a, b) => missing(ctx, [a]).length - missing(ctx, [b]).length);
  if (!usable.length) {
    const need = missing(ctx, [near]);
    return blocked(from.length > 1 ? `Every story needs something that is not ticked yet. The closest is “${near.title}”, which needs ${names(need)}.` : `This story needs letters that are not ticked yet: ${names(need)}.`, need);
  }
  const few = usable.length < 3 && near && story === 'any'
    ? { text: `Only ${usable.length} of ${from.length} stories use just what is ticked. The next, “${near.title}”, needs ${names(missing(ctx, [near]))}.`, tick: missing(ctx, [near]) } : undefined;
  const p = ctx.rng('story').one(usable);
  const base = (kind: string, q: string) => ({ kind, key: `${p.title}:${q}`, label: q, reads: [p.title, p.text, q], reviewed: p.reviewed, q });
  const rng = ctx.rng('choices');
  const lists: Record<string, PassageItem[]> = {
    // Answers that take a whole sentence get a second line, and long questions the room they need.
    answer: p.questions.map(({ q, a }) => {
      const lines = longer && width(a) > 34 ? 2 : 1;
      return { ...base('answer', q), a, lines, reads: [p.title, p.text, q, a], tall: longer ? 27 + (lines - 1) * 13 + (width(q) > 50 ? 10 : 0) : undefined };
    }),
    mcq: (p.choices ?? []).map((c) => ({ ...base('mcq', c.q), a: c.right, options: rng.shuffle([c.right, ...c.wrong]), reads: [p.title, p.text, c.q, c.right, ...c.wrong], tall: width(c.q) > 50 ? 46 : undefined })),
    makeLine: (p.words ?? []).map((w) => ({ ...base('makeLine', w.word), a: w.example, reads: [p.title, p.text, w.word, w.example] })),
    truth: p.facts.map((f) => ({ ...base('truth', f.text), a: '', right: f.right })),
  };
  // Right-or-wrong needs no example, and stories have few enough questions as it is.
  const shown = ctx.kinds.includes('answer') ? 'answer' : ctx.kinds.find((k) => k !== 'truth');
  const examples = shown ? [lists[shown].shift()!] : [];
  const items: Item[] = [];
  // Written answers matter most after a long passage, so one follows each question of another kind.
  const others = ctx.kinds.filter((k) => k !== 'answer');
  const turns = longer && ctx.kinds.includes('answer') && others.length ? others.flatMap((k) => [k, 'answer']) : ctx.kinds;
  while (ctx.kinds.some((k) => lists[k].length)) for (const k of turns) { const next = lists[k].shift(); if (next) items.push(next); }
  const paragraphs = p.text.split('\n');
  const lines = paragraphs.reduce((sum, t) => sum + Math.ceil(width(t) / (longer ? 62 : 54)), 0);
  return {
    items, examples, notice: longer ? few : undefined, choose: 'questions',
    intro: {
      html: () => `<section class="passage${longer ? ' longer' : ''}"><h2>${p.title}</h2>${paragraphs.map((t) => `<p>${t}</p>`).join('')}</section>`,
      height: longer ? 16 + lines * 10.1 + (paragraphs.length - 1) * 1.5 : 17 + lines * 11.9,
    },
  };
}
