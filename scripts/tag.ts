// Fills in "needs" for every Hindi entry from its spelling. Run `npm run tag` after adding or editing words.
import { readFileSync, writeFileSync } from 'node:fs';
import { needsOf } from '../src/packs/hindi/akshara.ts';
import { practiceText } from '../src/packs/hindi/practice-text.ts';

for (const name of ['words', 'numbers', 'sentences', 'passages', 'long-passages', 'pairs'] as const) {
  const file = new URL(`../src/packs/hindi/${name}.json`, import.meta.url);
  const entries = JSON.parse(readFileSync(file, 'utf8'));
  for (const e of entries) e.needs = needsOf(practiceText(e));
  writeFileSync(file, `[\n${entries.map((e: unknown) => `  ${JSON.stringify(e)}`).join(',\n')}\n]\n`);
  console.log(`${name}: ${entries.length} tagged`);
}
