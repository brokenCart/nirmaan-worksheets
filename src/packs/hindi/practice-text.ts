/** Everything a child reads in one content entry. */
export function practiceText(e: any): string {
  if (e.questions) return [e.title, e.text, ...e.questions.flatMap((x: any) => [x.q, x.a]), ...(e.choices ?? []).flatMap((x: any) => [x.q, x.right, ...x.wrong]), ...(e.words ?? []).flatMap((x: any) => [x.word, x.example]), ...e.facts.map((x: any) => x.text)].join(' ');
  // Word pairs, with the fixed words printed beside them.
  if (e.set === 'many') return `एक ${e.a} चार ${e.b}`;
  if (e.set === 'noun') return `मेरा मेरी ${e.a}`;
  if (e.set) return `${e.a} ${e.b}`;
  if (e.wrong) return [e.text, e.answer, ...e.wrong].join(' ');
  return e.hi;
}
