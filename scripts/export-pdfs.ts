// Prints every skill to PDF through the real app and checks each page for clipped or overlapping content.
// npm run pdfs            a PDF of every skill, easier and harder, with its answer key
// npm run pdfs -- M       only skills whose code starts with M, and no sheets with several topics
// npm run pdfs:all        the same, plus full pages with every question type and many random settings
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import { createServer, preview } from 'vite';

const WORKERS = 3;
const all = process.argv.includes('--all');
/** Skill code prefixes, so Hindi (H) and maths (M) can run side by side. */
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const out = 'pdf-out';
mkdirSync(out, { recursive: true });

const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
const skills = ['hindi', 'maths'].flatMap((p) => read(`src/packs/${p}/skills.json`))
  .filter((s) => !only.length || only.some((p) => s.code.startsWith(p)));
const letters = read('src/packs/hindi/letters.json');
const everything = letters.sections.flatMap((s: any) => s.sets.flatMap((x: any) => x.tokens.map((t: any) => t.id)));

type Job = { skill: string; level: string; count: number; seed: number; pages: number; values?: Record<string, unknown>; pdf?: string; digits?: boolean };
/** A sheet with several topics. */
type Mixed = { skills: string[]; level: string; pages?: number; all?: boolean; seed: number; pdf?: string };
const jobs: Job[] = [];
const FULL = 60;
let roll = 1;
/** Repeatable, so a problem found once can be found again. */
const random = (n: number) => { roll = (roll * 48271) % 2147483647; return roll % n; };
/** Any settings a volunteer could choose, sensible or not. */
function anySettings(s: any): Record<string, unknown> {
  const some = (ids: string[]) => { const on = ids.filter(() => random(2)); return on.length ? on : [ids[random(ids.length)]]; };
  const out: Record<string, unknown> = { kinds: some(s.kinds.options) };
  for (const x of s.settings) {
    if (x.type === 'many') out[x.id] = some(x.options.map((o: any) => o.id));
    if (x.type === 'one') out[x.id] = x.options[random(x.options.length)].id;
    if (x.type === 'range') { const a = x.min + random(x.max - x.min + 1); const b = x.min + random(x.max - x.min + 1); out[x.id] = [Math.min(a, b), Math.max(a, b)]; }
  }
  return out;
}
for (const s of skills) {
  for (const level of ['easier', 'harder']) {
    jobs.push({ skill: s.code, level, count: s.count[level], pages: s.pages ?? 1, seed: 4242, pdf: `${s.code}-${level}.pdf` });
    if (all) for (const seed of [7, 99]) jobs.push({ skill: s.code, level, count: FULL, pages: seed === 7 ? 1 : 3, seed, digits: seed === 99 });
  }
  // As full as the page allows is where clipping would show.
  jobs.push({ skill: s.code, level: 'harder', count: FULL, pages: 3, seed: 4242, pdf: `${s.code}-3-pages.pdf` });
  if (all) {
    for (const kind of s.kinds.options) jobs.push({ skill: s.code, level: 'harder', count: FULL, pages: 2, seed: 11, values: { kinds: [kind] } });
    for (let i = 0; i < 25; i++) jobs.push({ skill: s.code, level: 'harder', count: FULL, pages: 1 + (i % 4), seed: 1000 + i, values: anySettings(s), digits: i % 5 === 0 });
  }
}

// Topics that share a heading, that have a story or price list between them, and from two subjects.
const mixes: Mixed[] = [];
if (!only.length || all) {
  for (const skills of [['M13', 'M14'], ['H06', 'H07', 'H08'], ['M04', 'M25', 'M09'], ['H27', 'M15'], ['H18', 'M24', 'H28', 'M21']]) {
    for (const level of ['easier', 'harder']) mixes.push({ skills, level, seed: 4242, pdf: `mix-${skills.join('-')}-${level}.pdf` });
  }
  for (const level of ['easier', 'harder']) mixes.push({ skills: skills.map((s) => s.code), level, seed: 4242, pdf: `mix-everything-${level}.pdf` });
  for (let i = 0; i < (all ? 150 : 20); i++) {
    const codes = [...new Set(Array.from({ length: 2 + (i % 9) }).map(() => skills[random(skills.length)].code))];
    if (codes.length > 1) mixes.push({ skills: codes, level: i % 2 ? 'easier' : 'harder', pages: 1 + (i % 4), all: i % 3 === 0, seed: 500 + i });
  }
}

/** Runs in the page: reports anything outside its page, its row, or overlapping a neighbour. */
function audit(): string[] {
  const problems: string[] = [];
  document.querySelectorAll<HTMLElement>('#print .page').forEach((page, n) => {
    const p = page.getBoundingClientRect();
    const footer = page.querySelector('footer')?.getBoundingClientRect();
    page.querySelectorAll<HTMLElement>('.q *, .example *, .passage *, h1, footer *, .key *').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      // Spare ruled lines are hidden on purpose once the row is full. Their container is still checked.
      if (el.classList.contains('work') && r.bottom > el.parentElement!.getBoundingClientRect().bottom) return;
      if (r.right > p.right - 30 || r.left < p.left + 30 || r.bottom > p.bottom - 15 || r.top < p.top) problems.push(`page ${n + 1}: <${el.className || el.tagName}> leaves the page`);
      if (footer && !el.closest('footer') && r.bottom > footer.top + 1) problems.push(`page ${n + 1}: <${el.className || el.tagName}> runs into the footer`);
    });
    const rows = [...page.querySelectorAll<HTMLElement>('.questions > li')];
    rows.forEach((li, i) => {
      const cell = li.getBoundingClientRect();
      const q = li.querySelector('.q')!.getBoundingClientRect();
      if (q.height > cell.height + 1) problems.push(`page ${n + 1}: question ${i + 1} is ${Math.round(q.height - cell.height)}px taller than its row`);
      li.querySelectorAll('.q *').forEach((el) => {
        if (el.getBoundingClientRect().right > cell.right + 1.5) problems.push(`page ${n + 1}: question ${i + 1} is too wide at <${el.getAttribute('class') ?? el.tagName}>`);
      });
      const inner = [...li.querySelectorAll('.wordrow > *, .count > *, .skip > *, .tens > *, .addpics > *, .sum > *, .compare > *, .check > *, .truth > *, .samerow > *, .huntrow > *, .picrow > *, .seq > *, .order > *, .nameread > *, .biggest > *, .pairpick > *, .pairwrite > *, .meri > *, .joinup > *, .asked > *, .askedof > *, .rings > *, .towrite > *')];
      inner.forEach((el, k) => {
        const next = inner[k + 1];
        if (next && next.parentElement === el.parentElement && (el.getBoundingClientRect().right > next.getBoundingClientRect().left + 1 && el.getBoundingClientRect().bottom > next.getBoundingClientRect().top + 1 || el.scrollWidth > el.clientWidth + 1 && el.classList.contains('word'))) problems.push(`page ${n + 1}: question ${i + 1} overlaps at <${el.className}>`);
      });
    });
    page.querySelectorAll<HTMLElement>('.box').forEach((el) => { if (el.scrollWidth > el.clientWidth + 2) problems.push(`page ${n + 1}: "${el.textContent}" does not fit in its box`); });
    // Letters and lengths in a drawing must not cover one another or be cut off at its edge.
    page.querySelectorAll<SVGElement>('svg.drawn').forEach((svg) => {
      const edge = svg.getBoundingClientRect();
      const texts = [...svg.querySelectorAll('text')].filter((t) => t.textContent!.trim()).map((t) => ({ says: t.textContent, r: t.getBoundingClientRect() }));
      texts.forEach(({ says, r }, k) => {
        // The box round a letter is taller than its ink.
        if (r.left < edge.left - 1 || r.right > edge.right + 1 || r.top + r.height * 0.25 < edge.top - 1 || r.bottom - r.height * 0.25 > edge.bottom + 1) problems.push(`page ${n + 1}: "${says}" is cut off at the edge of its drawing`);
        for (const other of texts.slice(k + 1)) if (Math.min(r.right, other.r.right) - Math.max(r.left, other.r.left) > 1.5 && Math.min(r.bottom, other.r.bottom) - Math.max(r.top, other.r.top) > r.height * 0.5) problems.push(`page ${n + 1}: "${says}" and "${other.says}" overlap in a drawing`);
      });
    });
    // Every step of a word problem needs its own whole line to write on.
    page.querySelectorAll<HTMLElement>('.ruled').forEach((box) => {
      const bottom = box.getBoundingClientRect().bottom + 1;
      const whole = [...box.children].filter((l) => l.getBoundingClientRect().bottom <= bottom && l.getBoundingClientRect().width > 300).length;
      if (whole < Number(box.style.getPropertyValue('--steps'))) problems.push(`page ${n + 1}: only ${whole} writing lines`);
    });
    if (page.scrollHeight > page.clientHeight + 1 || page.scrollWidth > page.clientWidth + 1) problems.push(`page ${n + 1}: content is bigger than the page`);
    page.querySelectorAll<HTMLElement>('ol').forEach((ol) => { if (ol.scrollHeight > ol.clientHeight + 2 || ol.scrollWidth > ol.clientWidth + 2) problems.push(`page ${n + 1}: the ${ol.dataset.kind ?? 'answer'} list overflows`); });
    page.querySelectorAll<HTMLElement>('.example > div').forEach((el) => { if (el.scrollWidth > el.clientWidth + 2) problems.push(`page ${n + 1}: the ${el.dataset.kind} example is too wide`); });
  });
  return [...new Set(problems)];
}

// The app's own code makes each sheet, and the built app's page, with its styles and fonts, prints it. That is far
// quicker than choosing every setting on the screen.
const dev = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' });
const { firstPicks, generateSheet, makePaper, shareOut } = await dev.ssrLoadModule('/src/core/generate.ts');
const { fillValues, findSkill } = await dev.ssrLoadModule('/src/core/packs.ts');
const { keyPages, sheetPages } = await dev.ssrLoadModule('/src/sheet/render.ts');
const htmlOf = (specs: unknown[]) => { const paper = makePaper(specs.map(generateSheet)); return paper.topics.length ? [...sheetPages(paper), ...keyPages(paper)].join('') : ''; };
function make(job: Job): string {
  const spec = {
    skill: job.skill, level: job.level, values: fillValues(job.skill, job.level, job.values), picks: [0], seed: job.seed, example: true,
    devanagariDigits: Boolean(job.digits), taught: job.skill.startsWith('H') ? everything : [],
  };
  const picks = firstPicks(spec, job.count, job.pages);
  return htmlOf([{ ...spec, picks: picks.length ? picks : [0] }]);
}
function makeMix(mix: Mixed): string {
  const specs = mix.skills.map((skill) => {
    const values = fillValues(skill, mix.level);
    return {
      skill, level: mix.level, values: mix.all || findSkill(skill).skill.kinds.together ? values : { ...values, kinds: values.kinds.slice(0, 1) }, picks: [] as number[], seed: mix.seed, example: true,
      devanagariDigits: false, taught: skill.startsWith('H') ? everything : [],
    };
  });
  const picks = shareOut(specs.map((spec) => ({ spec, keep: 0, limit: mix.pages ? FULL : findSkill(spec.skill).skill.count[mix.level] })), mix.pages);
  return htmlOf(specs.map((spec, i) => ({ ...spec, picks: picks[i] })));
}

const server = await preview({ preview: { port: 0 }, logLevel: 'error' });
const url = server.resolvedUrls!.local[0];
let bad = 0;
let empty = 0;
let printed = 0;
const queue: { html: () => string; name: string; most: number; pdf?: string }[] = [
  ...jobs.map((j) => ({ html: () => make(j), most: j.pages, pdf: j.pdf, name: `${j.skill} ${j.level} seed ${j.seed}${j.digits ? ' देव' : ''} ${j.values ? JSON.stringify(j.values) : ''}` })),
  // One question of every topic is always printed, so these can need more pages than were asked for.
  ...mixes.map((m) => ({ html: () => makeMix(m), most: Infinity, pdf: m.pdf, name: `${m.skills.join(' + ')} ${m.level} seed ${m.seed}` })),
];
const made = queue.length;

async function run(page: Page) {
  await page.goto(url);
  await page.emulateMedia({ media: 'print' });
  for (let job = queue.shift(); job; job = queue.shift()) {
    await page.evaluate((html) => { document.querySelector('#print')!.innerHTML = html; return document.fonts.ready.then(() => undefined); }, job.html());
    const pages = await page.locator('#print .page').count();
    if (!pages) { empty++; continue; }
    const problems = await page.evaluate(audit);
    const sheets = pages - await page.locator('#print .page.key').count();
    if (sheets > job.most || sheets === pages) problems.push(`expected at most ${job.most} pages and a key, found ${sheets} of ${pages}`);
    printed += pages;
    if (job.pdf) await page.pdf({ path: `${out}/${job.pdf}`, preferCSSPageSize: true, printBackground: false });
    if (problems.length) {
      bad++;
      console.log(`${job.name}\n  ${problems.slice(0, 4).join('\n  ')}`);
    }
  }
}
// A browser each, because pages in one browser wait for one another.
await Promise.all(Array.from({ length: WORKERS }, async () => {
  const browser = await chromium.launch();
  await run(await (await browser.newContext({ serviceWorkers: 'block' })).newPage());
  await browser.close();
}));
await server.close();
await dev.close();
console.log(`${made - empty} sheets checked (${printed} pages), ${bad} with problems, ${empty} settings with no possible questions, ${[...jobs, ...mixes].filter((j) => j.pdf).length} PDFs in ${out}/`);
process.exit(bad ? 1 : 0);
