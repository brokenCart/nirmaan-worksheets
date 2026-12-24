/**
 * The guided practice run. Each step points at a real control and waits for it to be used, so people learn
 * by making a sheet. It runs on a practice sheet: main.ts puts the volunteer's own work away and brings it back.
 */
interface Step {
  /** Steps with the same part share a number, so a phone's extra taps do not make the run look longer. */
  part: number;
  /** What to point at. The first one that can be seen is used. */
  at: string;
  title: string;
  text: string | (() => string);
  /** What the volunteer does to finish the step: any of these actions, or making this true. Without either, they read it and tap Next. */
  done?: string[] | (() => boolean);
  /** Not needed when its control is not there, as when a phone has a button that a laptop has no use for. */
  optional?: boolean;
}

const wide = () => matchMedia('(min-width: 1080px)').matches;
/** The button that starts the run again. A phone has one at the top. */
const again = () => (wide() ? '“How to use this app”' : '“How to use” at the top');
const row = (n: number) => `.letters section:first-of-type .set:nth-of-type(${n})`;
const ticked = (n: number) => () => document.querySelector(`${row(n)} .all`)?.getAttribute('aria-pressed') === 'true';

const PARTS = 6;
const steps: Step[] = [
  { part: 1, at: '.now', done: ['pick'], optional: true, title: 'Tap the topic name',
    text: 'This opens the list of topics. It is a practice sheet. Your own sheet comes back at the end.' },
  { part: 1, at: '[data-act="pack"][data-v="hindi"]', done: ['pack'], title: 'Tap Hindi',
    text: 'This is a practice sheet. Your own sheet comes back at the end.' },
  { part: 2, at: '.howmany', title: 'One topic, or several',
    text: 'Turn this on to put several topics on one sheet, even Hindi and maths together. Leave it off for now.' },
  { part: 2, at: '.picker .list section, .topics .list', done: ['skill'], title: 'Choose a topic',
    text: 'Level 1 is the easiest, and topics are in the order to teach them. A child can be at Level 4 in Hindi and Level 2 in maths. Pick any one. Next time, you can also search for a topic.' },
  { part: 3, at: '.dado [data-act="letters"], .prop[data-act="letters"]', done: ['letters'], title: 'Tap Letters',
    text: 'The sheet is empty because no letters are ticked. Hindi sheets use only the letters you tick.' },
  { part: 3, at: row(1), done: ticked(1), title: 'Tap Tick all',
    text: 'This ticks the whole row. You can also tap one letter, or slide across several.' },
  { part: 3, at: row(2), done: ticked(2), title: 'Tick the next row too',
    text: 'For your own group, tick only what they have learnt. The app remembers it.' },
  { part: 3, at: '.letters [data-act="close"]', done: ['close'], optional: true, title: 'Tap Done',
    text: 'You have ticked enough letters for a sheet.' },
  { part: 4, at: '.summary[aria-expanded="false"]', done: ['options'], optional: true, title: 'Tap Settings',
    text: 'Change what is on the sheet here.' },
  { part: 4, at: '.prop[data-v="count"][aria-expanded="false"]', done: ['prop'], optional: true, title: 'Click Questions',
    text: 'Each grey button above the sheet is a setting, with what it is now. Click any of them to change it.' },
  { part: 4, at: '.options .choice[aria-label="Questions"], .pop .choice[aria-label="Questions"]', done: ['count'], title: 'Change the number of questions',
    text: 'Tap + or −. The other settings, such as pages and difficulty, are here too.' },
  { part: 4, at: '.summary[aria-expanded="true"]', done: ['options'], optional: true, title: 'Tap Done',
    text: 'The sheet now has your changes.' },
  { part: 5, at: '[data-act="reseed"]', done: ['reseed'], title: 'Tap New questions',
    text: 'You get new questions with the same settings. Use it for another day or another child.' },
  { part: 5, at: '.stage li[data-slot]', done: ['select'], title: 'Tap this question',
    text: 'You can change one and keep the rest.' },
  { part: 5, at: '.fix:not(.hint)', done: ['swap', 'remove'], title: 'Tap Swap',
    text: 'You get another question of the same type. Remove takes it off the sheet.' },
  { part: 5, at: '.zoom [data-act="close"], .fix:not(.hint) [data-act="select"]', done: ['close', 'select'], optional: true,
    title: 'That question is changed', text: () => `Tap ${openDialog() ? 'Close' : 'Done'} to go on.` },
  { part: 6, at: '.stage .match', title: 'Every sheet has a label',
    text: 'Its answer key has the same label, so you can match them up.' },
  { part: 6, at: '.print', title: 'Print when it looks right',
    text: () => `The answers print on a separate page. To keep a sheet, choose “Save as PDF” when you print. To practise again, tap ${again()}.` },
];

const SEEN = 'nirmaan-worksheets-tour';
/** Where storage is blocked, the welcome would come back every time, so it is not shown at all. */
export function firstTime(): boolean {
  try { return localStorage.getItem(SEEN) === null; } catch { return false; }
}
function markSeen() {
  try { localStorage.setItem(SEEN, '1'); } catch { /* Private browsing. */ }
}

/** The step being shown, 'welcome' before the first one, or undefined when the run is not on. */
let now: number | 'welcome' | undefined;
/** What the card last said, so the focus moves to it only when there is something new to read. */
let shown = '';

// Not a section or a div, which the dialogs these go inside have styles for.
const card = document.createElement('aside');
card.className = 'tour';
card.tabIndex = -1;
card.setAttribute('role', 'dialog');
card.setAttribute('aria-labelledby', 'tour-title');
card.setAttribute('aria-describedby', 'tour-text');
const spot = document.createElement('span');
spot.className = 'spot';

export const touring = () => now !== undefined;
export function welcome() { now = 'welcome'; }
export function begin() { markSeen(); now = 0; }
export function next() { if (typeof now === 'number') now++; }
export const finished = () => typeof now === 'number' && now >= steps.length;
export function end() {
  markSeen();
  now = undefined;
  shown = '';
  release();
  card.remove();
  spot.remove();
}

/** Tells the run that a control was used. */
export function did(act: string) {
  if (typeof now !== 'number') return;
  const { done } = steps[now];
  if (Array.isArray(done) && done.includes(act)) now++;
}

const openDialog = () => document.querySelector<HTMLElement>('dialog[open]');
/** The control a step points at, if it can be seen and used now. Behind an open dialog, nothing can. */
const find = (s: Step) => [...(openDialog() ?? document).querySelectorAll<HTMLElement>(s.at)].find((el) => el.getClientRects().length > 0);

function release() {
  document.querySelectorAll('[data-held]').forEach((el) => { el.removeAttribute('data-held'); (el as HTMLElement).inert = false; });
}
function hold(el: Element) {
  if (el === card || el === spot || (el as HTMLElement).inert) return;
  (el as HTMLElement).inert = true;
  el.setAttribute('data-held', '');
}

/** Shows the current step. Called each time the screen is drawn again, as that takes away what was here. */
export function place() {
  if (now === undefined) return;
  release();
  let target: HTMLElement | undefined;
  if (now !== 'welcome') {
    // Closing a dialog early, or turning a phone, can take a step's control away. Then go back to the step that
    // brings it, or on if it is not needed. The limit is only there so that this can never hang.
    for (let tries = steps.length * 2; tries && now < steps.length; tries--) {
      const step: Step = steps[now];
      target = find(step);
      if (target && typeof step.done === 'function' && step.done()) now++;
      else if (target) break;
      else now = Math.max(0, now + (step.optional ? 1 : -1));
    }
  }
  const step = now === 'welcome' ? undefined : steps[now];
  const html = !step
    ? `<h2 id="tour-title">Learn by making a sheet</h2>
      <p id="tour-text">Make one practice sheet, step by step. Nothing is printed or saved. To do this later, tap ${again()}.</p>
      <div class="tour-acts">${act('stop', 'Not now')}${act('start', 'Show me how', true)}</div>`
    : `<h2 id="tour-title">${step.title}</h2>
      <p id="tour-text">${typeof step.text === 'string' ? step.text : step.text()}</p>
      <div class="tour-acts"><p class="tour-part">Step ${step.part} of ${PARTS}</p>${now === steps.length - 1 ? act('next', 'Finish', true) : act('stop', 'Stop') + (step.done ? '' : act('next', 'Next', true))}</div>`;

  // Everything outside an open dialog is out of reach, so the card goes inside it. First, so that Tab goes from it to the control.
  const host = openDialog() ?? document.querySelector('#app')!;
  const fresh = html !== shown;
  const lost = card.parentElement !== host;
  if (lost) host.prepend(spot, card);
  if (fresh) { card.innerHTML = html; shown = html; }

  // Only the control being shown can be used. In a step that is only read, not even that.
  if (target && step?.done) {
    for (let el: Element = target; el !== host && el.parentElement; el = el.parentElement) {
      for (const other of el.parentElement.children) if (other !== el) hold(other);
    }
  } else for (const el of host.children) hold(el);

  if (fresh) target?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  move();
  if (fresh || (lost && !host.contains(document.activeElement))) card.focus({ preventScroll: true });
}
const act = (v: string, label: string, main = false) => `<button type="button" data-act="tour" data-v="${v}"${main ? ' class="main"' : ''}>${label}</button>`;

/** Puts the frame around the control and the card where it covers least of it. */
function move() {
  if (now === undefined || !card.isConnected) return;
  const target = now === 'welcome' ? undefined : find(steps[now]);
  const W = document.documentElement.clientWidth;
  const H = innerHeight;
  const w = card.offsetWidth;
  const h = card.offsetHeight;
  const put = (x: number, y: number) => { card.style.left = `${x}px`; card.style.top = `${y}px`; };
  spot.classList.toggle('none', !target);
  if (!target) { put((W - w) / 2, Math.max(12, (H - h) / 2)); return; }

  const r = target.getBoundingClientRect();
  const PAD = 5;
  const [left, top] = [Math.max(4, r.left - PAD), Math.max(4, r.top - PAD)];
  const [right, bottom] = [Math.min(W - 4, r.right + PAD), Math.min(H - 4, r.bottom + PAD)];
  Object.assign(spot.style, { left: `${left}px`, top: `${top}px`, width: `${Math.max(0, right - left)}px`, height: `${Math.max(0, bottom - top)}px` });

  const GAP = 14;
  const keepX = (x: number) => Math.min(Math.max(12, x), W - w - 12);
  const keepY = (y: number) => Math.min(Math.max(12, y), H - h - 12);
  const places = [[left, bottom + GAP], [left, top - GAP - h], [left - GAP - w, top], [right + GAP, top]].map(([x, y]) => [keepX(x), keepY(y)]);
  const covered = ([x, y]: number[]) => Math.max(0, Math.min(x + w, right) - Math.max(x, left)) * Math.max(0, Math.min(y + h, bottom) - Math.max(y, top));
  const best = places.reduce((a, b) => (covered(b) < covered(a) ? b : a));
  put(best[0], best[1]);
}
addEventListener('resize', () => place());
document.addEventListener('scroll', move, true);
