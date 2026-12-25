/**
 * "How to use". Each step points at a real control on a practice sheet, says what it is for, and lets it be tried.
 * Nothing has to be tapped: Next always goes on. main.ts puts the volunteer's own work away, sets the screen up
 * for each step, and brings their work back.
 */
export type StepId = 'topic' | 'letters' | 'settings' | 'question' | 'new' | 'print' | 'several' | 'share' | 'label';
interface Step {
  /** What to point at. The first one that can be seen is used. */
  at: string;
  /** What it is called in the list of things to see. */
  name: string;
  title: string;
  text: () => string;
  /** Pointed at, but not to be used here. */
  look?: boolean;
}

export const wide = () => matchMedia('(min-width: 1080px)').matches;
const tap = () => (wide() ? 'Click' : 'Tap');

const steps: Record<StepId, Step> = {
  topic: { at: '.dado [data-act="pick"], .topics .list', name: 'Choose a topic', title: 'Choose a topic',
    text: () => (wide() ? 'Click any topic to see its sheet. Under each heading, the easiest comes first.' : 'Tap Topic and pick any one. Under each heading, the easiest comes first.') },
  letters: { at: '.dado [data-act="letters"], .prop[data-act="letters"]', name: 'Tick the letters you have taught', title: 'Hindi: tick your letters',
    text: () => `Hindi sheets use only the letters you have taught. ${tap()} here to tick them. The app remembers.` },
  settings: { at: '.options .choice[aria-label="Questions"], .pop .choice[aria-label="Questions"]', name: 'Change the number of questions', title: 'Change the sheet',
    text: () => (wide() ? 'Click + and watch the sheet. Every grey button in this row is a setting.' : 'Tap + and watch the sheet. Pages, difficulty and the rest are here too, in Settings.') },
  question: { at: '.fix:not(.hint)', name: 'Change one question', title: 'Change one question',
    text: () => `${tap()} any question on the sheet and these buttons appear. Try Swap: only that question changes.` },
  new: { at: '.wallbar [data-act="reseed"]', name: 'Get new questions', title: 'Get new questions',
    text: () => 'This changes every question and keeps your settings. Use it for another day or another child.' },
  print: { at: '.print', name: 'Print, or save as a PDF', title: 'Print', look: true,
    text: () => `Answers print on their own page. To keep a copy, choose “Save as PDF”. To see this again, ${tap().toLowerCase()} “${wide() ? 'How to use this app' : 'Help'}”.` },
  several: { at: '.howmany', name: 'Put several topics on one sheet', title: 'Several topics on one sheet',
    text: () => 'Turn this on, then tick the topics you want. Hindi and maths can share a sheet.' },
  share: { at: '.help [data-act="share"], .mast > .share-out', name: 'Send a sheet to someone', title: 'Send a sheet', look: true,
    text: () => 'This makes a link. Whoever opens it sees this sheet, and can change their own copy and print it.' },
  label: { at: '.stage .match', name: 'Match a sheet to its answers', title: 'Match a sheet to its answers', look: true,
    text: () => 'Every sheet has a small label at the bottom. Its answer page has the same one.' },
};
/** The whole run, in the order a sheet is made. */
const ALL: StepId[] = ['topic', 'letters', 'settings', 'question', 'new', 'print'];
export const LENGTH = ALL.length;
/** What can be looked up one at a time. */
export const things = (Object.keys(steps) as StepId[]).map((id) => ({ id, name: steps[id].name }));

const SEEN = 'nirmaan-worksheets-tour';
/** Where storage is blocked, the offer would come back every time, so it is not made at all. */
export function firstTime(): boolean {
  try { return localStorage.getItem(SEEN) === null; } catch { return false; }
}
export function markSeen() {
  try { localStorage.setItem(SEEN, '1'); } catch { /* Private browsing. */ }
}

/** The steps being shown, and the place in them. Empty when nothing is. */
let run: StepId[] = [];
let now = 0;
/** Set once the screen has been set up for the step. */
let posed = false;
/** Set while a dialog that the step's control opened covers the page. */
let away = false;
/** What the card last said, so the focus moves to it only when there is something new to read. */
let shown = '';
let wasWide = false;
/** Sets the screen up for a step, and draws it. */
let pose: (id: StepId) => void = () => {};

// Not a section or a div, which the dialogs these go inside have styles for.
const card = document.createElement('aside');
card.className = 'tour';
card.tabIndex = -1;
card.setAttribute('role', 'dialog');
card.setAttribute('aria-labelledby', 'tour-title');
card.setAttribute('aria-describedby', 'tour-text');
const veil = document.createElement('span');
veil.className = 'veil';
const spot = document.createElement('span');
spot.className = 'spot';

export const touring = () => run.length > 0;
/** Shows one step, or all of them. */
export function begin(setUp: typeof pose, only?: StepId) {
  markSeen();
  pose = setUp;
  run = only ? [only] : ALL;
  wasWide = wide();
  go(0);
}
function go(to: number) { now = to; posed = away = false; }
export const next = () => go(now + 1);
export const back = () => go(Math.max(0, now - 1));
export const finished = () => now >= run.length;
export function end() {
  run = [];
  shown = '';
  release();
  for (const el of [card, veil, spot]) el.remove();
}

const openDialog = () => document.querySelector<HTMLElement>('dialog[open]');
/** The control a step points at, if it can be seen now. Behind an open dialog, nothing can. */
const find = () => [...(openDialog() ?? document).querySelectorAll<HTMLElement>(steps[run[now]].at)].find((el) => el.getClientRects().length > 0);

function release() {
  document.querySelectorAll('[data-held]').forEach((el) => { el.removeAttribute('data-held'); (el as HTMLElement).inert = false; });
}
function hold(el: Element) {
  if (el === card || el === veil || el === spot || (el as HTMLElement).inert) return;
  (el as HTMLElement).inert = true;
  el.setAttribute('data-held', '');
}

/** Shows the current step. Called each time the screen is drawn again, as that takes away what was here. */
export function place() {
  if (!touring() || finished()) return;
  // This draws the screen again, which comes back here.
  if (!posed) { posed = true; pose(run[now]); return; }
  release();
  let target = find();
  const last = now === run.length - 1;
  if (!target && openDialog()) {
    // They are looking at what the control opens. Stay out of the way until they close it.
    away = true;
    for (const el of [card, veil, spot]) el.remove();
    return;
  }
  // Back from there, or done with the control, as when Done puts it away.
  if ((away || !target) && !last) { next(); place(); return; }
  if (away) { away = false; target = find(); }

  const step = steps[run[now]];
  const html = `<header><p>${run.length > 1 ? `${now + 1} of ${run.length}` : 'How to use'}</p>${act('stop', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>', 'class="icon" aria-label="Stop, and go back to my sheet"')}</header>
    <h2 id="tour-title">${step.title}</h2>
    <p id="tour-text">${step.text()}</p>
    <div class="tour-acts"><small>${now ? '' : 'This is a practice sheet. Yours is safe.'}</small>${now ? act('back', 'Back') : ''}${last ? act('stop', run.length > 1 ? 'Finish' : 'Got it', 'class="main"') : act('next', 'Next', 'class="main"')}</div>`;

  // Everything outside an open dialog is out of reach, so the card goes inside it. First, so that Tab goes from it to the control.
  const host = openDialog() ?? document.querySelector('#app')!;
  const fresh = html !== shown;
  const lost = card.parentElement !== host;
  if (lost) host.prepend(veil, spot, card);
  if (fresh) { card.innerHTML = html; shown = html; }

  // Only the control being shown can be used, so a stray tap never loses the place.
  if (target && !step.look) {
    for (let el: Element = target; el !== host && el.parentElement; el = el.parentElement) {
      for (const other of el.parentElement.children) if (other !== el) hold(other);
    }
  } else for (const el of host.children) hold(el);

  if (fresh) target?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  move();
  if (fresh || (lost && !host.contains(document.activeElement))) card.focus({ preventScroll: true });
}
const act = (v: string, label: string, extra = '') => `<button type="button" data-act="tour" data-v="${v}" ${extra}>${label}</button>`;

interface Box { left: number; top: number; right: number; bottom: number }
const shared = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** Lights up the control and the sheet, and puts the card where it covers least of them. */
function move() {
  if (!touring() || finished() || !card.isConnected) return;
  const W = document.documentElement.clientWidth;
  const H = innerHeight;
  const inside = (r: Box, pad: number): Box => ({ left: Math.max(4, r.left - pad), top: Math.max(4, r.top - pad), right: Math.min(W - 4, r.right + pad), bottom: Math.min(H - 4, r.bottom + pad) });
  const target = find();
  const lit = target && inside(target.getBoundingClientRect(), 4);
  // What a control does shows on the sheet, so that is never dimmed.
  let sheet: Box | undefined;
  if (!openDialog()) {
    const paper = document.querySelector('.stage .paper')?.getBoundingClientRect();
    const stage = document.querySelector('.stage')!.getBoundingClientRect();
    if (paper) sheet = { left: Math.max(paper.left, stage.left), top: Math.max(paper.top, stage.top), right: Math.min(paper.right, stage.right), bottom: Math.min(paper.bottom, stage.bottom) };
  }

  // Joined shapes, not one with holes cut in it, so where the two overlap stays lit.
  const holes = [lit, sheet].filter((b): b is Box => Boolean(b) && b!.right > b!.left && b!.bottom > b!.top);
  const cuts = holes.map((b) => `<rect x="${b.left}" y="${b.top}" width="${b.right - b.left}" height="${b.bottom - b.top}" rx="${b === lit ? 9 : 2}"/>`).join('');
  const mask = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><mask id="m"><rect width="100%" height="100%" fill="white"/>${cuts}</mask><rect width="100%" height="100%" mask="url(#m)"/></svg>`;
  veil.style.maskImage = `url('data:image/svg+xml,${encodeURIComponent(mask)}')`;
  spot.hidden = !lit;
  if (lit) Object.assign(spot.style, { left: `${lit.left}px`, top: `${lit.top}px`, width: `${lit.right - lit.left}px`, height: `${lit.bottom - lit.top}px` });

  const w = card.offsetWidth;
  const h = card.offsetHeight;
  const GAP = 12;
  const at = (x: number, y: number): Box => {
    const left = Math.min(Math.max(12, x), W - w - 12);
    const top = Math.min(Math.max(12, y), H - h - 12);
    return { left, top, right: left + w, bottom: top + h };
  };
  // The first of these wins when two are as good. On a laptop the page beside the list of topics is free.
  const beside = lit ? [at(lit.right + GAP, lit.top), at(lit.left - GAP - w, lit.top)] : [];
  const stacked = lit ? [at(lit.left, lit.bottom + GAP), at(lit.left, lit.top - GAP - h)] : [];
  const spots = [...(wide() ? [...beside, ...stacked] : [...stacked, ...beside]), at((W - w) / 2, H)];
  // The question being changed matters more than the rest of the sheet.
  const chosen = document.querySelector('.stage li[aria-pressed="true"]')?.getBoundingClientRect();
  const cost = (b: Box) => (lit ? shared(b, lit) * 100 : 0) + (chosen ? shared(b, chosen) * 10 : 0) + (sheet ? shared(b, sheet) : 0);
  const best = spots.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  card.style.left = `${best.left}px`;
  card.style.top = `${best.top}px`;
}
addEventListener('resize', () => {
  if (!touring()) return;
  // Turned, or made wider, the same control can be somewhere else. A phone's keyboard also resizes the page, and changes nothing.
  if (wide() !== wasWide) { wasWide = wide(); posed = false; }
  place();
});
document.addEventListener('scroll', move, true);
// A dialog slides in, so its controls are not in their place until it stops.
document.addEventListener('animationend', move);
