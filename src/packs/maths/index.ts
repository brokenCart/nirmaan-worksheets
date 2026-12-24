import type { Ctx, KindSpec, Stream, SubjectPack, Values } from '../../core/types.ts';
import { factStream } from './facts.ts';
import kinds from './kinds.json';
import { compare, count, numbers, share, tens } from './numbers.ts';
import { order } from './order.ts';
import skills from './skills.json';
import { shop, stories } from './stories.ts';
import { views } from './views.ts';

/** Says so when a question type that was asked for has nothing that fits. */
const telling = (make: (ctx: Ctx) => Stream) => (ctx: Ctx): Stream => {
  const stream = make(ctx);
  const got = new Set([...stream.items, ...stream.examples].map((i) => i.kind));
  const none = ctx.kinds.filter((k) => !got.has(k)).map((k) => `“${(kinds as Record<string, KindSpec>)[k].label}”`);
  if (!stream.items.length || !none.length) return stream;
  return { ...stream, notice: { text: `Left out, because no questions fit these settings: ${none.join(', ')}.` } };
};

const pack: SubjectPack = {
  id: 'maths',
  order: 2,
  name: { en: 'Maths', hi: 'गणित' },
  levels: ['Numbers to 10', 'Numbers to 100', 'Bigger sums', 'Multiply and divide', 'Mixed problems'],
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
  generators: { count, numbers: telling(numbers), tens, compare: telling(compare), share, add: telling(factStream('+')), sub: telling(factStream('-')), mul: telling(factStream('*')), div: telling(factStream('/')), stories, shop, order: telling(order) },
};
export default pack;
