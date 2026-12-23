// A sheet code holds everything needed to rebuild a sheet: skill, seed, content version, ticks, and any
// settings or questions that differ from the starting point. An untouched sheet has a short code.
import { fillValues, findSkill, sameValue, skillCodes } from './packs.ts';
import type { SheetSpec, SubjectPack, Value, Values } from './types.ts';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U, so codes survive handwriting
export const MAX_SEED = 2 ** 20 - 1;
/** Codes from before sheets had settings (content version 1) are laid out differently and cannot be read. */
const OLDEST = 2;
/** From this content version on, codes can hold more than one page of questions. */
const LONG = 3;
/** Before this content version, a setting left alone could come back as a copy of the one it is "like". Old codes still do. */
const EXACT = 6;

const sectionTokens = (pack: SubjectPack) =>
  (pack.taught?.sections ?? []).map((s) => s.sets.flatMap((set) => set.tokens.map((t) => t.id)));

function checkChar(text: string): string {
  let sum = 0;
  // Odd weights, so any single wrong character is caught.
  [...text].forEach((c, i) => { sum += ALPHABET.indexOf(c) * (2 * (i % 16) + 1); });
  return ALPHABET[sum % 32];
}

/** Fixed widths, so limits can grow and options can be added at the end without breaking printed codes. */
/** Numbers in settings took 14 bits before content version 4, which was too few for 5-digit sums. */
const NUMBER = (version: number) => (version < 4 ? 14 : 20);
const ONE = 6, MANY = 14, PICK = 10;

export function encodeSpec(spec: SheetSpec): string {
  const { pack, settings } = findSkill(spec.skill);
  let bits = '';
  const put = (value: number, width: number) => {
    if (value < 0 || value >= 2 ** width) throw new Error(`${value} does not fit in ${width} bits`);
    bits += value.toString(2).padStart(width, '0');
  };
  const flag = (on: boolean) => put(on ? 1 : 0, 1);
  flag(spec.level === 'harder');
  flag(spec.devanagariDigits);
  flag(!spec.example);
  put(spec.contentVersion, 6);
  put(spec.seed, 20);

  const chosen = spec.picks.some((p, i) => p !== i);
  if (spec.contentVersion < LONG) {
    put(spec.picks.length, 5);
    flag(chosen);
    if (chosen) spec.picks.forEach((p, i) => { flag(p !== i); if (p !== i) put(p, PICK); });
  } else {
    put(spec.picks.length, 7);
    flag(chosen);
    // Mostly the next question in line, now and then after a gap (one was removed) or from elsewhere (a swap).
    let next = 0;
    if (chosen) spec.picks.forEach((p, i) => {
      flag(p !== next);
      if (p !== next) {
        const gap = p - next;
        const skip = gap > 0 && gap <= 16 && (i + 1 === spec.picks.length || spec.picks[i + 1] === p + 1);
        flag(skip);
        if (skip) { put(gap - 1, 4); next = p; } else put(p, PICK);
      }
      next++;
    });
  }

  const taught = new Set(spec.taught);
  for (const tokens of sectionTokens(pack)) {
    const on = tokens.map((t) => taught.has(t));
    const length = on.lastIndexOf(true) + 1;
    const isPrefix = on.slice(0, length).every(Boolean);
    flag(!isPrefix);
    put(length, 6);
    if (!isPrefix) on.slice(0, length).forEach(flag);
  }

  // Settings come last: ones added in future read as "unchanged" in codes printed before them.
  const start = fillValues(spec.skill, spec.level, {}, spec.contentVersion);
  for (const s of settings) {
    if ((s.since ?? 0) > spec.contentVersion) continue;
    const value = spec.values[s.id];
    const changed = !sameValue(value, start[s.id]);
    flag(changed);
    if (!changed) continue;
    if (s.type === 'range') (value as number[]).forEach((n) => put(n, NUMBER(spec.contentVersion)));
    else if (s.type === 'one') put(s.options.findIndex((o) => o.id === value), ONE);
    else for (let i = 0; i < MANY; i++) flag((value as string[]).includes(s.options[i]?.id));
  }

  bits = bits.replace(/0+$/, '');
  let body = '';
  for (let i = 0; i < bits.length; i += 5) body += ALPHABET[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
  body += checkChar(spec.skill + body);
  return `${spec.skill}-${body.match(/.{1,4}/g)!.join('-')}`;
}

export function decodeSpec(input: string): SheetSpec | null {
  const clean = input.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  const skill = skillCodes.find((code) => clean.startsWith(code));
  if (!skill) return null;
  const body = clean.slice(skill.length);
  if (body.length < 6 || [...body].some((c) => !ALPHABET.includes(c))) return null;
  if (checkChar(skill + body.slice(0, -1)) !== body.slice(-1)) return null;

  const { pack, settings } = findSkill(skill);
  const bits = [...body.slice(0, -1)].map((c) => ALPHABET.indexOf(c).toString(2).padStart(5, '0')).join('');
  let at = 0;
  /** Zeros at the end are not printed, so anything past the end reads as zero. */
  const take = (width: number) => {
    at += width;
    return parseInt(bits.slice(at - width, at).padEnd(width, '0'), 2);
  };
  const flag = () => take(1) === 1;

  const level = flag() ? 'harder' : 'easier';
  const devanagariDigits = flag();
  const example = !flag();
  const contentVersion = take(6);
  const seed = take(20);
  const long = contentVersion >= LONG;
  const count = take(long ? 7 : 5);
  const chosen = flag();
  let next = 0;
  const picks = Array.from({ length: count }, (_, i) => {
    if (!long) return chosen && flag() ? take(PICK) : i;
    if (!chosen || !flag()) return next++;
    if (flag()) { next += take(4) + 1; return next++; }
    next++;
    return take(PICK);
  });
  const taught: string[] = [];
  for (const tokens of sectionTokens(pack)) {
    const bitmap = flag();
    const length = take(6);
    if (length > tokens.length) return null;
    for (let i = 0; i < length; i++) if (!bitmap || flag()) taught.push(tokens[i]);
  }
  const values: Values = {};
  const start = fillValues(skill, level, {}, contentVersion);
  /** Kept exactly as they start, order included. */
  const untouched: Values = {};
  for (const s of settings) {
    if ((s.since ?? 0) > contentVersion) continue;
    if (!flag()) { if (contentVersion >= EXACT) untouched[s.id] = start[s.id]; continue; }
    if (s.type === 'range') values[s.id] = [take(NUMBER(contentVersion)), take(NUMBER(contentVersion))];
    else if (s.type === 'one') values[s.id] = s.options[take(ONE)]?.id as Value;
    else {
      const on = Array.from({ length: MANY }, flag);
      values[s.id] = s.options.filter((_, i) => on[i]).map((o) => o.id);
    }
  }
  if (count < 1 || contentVersion < OLDEST || contentVersion > pack.contentVersion || new Set(picks).size !== count) return null;
  return { skill, level, values: { ...fillValues(skill, level, values, contentVersion), ...untouched }, picks, seed, devanagariDigits, example, contentVersion, taught };
}
