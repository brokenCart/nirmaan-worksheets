// Hindi is handled by akshara (written syllable), never by code point.
// We do not use Intl.Segmenter: older phones split conjuncts like क्ष, so the same word would need different letters on different phones.
const CONSONANT = '[\\u0915-\\u0939]\\u093C?';
const AKSHARA = new RegExp(
  `${CONSONANT}(?:\\u094D${CONSONANT})*\\u094D?[\\u093E-\\u094C]?[\\u0900-\\u0903]?|[\\u0904-\\u0914][\\u0900-\\u0903]?`, 'gu');

/** NFC keeps ड़ and ढ़ as letter + nukta, so equal words always compare equal. */
export const normalise = (text: string) => text.normalize('NFC');

export const splitAksharas = (word: string): string[] => normalise(word).match(AKSHARA) ?? [];

/** The letters, matras, signs and joined letters someone must know to read this text. */
export function needsOf(text: string): string[] {
  const needs = new Set<string>();
  for (const akshara of splitAksharas(text)) {
    const consonants = akshara.match(new RegExp(CONSONANT, 'gu')) ?? [];
    consonants.forEach((c) => needs.add(c));
    for (const ch of akshara) if (/[\u0904-\u0914\u093E-\u094C\u0900-\u0903]/u.test(ch)) needs.add(ch);
    joins(consonants).forEach((j) => needs.add(j));
    if (/\u094D(?![\u0915-\u0939])/u.test(akshara)) needs.add('halant');
  }
  return [...needs];
}

/** The joined letters as they look in this word, such as ट्र in ट्रक, without the matra. */
export const joinedShape = (word: string): string =>
  splitAksharas(word).map((a) => a.match(new RegExp(`${CONSONANT}(?:\\u094D${CONSONANT})+`, 'u'))?.[0]).find(Boolean) ?? '';

/** र above or below another letter is learnt as one sign, so it is one token wherever it appears. */
function joins(cluster: string[]): string[] {
  if (cluster.length < 2) return [];
  if (cluster[0] === 'र') return ['र्', ...joins(cluster.slice(1))];
  const whole = cluster.join('्');
  if (cluster[cluster.length - 1] === 'र' && whole !== 'त्र') return ['्र', ...joins(cluster.slice(0, -1))];
  return [whole];
}
