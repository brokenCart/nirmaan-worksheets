// Writes REVIEW.md: every Hindi entry that still has "reviewed": false, in a form that is easy to read through.
import { readFileSync, writeFileSync } from 'node:fs';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/packs/${f}.json`, import.meta.url), 'utf8'));
const open = (list: any[]) => list.filter((e) => !e.reviewed);
const parts = read('maths/word-parts');
const letters = read('hindi/letters');
const sections: [string, string, string[]][] = [];
const add = (title: string, file: string, lines: string[]) => lines.length && sections.push([title, file, lines]);

for (const [name, pack] of [['Hindi', 'hindi'], ['Maths', 'maths']]) {
  add(`${name} skill names`, `${pack}/skills.json`, open(read(`${pack}/skills`)).map((s) => `${s.code} **${s.name.hi}** (${s.name.en})`));
  add(`${name} instructions`, `${pack}/kinds.json`, open(Object.values(read(`${pack}/kinds`))).map((k) => `**${k.instruction.hi}** (${k.label}: ${k.instruction.en})`));
}
add('Word problem templates', 'maths/templates.json', open(read('maths/templates')).map((t) => `${t.id}: ${t.text}`));
add('Shop price list questions', 'maths/shop.json', open(read('maths/shop')).map((t) => `${t.id}: ${t.text}`));
add('Things to choose a unit for', 'maths/measures.json', open(read('maths/measures')).map((m) => `${m.text}: ${m.unit} (wrong choices: ${m.wrong.join(', ')})`));
add('Names of shapes and angles', 'maths/shapes.json', open(read('maths/shapes')).map((s) => `${s.hi} (${s.en})`));
const graphs = read('maths/graphs');
add('Graphs: titles, and names with how they are written before से', 'maths/graphs.json', open(graphs.boards).map((b) => `**${b.title}** ${b.things.map((t: any) => `${t.hi} (${t.than} से)`).join(', ')}`));
add('Graphs: questions', 'maths/graphs.json', open(graphs.asks).map((a) => `${a.id}: ${a.text}`));
const facts = read('maths/statements');
add('Words to turn into expressions (# is the letter, A and B are numbers)', 'maths/statements.json', open(facts.expressions).map((e) => `${e.text}: ${e.sum}`));
add('True or false: shapes', 'maths/statements.json', open(facts.shapes).map((e) => `${e.text} **${e.right ? 'सही' : 'गलत'}**`));
add('Direct or inverse proportion', 'maths/statements.json', open(facts.varying).map((e) => `${e.text} **${e.way === 'direct' ? 'प्रत्यक्ष' : 'प्रतिलोम'}**`));
add('How likely', 'maths/statements.json', open(facts.events).map((e) => `${e.text} **${e.is}**`));
const charts = read('maths/charts');
add('Line graphs and histograms: titles and names', 'maths/charts.json', open([...charts.lines, ...charts.groups]).map((c) => `**${c.title}** ${[c.what, c.unit, ...(c.at ?? [])].filter(Boolean).join(', ')}`));
add('Charts: questions', 'maths/charts.json', open(charts.asks).map((a) => `${a.look} ${a.find}: ${a.text}`));
add('Longer word problems: fractions, units, rates, trade, area, equations', 'maths/problems.json', open(read('maths/problems')).map((p) => `${p.id}: ${p.text}${p.unit ? ` (answer in ${p.unit})` : ''}`));
const calendar = read('maths/calendar');
if (!calendar.reviewed) add('Days and months', 'maths/calendar.json', [...calendar.days, ...calendar.daysShort, ...calendar.months]);
add('Calendar questions', 'maths/calendar.json', open(calendar.asks).map((a) => `${a.id}: ${a.text}`));
add('Nouns in word problems (one, many, before के/में, one before के/में, gender)', 'maths/word-parts.json',
  open(Object.values(parts.things)).map((t) => `${t.sg}, ${t.pl}, ${t.ob}, ${t.os}, ${t.g === 'f' ? 'feminine' : 'masculine'} (${t.en})`));
add('Names and family words in word problems', 'maths/word-parts.json',
  [...open(parts.names).map((n) => `${n.hi} (${n.g === 'f' ? 'girl' : 'boy'})`), ...open(parts.givers).map((n) => n.hi)]);
add('Stories', 'hindi/passages.json', open(read('hindi/passages')).map((p) =>
  `**${p.title}** (${p.level}): ${p.text}\n${[
    ...p.questions.map((q: any) => `   - ${q.q} **${q.a}**`),
    ...(p.facts ?? []).map((f: any) => `   - ${f.text} **${f.right ? 'सही' : 'गलत'}**`),
  ].join('\n')}`));
add('Longer passages', 'hindi/long-passages.json', open(read('hindi/long-passages')).map((p) =>
  `**${p.title}** (${p.level}): ${p.text.replace('\n', ' ¶ ')}\n${[
    ...p.questions.map((q: any) => `   - ${q.q} **${q.a}**`),
    ...p.choices.map((c: any) => `   - ${c.q} **${c.right}** (wrong choices: ${c.wrong.join(', ')})`),
    ...p.words.map((w: any) => `   - ${w.word}: **${w.example}**`),
    ...p.facts.map((f: any) => `   - ${f.text} **${f.right ? 'सही' : 'गलत'}**`),
  ].join('\n')}`));
add('Sentences', 'hindi/sentences.json', open(read('hindi/sentences')).map((s) => `${s.text.replace('___', `**${s.answer}**`)} (wrong choices: ${s.wrong.join(', ')})`));
const pairs = open(read('hindi/pairs'));
const pairsOf = (set: string) => pairs.filter((p) => p.set === set);
add('Opposites', 'hindi/pairs.json', pairsOf('opposite').map((p) => `${p.a} – ${p.b} (${p.en})`));
add('Masculine and feminine pairs', 'hindi/pairs.json', pairsOf('gender').map((p) => `${p.a} – ${p.b} (${p.en})`));
add('One and many', 'hindi/pairs.json', pairsOf('many').map((p) => `${p.a} – ${p.b} (${p.en})`));
add('Nouns with मेरा or मेरी', 'hindi/pairs.json', pairsOf('noun').map((p) => `${p.g === 'f' ? 'मेरी' : 'मेरा'} ${p.a} (${p.en})`));
add('Number names', 'hindi/numbers.json', open(read('hindi/numbers')).map((n) => `${n.n} ${n.hi}`));
add('Pictures for letters', 'hindi/letters.json', open(letters.pictures).map((p) => `${p.letter}: ${p.hi} (${p.en})`));
add('Words', 'hindi/words.json', open(read('hindi/words')).map((w) => `${w.hi} (${w.en})`));

const COMPACT = ['Days and months', 'Names of shapes and angles', 'Number names', 'Words', 'Pictures for letters', 'Names and family words in word problems', 'Opposites', 'Masculine and feminine pairs', 'One and many', 'Nouns with मेरा or मेरी'];
const total = sections.reduce((n, [, , l]) => n + l.length, 0);
writeFileSync(new URL('../REVIEW.md', import.meta.url), `# Hindi to review

${total} entries are waiting. Sheets that use them carry a "Draft" line until the entry says \`"reviewed": true\`.
Made by \`npm run review-list\`. Do not edit this file: edit the JSON in \`src/packs/\` and run it again.

${sections.map(([title, file, lines]) => `## ${title} (${lines.length})\n\nIn \`${file}\`\n\n${COMPACT.includes(title) ? lines.join(', ') : lines.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n`).join('\n')}`);
console.log(sections.map(([t, , l]) => `${l.length}\t${t}`).join('\n') + `\n${total}\ttotal, written to REVIEW.md`);
