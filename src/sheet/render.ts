import type { Group, Part, Sheet } from '../core/generate.ts';
import { esc } from './parts.ts';

const DRAFT = 'Draft: the Hindi on this page has not been reviewed yet.';

/** Questions are numbered straight through, in the order they are printed. */
export const inOrder = (s: Sheet) => s.groups.flatMap((g) => g.parts.flatMap((p) => p.slots.map((x) => ({ ...x, view: p.view }))));

function groupHtml(s: Sheet, g: Group, first: number): string {
  let n = first;
  const part = (p: Part) => {
    const tall = p.rows.reduce((a, b) => a + b, 0);
    return `<ol class="questions" data-kind="${p.kind}" style="--cols:${p.cols};--tall:${tall};grid-template-rows:${p.rows.map((r) => `minmax(0,${r}fr)`).join(' ')}">
      ${p.slots.map((x) => `<li data-slot="${x.slot}"><b class="qn">${s.fmt.n(++n)}.</b><div class="q">${p.view.question(x.item, s.fmt)}</div></li>`).join('')}</ol>`;
  };
  const examples = g.parts.filter((p) => p.example);
  return `<h1>${g.instruction.hi}</h1>
    ${examples.length ? `<section class="example"><b class="tag">उदाहरण</b>${examples.map((p) => `<div data-kind="${p.kind}" style="flex-basis:${100 / p.cols - 1}%">${p.view.solved(p.example!, s.fmt)}</div>`).join('')}</section>` : ''}
    ${g.parts.map(part).join('')}`;
}

/** "2 / 3", so loose pages can be put back in order. */
const leaf = (at: number, of: number, n = (x: number) => String(x)) => (of > 1 ? `<span class="leaf">${n(at + 1)} / ${n(of)}</span>` : '');

/** The A4 pages for a child. */
export function sheetPages(s: Sheet): string[] {
  let first = 0;
  return s.pages.map((page, at) => `<article class="page" lang="hi" data-skill="${s.skill.code}">
    <header class="nameline"><span>नाम</span><span>तारीख</span></header>
    ${page.intro ? s.stream.intro!.html(s.fmt) : ''}
    ${page.groups.map((g) => { const html = groupHtml(s, g, first); first += g.parts.reduce((n, p) => n + p.slots.length, 0); return html; }).join('')}
    <footer lang="en">${s.reviewed ? '' : `<p class="draft">${DRAFT}</p>`}
      <p><b class="code">${s.code}</b>${leaf(at, s.pages.length, s.fmt.n)}<span lang="hi">${s.skill.name.hi}</span></p></footer>
  </article>`);
}

/** The answer key, on pages of its own. */
export function keyPages(s: Sheet): string[] {
  const answers = inOrder(s).map((x) => x.view.answer(x.item, s.fmt));
  let last = 0;
  /** Which questions each instruction is for, e.g. 4–6. */
  const spans = s.groups.map((g) => {
    const first = last + 1;
    last += g.parts.reduce((n, p) => n + p.slots.length, 0);
    return s.fmt.n(first) + (last > first ? `–${s.fmt.n(last)}` : '');
  });
  const lengths = answers.map((a) => a.replace(/<[^>]+>/g, '').length);
  const long = Math.max(...lengths) > 30;
  // Lines that fit under the title and instructions, at about 10 mm each, in one column or two.
  const room = Math.floor((215 - 8 * s.groups.length) / 10) * (long ? 1 : 2);
  const pages: number[][] = [[]];
  let used = 0;
  answers.forEach((_, i) => {
    const lines = Math.ceil(lengths[i] / (long ? 60 : 24)) || 1;
    if (used && used + lines > room) { pages.push([]); used = 0; }
    pages[pages.length - 1].push(i);
    used += lines;
  });
  return pages.map((page, at) => `<article class="page key" lang="en">
    <h1>Answer key</h1>
    <p class="for">${esc(s.skill.name.en)}, <span lang="hi">${s.skill.name.hi}</span></p>
    ${s.groups.map((g, i) => `<p class="do">${s.groups.length > 1 ? `<b>${spans[i]}:</b> ` : ''}${esc(g.instruction.en)}</p>`).join('')}
    <ol class="${long ? 'long' : ''}" lang="hi">${page.map((i) => `<li><b>${s.fmt.n(i + 1)}.</b> <span>${answers[i]}</span></li>`).join('')}</ol>
    <footer>${s.reviewed ? '' : `<p class="draft">${DRAFT}</p>`}<p><b class="code">${s.code}</b>${leaf(at, pages.length)}</p></footer>
  </article>`);
}
