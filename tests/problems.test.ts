import { expect, test } from 'vitest';
import data from '../src/packs/maths/calendar.json';
import list from '../src/packs/maths/problems.json';
import { called, everySheet, itemsOf, make, SCHOOL_ASKS, text } from './helpers.ts';

// Every check reads the printed page, without the generator's own functions.
function* printed(code: string) {
  for (const s of everySheet(code, 60)) if (!s.stream.blocked) for (const x of itemsOf(s)) yield { ...x, s, values: s.spec.values as Record<string, any>, asked: x.view.question(x.item, s.fmt), done: x.view.solved(x.item, s.fmt), key: text(x.view.answer(x.item, s.fmt)) };
}
const seen = (kinds: Set<string>, ...all: string[]) => expect([...kinds].sort()).toEqual(all.sort());
const numbersIn = (html: string) => (text(html).match(/\d+/g) ?? []).map(Number);

/** "3:15" in minutes, "2 घंटे 25 मिनट" in minutes, "4 1/2", "2.5" or "1/2". */
function worth(s: string): number {
  const t = s.trim();
  if (/^\d+:\d+$/.test(t)) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
  if (/घंट|मिनट/.test(t)) return Number(t.match(/(\d+) घंट/)?.[1] ?? 0) * 60 + Number(t.match(/(\d+) मिनट/)?.[1] ?? 0);
  const [, whole = '0', top = '0', parts = '1'] = t.match(/^(?:([\d.]+)(?: |$))?(?:(\d+)\/(\d+))?$/)!;
  return Number(whole) + Number(top) / Number(parts);
}
function work(side: string): number {
  const bits = side.split(/ ([+−×÷]) /);
  return bits.slice(1).reduce((r, b, i) => (i % 2 ? r : b === '+' ? r + worth(bits[i + 2]) : b === '−' ? r - worth(bits[i + 2]) : b === '×' ? r * worth(bits[i + 2]) : r / worth(bits[i + 2])), worth(bits[0]));
}

test('every word problem is worked out rightly, from the numbers in it', () => {
  const told = new Set<string>();
  for (const code of ['M56', 'M60', 'M61', 'M62']) for (const { kind, asked, done, key, item, s, values } of printed(code)) {
    if (kind !== 'problem') continue;
    const say = `${called(s)} ${text(asked)} | ${key}`;
    const p = list.find((x) => item.key.startsWith(`${x.id}:`))!;
    told.add(p.id);
    if (code !== 'M61') expect(values.asks, say).toContain(p.ask);
    expect(text(asked), say).not.toMatch(/[{}|?]./);
    const steps = (item.work as string[]);
    const answer = item.answer as string;
    const results: number[] = [];
    const given = (text(asked).match(/\d+:\d+|\d+\/\d+|\d+(\.\d+)?/g) ?? []);
    for (const step of steps) {
      const [left, ...right] = step.split(' = ');
      const r = work(left);
      for (const way of right) expect(Math.abs(work(way) - r) % 720, `${say} ${step}`).toBeCloseTo(0, 6);
      // Each number comes from the story, from a step before, or from what every child knows: 1 kg is 1000 g.
      for (const n of left.match(/\d+:\d+|\d+\/\d+|\d+(\.\d+)?/g)!) expect((given as string[]).includes(n) || results.some((x) => Math.abs(x - worth(n)) < 1e-9) || given.some((g) => g.split('/').includes(n)) || ['1', '100', '1000'].includes(n), `${say} ${step}`).toBe(true);
      results.push(work(right[right.length - 1]));
    }
    const last = results[results.length - 1];
    if (p.how === 'unitSum') {
      const [a, b, c, d] = numbersIn(asked).filter((n) => n > 0);
      const [big, small] = numbersIn(answer);
      expect(big * (p.times ?? 1) + small, say).toBe((a + c) * p.times! + b + d);
      expect(small, say).toBeLessThan(p.times!);
    } else expect(worth(p.how === 'timeLong' ? answer : answer.replace(/[^\d:./ ]/g, '')), say).toBeCloseTo(last, 6);
    expect(text(done), say).toContain(answer);
    expect(key.startsWith(answer), say).toBe(true);
  }
  // The rest are for class 6 and up, and are checked in school.test.ts.
  expect([...told].sort()).toEqual(list.filter((x) => !SCHOOL_ASKS.includes(x.ask)).map((x) => x.id).sort());
});

test('word problems: profit is a profit, a loss is a loss, and more workers take less time', () => {
  for (const { kind, asked, key, item, s } of printed('M62')) {
    const say = `${called(s)} ${text(asked)} | ${key}`;
    if (kind === 'trade') {
      const [cost, sold] = numbersIn(asked);
      expect(key, say).toBe(`${sold > cost ? 'लाभ' : 'हानि'} ₹${Math.abs(sold - cost)} ${sold > cost ? 'profit' : 'loss'}`);
      expect([...s.spec.values.kinds as string[]], say).toContain('trade');
    } else if (item.key.startsWith('trade-find') || item.key.startsWith('trade-fruit')) {
      const [cost, sold] = numbersIn(asked).filter((n) => n > 1);
      expect(key.startsWith(sold > cost ? 'लाभ' : 'हानि'), say).toBe(true);
    } else if (item.key.startsWith('trade-percent-gain') || item.key.startsWith('trade-percent-loss')) {
      const [cost, sold] = numbersIn(asked);
      expect(sold > cost, say).toBe(key.includes('% लाभ'));
    }
  }
  for (const { kind, asked, key, item } of printed('M60')) if (kind === 'problem' && item.key.startsWith('rate-')) {
    const [n, t, m] = numbersIn(asked);
    const r = Number(key.match(/^\d+/)![0]);
    expect(r, text(asked)).toBe(/workers|fodder|taps/.test(item.key) ? (n * t) / m : (t / n) * m);
  }
});

test('a table of prices goes up evenly', () => {
  let tables = 0;
  for (const { kind, asked, done, s } of printed('M60')) {
    if (kind !== 'rateTable') continue;
    tables++;
    const rows = (html: string) => [...html.matchAll(/<tr>(.*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<td>(\d*)</g)].map((m) => m[1]));
    const [counts, prices] = rows(done).map((r) => r.map(Number));
    expect(new Set(prices.map((p, i) => p / counts[i])).size, called(s)).toBe(1);
    expect([counts[0], new Set(counts).size]).toEqual([1, 5]);
    expect(rows(asked)[1].filter(Boolean).length).toBe(1);
    // The price of one is what has to be found.
    expect(rows(asked)[1][0]).toBe('');
  }
  expect(tables).toBeGreaterThan(20);
});

test('ratios', () => {
  const kinds = new Set<string>();
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  for (const { kind, asked, done, key, s, values } of printed('M59')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    if (kind === 'ratioName') {
      const drawn = [...asked.matchAll(/class="few">(.*?)<\/span>/g)].map((m) => m[1].split('<svg').length - 1);
      for (const way of key.split(' or ')) { const [a, b] = numbersIn(way); expect(a * drawn[1], say).toBe(b * drawn[0]); }
      expect(numbersIn(done), say).toEqual(drawn);
      continue;
    }
    if (kind === 'ratioShare') {
      const [all, a, b] = numbersIn(asked);
      const [p, q] = numbersIn(key);
      expect([p + q, p * b], say).toEqual([all, q * a]);
      expect(numbersIn(done), say).toEqual([all, a, b, p, q]);
      continue;
    }
    const [a, b, c, d] = numbersIn(done);
    expect(a * d, say).toBe(b * c);
    if (kind === 'ratioSimple') expect(gcd(c, d), say).toBe(1);
    else expect(numbersIn(asked).length, say).toBe(3);
    const [x, y] = kind === 'ratioSimple' ? [c, d] : [a, b];
    expect([x, y].every((n) => n >= values.num[0] && n <= values.num[1]), say).toBe(true);
  }
  seen(kinds, 'ratioName', 'ratioSimple', 'ratioEqual', 'ratioShare');
});

test('averages', () => {
  const kinds = new Set<string>();
  for (const { kind, asked, done, key, s, values } of printed('M61')) {
    kinds.add(kind);
    if (kind === 'problem') continue;
    const say = `${called(s)} ${key}`;
    const all = numbersIn(done);
    const [nums, mean] = [all.slice(0, -1), all[all.length - 1]];
    expect(nums.reduce((a, b) => a + b) / nums.length, say).toBe(mean);
    expect(nums.length >= values.many[0] && nums.length <= values.many[1], say).toBe(true);
    expect(nums.every((n) => n >= values.num[0] && n <= values.num[1]), say).toBe(true);
    const left = numbersIn(asked);
    expect(left.length, say).toBe(all.length - 1);
    if (kind === 'meanOf') expect(numbersIn(key)[0], say).toBe(mean);
    else expect(left.reduce((a, b) => a + b) - mean + numbersIn(key)[0], say).toBe(mean * nums.length);
  }
  seen(kinds, 'meanOf', 'meanGap', 'problem');
});

test('the calendar: every answer can be read off it, and dates in the next month are right', () => {
  const asks = new Set<string>();
  const kinds = new Set<string>();
  const TIMES: Record<string, number> = { 'सप्ताह दिन': 7, 'साल महीने': 12, 'दिन घंटे': 24, 'घंटे मिनट': 60, 'मिनट सेकंड': 60 };
  for (const s of everySheet('M57', 60)) {
    if (s.stream.blocked) continue;
    const html = s.stream.intro?.html(s.fmt);
    const day: Record<number, string> = {};
    if (html) {
      const cells = [...html.matchAll(/<td>(\d*)</g)].map((m) => Number(m[1]));
      cells.forEach((d, i) => { if (d) day[d] = data.days[i % 7]; });
      const long = Math.max(...cells);
      expect(Object.keys(day).length).toBe(long);
      // The same month in any year. 2025 is as good as another.
      expect(long).toBe(new Date(2025, data.months.indexOf(text(html).split(' ')[0]) + 1, 0).getDate());
      expect([...html.matchAll(/<th>([^<]+)</g)].every((m, i) => data.days[i].startsWith(m[1]))).toBe(true);
    }
    for (const { item, view, kind } of itemsOf(s)) {
      kinds.add(kind);
      const asked = text(view.question(item, s.fmt));
      const key = text(view.answer(item, s.fmt));
      const say = `${called(s)} ${asked} | ${key}`;
      const nums = numbersIn(asked);
      if (kind === 'spans') {
        const [a, u, b, v] = text(view.solved(item, s.fmt)).replace(' =', '').split(' ');
        if (TIMES[`${u} ${v}`] && Number(b) > Number(a)) expect(Number(a) * TIMES[`${u} ${v}`], say).toBe(Number(b)); else expect(Number(b) * TIMES[`${v} ${u}`], say).toBe(Number(a));
        continue;
      }
      if (kind === 'dateLater') {
        const from = new Date(2025, data.months.indexOf(asked.split(' ')[1]), nums[0] + nums[1]);
        expect(key, say).toBe(`${from.getDate()} ${data.months[from.getMonth()]}`);
        const start = data.months.indexOf(asked.split(' ')[1]);
        expect(from.getMonth() === start, say).toBe(s.spec.values.later === 'same');
        continue;
      }
      const ask = data.asks.find((a) => new RegExp(`^${a.text.replace('?', '\\?').replace(/\{(d|e|n)\}/g, '\\d+').replace('{day}', '\\S+')}$`).test(asked))!;
      asks.add(ask.id);
      const those = Object.entries(day).filter(([, name]) => asked.includes(name)).map(([d]) => Number(d));
      const want = { dayOf: day[nums[0]], count: those.length, first: Math.min(...those), last: Math.max(...those), after: nums[0] + nums[1], before: nums[0] - nums[1], gap: nums[1] - nums[0] }[ask.id];
      expect(key, say).toBe(String(want));
      if (['after', 'before'].includes(ask.id)) expect(day[Number(key)], say).toBeTruthy();
    }
  }
  seen(kinds, 'calendar', 'dateLater', 'spans');
  expect([...asks].sort()).toEqual(data.asks.map((a) => a.id).sort());
});

test('a calendar is printed only with questions about it', () => {
  expect(make('M57').stream.intro).toBeTruthy();
  expect(make('M57', { values: { kinds: ['spans'] } }).stream.intro).toBeUndefined();
});
