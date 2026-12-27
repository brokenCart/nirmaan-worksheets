// Turns a short form of maths, such as "√{50} = [x^2]", into what is printed.
import type { Fmt } from '../../core/types.ts';
import { box } from '../../sheet/parts.ts';

export type Look = 'asked' | 'solved' | 'key';
const PAIR: Record<string, string> = { '[': ']', '{': '}' };
/** Where the bracket that opens at "from" is closed. */
function closing(text: string, from: number): number {
  const [open, close] = [text[from], PAIR[text[from]]];
  for (let at = from, deep = 0; at < text.length; at++) {
    if (text[at] === open) deep++;
    if (text[at] === close && !--deep) return at;
  }
  throw new Error(`A bracket is not closed: ${text}`);
}
/** Where the bar is that parts the top of a fraction from the bottom. */
function middle(inner: string): number {
  for (let at = 0, deep = 0; at < inner.length; at++) {
    if ('[{'.includes(inner[at])) deep++;
    if (']}'.includes(inner[at])) deep--;
    if (inner[at] === '|' && !deep) return at;
  }
  return -1;
}
const SIZES = ['', '', '', 'wide', 'huge'];
/** By the number of characters only, so that it gives little away. */
const sizeFor = (inner: string) => SIZES[inner.replace(/[\^{}|√∛]/g, '').length] ?? 'giant';
const NAMED: Record<string, string> = { w: 'wide', h: 'huge', g: 'giant' };
const ROOT = '<svg viewBox="0 0 10 20" preserveAspectRatio="none"><path d="M.5 12L3 10.5L6 19L9.5 .8"/></svg>';
/** Drawn, because the sheet's fonts have no letter for it. */
const PI = '<svg class="pi" viewBox="0 0 10 10"><path d="M.8 2.8Q1.6 1.4 3 1.4H9.4M3.7 1.4Q3.7 6 2 9M6.9 1.4Q6.2 9 8.8 8.4"/></svg>';

/**
 * [7] is a box for 7, and [w:7], [h:7] and [g:7] wider ones. [[3x + 2]] is a line to write on, and comes last.
 * {3|4} is a fraction, ^2 or ^{12} a power, √{50} and ∛{8} roots, ~< a circle for a sign, and π is drawn.
 * Letters are unknowns, and Hindi is in small print. - is a minus sign.
 */
export function maths(text: string, f: Fmt, look: Look): string {
  const inside = (t: string) => maths(t, f, look);
  let out = '';
  for (let at = 0; at < text.length;) {
    const rest = text.slice(at);
    const c = rest[0];
    if (rest.startsWith('[[')) {
      const end = text.indexOf(']]', at);
      const inner = inside(text.slice(at + 2, end));
      out += look === 'key' ? `<b>${inner}</b>` : `<span class="fillin">${look === 'solved' ? inner : ''}</span>`;
      at = end + 2;
    } else if (c === '[') {
      const end = closing(text, at);
      const [, named, inner] = text.slice(at + 1, end).match(/^(?:([whg]):)?(.*)$/)!;
      out += look === 'key' ? `<b>${inside(inner)}</b>` : box(look === 'solved' ? inside(inner) : '', named ? NAMED[named] : sizeFor(inner));
      at = end + 1;
    } else if (c === '{') {
      const end = closing(text, at);
      const inner = text.slice(at + 1, end);
      const bar = middle(inner);
      const [top, bottom] = [inner.slice(0, bar), inner.slice(bar + 1)];
      const wrap = (t: string) => (/ /.test(t) ? `(${inside(t)})` : inside(t));
      // Four and a half is 4 1/2 in the key, not 41/2.
      out += look === 'key' ? `${/(\d|<\/b>)$/.test(out) ? ' ' : ''}${wrap(top)}/${wrap(bottom)}` : `<span class="fraction"><span>${inside(top)}</span><span>${inside(bottom)}</span></span>`;
      at = end + 1;
    } else if (c === '√' || c === '∛') {
      const end = closing(text, at + 1);
      out += `${c === '∛' ? `<sup class="rootof">${f.n(3)}</sup>` : ''}<span class="root">${ROOT}<span>${inside(text.slice(at + 2, end))}</span></span>`;
      at = end + 1;
    } else if (c === '^') {
      const end = rest[1] === '{' ? closing(text, at + 1) : at + 1;
      out += `<sup>${inside(end > at + 1 ? text.slice(at + 2, end) : rest[1])}</sup>`;
      at = end + 1;
    } else if (c === '~') {
      const sign = { '<': '&lt;', '>': '&gt;' }[rest[1]] ?? rest[1];
      out += look === 'key' ? sign : `<span class="mark">${look === 'solved' ? sign : ''}</span>`;
      at += 2;
    } else if (c === 'π') {
      out += PI;
      at++;
    } else {
      const [run] = rest.match(/^(?:[\u0900-\u097f\u200d]+(?:[ ,.?!:-]+[\u0900-\u097f\u200d]+)*|[a-z]+|\d[\d.,:]*|[^])/)!;
      out += /^[\u0900-\u097f]/.test(run) ? (look === 'key' ? run : `<small>${run}</small>`)
        : /^[a-z]/.test(run) && look !== 'key' ? `<i class="unknown">${run}</i>`
          : f.n(run.replace('-', '−').replace('&', '&#38;').replace('<', '&lt;').replace('>', '&gt;'));
      at += run.length;
    }
  }
  return out;
}
