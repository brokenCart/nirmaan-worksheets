// How factors and multiples look on paper.
import type { Fmt, KindView } from '../../core/types.ts';
import { box, ring } from '../../sheet/parts.ts';
import type { FactorItem, SharedItem } from './factors.ts';
import { size, view } from './views.ts';

const list = (nums: number[], f: Fmt) => nums.map((n) => f.n(n)).join(', ');
const pick = view<FactorItem>((i, f, s) => `<div class="findall">${i.n ? `<b>${f.n(i.n)}</b>` : ''}<span>${i.among.map((n) => ring(f.n(n), s && i.found.includes(n))).join('')}</span></div>`,
  (i, f) => `${i.n ? `${f.n(i.n)}: ` : ''}${list(i.found, f)}`);
const both = (what: string) => view<SharedItem>((i, f, s) => `<div class="sum pairof sharing"><b>${list(i.nums, f)}</b>${box(s ? f.n(i.r) : '', 'wide')}</div>`, (i, f) => `<b>${f.n(i.r)}</b> <small>${what} of ${list(i.nums, f)}</small>`);

export const factorViews: Record<string, KindView> = {
  multiplesOf: view<FactorItem>((i, f, s) => `<div class="findall"><b>${f.n(i.n)}</b><span>${i.found.map((n) => box(s ? f.n(n) : '', size(n) || 'wide')).join('')}</span></div>`, (i, f) => `${f.n(i.n)}: ${list(i.found, f)}`),
  factorsOf: view<FactorItem>((i, f, s) => `<div class="findall"><b>${f.n(i.n)}</b><span class="writehere">${s ? list(i.found, f) : ''}</span></div>`, (i, f) => `${f.n(i.n)}: ${list(i.found, f)}`),
  multiplePick: pick,
  primePick: pick,
  hcf: both('HCF'),
  lcm: both('LCM'),
};
