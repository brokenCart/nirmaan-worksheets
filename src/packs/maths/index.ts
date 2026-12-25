import type { Ctx, KindSpec, Stream, SubjectPack, Values } from '../../core/types.ts';
import { algebra, algebraViews } from './algebra.ts';
import { calendar, calendarViews } from './calendar.ts';
import { clock } from './clock.ts';
import { decimalTimes, decimalTimesViews } from './decimal-times.ts';
import { decimalViews } from './decimal-views.ts';
import { decimals, decimalSums, percents } from './decimals.ts';
import { everydayViews } from './everyday-views.ts';
import { factStream } from './facts.ts';
import { factorViews } from './factor-views.ts';
import { factors, sharedFactors } from './factors.ts';
import { fractionTimes, mixedNumbers } from './fraction-times.ts';
import { fractionTimesViews } from './fraction-times-views.ts';
import { fractionViews } from './fraction-views.ts';
import { addFractions, compareFractions, equalFractions, fractions, unlikeFractions } from './fractions.ts';
import { geometryViews } from './geometry-views.ts';
import { angles, figures, namedShapes } from './geometry.ts';
import { graphViews } from './graph-views.ts';
import { graph } from './graphs.ts';
import kinds from './kinds.json';
import { measureViews } from './measure-views.ts';
import { changeUnits, chooseUnit, ruler } from './measures.ts';
import { money } from './money.ts';
import { negatives, negativeViews } from './negatives.ts';
import { compare, count, numbers, places, share, tens } from './numbers.ts';
import { order } from './order.ts';
import { patternViews } from './pattern-views.ts';
import { numberPatterns, shapePatterns } from './patterns.ts';
import { problemsFor, problemStream, problemViews } from './problems.ts';
import { averages, rateTables, ratios, ratioViews, trades } from './ratio.ts';
import { rounding, roundingViews } from './rounding.ts';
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
  areas: [
    { id: 'numbers', name: 'Numbers' }, { id: 'patterns', name: 'Patterns' }, { id: 'add', name: 'Add and subtract' }, { id: 'multiply', name: 'Multiply and divide' },
    { id: 'fractions', name: 'Fractions and decimals' }, { id: 'daily', name: 'Money and time' }, { id: 'measuring', name: 'Measuring' },
    { id: 'shapes', name: 'Shapes' }, { id: 'graphs', name: 'Graphs and averages' },
    { id: 'trade', name: 'Ratio, profit and loss' }, { id: 'algebra', name: 'Algebra' }, { id: 'stories', name: 'Word problems' },
  ],
  skills: skills as unknown as SubjectPack['skills'],
  kinds: kinds as Record<string, KindSpec>,
  views: { ...views, ...everydayViews, ...fractionViews, ...patternViews, ...measureViews, ...factorViews, ...decimalViews, ...geometryViews, ...graphViews,
    ...fractionTimesViews, ...decimalTimesViews, ...roundingViews, ...negativeViews, ...algebraViews, ...ratioViews, ...problemViews, ...calendarViews },
  rules: {
    /** Every answer the chosen numbers can make. A third number comes from the same range as the second. */
    sum(v: Values) {
      const [a, b, more] = [v.num as [number, number], v.two as [number, number], v.terms === '3' ? 2 : 1];
      return [a[0] + more * b[0], a[1] + more * b[1]];
    },
  },
  generators: { count, numbers: telling(numbers), tens, compare: telling(compare), share, add: telling(factStream('+')), sub: telling(factStream('-')), mul: telling(factStream('*')), div: telling(factStream('/')), stories, shop, order: telling(order), places, money: telling(money), clock, fractions: telling(fractions),
    equalFractions: telling(equalFractions), compareFractions: telling(compareFractions), addFractions: telling(addFractions), shapePatterns, numberPatterns: telling(numberPatterns), ruler, chooseUnit, changeUnits,
    unlikeFractions: telling(unlikeFractions), factors: telling(factors), sharedFactors: telling(sharedFactors), decimals: telling(decimals), decimalSums: telling(decimalSums), percents: telling(percents),
    namedShapes: telling(namedShapes), angles, figures: telling(figures), graph,
    mixedNumbers: telling(mixedNumbers), fractionTimes: telling(fractionTimes), decimalTimes: telling(decimalTimes), rounding: telling(rounding), negatives: telling(negatives), algebra: telling(algebra), ratios: telling(ratios), calendar,
    averages: telling((ctx) => averages(ctx, problemsFor(ctx, ['mean']))), problems: (ctx) => problemStream(ctx), unitary: (ctx) => problemStream(ctx, { rateTable: rateTables(ctx) }), profit: (ctx) => problemStream(ctx, { trade: trades(ctx) }) },
};
export default pack;
