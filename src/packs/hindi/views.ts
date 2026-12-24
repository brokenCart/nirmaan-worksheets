// How each kind of Hindi question looks on paper.
import type { Fmt, KindView } from '../../core/types.ts';
import { box, comma, esc, pic, ring, writeLine } from '../../sheet/parts.ts';
import { joinedShape } from './akshara.ts';
import { pairViews } from './pair-views.ts';
import type { LetterItem, NumberItem, PassageItem, SentenceItem, WordItem } from './generators.ts';

const plus = '<i class="op">+</i>';
const view = <I>(draw: (i: I, solved: boolean, f: Fmt) => string, answer: KindView<any>['answer']) =>
  ({ question: (i: I, f: Fmt) => draw(i, false, f), solved: (i: I, f: Fmt) => draw(i, true, f), answer }) as KindView;

const wordAnswer = (i: WordItem) => `${i.word} <small>${esc(i.en)}</small>`;
/** Something to read on the left, a line to write on at the right. */
const wordRow = (layout: string, body: (i: WordItem) => string) => view<WordItem>((i, solved) =>
  `<div class="wordrow ${layout}${i.large ? ' large' : ''}">${body(i)}${writeLine(solved ? i.word : '')}</div>`, wordAnswer);
const circleRow = (cls: string, lead: (i: WordItem) => string, answer: (i: WordItem) => string) =>
  view<WordItem>((i, solved) => `<div class="${cls}">${lead(i)}${i.choices.map((c) => ring(c, solved && i.right.includes(c))).join('')}</div>`, answer);

/** A whole sentence written out. A long one is written smaller, so it stays on its line. */
const writeFull = (text: string) => (text.length > 44 ? `<div class="longline">${writeLine(text)}</div>` : writeLine(text));

export const views: Record<string, KindView> = {
  ...pairViews,
  find: view<LetterItem>((i, s) => `<div class="findrow">${box(i.letter, 'model')}${i.row.map((l) => ring(l, s && l === i.letter)).join('')}</div>`,
    (i: LetterItem, f) => `${i.letter} <small>${f.n(i.row.filter((l) => l === i.letter).length)} times</small>`),
  traceLetter: view<LetterItem>((i, s) => `<div class="tracerow">${writeLine(i.letter, 'model', 'middle')}${s
    ? writeLine(i.letter, 'solid', 'middle').repeat(5) : writeLine(i.letter, 'trace', 'middle').repeat(i.trace) + writeLine().repeat(5 - i.trace)}</div>`, (i: LetterItem) => i.letter),
  first: view<LetterItem>((i, s) => `<div class="picrow">${pic(i.pic!)}${i.row.map((l) => ring(l, s && l === i.letter)).join('')}</div>`,
    (i: LetterItem) => `${i.letter} <small>${i.hi}, ${i.en}</small>`),

  read: wordRow('plain', (i) => `<span class="word">${i.word}</span>`),
  join: wordRow('joining', (i) => `<span class="word parts">${i.parts.join(plus)}<i class="op">=</i></span>`),
  arrange: wordRow('ordering', (i) => `<span class="word tiles">${i.parts.map((p) => box(p)).join('')}</span>`),
  joined: wordRow('joined', (i) => `${box(joinedShape(i.word), 'model')}<span class="word">${i.word}</span>`),
  picWord: circleRow('picrow words', (i) => pic(i.pic!), wordAnswer),
  picWrite: view<WordItem>((i, s) => `<div class="picwrite">${pic(i.pic!)}${writeLine(s ? i.word : '')}</div>`, wordAnswer),
  same: circleRow('samerow', (i) => box(i.word, 'model'), (i) => `${i.word} <small>2 times</small>`),
  hunt: circleRow('huntrow', () => '', (i) => i.right.join(', ')),

  nameCopy: view<NumberItem>((i, s, f) => `<div class="wordrow named"><b class="numeral">${f.n(i.n)}</b><span class="word">${i.name}</span>${writeLine(s ? i.name : '')}</div>`, (i: NumberItem) => i.name),
  nameWrite: view<NumberItem>((i, s, f) => `<div class="wordrow num"><b class="numeral">${f.n(i.n)}</b>${writeLine(s ? i.name : '')}</div>`, (i: NumberItem) => i.name),
  nameRead: view<NumberItem>((i, s, f) => `<div class="nameread"><span class="word">${i.name}</span>${box(s ? f.n(i.n) : '', 'wide')}</div>`, (i: NumberItem, f) => `${f.n(i.n)} <small>${i.name}</small>`),

  nameReadBig: view<NumberItem>((i, s, f) => `<div class="bigname"><span class="word">${i.name}</span>${box(s ? f.n(comma(i.n)) : '')}</div>`, (i: NumberItem, f) => `${f.n(comma(i.n))} <small>${i.name}</small>`),
  nameWriteBig: view<NumberItem>((i, s, f) => `<div class="wordrow bignames"><b class="numeral">${f.n(comma(i.n))}</b>${writeLine(s ? i.name : '')}</div>`, (i: NumberItem, f) => `${f.n(comma(i.n))} <small>${i.name}</small>`),
  aloud: view<WordItem>((i) => `<span class="word aloud${i.large ? ' large' : ''}">${i.word}</span>`, wordAnswer),

  gapWord: view<SentenceItem>((i, s) => `<div class="sentence"><p>${i.text.replace('___', `<span class="gap">${s ? i.answer : ''}</span>`)}</p><p class="wordchoice">${i.options.map((o) => ring(o, s && o === i.answer)).join('')}</p></div>`, (i: SentenceItem) => i.answer),
  jumble: view<SentenceItem>((i, s) => `<div class="sentence"><p class="chips">${i.words.map((w) => `<span>${w}</span>`).join('')}</p>${writeFull(s ? i.full : '')}</div>`, (i: SentenceItem) => i.full),
  copyLine: view<SentenceItem>((i, s) => `<div class="sentence"><p>${i.full}</p>${writeFull(s ? i.full : '')}</div>`, (i: SentenceItem) => i.full),

  answer: view<PassageItem>((i, s) => `<div class="readq"><p>${i.q}</p>${s && (i.lines ?? 1) > 1 ? `<p class="done">${i.a}</p>` : writeLine(s ? i.a : '').repeat(i.lines ?? 1)}</div>`, (i: PassageItem) => i.a),
  mcq: view<PassageItem>((i, s) => `<div class="mcq"><p>${i.q}</p><div>${i.options!.map((o) => ring(o, s && o === i.a)).join('')}</div></div>`, (i: PassageItem) => `${i.a} <small>${i.q}</small>`),
  makeLine: view<PassageItem>((i, s) => `<div class="makeline">${box(i.q)}${s ? `<p class="done">${i.a}</p>` : writeLine()}</div>`, (i: PassageItem) => `${i.q}: <small>${i.a}</small>`),
  truth: view<PassageItem>((i, s) => `<div class="truth"><p>${i.q}</p><span>${ring('सही', s && i.right!)}${ring('गलत', s && !i.right)}</span></div>`,
    (i: PassageItem) => `${i.right ? 'सही' : 'गलत'} <small>${i.q}</small>`),
};
