import { describe, expect, test } from 'vitest';
import { search } from '../src/app/search.ts';
import { packs } from '../src/core/packs.ts';

const codes = (typed: string) => search(packs, typed).map((x) => x.skill.code);

describe('searching the topics', () => {
  test('every topic is found by its name, in English and in Hindi', () => {
    for (const { skills } of packs) for (const { code, name } of skills) for (const n of [name.en, name.hi, name.en.toUpperCase()]) expect(codes(n), n).toContain(code);
  });
  test.each([
    ['tables', ['M17']], ['jod', ['M03', 'M04', 'M07', 'M13', 'M34', 'M40', 'M48']], ['take away', ['M05', 'M08', 'M14']], ['bodmas', ['M26']], ['matra i', ['H07']],
    ['kahani', ['H27', 'H28']], ['2 letter', ['H04']], ['numbers bigger', ['M11', 'M13', 'M14', 'M20']], ['ghadi', ['M29', 'M30']], ['rupees', ['M25', 'M28']], ['aadha', ['M31']], ['+', ['M03', 'M04', 'M07', 'M13', 'M34', 'M40', 'M48']], ['lambai', ['M37', 'M38']], ['litre', ['M38', 'M39']], ['equivalent', ['M32']], ['percent', ['M49', 'M62']], ['lcm', ['M46']], ['integers', ['M58']], ['crore', ['M55']], ['equation', ['M63']], ['unitary', ['M60']], ['triangle', ['M35', 'M41', 'M43', 'M44']], ['bar graph', ['M50']], ['pattern', ['M35', 'M36']],
  ])('%s', (typed, want) => expect(codes(typed).sort()).toEqual(want));
  test('half a word is enough, and starts matter', () => {
    expect(codes('multi')).toEqual(expect.arrayContaining(['M17', 'M20']));
    expect(codes('ddition')).toEqual([]);
  });
  test('a heading can be searched for when no topic has the word', () => {
    expect(codes('money time')).toEqual(['M28', 'M29', 'M30', 'M57', 'M25']);
  });
  test('nothing typed, or nonsense, finds nothing', () => { for (const t of ['', '  ', 'zzz', '(']) expect(codes(t)).toEqual([]); });
});
