import { describe, expect, test } from 'vitest';
import { addTopic, freshState, loadState, removeTopic, saveState, settle, sharedStart, specsFor, startMix, type State } from '../src/app/state.ts';
import { generateSheet, makePaper, MAX_QUESTIONS, shareOut, sharePages, withSwap, type Paper } from '../src/core/generate.ts';
import { fillValues, findSkill, skillCodes } from '../src/core/packs.ts';
import { makeRng } from '../src/core/rng.ts';
import type { SheetSpec } from '../src/core/types.ts';
import { inOrder, keyPages, sheetPages } from '../src/sheet/render.ts';
import { make, spec } from './helpers.ts';

/** Topics sharing a sheet, as the app would make it. */
function mixed(skills: string[], extra: Partial<SheetSpec> = {}, pages?: number, limit?: number): SheetSpec[] {
  const specs = skills.map((skill) => ({ ...spec(skill, { picks: [], seed: 5, ...extra }), values: extra.values ?? sharedStart(skill, 'easier') }));
  const picks = shareOut(specs.map((s) => ({ spec: s, keep: 0, limit: limit ?? findSkill(s.skill).skill.count.easier })), pages);
  return specs.map((s, i) => ({ ...s, picks: picks[i] }));
}
const paperOf = (specs: SheetSpec[]) => makePaper(specs.map(generateSheet));
const printed = (p: Paper) => p.pages.flatMap((x) => x.blocks.flatMap((b) => b.groups.flatMap((g) => g.parts.flatMap((q) => q.slots.map((s) => `${q.topic}:${s.slot}`)))));

/** Different topics, anywhere in the list of skills. */
function some(seed: number): string[] {
  const rng = makeRng('mix', seed);
  return rng.shuffle(skillCodes).slice(0, rng.int(2, 7));
}

/** Three to practise, unless its questions are so big that a whole page holds fewer. */
const enough = ({ skill }: SheetSpec) => Math.min(3, findSkill(skill).skill.count.easier);

describe('sheets with several topics', () => {
  test('it has one label, unless only one topic is left', () => {
    const paper = paperOf(mixed(['M13', 'H06']));
    for (const page of [...sheetPages(paper), ...keyPages(paper)]) expect(page).toContain(paper.label);
    const one = make('M04');
    expect(makePaper([one]).label).toBe(one.label);
    expect(sheetPages(makePaper([one]))).toEqual(sheetPages(one));
  });

  test('every topic there is can go on one sheet, quickly', () => {
    const from = performance.now();
    const paper = paperOf(mixed(skillCodes));
    expect(performance.now() - from).toBeLessThan(5000);
    expect(paper.topics.length).toBe(skillCodes.length);
    for (const t of paper.topics) expect(t.spec.picks.length, t.skill.code).toBeGreaterThanOrEqual(enough(t.spec));
    expect([...keyPages(paper).join('').matchAll(/<li>/g)].length).toBe(printed(paper).length);
  });

  test('every question is printed once, numbered straight through, with every topic on the sheet', () => {
    for (let seed = 1; seed <= 40; seed++) for (const pages of [undefined, 1, 3]) {
      const skills = some(seed);
      const paper = paperOf(mixed(skills, { seed }, pages, pages && MAX_QUESTIONS));
      const all = paper.topics.flatMap((t) => t.spec.picks.map((_, i) => `${t.skill.code}:${i}`));
      expect(printed(paper).sort()).toEqual(all.sort());
      expect(new Set(paper.topics.map((t) => t.skill.code))).toEqual(new Set(skills));
      for (const page of paper.pages) for (const b of page.blocks) expect(b.groups.length, skills.join()).toBeGreaterThan(0);
      const numbers = [...sheetPages(paper).join('').matchAll(/class="qn">(\d+)/g)].map((m) => Number(m[1]));
      expect(numbers).toEqual(all.map((_, i) => i + 1));
      expect([...keyPages(paper).join('').matchAll(/<li>/g)].length).toBe(all.length);
    }
  });

  test('a new sheet gives each topic enough to practise', () => {
    for (let seed = 1; seed <= 40; seed++) for (const s of mixed(some(seed), { seed })) expect(s.picks.length, s.skill).toBeGreaterThanOrEqual(enough(s));
  });

  test('topics with the same instruction share its heading', () => {
    const paper = paperOf(mixed(['M13', 'M14'], {}, 1));
    expect(paper.groups.length).toBe(1);
    expect(paper.groups[0].parts.map((p) => p.topic)).toEqual(['M13', 'M14']);
  });

  test('a story is printed above its own questions, and never without one', () => {
    const paper = paperOf(mixed(['M15', 'H27'], {}, 2, 20));
    const blocks = paper.pages.flatMap((p) => p.blocks).filter((b) => b.groups.some((g) => g.parts.some((p) => p.topic === 'H27')));
    expect(blocks[0].intro).toBeTruthy();
    expect(blocks.slice(1).every((b) => !b.intro)).toBe(true);
  });

  test('no question is given twice', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const items = inOrder(paperOf(mixed(['M04', 'M07'], { seed }, 2, 30))).map((x) => `${x.item.kind} ${x.item.key}`);
      expect(new Set(items).size).toBe(items.length);
    }
  });

  test('changing the pages keeps the questions already there', () => {
    const start = mixed(['M13', 'H06', 'M15'], {}, 2);
    const sheets = start.map(generateSheet);
    const more = sharePages(sheets, 3);
    more.forEach((picks, i) => expect(picks.slice(0, start[i].picks.length)).toEqual(start[i].picks));
    expect(paperOf(start.map((s, i) => ({ ...s, picks: more[i] }))).pages.length).toBe(3);
    const fewer = sharePages(start.map((s, i) => generateSheet({ ...s, picks: more[i] })), 2);
    expect(paperOf(start.map((s, i) => ({ ...s, picks: fewer[i] }))).pages.length).toBe(2);
  });
});

describe('choosing topics in the app', () => {
  const begin = (skill = 'M13'): State => {
    const s = { ...freshState(), skill, seed: 7 };
    startMix(s);
    s.mixed = true;
    return s;
  };

  test('it starts as the sheet that was open, and each topic starts with one type of question', () => {
    const s = begin('M07');
    expect(specsFor(s)).toEqual(specsFor({ ...s, mixed: false }));
    addTopic(s.mix!, 'M08');
    expect(specsFor(s).map((x) => (x.values.kinds as string[]).length)).toEqual([1, 1]);
    removeTopic(s.mix!, 'M08');
    expect(specsFor(s)[0].values).toEqual(fillValues('M07', 'easier'));
  });

  test('every topic can be taken off, and another added after', () => {
    const s = begin('M07');
    removeTopic(s.mix!, 'M07');
    expect(specsFor(s)).toEqual([]);
    const paper = makePaper([]);
    expect([paper.topics, paper.pages]).toEqual([[], []]);
    settle(s.mix!, []);
    addTopic(s.mix!, 'M08');
    expect(specsFor(s)[0].values).toEqual(fillValues('M08', 'easier'));
    expect(makePaper(specsFor(s).map(generateSheet)).pages.length).toBe(1);
  });

  test('no topic comes twice', () => {
    const s = begin();
    for (const code of [...skillCodes, 'M13']) addTopic(s.mix!, code);
    expect(s.mix!.topics.map((t) => t.skill).sort()).toEqual([...skillCodes].sort());
  });

  test('ordinary sheets are left as they were', () => {
    const s = begin();
    const before = specsFor({ ...s, mixed: false });
    addTopic(s.mix!, 'M04');
    s.mix!.topics[0].values = { ...s.mix!.topics[0].values, num: [5, 9] };
    expect(specsFor({ ...s, mixed: false })).toEqual(before);
  });

  test('a question swapped by hand stays when a topic is added', () => {
    const s = begin();
    const sheets = specsFor(s).map(generateSheet);
    const picks = withSwap(sheets[0], 0)!;
    settle(s.mix!, [generateSheet({ ...sheets[0].spec, picks })]);
    s.mix!.topics[0].byHand = true;
    addTopic(s.mix!, 'M14');
    expect(specsFor(s)[0].picks[0]).toBe(picks[0]);
  });

  test('a topic with no letters ticked is left off the paper', () => {
    const s = begin();
    addTopic(s.mix!, 'H04');
    const paper = makePaper(specsFor(s).map(generateSheet));
    expect(paper.topics.map((t) => t.skill.code)).toEqual(['M13']);
  });

  test('it comes back when the app is opened again', () => {
    let kept = '{}';
    (globalThis as any).localStorage = { getItem: () => kept, setItem: (_: string, value: string) => { kept = value; } };
    const s = begin();
    for (const code of ['H18', 'M04']) addTopic(s.mix!, code);
    settle(s.mix!, specsFor(s).map(generateSheet));
    saveState(s);
    expect(specsFor(loadState())).toEqual(specsFor(s));
    // An update can take away the questions that were chosen. The sheet then gets others.
    s.mix!.topics[1].picks = [1000, 1001];
    saveState(s);
    const after = specsFor(loadState());
    expect(generateSheet(after[1]).stream.blocked).toBeUndefined();
    expect(after[0]).toEqual(specsFor(s)[0]);
    s.mix!.topics = [];
    saveState(s);
    expect(specsFor(loadState())).toEqual([]);
    delete (globalThis as any).localStorage;
  });
});
