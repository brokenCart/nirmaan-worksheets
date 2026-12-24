import type { Skill, SubjectPack } from '../core/types.ts';

/** Small letters, with 2-letter and one-step taken as two words each. */
const words = (text: string) => text.toLowerCase().normalize('NFC').replace(/(\S)-(?=\S)/g, '$1 ').split(/[\s,()]+/).filter(Boolean);

/** Topics with a word that starts like each word typed, whatever the order. If no topic has one, all those of a level that does. */
export function search(packs: SubjectPack[], typed: string): { pack: SubjectPack; skill: Skill }[] {
  const wanted = words(typed);
  if (!wanted.length) return [];
  const all = packs.flatMap((pack) => pack.levels.flatMap((_, i) => pack.skills.filter((k) => k.rung === i + 1).map((skill) => ({ pack, skill }))));
  const among = (textOf: (x: typeof all[number]) => string) => all.filter((x) => {
    const has = words(textOf(x));
    return wanted.every((w) => has.some((h) => h.startsWith(w)));
  });
  const found = among(({ skill }) => [skill.name.en, skill.name.hi, skill.also].join(' '));
  return found.length ? found : among(({ pack, skill }) => `${pack.name.en} ${pack.name.hi} level ${skill.rung} ${pack.levels[skill.rung - 1]}`);
}
