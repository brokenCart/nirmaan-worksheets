// How patterns look on paper.
import type { Fmt, KindView } from '../../core/types.ts';
import { box, ring } from '../../sheet/parts.ts';
import type { NumberPattern, ShapeItem, ShapeName } from './patterns.ts';
import { SIGN, view, views } from './views.ts';

const OUTLINE: Record<ShapeName, string> = {
  circle: '<circle cx="20" cy="20" r="15"/>',
  square: '<rect x="6" y="6" width="28" height="28"/>',
  triangle: '<path d="M20 5L36 34H4Z"/>',
  plus: '<path d="M15 5H25V15H35V25H25V35H15V25H5V15H15Z"/>',
  star: '<path d="M20 3L24.7 14.5L37.1 15.4L27.6 23.5L30.6 35.6L20 29L9.4 35.6L12.4 23.5L2.9 15.4L15.3 14.5Z"/>',
};
const shape = (name: ShapeName) => `<svg class="figure" viewBox="0 0 40 40">${OUTLINE[name]}</svg>`;

const shapeRow = (i: ShapeItem, _: Fmt, solved: boolean) => `<div class="figures">${i.row.map((s, at) => {
  if (!i.gaps.includes(at)) return shape(s);
  // The answer is among the choices, so there is nothing to draw in this box.
  return `<span class="tofill">${i.choices.length ? '?' : solved ? shape(s) : ''}</span>`;
}).join('')}${i.choices.length ? `<span class="pickshape">${i.choices.map((c) => ring(shape(c), solved && c === i.row[i.gaps[0]])).join('')}</span>` : ''}</div>`;
const shapeKey = (i: ShapeItem) => i.gaps.map((g) => i.row[g]).join(', ');

const ruleOf = ({ rule, by }: NumberPattern, f: Fmt) => `${SIGN[rule === 'double' ? '*' : rule === 'take' ? '-' : '+']}${f.n(by)}`;

export const patternViews: Record<string, KindView> = {
  shapeNext: view(shapeRow, shapeKey),
  shapeGap: view(shapeRow, shapeKey),
  shapePick: view(shapeRow, shapeKey),
  numNext: views.gaps,
  numGap: views.gaps,
  numRule: view<NumberPattern>((i, f, s) => `<div class="ruleline">${views.gaps.question(i, f)}${box(s ? ruleOf(i, f) : '', 'wide')}</div>`, ruleOf),
};
