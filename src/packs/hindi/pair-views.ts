// How questions about pairs of words look on paper.
import type { KindView } from '../../core/types.ts';
import { esc, ring, writeLine } from '../../sheet/parts.ts';
import type { PairItem } from './pairs.ts';

const view = (draw: (i: PairItem, solved: boolean) => string, answer: (i: PairItem) => string) =>
  ({ question: (i: PairItem) => draw(i, false), solved: (i: PairItem) => draw(i, true), answer }) as KindView;

const ARROW = '<svg viewBox="0 0 20 10"><path d="M1 5H18M14 1L18 5L14 9"/></svg>';
const rings = (i: PairItem, solved: boolean) => i.choices.map((c) => ring(c, solved && c === i.right)).join('');
const right = (i: PairItem) => `${i.right} <small>${i.word}: ${esc(i.en)}</small>`;
const ofMany = (i: PairItem) => `<b>एक ${i.word}, चार</b>`;

const pick = view((i, s) => `<div class="pairpick"><b>${i.word}</b>${ARROW}${rings(i, s)}</div>`, right);
const write = view((i, s) => `<div class="pairwrite"><span>${i.word}</span>${ARROW}${writeLine(s ? i.right : '')}</div>`, right);

/** Each word sits in a row 12 high, and the lines run from dot to dot. */
const match = view((i, s) => {
  const y = (row: number) => 6 + row * 12;
  const dots = i.left.map((_, k) => `<path class="joindot" d="M3 ${y(k)}h0M37 ${y(k)}h0"/>`).join('');
  const lines = s ? i.to.map((t, k) => `<path d="M3 ${y(k)}L37 ${y(t)}"/>`).join('') : '';
  const words = (list: string[]) => `<span>${list.map((w) => `<b>${w}</b>`).join('')}</span>`;
  return `<div class="joinup">${words(i.left)}<svg viewBox="0 0 40 48" preserveAspectRatio="none">${dots}${lines}</svg>${words(i.across)}</div>`;
}, (i) => i.left.map((w, k) => `${w} – ${i.across[i.to[k]]}`).join(', '));

export const pairViews: Record<string, KindView> = {
  oppPick: pick, genPick: pick, oppWrite: write, genWrite: write, oppMatch: match, genMatch: match,
  mera: view((i, s) => `<div class="meri">${rings(i, s)}<b>${i.word}</b></div>`, (i) => `${i.right} <small>${i.word}, ${esc(i.en)}</small>`),
  manyPick: view((i, s) => `<div class="pairpick count4">${ofMany(i)}${rings(i, s)}</div>`, right),
  manyWrite: view((i, s) => `<div class="pairwrite count4">${ofMany(i)}${writeLine(s ? i.right : '')}</div>`, right),
};
