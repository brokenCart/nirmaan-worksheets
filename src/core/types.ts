// Shared shapes. Core code only knows these; everything subject-specific lives in src/packs/<subject>.
import type { Rng } from './rng.ts';

export type Level = 'easier' | 'harder';
export interface Bilingual { en: string; hi: string }

/** Something the volunteer can change on a skill. "easier" and "harder" are the two starting points. */
export type Setting = {
  id: string;
  label: string;
  /** Only matters, and is only shown, while another setting has one of these values. */
  when?: Condition | Condition[];
} & (
  /** One that follows others is worked out again, by the pack's rule, whenever one of them changes. */
  | { type: 'range'; follows?: { rule: string; of: string[] }; min: number; max: number; easier: [number, number]; harder: [number, number] }
  | { type: 'one'; options: Option[]; easier: string; harder: string }
  | { type: 'many'; options: Option[]; easier: string[]; harder: string[] });
export interface Condition { id: string; is: string[] }
export interface Option { id: string; label: string }
export type Value = [number, number] | string | string[];
export type Values = Record<string, Value>;

/** A type of question. Kinds with the same instruction share one heading and one example box. */
export interface KindSpec {
  label: string;
  /** {skill} becomes the skill's name. */
  instruction: Bilingual;
  /** Questions side by side, and the least height of one in mm. */
  cols: number;
  row: number;
  reviewed: boolean;
}
export interface KindView<I extends Item = any> {
  question(item: I, f: Fmt): string;
  solved(item: I, f: Fmt): string;
  /** The line in the answer key. */
  answer(item: I, f: Fmt): string;
}

export interface Skill {
  /** Its name in what phones have saved, so never reuse or change it. */
  code: string;
  /** Which of the pack's "areas" it is listed under. */
  area: string;
  /** Which set of ticked letters it uses. Left out if the subject has none. */
  ticks?: string;
  name: Bilingual;
  /** Other words people may search for it by. Never printed or shown. */
  also?: string;
  generator: string;
  /** Fixed choices for the generator that a volunteer cannot change. */
  params?: Record<string, unknown>;
  count: Record<Level, number>;
  /** Pages a new sheet may fill. One unless said otherwise. */
  pages?: number;
  /** On a sheet with other topics, a skill starts with only its first kind. "together" keeps them all, as for questions about one story. */
  kinds: { options: string[]; easier: string[]; harder: string[]; together?: boolean };
  settings: Setting[];
  reviewed: boolean;
}

/** Something a volunteer can tick as taught, e.g. a letter or a matra. */
export interface Token { id: string; show?: string }
export interface TokenSet { label: string; tokens: Token[] }
export interface TaughtSection { id: string; label: string; sets: TokenSet[] }

/** One set of ticks, shared by every skill that names it, and what is ticked to begin with. Phones keep ticks under its id, so never change one. */
export interface TickSet { id: string; name: string; start: string[] }
/** Topics listed together under a heading, easiest first. */
export interface Area { id: string; name: string }

export interface Item {
  kind: string;
  /** Two items with the same key are the same question. */
  key: string;
  /** Questions that share this never come one after the other, e.g. two about the same letter. */
  apart?: string;
  /** Practice text a child must read, checked against the ticked letters. */
  reads: string[];
  reviewed: boolean;
  /** Overrides the kind's least height, in mm. */
  tall?: number;
  /** Overrides how many fit side by side, when the numbers are long. */
  cols?: number;
  /** Shown when choosing questions by hand. */
  label?: string;
}

/** A nudge the app shows, with tokens it can tick in one tap. */
export interface Notice { text: string; tick?: string[] }

/**
 * A line of questions in a fixed order. A sheet picks from it by position, so asking for a longer
 * line must never change the questions already in it.
 */
export interface Stream {
  items: Item[];
  /** One solved example for each kind. */
  examples: Item[];
  /** Set when no sheet can be made yet. */
  blocked?: Notice;
  notice?: Notice;
  /** What the items are called when they can be chosen by hand, e.g. "words". Each of them is then in the line at least once, whatever its length. */
  choose?: string;
  /** Shared content above the questions, such as a story, and its height in mm. A short one can be printed on every page. */
  intro?: { html(f: Fmt): string; height: number; everyPage?: boolean };
}

export interface Ctx {
  params: Record<string, any>;
  kinds: string[];
  range(id: string): [number, number];
  one(id: string): string;
  many(id: string): string[];
  /** How many questions to line up. */
  want: number;
  /** A generator of its own for each label, so one choice never disturbs another. */
  rng(label: string): Rng;
  taught: ReadonlySet<string>;
}

export interface Fmt { n(x: number | string): string }

export interface SubjectPack {
  id: string;
  order: number;
  name: Bilingual;
  /** The headings topics are listed under, in order. */
  areas: Area[];
  skills: Skill[];
  kinds: Record<string, KindSpec>;
  views: Record<string, KindView>;
  generators: Record<string, (ctx: Ctx) => Stream>;
  /** For settings that follow others: the widest range that can be filled. */
  rules?: Record<string, (values: Values) => [number, number]>;
  /** Leave out if sheets do not depend on what has been taught. */
  taught?: { title: string; sections: TaughtSection[]; ticks: TickSet[] };
}

export interface SheetSpec {
  skill: string;
  level: Level;
  values: Values;
  /** Which questions of the line are on the sheet, in order. */
  picks: number[];
  seed: number;
  devanagariDigits: boolean;
  example: boolean;
  taught: string[];
}
