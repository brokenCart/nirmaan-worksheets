// How each kind of maths question looks on paper.
import type { Fmt, KindView } from '../../core/types.ts';
import { box, comma, pic, ring, traceBox } from '../../sheet/parts.ts';
import { range, type Fact, type FactItem, type GridItem } from './facts.ts';
import type { CompareItem, CountItem, RowItem, ShareItem } from './numbers.ts';
import type { OrderItem, Sum } from './order.ts';
import type { StoryItem } from './stories.ts';

export const SIGN: Record<string, string> = { '+': '+', '-': '−', '*': '×', '/': '÷' };
const LEFT = 'बाकी';
const work: Record<string, (a: number, b: number) => number> = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b };

export const op = (sign: string) => `<i class="op">${sign}</i>`;
const groups = (n: number, id: string, cls: string) => `<span class="${cls}">${pic(id).repeat(n)}</span>`;
const objects = (n: number, id: string) => groups(n, id, n > 10 ? 'many' : 'some');
/** 5 + 3 = 8, for keys. */
export const written = ({ op: o, nums, r, rem }: Fact, f: Fmt) =>
  `${nums.map((n) => f.n(n)).join(` ${SIGN[o]} `)} = ${f.n(r)}${rem ? `, ${LEFT} ${f.n(rem)}` : ''}`;

/** Makes a view from one drawing function that knows whether to show the answers. */
export const view = <I>(draw: (i: I, f: Fmt, solved: boolean) => string, answer: (i: I, f: Fmt) => string) =>
  ({ question: (i: I, f: Fmt) => draw(i, f, false), solved: (i: I, f: Fmt) => draw(i, f, true), answer }) as KindView;

const sumLine = (i: FactItem, f: Fmt, solved: boolean) => {
  const { nums, r, rem, op: o } = i.fact;
  const put = (n: number, at: number) => (at === i.gap ? box(solved ? f.n(n) : '', size(n)) : `<b>${f.n(n)}</b>`);
  return `<div class="sum">${nums.map(put).join(op(SIGN[o]))}${op('=')}${put(r, nums.length)}${rem !== undefined && i.kind === 'result' ? `<small>${LEFT}</small>${box(solved ? f.n(rem) : '')}` : ''}</div>`;
};
/** A wider box for a bigger answer, by hundreds only, so its size gives nothing away. */
export const size = (n: number) => (n >= 10000 ? 'giant' : n >= 1000 ? 'huge' : n >= 100 ? 'wide' : '');
const factAnswer = (i: FactItem, f: Fmt) => {
  // The sheet has a box for what is left over, so the key fills it in even when that is 0.
  const none = i.fact.rem === 0 && ['result', 'longDiv'].includes(i.kind) ? `, ${LEFT} ${f.n(0)}` : '';
  if (i.gap === i.fact.nums.length) return written(i.fact, f) + none;
  return `<b>${f.n(i.fact.nums[i.gap])}</b> <small>${written(i.fact, f)}</small>`;
};

const dots = (i: FactItem, f: Fmt, solved: boolean) => sumLine(i, f, solved) +
  `<div class="dots">${range(1, i.fact.nums[0]).map((n) => `<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="3.8"/>${solved && n > i.fact.r ? '<path d="M0.8 9.2L9.2 0.8"/>' : ''}</svg>`).join('')}</div>`;

const addPics = (i: FactItem, f: Fmt, solved: boolean) => {
  const side = (n: number) => `<span class="side">${groups(n, i.pic!, 'few')}<span>${f.n(n)}</span></span>`;
  return `<div class="addpics">${i.fact.nums.map(side).join(op('+'))}${op('=')}${box(solved ? f.n(i.fact.r) : '')}</div>`;
};

/** The whole on top, joined to its two parts. */
const bond = (i: FactItem, f: Fmt, solved: boolean) => {
  const { op: o, nums, r } = i.fact;
  const [whole, a, b] = o === '+' ? [r, nums[0], nums[1]] : [nums[0], nums[1], r];
  // gap 0 and 1 are the parts, 2 is the whole.
  const cell = (n: number, at: number) => (at === i.gap ? box(solved ? f.n(n) : '', 'gapbox') : box(f.n(n)));
  return `<div class="bond${whole > 99 ? ' three' : ''}"><svg viewBox="0 0 48 14"><path d="M20 0L10 14M28 0L38 14"/></svg>${cell(whole, 2)}<span>${cell(a, 0)}${cell(b, 1)}</span></div>`;
};
const bondAnswer = (i: FactItem, f: Fmt) => {
  const { op: o, nums, r } = i.fact;
  const [whole, a, b] = o === '+' ? [r, nums[0], nums[1]] : [nums[0], nums[1], r];
  return `<b>${f.n([a, b, whole][i.gap])}</b> <small>${f.n(a)} + ${f.n(b)} = ${f.n(whole)}</small>`;
};

const line = (i: FactItem, f: Fmt, solved: boolean) => {
  const { nums: [a, b], r } = i.fact;
  const top = i.end!;
  const x = (n: number) => 6 + (n * 158) / top;
  const way = r > a ? 1 : -1;
  const hops = solved ? range(0, b - 1).map((k) => { const [p, q] = [x(a + way * k), x(a + way * (k + 1))]; return `<path class="hop" d="M${p} 10Q${(p + q) / 2} 1 ${q} 10"/>`; }).join('') : '';
  return `${sumLine(i, f, solved)}<svg class="numline" viewBox="0 0 170 20"><path d="M2 11H168"/>${range(0, top).map((n) => `<path d="M${x(n)} 9V13"/><text x="${x(n)}" y="19">${f.n(n)}</text>`).join('')}<circle cx="${x(a)}" cy="11" r="1.7"/>${hops}</svg>`;
};

const balance = (i: FactItem, f: Fmt, solved: boolean) => {
  const { nums: [a, b] } = i.fact;
  const [c, d] = i.other!;
  return `<div class="sum tight"><b>${f.n(a)}</b>${op('+')}<b>${f.n(b)}</b>${op('=')}<b>${f.n(c)}</b>${op('+')}${box(solved ? f.n(d) : '', size(i.fact.r))}</div>`;
};

const column = (i: FactItem, f: Fmt, solved: boolean) => {
  const { nums, r, op: o } = i.fact;
  const width = o === '*' ? String(nums[0]).length + String(nums[1]).length : Math.max(...nums.map((n) => String(n).length)) + (o === '+' ? 1 : 0);
  const digits = (n: number) => { const d = [...String(n)]; return `${'<span></span>'.repeat(width - d.length)}${d.map((c) => `<span>${f.n(c)}</span>`).join('')}`; };
  return `<div class="column" style="--w:${width}">${nums.map((n, at) => `<i>${at === nums.length - 1 ? SIGN[o] : ''}</i>${digits(n)}`).join('')}
    ${o === '*' && nums[1] > 9 ? `<div class="under halves">${solved ? `<i></i>${digits(nums[0] * (nums[1] % 10))}<i>+</i>${digits(nums[0] * (nums[1] - (nums[1] % 10)))}` : ''}</div>` : ''}<div class="under">${solved ? `<i></i>${digits(r)}` : ''}</div></div>`;
};

/** The working under a long division: what is taken away, then what is left with the next digits brought down. */
function longSteps(a: number, b: number): { text: string; end: number; take: boolean }[] {
  const digits = [...String(a)];
  const rows: { text: string; end: number; take: boolean }[] = [];
  let left = 0;
  let down = '';
  digits.forEach((d, at) => {
    left = left * 10 + Number(d);
    down += d;
    const times = Math.floor(left / b);
    // A zero in the answer needs no row: the next digit is brought down beside the last.
    if (!times) return;
    if (rows.length) rows.push({ text: down, end: at, take: false });
    rows.push({ text: String(times * b), end: at, take: true });
    left -= times * b;
    down = left ? String(left) : '';
  });
  return [...rows, { text: down || '0', end: digits.length - 1, take: false }];
}

const longDiv = (i: FactItem, f: Fmt, solved: boolean) => {
  const { nums: [a, b], r, rem } = i.fact;
  const width = String(a).length;
  const line = (text: string, end = width - 1, take = false) =>
    `${'<span></span>'.repeat(end + 1 - text.length)}${[...text].map((c, at) => `<span${take ? ' class="taken"' : ''}>${take && !at ? '<i>−</i>' : ''}${f.n(c)}</span>`).join('')}`;
  return `<div class="longdiv" style="--w:${width};--steps:${width - String(b).length + 1}">
    <span></span><div class="digits">${solved ? line(String(r)) : ''}</div>
    <b>${f.n(b)}</b><div class="digits dividend"><svg viewBox="0 0 8 20" preserveAspectRatio="none"><path d="M1 0Q9 10 1 20"/></svg>${line(String(a))}</div>
    <span class="leftover">${rem === undefined ? '' : `<small>${LEFT}</small>${box(solved ? f.n(rem) : '')}`}</span><div class="working">${solved ? longSteps(a, b).map((s) => `<div class="digits">${line(s.text, s.end, s.take)}</div>`).join('') : ''}</div></div>`;
};

const check = (i: FactItem, f: Fmt, solved: boolean) => {
  const right = i.claim === i.fact.r;
  return `<div class="check${String(i.fact.nums).length > 13 ? ' packed' : ''}"><div class="sum"><b>${written({ ...i.fact, r: i.claim! }, f)}</b></div><span>${ring('सही', solved && right)}${ring('गलत', solved && !right)}</span></div>`;
};

const skip = (i: FactItem, f: Fmt, solved: boolean) => {
  const { nums: [a, b], r } = i.fact;
  return `<div class="skip${a > 9 ? ' snug' : ''}"><div class="sum"><b>${f.n(a)}</b>${op('×')}<b>${f.n(b)}</b></div>
    <div class="hops">${range(1, b).map((k) => box(solved || k === 1 ? f.n(a * k) : '')).join('')}</div>
    <div class="sum">${op('=')}${box(solved ? f.n(r) : '')}</div></div>`;
};

const array = (i: FactItem, f: Fmt, solved: boolean) => {
  const { nums: [a, b], r } = i.fact;
  const cells = range(0, a - 1).flatMap((y) => range(0, b - 1).map((x) => `<circle cx="${4 + x * 7}" cy="${4 + y * 6}" r="2.1"/>`)).join('');
  return `<div class="array"><svg viewBox="0 0 71 38" preserveAspectRatio="xMinYMid">${cells}</svg><div class="sum"><b>${f.n(a)}</b>${op('×')}${box(solved ? f.n(b) : '')}${op('=')}${box(solved ? f.n(r) : '')}</div></div>`;
};

const helper = (i: FactItem, f: Fmt, solved: boolean) => {
  const { nums: [a, b], r } = i.fact;
  const answer = box(solved ? f.n(r) : '');
  return `<div class="sum helper"><b>${f.n(b)}</b>${op('×')}${answer}${op('=')}<b>${f.n(a)}</b></div>
    <div class="sum"><b>${f.n(a)}</b>${op('÷')}<b>${f.n(b)}</b>${op('=')}${answer}</div>`;
};

const grid = (i: GridItem, f: Fmt, solved: boolean) =>
  `<table class="grid${work[i.op](i.down[i.down.length - 1], i.across[2]) > 9999 ? ' biggrid' : work[i.op](i.down[i.down.length - 1], i.across[2]) > 999 ? ' big' : ''}"><tr><th>${SIGN[i.op]}</th>${i.across.map((c) => `<th>${f.n(c)}</th>`).join('')}</tr>${i.down.map((r) =>
    `<tr><th>${f.n(r)}</th>${i.across.map((c) => `<td>${solved ? f.n(work[i.op](r, c)) : ''}</td>`).join('')}</tr>`).join('')}</table>`;

const bundle = '<svg class="bundle" viewBox="0 0 40 60">' +
  range(0, 9).map((i) => `<line x1="${4 + i * 3.55}" x2="${4 + i * 3.55}" y1="${3 + (i % 3)}" y2="${55 + (i % 2) * 2}"/>`).join('') +
  '<rect x="1" y="26" width="38" height="7" rx="3"/></svg>';
const stick = '<svg class="stick" viewBox="0 0 6 60"><line x1="3" x2="3" y1="4" y2="56"/></svg>';
const place = (n: number) => [Math.floor(n / 10), n % 10];
const sticks = ({ row: [n] }: RowItem, f: Fmt, solved: boolean) => {
  const [t, o] = place(n);
  const v = (x: number) => (solved ? f.n(x) : '');
  return `<div class="tens"><span class="sticks${t > 5 ? ' tight' : ''}">${bundle.repeat(t)}<span class="loose">${stick.repeat(o)}</span></span>
    <span class="tensans"><label>दहाई ${box(v(t))}</label><label>इकाई ${box(v(o))}</label><label>संख्या ${box(v(n), 'wide')}</label></span></div>`;
};
const tensAnswer = ({ row: [n] }: RowItem, f: Fmt) => `${f.n(place(n)[0])} tens, ${f.n(place(n)[1])} ones: ${f.n(n)}`;

const flat = `<svg class="flat" viewBox="-1 -1 102 102"><path d="${range(0, 10).map((k) => `M0 ${k * 10}H100M${k * 10} 0V100`).join('')}"/></svg>`;
const rod = `<svg class="rod" viewBox="-1 -1 12 102"><path d="${range(0, 10).map((k) => `M0 ${k * 10}H10`).join('')}M0 0V100M10 0V100"/></svg>`;
const cube = `<svg class="cube" viewBox="-1 -1 12 12"><path d="M0 0H10V10H0Z"/></svg>`;
const place3 = (n: number) => [Math.floor(n / 100), ...place(n % 100)];
const PLACES = ['सैकड़ा', 'दहाई', 'इकाई'];
/** Squares of a hundred, rods of ten and single units. */
const blocks = ({ row: [n] }: RowItem, f: Fmt, solved: boolean) => {
  const [h, t, o] = place3(n);
  const v = (x: number) => (solved ? f.n(x) : '');
  return `<div class="tens"><span class="blocks"><span class="flats">${flat.repeat(h)}</span><span class="rods">${rod.repeat(t)}</span><span class="cubes">${cube.repeat(o)}</span></span>
    <span class="tensans">${[h, t, o].map((x, k) => `<label>${PLACES[k]} ${box(v(x))}</label>`).join('')}<label>संख्या ${box(v(n), 'wide')}</label></span></div>`;
};
const hundredsAnswer = ({ row: [n] }: RowItem, f: Fmt) => { const [h, t, o] = place3(n); return `${f.n(h)} hundreds, ${f.n(t)} tens, ${f.n(o)} ones: ${f.n(n)}`; };
const worth = (n: number) => place3(n).map((d, k) => d * [100, 10, 1][k]);

const rowBoxes = (i: RowItem, f: Fmt, solved: boolean) =>
  `<div class="seq${Math.max(...i.row) > 999 ? ' long longer' : Math.max(...i.row) > 99 ? ' long' : ''}">${i.row.map((n, at) => (i.gaps.includes(at) ? box(solved ? f.n(n) : '', 'gapbox') : box(f.n(n)))).join('')}</div>`;
/** Before and after. When counting in 2s, 5s or 10s, the step is printed, or nobody could tell. */
const around = (i: RowItem, f: Fmt, solved: boolean) => {
  const step = i.row[1] - i.row[0];
  if (step < 2) return rowBoxes(i, f, solved);
  const [a, n, b] = i.row;
  const end = (x: number) => box(solved ? f.n(x) : '', 'gapbox');
  return `<div class="seq stepped${b > 999 ? ' long longer' : b > 99 ? ' long' : ''}">${end(a)}<small>−${f.n(step)}</small>${box(f.n(n))}<small>+${f.n(step)}</small>${end(b)}</div>`;
};
const gapAnswer = (i: RowItem, f: Fmt) => i.gaps.map((g) => f.n(i.row[g])).join(', ');

const compareMark = ([a, b]: [number[], number[]]) => {
  const [x, y] = [a, b].map((s) => s.reduce((p, q) => p + q, 0));
  return x === y ? '=' : x < y ? '&lt;' : '&gt;';
};
const compareRow = (i: CompareItem, f: Fmt, solved: boolean) =>
  `<div class="compare">${i.sides.map((s) => `<b>${s.map((n) => f.n(n)).join(' + ')}</b>`).join(`<span class="mark">${solved ? compareMark(i.sides) : ''}</span>`)}</div>`;

const shareRow = (i: ShareItem, f: Fmt, solved: boolean) => {
  const each = i.total / i.plates;
  return `<div class="share">${groups(i.total, i.pic, 'pile')}
    <div class="plates">${`<span class="plate">${solved ? groups(each, i.pic, 'few') : ''}</span>`.repeat(i.plates)}</div>
    <div class="sum"><b>${f.n(i.total)}</b>${op('÷')}<b>${f.n(i.plates)}</b>${op('=')}${box(solved ? f.n(each) : '')}</div></div>`;
};

/** A story, with signs to circle, lines to write on, or both. */
/** 12,560: big numbers in stories have commas, as in the children's books. */
const commas = (i: StoryItem, f: Fmt): Fmt => (i.commas ? { n: (x) => f.n(comma(x)) } : f);

const story = (signs: boolean, lines: boolean, spare = false) => view<StoryItem>((i, plain, solved) => {
  const f = commas(i, plain);
  const steps = i.steps.map((s, at) => written({ op: s.op, nums: [s.x, s.y], r: s.r, rem: s.rem || undefined }, f) + (at === i.steps.length - 1 && !s.rem ? ` ${i.unit}` : ''));
  const under = !lines ? '' : solved ? `<p class="done">${steps.join('<br>')}</p>` : i.lines ? `<div class="ruled" style="--steps:${i.steps.length}">${'<div class="work"></div>'.repeat(9)}</div>` : '';
  return `<div class="problem"><p class="story">${i.text.replace(/\d+/g, (d) => (spare && solved && Number(d) === i.spare ? `<s>${f.n(d)}</s>` : f.n(d)))}</p>
    ${signs ? `<div class="signs">${i.signs.map((o) => ring(SIGN[o], solved && o === i.op)).join('')}</div>` : ''}${under}</div>`;
}, (i, plain) => { const f = commas(i, plain); return `${signs ? `Sign ${SIGN[i.op]}: ` : ''}${i.spare === undefined ? '' : `Not needed: ${f.n(i.spare)}. `}${i.steps.map((s) => written({ op: s.op, nums: [s.x, s.y], r: s.r, rem: s.rem || undefined }, f)).join('; ')} ${i.unit}`; });

/** Its signs are drawn by "sign", so that they can be plain, ringed or spread out. */
const chain = ({ nums, ops, wrap }: Sum, f: Fmt, sign = (at: number) => op(SIGN[ops[at]])) =>
  nums.map((n, at) => `<b>${wrap?.[0] === at ? '(' : ''}${f.n(n)}${wrap?.[1] === at ? ')' : ''}</b>${at < ops.length ? sign(at) : ''}`).join('');
/** 8 + 6 × 2, for keys. */
const plainSum = ({ nums, ops, wrap }: Sum, f: Fmt) =>
  nums.map((n, at) => `${wrap?.[0] === at ? '(' : ''}${f.n(n)}${wrap?.[1] === at ? ')' : ''}${at < ops.length ? ` ${SIGN[ops[at]]} ` : ''}`).join('');
const inSteps = (i: OrderItem, f: Fmt, solved: boolean) => (i.lines
  ? `<div class="insteps"><div class="sum">${chain(i.sum, f)}</div>${i.steps.map((s) => `<div class="stepline"><i>=</i><span>${solved ? plainSum(s, f) : ''}</span></div>`).join('')}</div>`
  : `<div class="sum">${chain(i.sum, f)}${op('=')}${box(solved ? f.n(i.r) : '', size(i.r))}</div>`);
const orderCheck = (i: OrderItem, f: Fmt, solved: boolean) => {
  const right = i.claim === i.r;
  return `<div class="check${String(i.sum.nums).length > 9 ? ' packed' : ''}"><div class="sum"><b>${plainSum(i.sum, f)} = ${f.n(i.claim)}</b></div><span>${ring('सही', solved && right)}${ring('गलत', solved && !right)}</span></div>`;
};

export const views: Record<string, KindView> = {
  count: view<CountItem>((i, f, s) => `<div class="count">${objects(i.n, i.pic)}${box(s ? f.n(i.n) : '')}</div>`, (i, f) => f.n(i.n)),
  countPick: view<CountItem>((i, f, s) => `<div class="count">${objects(i.n, i.pic)}<span class="choices">${i.choices.map((n) => ring(f.n(n), s && n === i.n)).join('')}</span></div>`, (i, f) => f.n(i.n)),
  draw: view<CountItem>((i, f, s) => `<div class="draw">${box(f.n(i.n), 'model')}<span class="frame">${s ? '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="3.8"/></svg>'.repeat(i.n) : ''}</span></div>`, (i, f) => `${f.n(i.n)} circles`),
  more: view<CountItem>((i, _, s) => {
    const right = i.n > i.other;
    // Which side has more follows from the numbers, not from a pattern.
    return `<div class="more"><span class="${s && right ? 'on' : ''}">${groups(i.n, i.pic, 'pile')}</span><span class="${s && !right ? 'on' : ''}">${groups(i.other, i.pic, 'pile')}</span></div>`;
  }, (i, f) => `${i.n > i.other ? 'Left' : 'Right'} <small>${f.n(i.n)}, ${f.n(i.other)}</small>`),

  trace: view<RowItem>(({ row: [n] }, f, s) => `<div class="tracenums">${box(f.n(n), 'model')}${(s ? box(f.n(n)) : traceBox(f.n(n))).repeat(3)}${box(s ? f.n(n) : '').repeat(2)}</div>`, (i, f) => f.n(i.row[0])),
  gaps: view(rowBoxes, gapAnswer),
  around: view(around, gapAnswer),
  order: view<RowItem>((i, f, s) => {
    const right = [...i.row].sort((a, b) => a - b);
    return `<div class="order${Math.max(...i.row) > 99 ? ' long' : ''}"><span>${i.row.map((n) => `<b>${f.n(n)}</b>`).join('')}</span><span>${right.map((n) => box(s ? f.n(n) : '')).join('')}</span></div>`;
  }, (i, f) => [...i.row].sort((a, b) => a - b).map((n) => f.n(n)).join(', ')),
  biggest: view<RowItem>((i, f, s) => `<div class="biggest">${i.row.map((n) => ring(f.n(n), s && n === Math.max(...i.row))).join('')}</div>`, (i, f) => f.n(Math.max(...i.row))),
  compare: view(compareRow, (i, f) => i.sides.map((s) => s.map((n) => f.n(n)).join(' + ')).join(` ${compareMark(i.sides)} `)),
  compareSums: view(compareRow, (i, f) => i.sides.map((s) => s.map((n) => f.n(n)).join(' + ')).join(` ${compareMark(i.sides)} `)),

  result: view(sumLine, factAnswer),
  missing: view(sumLine, factAnswer),
  balance: view<FactItem>(balance, (i, f) => `<b>${f.n(i.other![1])}</b> <small>${i.fact.nums.map((n) => f.n(n)).join(' + ')} = ${i.other!.map((n) => f.n(n)).join(' + ')}</small>`),
  bond: view(bond, bondAnswer),
  line: view(line, factAnswer),
  column: view(column, factAnswer),
  dots: view(dots, factAnswer),
  pics: view(addPics, factAnswer),
  longDiv: view(longDiv, factAnswer),
  check: view<FactItem>(check, (i, f) => (i.claim === i.fact.r ? 'सही' : `गलत <small>${written(i.fact, f)}</small>`)),
  grid: view<GridItem>(grid, (i, f) => i.down.map((r) => `<b>${f.n(r)}:</b> ${i.across.map((c) => f.n(work[i.op](r, c))).join(', ')}`).join(' / ')),
  skip: view<FactItem>(skip, (i, f) => `${factAnswer(i, f)} <small>(${range(1, i.fact.nums[1]).map((k) => f.n(i.fact.nums[0] * k)).join(', ')})</small>`),
  array: view(array, factAnswer),
  helper: view(helper, factAnswer),

  sticks: view(sticks, tensAnswer),
  split: view<RowItem>(({ row: [n] }, f, s) => `<div class="sum">${`<b>${f.n(n)}</b>`}${op('=')}${box(s ? f.n(place(n)[0]) : '')}<small>दहाई</small>${op('+')}${box(s ? f.n(place(n)[1]) : '')}<small>इकाई</small></div>`, tensAnswer),
  build: view<RowItem>(({ row: [n] }, f, s) => `<div class="sum"><b>${f.n(place(n)[0])}</b><small>दहाई</small>${op('+')}<b>${f.n(place(n)[1])}</b><small>इकाई</small>${op('=')}${box(s ? f.n(n) : '')}</div>`, tensAnswer),
  blocks: view(blocks, hundredsAnswer),
  split3: view<RowItem>(({ row: [n] }, f, s) => `<div class="sum"><b>${f.n(n)}</b>${op('=')}${place3(n).map((d, k) => `${box(s ? f.n(d) : '')}<small>${PLACES[k]}</small>`).join(op('+'))}</div>`, hundredsAnswer),
  build3: view<RowItem>(({ row: [n] }, f, s) => `<div class="sum">${place3(n).map((d, k) => `<b>${f.n(d)}</b><small>${PLACES[k]}</small>`).join(op('+'))}${op('=')}${box(s ? f.n(n) : '', 'wide')}</div>`, hundredsAnswer),
  expand: view<RowItem>(({ row: [n] }, f, s) => `<div class="sum"><b>${f.n(n)}</b>${op('=')}${worth(n).map((d, k) => box(s ? f.n(d) : '', k ? '' : 'wide')).join(op('+'))}</div>`, ({ row: [n] }, f) => `${f.n(n)} = ${worth(n).map((d) => f.n(d)).join(' + ')}`),
  share: view<ShareItem>(shareRow, (i, f) => `${f.n(i.total)} ÷ ${f.n(i.plates)} = ${f.n(i.total / i.plates)}`),

  story: story(false, true),
  spare: story(false, true, true),
  sign: story(true, false),
  signSolve: story(true, true),
  shop: story(false, true),

  firstSign: view<OrderItem>((i, f, s) => `<div class="sum signrow">${chain(i.sum, f, (at) => ring(SIGN[i.sum.ops[at]], s && at === i.first))}</div>`,
    (i, f) => `${SIGN[i.sum.ops[i.first]]} <small>${f.n(i.sum.nums[i.first])} ${SIGN[i.sum.ops[i.first]]} ${f.n(i.sum.nums[i.first + 1])} comes first</small>`),
  inOrder: view<OrderItem>(inSteps, (i, f) => [i.sum, ...i.steps].map((s) => plainSum(s, f)).join(' = ')),
  orderCheck: view<OrderItem>(orderCheck, (i, f) => (i.claim === i.r ? 'सही' : `गलत <small>${plainSum(i.sum, f)} = ${f.n(i.r)}</small>`)),
  addBrackets: view<OrderItem>((i, f, s) => `<div class="sum roomysum">${chain(s ? i.sum : { ...i.sum, wrap: undefined }, f)}${op('=')}<b>${f.n(i.r)}</b></div>`, (i, f) => `${plainSum(i.sum, f)} = ${f.n(i.r)}`),
};
