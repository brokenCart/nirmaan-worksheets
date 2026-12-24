import { describe, expect, test } from 'vitest';
import { MARK, readLink, writeLink } from '../src/app/link.ts';
import { address, toReport, toShare } from '../src/app/send.ts';
import { addTopic, freshState, setTaught, settle, specsFor, startMix, type State } from '../src/app/state.ts';
import { generateSheet, makePaper, withSwap } from '../src/core/generate.ts';
import { fillValues, findSkill, skillCodes } from '../src/core/packs.ts';
import { sheetPages, keyPages } from '../src/sheet/render.ts';
import { allTokens, anyValues, hindi, LEVELS } from './helpers.ts';

const paperOf = (s: State) => makePaper(specsFor(s).map(generateSheet));
const start = (extra: Partial<State> = {}): State => {
  const s = { ...freshState(), seed: 77, ...extra };
  for (const { rungs } of hindi.taught!.ticks) setTaught(s, hindi, rungs[0], allTokens);
  return s;
};
const same = (s: State) => {
  const paper = paperOf(s);
  const got = readLink(writeLink(paper, s.withKey))!;
  const there = paperOf(got);
  expect(there.label).toBe(paper.label);
  expect([...sheetPages(there), ...keyPages(there)]).toEqual([...sheetPages(paper), ...keyPages(paper)]);
  return got;
};
const by = (sent: unknown) => readLink(MARK + Buffer.from(JSON.stringify(sent).replace(/[^ -~]/g, (c) => `\\u0${c.charCodeAt(0).toString(16)}`)).toString('base64url'));

describe('a sheet in a link', () => {
  test('every topic opens as the same sheet, whatever its settings', () => {
    for (const [i, skill] of skillCodes.entries()) for (const level of LEVELS) for (const values of [undefined, anyValues(skill, i)]) {
      const s = start({ skill, example: i % 2 > 0, devanagariDigits: i % 3 > 0, withKey: i % 5 > 0 });
      s.setups[skill] = { level, count: 5, pages: 1, full: false, values: fillValues(skill, level, values) };
      if (paperOf(s).topics.length) expect(same(s).withKey).toBe(s.withKey);
    }
  });

  test('a question that was swapped, and only some letters ticked, stay so', () => {
    const s = start({ skill: 'H04' });
    setTaught(s, hindi, findSkill('H04').skill.rung, [...allTokens.slice(0, 30)].reverse());
    s.picks = withSwap(generateSheet(specsFor(s)[0]), 0)!;
    same(s);
  });

  test('several topics open together, without those that have no questions', () => {
    const s = { ...freshState(), skill: 'M13', seed: 9 };
    startMix(s);
    s.mixed = true;
    for (const code of ['M04', 'M15', 'H04']) addTopic(s.mix!, code);
    settle(s.mix!, specsFor(s).map(generateSheet));
    expect(same(s).mix!.topics.map((t) => t.skill)).toEqual(['M13', 'M04', 'M15']);
  });

  test('it is short enough to send, and has nothing that a message would cut', () => {
    const link = writeLink(paperOf(start({ skill: 'H18' })), true);
    expect(link.length).toBeLessThan(500);
    expect(link).toMatch(/^#sheet=[\w-]+$/);
  });

  test('a link that makes no sense opens nothing', () => {
    const topic = ['M04', 0, [0, 1], {}];
    expect(by([7, 1, 1, [topic], {}])).toBeTruthy();
    for (const bad of [null, {}, [], [7, 1, 1, [], {}], [7, -1, 1, [topic], {}], [7, 1, 1e9, [topic], {}], [7, 1, 1, [topic, topic], {}], [7, 1, 1, [['X99', 0, [0], {}]], {}], [7, 1, 1, [['M04', 0, ['0'], {}]], {}]]) {
      expect(by(bad), JSON.stringify(bad)).toBeUndefined();
    }
    for (const hash of [MARK, `${MARK}%%%`, `${MARK}abc`]) expect(readLink(hash)).toBeUndefined();
  });

  test('nothing in a link gets on the page unless the app knows it', () => {
    const evil = '<img src=x onerror=alert(1)>';
    const got = by([evil, 1, 1, [['H04', evil, [0, 1], { kinds: [evil], [evil]: evil }]], { 'hindi:1': `क म ${evil}`, [evil]: evil }])!;
    expect(got.taught).toEqual({ 'hindi:1': ['क', 'म'] });
    expect(JSON.stringify(got)).not.toContain('onerror');
  });
});

describe('messages', () => {
  const paper = paperOf(start({ skill: 'M04' }));
  test('sharing names the sheet and gives the link', () => {
    const url = address('whatsapp', toShare(paper, 'https://example.com/#sheet=a'));
    expect(url).toContain('https://wa.me/?text=');
    expect(new URL(url).searchParams.get('text')).toBe(`Worksheet ${paper.label}: Add without pictures, up to 10\nhttps://example.com/#sheet=a`);
  });
  test('a mistake says which question and what is wrong, to whoever is set', () => {
    const { text } = toReport(paper, 'https://example.com/', 3, ' 2 & 2 is 5? ');
    expect(text.split('\n').slice(1)).toEqual(['Question 3', 'What is wrong: 2 & 2 is 5?', 'https://example.com/']);
    expect(address('email', { subject: 'A & B', text: 'x\ny' }, { whatsapp: '', email: 'someone@example.com' })).toBe('mailto:someone@example.com?subject=A%20%26%20B&body=x%0D%0Ay');
    expect(toReport(makePaper([]), '', 0, 'x').text).toBe('Mistake in Nirmaan Worksheets\nWhat is wrong: x');
  });
});
