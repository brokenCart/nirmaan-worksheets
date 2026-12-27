// Questions written in a short form of maths. Most topics from class 6 on use this, so each needs only its sums.
import type { Rng } from '../../core/rng.ts';
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Fmt, Item, KindView, Stream } from '../../core/types.ts';
import { ring } from '../../sheet/parts.ts';
import { figure, type Drawing } from './figures.ts';
import { maths, type Look } from './notation.ts';
import { base } from './numbers.ts';
import { view } from './views.ts';

/** "say" is a sentence and "ask" the sum, both in the short form below, with \n between lines. */
export interface Asked extends Item {
  say?: string;
  ask?: string;
  draw?: Drawing;
  /** Things to circle, and which of them are right. */
  choices?: string[];
  right?: string[];
  /** The line in the key. If left out, it is the sum with its boxes filled in. */
  answer?: string;
  /** Working, or another way to write the answer, in small print in the key. */
  how?: string;
}

/** What is before a line to write on stays together, and the line takes the rest of the room. */
const sumLine = (text: string, f: Fmt, look: Look) => {
  const at = text.indexOf('[[');
  return at < 0 ? `<div class="mathline">${maths(text, f, look)}</div>`
    : `<div class="mathline towrite"><span>${maths(text.slice(0, at), f, look)}</span>${maths(text.slice(at), f, look)}</div>`;
};
const lines = (text: string | undefined) => (text ? text.split('\n') : []);
/** In a sentence, Hindi is the size of the rest. */
const sentence = (text: string, f: Fmt, look: Look) => `<p class="saying">${maths(text, f, look).replace(/<\/?small>/g, '')}</p>`;

/** "beside" puts the picture to the left of the rest, and "row" the things to circle to the right of the sum. */
const askedView = (layout: '' | 'beside' | 'row' = '') => view<Asked>((i, f, s) => {
  const look = s ? 'solved' : 'asked';
  const rings = i.choices ? `<div class="rings">${i.choices.map((c) => ring(maths(c, f, look).replace(/<\/?small>/g, ''), s && i.right!.includes(c))).join('')}</div>` : '';
  const words = [...lines(i.say).map((t) => sentence(t, f, look)), ...lines(i.ask).map((t) => sumLine(t, f, look))].join('');
  return `<div class="asked ${layout}">${i.draw ? figure(i.draw, f, s) : ''}<div class="askedof">${words}${rings}</div></div>`;
}, (i, f) => {
  const answer = i.answer ?? (i.right ? i.right.join(', ') : i.ask!.replace(/\n/g, '; '));
  return `${maths(answer, f, 'key')}${i.how ? ` <small>${maths(i.how, f, 'key')}</small>` : ''}`;
});
const LAYOUTS = { stacked: askedView(), beside: askedView('beside'), row: askedView('row') };
/** The same view for many kinds: asked({ row: ['evenPick'], stacked: ['romanRead'] }). */
export const askedViews = (kinds: Partial<Record<keyof typeof LAYOUTS, string[]>>): Record<string, KindView> =>
  Object.fromEntries(Object.entries(kinds).flatMap(([layout, ids]) => ids.map((id) => [id, LAYOUTS[layout as keyof typeof LAYOUTS]])));

type Made = Partial<Asked> | undefined;
/** Makes the next question of a kind, or nothing if the numbers drawn do not suit it. */
export type Makers = Record<string, () => Made>;

/** A topic made of such questions. "key" is needed only where two of them would ask the same thing in other words. */
export const topic = (name: string, makers: (ctx: Ctx, rng: Rng) => Makers) => (ctx: Ctx): Stream => {
  const all = makers(ctx, ctx.rng(name));
  return lineUp(ctx, (kind): Asked | undefined => {
    for (let tries = 0; tries < 200; tries++) {
      const made = all[kind]();
      if (made) return { ...base(kind, made.key ?? `${kind} ${made.say ?? ''} ${made.ask ?? ''} ${made.draw ? JSON.stringify(made.draw) : ''}`), ...made };
    }
    return undefined;
  });
};

/** 6 of n, with some right and some wrong ones, in a mixed order. */
export function someOf<T>(rng: Rng, right: T[], wrong: T[], many = 6): { choices: T[]; right: T[] } | undefined {
  const some = rng.shuffle(right).slice(0, rng.int(2, many - 2));
  const rest = rng.shuffle(wrong).slice(0, many - some.length);
  if (!some.length || !rest.length || some.length + rest.length < many) return undefined;
  const choices = rng.shuffle([...some, ...rest]);
  return { choices, right: choices.filter((c) => some.includes(c)) };
}
/** A number after a sign goes in brackets when it is below zero: 3 × (−5). */
export const after = (n: number) => (n < 0 ? `(${n})` : `${n}`);
