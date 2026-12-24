import type { Group, Page, Paper, Part, Sheet } from '../core/generate.ts';
import { esc } from './parts.ts';

const DRAFT = 'Draft: the Hindi on this page has not been reviewed yet.';

/** Questions are numbered straight through, in the order they are printed. */
export const inOrder = (s: Sheet | Paper) => s.groups.flatMap((g) => g.parts.flatMap((p) => p.slots.map((x) => ({ ...x, topic: p.topic, view: p.view }))));

const topicsOf = (s: Sheet | Paper): Sheet[] => ('topics' in s ? s.topics : [s]);

function groupHtml(s: Sheet | Paper, g: Group, first: number): string {
  let n = first;
  const part = (p: Part) => {
    const tall = p.rows.reduce((a, b) => a + b, 0);
    return `<ol class="questions" data-kind="${p.kind}" style="--cols:${p.cols};--tall:${tall};grid-template-rows:${p.rows.map((r) => `minmax(0,${r}fr)`).join(' ')}">
      ${p.slots.map((x) => `<li data-topic="${p.topic}" data-slot="${x.slot}"><b class="qn">${s.fmt.n(++n)}.</b><div class="q">${p.view.question(x.item, s.fmt)}</div></li>`).join('')}</ol>`;
  };
  const examples = g.parts.filter((p) => p.example);
  return `<h1>${g.instruction.hi}</h1>
    ${examples.length ? `<section class="example"><b class="tag">उदाहरण</b>${examples.map((p) => `<div data-kind="${p.kind}" style="flex-basis:${100 / p.cols - 1}%">${p.view.solved(p.example!, s.fmt)}</div>`).join('')}</section>` : ''}
    ${g.parts.map(part).join('')}`;
}

/** "2 / 3", so loose pages can be put back in order. */
const leaf = (at: number, of: number, n = (x: number) => String(x)) => (of > 1 ? `<span class="leaf">${n(at + 1)} / ${n(of)}</span>` : '');

/** The A4 pages for a child. */
export function sheetPages(s: Sheet | Paper): string[] {
  let first = 0;
  const topics = topicsOf(s);
  /** The topics on one page, as a sheet can have more than there is room to name. */
  const names = (page: Page) => {
    const on = new Set(page.blocks.flatMap((b) => b.groups.flatMap((g) => g.parts.map((p) => p.topic))));
    return topics.filter((t) => topics.length === 1 || on.has(t.skill.code)).map((t) => t.skill.name.hi).join(', ');
  };
  return s.pages.map((page, at) => `<article class="page" lang="hi">
    <header class="nameline"><span>नाम</span><span>तारीख</span></header>
    ${page.blocks.map((b) => (b.intro?.html(s.fmt) ?? '') + b.groups.map((g) => { const html = groupHtml(s, g, first); first += g.parts.reduce((n, p) => n + p.slots.length, 0); return html; }).join('')).join('')}
    <footer lang="en">${s.reviewed ? '' : `<p class="draft">${DRAFT}</p>`}
      <p><b class="match">${s.label}</b>${leaf(at, s.pages.length, s.fmt.n)}<span class="covers" lang="hi">${names(page)}</span></p></footer>
  </article>`);
}

/** Answers that share a heading in the key. */
interface Section { group: Group; first: number; answers: string[] }
const lengthOf = (answer: string) => answer.replace(/<[^>]+>/g, '').length;
/** Heights in mm, matching sheet.css: a line of answers, a line of small text, and the space below a page's title. */
const LINE = 9.8, SMALL = 7.2, KEY = 232;

/** The answer key, on pages of its own. */
export function keyPages(s: Sheet | Paper): string[] {
  const topics = topicsOf(s);
  const answers = inOrder(s).map((x) => x.view.answer(x.item, s.fmt));
  let last = 0;
  const all: Section[] = s.groups.map((group) => {
    const first = last;
    last += group.parts.reduce((n, p) => n + p.slots.length, 0);
    return { group, first, answers: answers.slice(first, last) };
  });
  const about = ({ group }: Section) => `${topics.length > 1 ? `${topics.filter((t) => group.parts.some((p) => p.topic === t.skill.code)).map((t) => t.skill.name.en).join(', ')}. ` : ''}${group.instruction.en}`;
  /** Short answers go in two columns. */
  const wordy = new Set(all.filter((x) => x.answers.some((a) => lengthOf(a) > 30)).map((x) => x.group));
  const long = (x: Section) => wordy.has(x.group);
  const tall = (x: Section) => {
    const lines = x.answers.map((a) => Math.ceil(lengthOf(a) / (long(x) ? 60 : 24)) || 1).reduce((a, b) => a + b, 0);
    return Math.ceil((about(x).length + 8) / 72) * SMALL + 5 + (long(x) ? lines : Math.ceil(lines / 2)) * LINE;
  };
  const pages: Section[][] = [[]];
  const room = KEY - (topics.length > 1 ? 0 : SMALL);
  for (const { group, first, answers: some } of all) {
    let section: Section | undefined;
    some.forEach((answer, i) => {
      let page = pages[pages.length - 1];
      if (!section) page.push(section = { group, first, answers: [] });
      section.answers.push(answer);
      if (page.reduce((sum, x) => sum + tall(x), 0) <= room || (page.length === 1 && section.answers.length === 1)) return;
      section.answers.pop();
      if (!section.answers.length) page.pop();
      pages.push(page = [section = { group, first: first + i, answers: [answer] }]);
    });
  }
  /** Which questions an instruction is for, e.g. 4–6. */
  const span = ({ first, answers: some }: Section) => s.fmt.n(first + 1) + (some.length > 1 ? `–${s.fmt.n(first + some.length)}` : '');
  return pages.map((page, at) => `<article class="page key" lang="en">
    <h1>Answer key for sheet ${s.label}</h1>
    ${topics.length > 1 ? '' : `<p class="for">${esc(topics[0].skill.name.en)}, <span lang="hi">${topics[0].skill.name.hi}</span></p>`}
    ${page.map((x) => `<p class="do">${all.length > 1 ? `<b>${span(x)}:</b> ` : ''}${esc(about(x))}</p>
    <ol class="${long(x) ? 'long' : ''}" lang="hi">${x.answers.map((a, i) => `<li><b>${s.fmt.n(x.first + i + 1)}.</b> <span>${a}</span></li>`).join('')}</ol>`).join('')}
    <footer>${s.reviewed ? '' : `<p class="draft">${DRAFT}</p>`}<p><b class="match">${s.label}</b>${leaf(at, pages.length)}</p></footer>
  </article>`);
}
