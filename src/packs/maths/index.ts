import type { KindSpec, SubjectPack, Values } from '../../core/types.ts';
import { factStream } from './facts.ts';
import kinds from './kinds.json';
import { compare, count, numbers, share, tens } from './numbers.ts';
import skills from './skills.json';
import { shop, stories } from './stories.ts';
import { views } from './views.ts';

const pack: SubjectPack = {
  id: 'maths',
  order: 2,
  name: { en: 'Maths', hi: 'गणित' },
  contentVersion: 6,
  skills: skills as unknown as SubjectPack['skills'],
  kinds: kinds as Record<string, KindSpec>,
  views,
  rules: {
    /** Every answer the chosen numbers can make. A third number comes from the same range as the second. */
    sum(v: Values) {
      const [a, b, more] = [v.num as [number, number], v.two as [number, number], v.terms === '3' ? 2 : 1];
      return [a[0] + more * b[0], a[1] + more * b[1]];
    },
  },
  generators: { count, numbers, tens, compare, share, add: factStream('+'), sub: factStream('-'), mul: factStream('*'), div: factStream('/'), stories, shop },
};
export default pack;
