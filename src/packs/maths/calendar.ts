// Reading a calendar, dates in the next month, and changing weeks into days.
import { esc, box } from '../../sheet/parts.ts';
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Fmt, Item, KindView, Stream } from '../../core/types.ts';
import data from './calendar.json';
import { range } from './facts.ts';
import { base, rounds } from './numbers.ts';
import { op, size, view } from './views.ts';

export interface DateItem extends Item { text: string; answer: number | string }
/** "n" of the big unit is n × times of the small one, and "down" asks for the small one. */
export interface SpanItem extends Item { n: number; times: number; big: string; small: string; down: boolean }

const { days, daysShort, months } = data;
const LONG = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** February is left out, as its length depends on the year. */
const SURE = range(0, 11).filter((m) => m !== 1);
const SPANS: Record<string, [string, string, number]> = { week: ['सप्ताह', 'दिन', 7], year: ['साल', 'महीने', 12], day: ['दिन', 'घंटे', 24], hour: ['घंटे', 'मिनट', 60], minute: ['मिनट', 'सेकंड', 60] };

export function calendar(ctx: Ctx): Stream {
  const rng = ctx.rng('calendar');
  const month = rng.one(SURE);
  const [long, from] = [LONG[month], rng.int(0, 6)];
  const dayOf = (d: number) => (from + d - 1) % 7;
  const datesOf = (day: number) => range(1, long).filter((d) => dayOf(d) === day);
  const ask = rounds(rng, data.asks);
  const start = rounds(rng, SURE.filter((m) => m !== 0));
  const span = rounds(rng, ctx.many('spans'));
  const [lo, hi] = ctx.range('num');
  const later = ctx.one('later') === 'next';

  const make: Record<string, () => Item | undefined> = {
    calendar() {
      const { id, text, reviewed } = ask();
      const [day, d, n] = [rng.int(0, 6), rng.int(1, long), rng.int(3, 15)];
      const e = d + n;
      if ((id === 'after' || id === 'gap') && e > long) return make.calendar();
      if (id === 'before' && d <= n) return make.calendar();
      const answer = { dayOf: days[dayOf(d)], count: datesOf(day).length, first: datesOf(day)[0], last: datesOf(day)[datesOf(day).length - 1], after: e, before: d - n, gap: n }[id]!;
      const said = text.replace('{day}', days[day]).replace('{d}', String(d)).replace('{n}', String(n)).replace('{e}', String(e));
      return { ...base('calendar', said), text: said, answer, reviewed: reviewed && data.reviewed } as DateItem;
    },
    dateLater() {
      const m = start();
      const d = later ? rng.int(LONG[m] - 12, LONG[m] - 1) : rng.int(1, 12);
      const n = later ? LONG[m] - d + rng.int(1, 12) : rng.int(5, 15);
      const [end, then] = later ? [d + n - LONG[m], (m + 1) % 12] : [d + n, m];
      const text = `${d} ${months[m]} के ${n} दिन बाद कौन-सी तारीख होगी?`;
      return { ...base('dateLater', text), text, answer: `${end} ${months[then]}`, reviewed: data.reviewed } as DateItem;
    },
    spans() {
      const [big, small, times] = SPANS[span()];
      const n = rng.int(lo, hi);
      return { ...base('spans', `${big}${n}`), n, times, big, small, down: rng.next() < 0.6, reviewed: data.reviewed } as SpanItem;
    },
  };
  const weeks = Math.ceil((from + long) / 7);
  const intro = {
    everyPage: true,
    height: 28 + weeks * 9,
    html: (f: Fmt) => `<section class="monthbox"><h2>${esc(months[month])}</h2><table><tr>${daysShort.map((d) => `<th>${d}</th>`).join('')}</tr>${
      range(0, weeks - 1).map((w) => `<tr>${range(0, 6).map((k) => { const d = w * 7 + k - from + 1; return `<td>${d > 0 && d <= long ? f.n(d) : ''}</td>`; }).join('')}</tr>`).join('')}</table></section>`,
  };
  const stream = lineUp(ctx, (kind) => make[kind]());
  return ctx.kinds.includes('calendar') ? { ...stream, intro } : stream;
}

const digits = (text: string | number, f: Fmt) => String(text).replace(/\d+/g, f.n);
const asked = view<DateItem>((i, f, s) => `<div class="askgraph"><p>${digits(i.text, f)}</p><span class="writehere">${s ? digits(i.answer, f) : ''}</span></div>`, (i, f) => digits(i.answer, f));
export const calendarViews: Record<string, KindView> = {
  calendar: asked,
  dateLater: asked,
  spans: view<SpanItem>((i, f, s) => {
    const all = i.n * i.times;
    const [a, b] = i.down ? [i.n, all] : [all, i.n];
    const [u, v] = i.down ? [i.big, i.small] : [i.small, i.big];
    return `<div class="sum inunits"><b>${f.n(a)}</b><small>${u}</small>${op('=')}${box(s ? f.n(b) : '', size(b) || 'wide')}<small>${v}</small></div>`;
  }, (i, f) => { const [a, b] = [`${f.n(i.n)} ${i.big}`, `${f.n(i.n * i.times)} ${i.small}`]; return i.down ? `${a} = ${b}` : `${b} = ${a}`; }),
};
