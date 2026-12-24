import type { KindSpec, SubjectPack } from '../../core/types.ts';
import { bigNames, letters, numberNames, passage, sentences, storyTitles, words } from './generators.ts';
import kinds from './kinds.json';
import letterData from './letters.json';
import { pairs } from './pairs.ts';
import skillData from './skills.json';
import { views } from './views.ts';

const everyLetter = letterData.sections[0].sets.flatMap((s) => s.tokens.map((t) => t.id));
const everyMatra = letterData.sections[1].sets[0].tokens.map((t) => t.id);

const skills = skillData as unknown as SubjectPack['skills'];
// The list of stories to choose from is the stories themselves, so adding one is enough.
for (const s of skills) if (s.generator === 'passage') s.settings.push({
  id: 'story', label: 'Story', type: 'one', easier: 'any', harder: 'any',
  options: [{ id: 'any', label: 'Any story' }, ...storyTitles(Boolean(s.params?.long)).map((title) => ({ id: title, label: title }))],
});

const pack: SubjectPack = {
  id: 'hindi',
  order: 1,
  name: { en: 'Hindi', hi: 'हिंदी' },
  contentVersion: 7,
  levels: ['Letters', 'First words', 'Matras', 'More words', 'Reading'],
  skills,
  kinds: kinds as Record<string, KindSpec>,
  views,
  generators: { letters, words, numberNames, bigNames, sentences, passage, pairs },
  taught: {
    title: letterData.title,
    sections: letterData.sections,
    ticks: [
      { rungs: [1, 2, 3], start: [] },
      // From here on a child already reads. Signs and joined letters start unticked, as for everyone.
      { rungs: [4, 5], start: [...everyLetter, ...everyMatra] },
    ],
  },
};
export default pack;
