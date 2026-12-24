import './app.css';
import '../sheet/sheet.css';
import { alike, generateSheet, makePaper, MAX_QUESTIONS, mostPages, sharePages, withChosen, withCount, withOneMore, without, withPages, withSwap, type Paper, type Sheet } from '../core/generate.ts';
import { change, findSkill, packs, sameValue, widest } from '../core/packs.ts';
import type { Notice, Setting, SubjectPack, Token, Value } from '../core/types.ts';
import { esc } from '../sheet/parts.ts';
import { inOrder, keyPages, sheetPages } from '../sheet/render.ts';
import { addTopic, freshState, loadState, newSeed, presetOf, remember, removeTopic, saveState, setTaught, settle, setupFor, sharedStart, skillsFor, specsFor, startFrom, startMix, taughtFor, ticksOf, unsettle, type State, type Topic } from './state.ts';
import * as tour from './tour.ts';

const state = loadState();
let showKey = false;
let optionsOpen = false;
/** The setting that is open on a laptop, where each is a line of text above the sheet. */
let openProp = '';
/** The topic the settings are for, on a sheet with several. */
let focus = '';
/** On a phone, set while the settings of that topic are open in the list of topics. */
let unfolded = false;
/** The topic to bring into view on the sheet, at its last question or, lit up for a moment, wherever it is. */
let reveal: { code: string; last?: boolean } | undefined;
/** The subject whose topics are listed while several are being chosen, as looking around must not change the sheet. */
let shelf: SubjectPack | undefined;
/** The question being changed, by its place in its topic. */
let selected: number | undefined;
/** Set while every question is taken off in the chooser. A sheet cannot be empty, so it stays as it was until one is chosen. */
let emptied = false;
/** Set when the next page shown is a different one, so it opens at the top. */
let toTop = true;
/** Set when a number that was typed is outside what a setting allows. */
let tooFar: { id: string; text: string } | undefined;
/** The volunteer's own work, put away while they practise. It stays saved, so closing the app cannot lose it. */
let putAway: State | undefined;

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector<T>(q)!;
const PAGE_W = 210 * 96 / 25.4;
const PAGE_H = 297 * 96 / 25.4;

$('#app').innerHTML = `
  <nav class="topics" aria-label="Choose a topic"><div class="ways"></div><div class="list"></div><div class="foot"></div></nav>
  <main class="wall">
    <div class="mast"></div>
    <div class="props"></div>
    <div class="wallbar"></div>
    <div class="notices" role="status"></div>
    <div class="stage"></div>
  </main>
  <section class="dado" aria-label="Sheet settings"></section>
  <dialog class="picker" aria-label="All topics"><div class="ways"></div><div class="list"></div><div class="foot"></div></dialog>
  <dialog class="letters" aria-label="Letters taught"></dialog>
  <dialog class="chooser" aria-label="Choose questions"></dialog>
  <dialog class="zoom" aria-label="Sheet, full size"></dialog>`;

const button = (act: string, value: string | number, label: string, on?: boolean, extra = '') =>
  `<button type="button" data-act="${act}" data-v="${value}"${on === undefined ? '' : ` aria-pressed="${on}"`} ${extra}>${label}</button>`;
const choice = (label: string, buttons: string, hint = '') =>
  `<div class="choice" role="group" aria-label="${label}"><span>${label}${hint && `<small>${hint}</small>`}</span><div>${buttons}</div></div>`;
/** A setting that is on or off. All of it can be tapped. */
const toggle = (act: string, label: string, hint: string, on: boolean) =>
  `<button type="button" class="toggle" role="switch" data-act="${act}" data-v="" aria-checked="${on}"><span>${label}${hint && `<small>${hint}</small>`}</span><i></i></button>`;
/** "Level 3, Matras" */
const levelName = (pack: SubjectPack, rung: number) => `Level ${rung}, ${pack.levels[rung - 1]}`;
/** The levels that share their ticks with this one, e.g. "Levels 1 to 3". */
function sharing(pack: SubjectPack, rung: number) {
  const { rungs } = ticksOf(pack, rung);
  return rungs.length > 1 ? `Levels ${rungs[0]} to ${rungs[rungs.length - 1]}` : `Level ${rung}`;
}
const line = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const icon = {
  down: line('M5 9l7 7 7-7'),
  print: line('M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7z'),
  close: line('M5 5l14 14M19 5L5 19'),
  less: line('M6 12h12'),
  more: line('M6 12h12M12 6v12'),
  enlarge: line('M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7'),
  again: line('M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5'),
};
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Everything on the screen, topic by topic, and the one topic the settings are for. */
let sheets: Sheet[];
let sheet: Sheet;
let paper: Paper;

const isMixed = () => Boolean(state.mixed && state.mix);
const chosen = () => (isMixed() ? state.mix!.topics.map((t) => t.skill) : [state.skill]);
const current = () => findSkill(chosen().includes(focus) ? focus : chosen()[0]);
/** The topic being changed, on a sheet that can have several. */
const topic = (): Topic | undefined => (isMixed() ? state.mix?.topics.find((t) => t.skill === current().skill.code) : undefined);
const listed = () => (isMixed() && shelf) || current().pack;
function turnTo(code: string) {
  if (code !== current().skill.code) selected = undefined;
  focus = code;
  sheet = sheets.find((s) => s.skill.code === code) ?? sheet;
}
/** Does something to one topic without turning the settings to it. */
function inTopic(code: string, run: () => void) {
  const was = current().skill.code;
  turnTo(code || was);
  run();
  if (sheets.length > 1) reveal = { code: code || was, last: true };
  focus = was;
}

function render() {
  const active = document.activeElement as HTMLElement | null;
  const refocus = active && ['act', 'num', 'set', 'pick'].filter((k) => active.dataset[k]).map((k) => `[data-${k}="${active.dataset[k]!.replace('unset', 'set')}"]${k === 'set' || k === 'pick' ? '' : `[data-v="${active.dataset.v}"]`}`)[0];

  sheets = specsFor(state).map(generateSheet);
  sheet = sheets.find((s) => s.skill === current().skill)!;
  paper = makePaper(sheets);
  const ready = paper.topics.length > 0;
  if (!state.withKey) showKey = false;
  if (selected !== undefined && selected >= sheet.spec.picks.length) selected = undefined;

  const at = toTop ? 0 : $('.stage').scrollTop / $('.stage').scrollHeight;
  toTop = false;

  renderMast();
  renderSide();
  $('.wallbar').innerHTML = ready ? `<div class="tabs" role="group" aria-label="Pages">${button('page', '', 'Sheet', !showKey)}${state.withKey ? button('page', '1', 'Answers', showKey) : ''}</div>${button('reseed', '', `${icon.again}New questions`)}${button('zoom', '', icon.enlarge, undefined, 'class="icon" aria-label="Enlarge the sheet"')}` : '';
  $('.notices').innerHTML = ready ? [...leftOut(), ...(sheet.stream.notice ? [notice(sheet.stream.notice, false, sheet.skill.code, sheets.length > 1 ? sheet.skill.name.en : '')] : [])].map((n) => `<div>${n}</div>`).join('') : '';
  $('.stage').classList.toggle('note', !ready);
  $('.stage').innerHTML = !ready
    ? `<div class="paper blank">${leftOut().map((n) => `<div>${n}</div>`).join('')}</div>`
    : (showKey ? keyPages(paper) : sheetPages(paper)).map((html) => `<div class="paper">${html}</div>`).join('');
  $('#print').innerHTML = ready ? [...sheetPages(paper), ...(state.withKey ? keyPages(paper) : [])].join('') : '';
  makeTappable($('.stage'));

  renderControls();
  placeProp();
  if ($<HTMLDialogElement>('.picker').open) renderPicker();
  if ($<HTMLDialogElement>('.letters').open) renderLetters();
  if ($<HTMLDialogElement>('.chooser').open) renderChooser();
  if ($<HTMLDialogElement>('.zoom').open) renderZoom();
  renderFix();
  fit(at);
  bringUp();
  if (!putAway) saveState(state);
  if (refocus) {
    // With a dialog open, only what is inside it can hold the focus.
    const again = [...(document.querySelector('dialog[open]') ?? document).querySelectorAll<HTMLElement>(refocus)].find((el) => el.offsetParent);
    const off = again?.matches(':disabled') && again.closest('.stepper, .bulk')?.querySelector<HTMLElement>('button:enabled');
    (off || again)?.focus({ preventScroll: true });
  }
  tour.place();
}

/** Shows on the sheet the topic that was just turned to or changed. */
function bringUp() {
  if (!reveal) return;
  const { code, last } = reveal;
  reveal = undefined;
  const stage = $('.stage');
  const mine = [...stage.querySelectorAll<HTMLElement>(`li[data-topic="${code}"]`)];
  if (!mine.length) return;
  const box = stage.getBoundingClientRect();
  const inView = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return r.top >= box.top && r.bottom <= box.bottom; };
  const at = last ? mine[mine.length - 1] : mine.find(inView) ?? mine[0];
  if (!inView(at)) {
    const r = at.getBoundingClientRect();
    // Low down for the last question, so the ones before it show too. Otherwise near the top, below its heading.
    stage.scrollTop += last ? r.bottom - box.bottom + 24 : r.top - box.top - box.height / 3;
  }
  if (!last) mine.forEach((el) => el.classList.add('lit'));
}

/** With "about", the notice names the topics it is for. */
function notice(n: Notice, blocked = false, code = sheet.skill.code, about = '') {
  const { pack } = findSkill(code);
  const show = new Map(pack.taught?.sections.flatMap((s) => s.sets.flatMap((x) => x.tokens.map((t) => [t.id, t.show ?? t.id] as const))));
  const quick = n.tick?.length ? button('tick', `${code}|${n.tick.join(' ')}`, !blocked ? 'Tick these' : n.tick.length > 6 ? `Tick all ${n.tick.length}` : `Tick <span lang="hi">${n.tick.map((t) => show.get(t) ?? t).join(' ')}</span>`) : '';
  return `<p>${about && `<b>${about}:</b> `}${n.text}</p>${quick || (blocked && pack.taught) ? `<div class="acts">${quick}${blocked && pack.taught ? button('letters', code, 'Choose letters') : ''}</div>` : ''}`;
}

/** Why topics have no questions yet. Those that wait for the same letters share one notice. */
function leftOut(): string[] {
  const waiting = new Map<unknown, Sheet[]>();
  for (const s of sheets) if (s.stream.blocked) {
    const { pack } = findSkill(s.skill.code);
    const why = s.stream.blocked.tick?.length ? ticksOf(pack, s.skill.rung) : s;
    waiting.set(why, [...(waiting.get(why) ?? []), s]);
  }
  return [...waiting.values()].map((some) => {
    const [{ skill, stream }] = some;
    if (sheets.length < 2) return notice(stream.blocked!, true);
    const names = some.map((s) => s.skill.name.en).join(', ');
    if (some.length < 2) return notice(stream.blocked!, true, skill.code, names);
    return notice({ text: 'Not on the sheet yet. These need letters or signs you have not ticked.', tick: [...new Set(some.flatMap((s) => s.stream.blocked!.tick!))] }, true, skill.code, names);
  });
}

const stepper = (act: string, id: string, value: number, min: number, max: number, label: string, stop = false, off = false) =>
  `<span class="stepper">${button(act, `${id}:-1`, icon.less, undefined, `aria-label="${label}, less" ${off || value <= min ? 'disabled' : ''}`)}<input data-num="${act}" data-v="${id}" inputmode="numeric" autocomplete="off" aria-label="${label}" value="${value}" ${off ? 'disabled' : ''} />${button(act, `${id}:1`, icon.more, undefined, `aria-label="${label}, more" ${off || value >= max || stop ? 'disabled' : ''}`)}</span>`;

/** The right control for each type of setting. */
function control(s: Setting, value: Value): string {
  if (s.type === 'range') {
    const [lo, hi] = value as [number, number];
    const [min, max] = widest(current().skill.code, s, sheet.spec.values) ?? [s.min, s.max];
    return `<div class="choice span${hi > 99999 ? ' stacked' : ''}" role="group" aria-label="${s.label}"><span>${s.label}${tooFar?.id === s.id ? `<small role="status">${tooFar.text}</small>` : ''}</span><div>${stepper('num', `${s.id}:0`, lo, min, max, `${s.label} from`)}<em>to</em>${stepper('num', `${s.id}:1`, hi, min, max, `${s.label} to`)}</div></div>`;
  }
  if (s.options.length > 8 && s.type === 'one') {
    return `<label class="choice"><span>${s.label}</span><select data-set="${s.id}">${s.options.map((o) => `<option value="${esc(o.id)}" ${o.id === value ? 'selected' : ''}>${o.label}</option>`).join('')}</select></label>`;
  }
  const many = s.type === 'many';
  const list = s.options.map((o) => button(many ? 'many' : 'one', esc(`${s.id}:${o.id}`), o.label, many ? (value as string[]).includes(o.id) : value === o.id)).join('');
  // Short choices sit beside their name, longer ones go underneath.
  const letters = s.label.length + s.options.reduce((n, o) => n + o.label.length + 3, 0);
  const wordy = many && s.options.some((o) => o.label.length > 9);
  return `<div class="choice${many ? ' ticks' : ''}${many || letters > 26 ? ' wrap' : ''}${wordy ? ' pairs' : ''}" role="group" aria-label="${s.label}"><span>${s.label}</span><div>${list}</div></div>`;
}

/** The numbers or words first, then the types of question, then the rest. */
function inPanelOrder([kinds, ...rest]: Setting[]): Setting[] {
  const shown = kinds.type === 'many' && kinds.options.length > 1 ? [kinds] : [];
  const lead = Math.max(2, rest.findIndex((s) => s.type !== 'range') < 0 ? rest.length : rest.findIndex((s) => s.type !== 'range'));
  return [...rest.slice(0, lead), ...shown, ...rest.slice(lead)];
}

/** What a setting is now, in a few words. */
function inWords(s: Setting, value: Value): string {
  if (s.type === 'range') return (value as [number, number]).join(' to ');
  const on = s.options.filter((o) => (s.type === 'many' ? (value as string[]).includes(o.id) : value === o.id));
  return on.length < 2 ? on[0]?.label ?? '' : on.length === s.options.length ? 'All' : `${on.length} chosen`;
}

/** One thing that can be changed. With "act", it opens a dialog of its own. */
interface Prop { id: string; label: string; value: string; html: string; act?: string }

function renderControls() {
  const { skill, settings } = current();
  const { spec, stream } = sheet;
  const several = sheets.length > 1;
  const blocked = Boolean(stream.blocked);
  const nothing = !paper.topics.length;
  const total = sheets.reduce((sum, s) => sum + (s.stream.blocked ? 0 : s.spec.picks.length), 0);
  const count = !blocked ? spec.picks.length : topic() ? topic()!.count ?? skill.count[topic()!.level] : setupFor(state).count;
  const full = !blocked && !withOneMore(sheet);
  const pages = nothing ? (isMixed() ? state.mix?.pages ?? 1 : setupFor(state).pages) : paper.pages.length;
  const most = nothing ? pages : several ? pages + Number(paper.topics.some((s) => withOneMore(s))) : mostPages(sheet);
  $('#app').classList.toggle('choosing', optionsOpen);
  const scroll = $('.dado .options')?.scrollTop ?? 0;
  const preset = presetOf(skill.code, spec.values, several ? sharedStart : undefined);
  // The letters of the topic being changed, or of the first one that has any.
  const hasLetters = (s: Sheet) => Boolean(findSkill(s.skill.code).pack.taught);
  const lettered = [sheet, ...sheets].find(hasLetters);
  const started = (p: typeof preset) => (p ? { easier: 'Easier', harder: 'Harder' }[p] : 'Changed by you');

  const pageProp: Prop = { id: 'pages', label: 'Pages', value: String(pages), html: `<div class="choice" role="group" aria-label="Pages"><span>Pages</span><div>${stepper('pages', '', pages, 1, most, 'Pages', false, nothing)}</div></div>` };
  const countProp: Prop = { id: 'count', label: 'Questions', value: String(count), html: `<div class="choice" role="group" aria-label="Questions"><span>Questions${full && count < MAX_QUESTIONS ? '<small>No more to add</small>' : ''}</span><div>${stepper('count', '', count, 1, MAX_QUESTIONS, 'Questions', full, blocked)}</div></div>` };
  const levelProp: Prop = { id: 'level', label: 'Difficulty', value: started(preset), html: choice('Difficulty', button('level', 'easier', 'Easier', preset === 'easier') + button('level', 'harder', 'Harder', preset === 'harder'), preset ? '' : 'Changed by you') };
  const picked = stream.choose ? choices().filter(({ i }) => isOn(i)).length : 0;
  const own: Prop[] = [
    ...(lettered && (!several || hasLetters(sheet)) ? [{ id: 'letters', act: 'letters', label: 'Letters taught', value: tally(lettered), html: '' }] : []),
    ...(stream.choose && !blocked ? [{ id: 'choose', act: 'choose', label: stream.choose[0].toUpperCase() + stream.choose.slice(1), value: `${picked} chosen`,
      html: `<div class="lines pick">${button('choose', '', `<span>Choose the ${stream.choose}<small>${plural(picked, stream.choose.replace(/s$/, ''))} on this sheet</small></span>${icon.down}`)}</div>` }] : []),
    ...inPanelOrder(settings).filter((s) => [s.when ?? []].flat().every((w) => w.is.some((v) => spec.values[w.id].includes(v as never))))
      .map((s) => ({ id: `own-${s.id}`, label: s.label, value: inWords(s, spec.values[s.id]), html: control(s, spec.values[s.id]) })),
  ];
  const printProp: Prop = {
    id: 'paper', label: 'Print with', value: [spec.example && 'example', state.withKey && 'answers'].filter(Boolean).join(', ') || 'questions only',
    html: toggle('example', 'Solved example', 'Shows children what to do', spec.example) + toggle('key', 'Answer key', 'Prints on a separate page', state.withKey)
      + choice('Print numbers as', button('digits', '', '1 2 3', !spec.devanagariDigits) + button('digits', '1', '<span lang="hi">१ २ ३</span>', spec.devanagariDigits)),
  };

  // With several topics, what is for the whole sheet stands apart from what is for one topic.
  const whole = several ? [pageProp, printProp] : [countProp, pageProp, levelProp, ...own, printProp];
  const mine = several ? [countProp, levelProp, ...own] : [];
  if (![...whole, ...mine].some((x) => x.id === openProp)) openProp = '';
  const asLine = (some: Prop[]) => some.map((x) => (x.act
    ? `<div>${button(x.act, x.act === 'letters' ? lettered!.skill.code : '', `<span>${x.label}</span> ${x.value}`, undefined, 'class="prop" aria-haspopup="dialog"')}</div>`
    : `<div>${button('prop', x.id, `<span>${x.label}</span> ${x.value}`, undefined, `class="prop" aria-expanded="${x.id === openProp}"`)}${x.id === openProp ? `<div class="pop">${x.html}</div>` : ''}</div>`)).join('');
  const asked = (s: Sheet) => (s.stream.blocked ? 0 : s.spec.picks.length);
  const tabsAt = $('.eachtopic')?.scrollTop ?? 0;
  $('.props').innerHTML = `<div class="propline${several ? ' whole' : ''}">${asLine(whole)}</div>${several ? `
    <div class="eachtopic" role="group" aria-label="Topic to change">${sheets.map((s) => button('topic', s.skill.code, `${s.skill.name.en} <span>${asked(s)}</span>`, s === sheet, `aria-label="${s.skill.name.en}, ${plural(asked(s), 'question')}"`)).join('')}</div>
    <div class="propline ofone" role="group" aria-label="${skill.name.en}">${asLine(mine)}</div>` : ''}`;
  if (several) {
    // With many topics the tabs scroll. The chosen one is always in view.
    const tabs = $('.eachtopic');
    const { offsetTop, offsetHeight } = $('.eachtopic [aria-pressed="true"]');
    tabs.scrollTop = Math.max(offsetTop + offsetHeight - tabs.clientHeight, Math.min(offsetTop, tabsAt));
  }

  const part = (title: string, some: Prop[]) => { const html = some.map((x) => x.html).join(''); return html && `<section>${title && `<h2>${title}</h2>`}${html}</section>`; };
  /** Every topic with its number of questions. Tapping its name opens the rest of its settings. */
  const folds = () => sheets.map((s) => {
    const { code, name } = s.skill;
    const open = unfolded && s === sheet;
    const off = Boolean(s.stream.blocked);
    const most = !off && !withOneMore(s);
    const hint = off ? 'Not on the sheet yet' : most && asked(s) < MAX_QUESTIONS ? 'No more to add' : started(presetOf(code, s.spec.values, sharedStart));
    return `<div class="fold"><div>${button('topic', code, `${icon.down}<span>${name.en}<small>${hint}</small></span>`, undefined, `aria-expanded="${open}"`)}${stepper('count', code, asked(s), 1, MAX_QUESTIONS, `Questions, ${name.en}`, most, off)}</div>${open ? `<div class="inside">${[levelProp, ...own].map((x) => x.html).join('')}</div>` : ''}</div>`;
  }).join('');
  /** The row of the topic that was tapped, which must stay under the finger while another one closes above it. */
  const tapped = () => document.querySelector(`.options.open .fold [data-act="topic"][data-v="${skill.code}"]`)?.getBoundingClientRect().top;
  const before = tapped();
  $('.dado').innerHTML = `
    <div class="lines${lettered ? ' lettered' : ''}">
      ${lettered ? button('letters', lettered.skill.code, `<span>Letters<small>${tally(lettered)}</small></span>`) : ''}
      <button type="button" class="summary" data-act="options" data-v="" aria-expanded="${optionsOpen}">${optionsOpen ? '<span>Settings</span><em>Done</em>' : `<span>Settings<small>${plural(total || count, 'question')}</small></span>`}</button>
    </div>
    <div class="options${optionsOpen ? ' open' : ''}">
      ${several ? `<section><h2>Questions in each topic</h2><p>Tap a topic for its other settings.</p>${folds()}</section>${part('Whole sheet', whole)}` : `${part('', [countProp, pageProp, levelProp])}${part('This topic', own)}${part('Printing', [printProp])}`}
    </div>
    <div class="finish">
      ${blocked && optionsOpen ? `<p class="why" role="status">${stream.blocked!.text}</p>` : ''}
      ${printButton()}
    </div>`;
  $('.dado .options').scrollTop = scroll;
  if (before !== undefined) $('.dado .options').scrollTop += (tapped() ?? before) - before;
}
/** Keeps an open setting inside the page. */
function placeProp() {
  const pop = document.querySelector<HTMLElement>('.pop');
  if (!pop) return;
  const over = pop.getBoundingClientRect().right - $('.wall').getBoundingClientRect().right + 16;
  if (over > 0) pop.style.left = `${-over}px`;
}

/** Beside the title on a laptop, and by the thumb on a phone. */
function printButton() {
  const nothing = !paper.topics.length;
  const pages = paper.pages.length;
  const draft = !nothing && !paper.reviewed;
  return `<button type="button" class="print" data-act="print" data-v="" ${nothing ? 'disabled' : ''}>${icon.print}<span>Print${draft ? ' draft' : ''}<small>${pages > 1 ? `${pages} pages${state.withKey ? ' + answers' : ''}` : state.withKey ? 'With answers' : 'Sheet only'}</small></span></button>`;
}

/** Lets each question on a page be tapped to change it. */
function makeTappable(root: HTMLElement) {
  if (showKey) return;
  root.querySelectorAll<HTMLElement>('li[data-slot]').forEach((li) => {
    li.dataset.act = 'select';
    li.dataset.v = `${li.dataset.topic}:${li.dataset.slot}`;
    li.tabIndex = 0;
    li.setAttribute('role', 'button');
    li.setAttribute('aria-pressed', String(Number(li.dataset.slot) === selected && li.dataset.topic === sheet.skill.code));
  });
}

/** The bar for changing one question, wherever the sheet is being looked at. */
function renderFix() {
  document.querySelectorAll('.fix').forEach((el) => el.remove());
  if (showKey || !paper.topics.length) return;
  const number = inOrder(paper).findIndex((x) => x.slot === selected && x.topic === sheet.skill.code) + 1;
  const bar = `<div class="fix${number ? '' : ' hint'}">${number
    ? `<b>Question ${number}</b>${button('swap', '', 'Swap', undefined, withSwap(sheet, selected!) ? '' : 'disabled title="No other question of this type"')}${button('remove', '', 'Remove', undefined, sheet.spec.picks.length < 2 ? 'disabled' : '')}${button('select', '', 'Done')}`
    : '<span>Tap any question to swap or remove it</span>'}</div>`;
  $($<HTMLDialogElement>('.zoom').open ? '.zoom' : '.wall').insertAdjacentHTML('beforeend', bar);
}

function renderZoom() {
  const full = $('.zoom .full');
  const html = (showKey ? keyPages(paper) : sheetPages(paper)).join('');
  if (full) full.innerHTML = html;
  else $('.zoom').innerHTML = `<header>${button('close', '', 'Close')}</header><div class="full">${html}</div>`;
  makeTappable($('.zoom'));
}

/** What can be chosen by hand. A letter with several questions is listed once. */
const choices = () => sheet.stream.items.map((item, i) => ({ i, label: item.label ?? item.key }))
  .filter(({ i }) => sheet.stream.items.findIndex((_, first) => alike(sheet.stream, first, i)) === i);
const isOn = (i: number) => !emptied && sheet.spec.picks.some((p) => alike(sheet.stream, p, i));

function renderChooser() {
  const { stream, spec } = sheet;
  const full = !emptied && !withOneMore(sheet);
  const list = choices();
  const all = list.every(({ i }) => isOn(i));
  const long = Math.max(...list.map((x) => x.label.length)) > 14;
  $('.chooser').innerHTML = `<div class="sheetboard">
    <header><h2>Choose the ${stream.choose}</h2>${button('close', '', 'Done')}</header>
    <p role="status">${emptied ? 'Nothing chosen. The sheet will not change until you choose one.' : `${plural(spec.picks.length, 'question')} on the sheet.${all ? ` All the ${stream.choose} are chosen.` : full ? ' The sheet is full. Take one off to add another.' : ' Tap to add or take off, or slide across several.'}`}</p>
    <div class="bulk">${button('fill', '', list.length > MAX_QUESTIONS ? `Choose ${MAX_QUESTIONS}` : 'Choose all', undefined, full || all ? 'disabled' : '')}${button('clear', '', 'Clear all', undefined, emptied ? 'disabled' : '')}</div>
    <div class="keys${long ? ' longkeys' : ' wordkeys'}" lang="hi">${list.sort((a, b) => a.label.localeCompare(b.label, 'hi', { numeric: true })).map(({ i, label }) => button('item', i, label, isOn(i), !isOn(i) && full ? 'disabled' : '')).join('')}</div></div>`;
}

function tally({ spec, skill }: Sheet) {
  const taught = new Set(spec.taught);
  const { sections } = findSkill(skill.code).pack.taught!;
  const count = (i: number) => sections[i].sets.flatMap((s) => s.tokens).filter((t) => taught.has(t.id)).length;
  const rest = sections.slice(1).reduce((sum, _, i) => sum + count(i + 1), 0);
  return `${count(0) + rest} ticked`;
}

/** Every topic in the subject, level by level in teaching order. */
const gallery = (pack: SubjectPack) => pack.levels.map((_, i) => `<section data-rung="${i + 1}"><h3>${levelName(pack, i + 1)}</h3>
  <ul>${skillsFor(pack, i + 1).map((k) => `<li>${button('skill', k.code, `${k.name.en}`, false, `title="${k.name.hi}"`)}</li>`).join('')}</ul></section>`).join('');

/** Lists the topics and shows which are chosen. */
function renderList(list: HTMLElement) {
  const pack = listed();
  const on = chosen();
  const several = isMixed();
  const shown = `${pack.id} ${on.join(' ')}`;
  if (list.dataset.pack !== pack.id) {
    list.innerHTML = gallery(pack);
    list.dataset.pack = pack.id;
  }
  list.classList.toggle('several', several);
  list.querySelectorAll<HTMLButtonElement>('[data-act="skill"]').forEach((el) => {
    const mine = on.includes(el.dataset.v!);
    el.setAttribute('aria-pressed', String(mine));
    // The last one stays on: a sheet needs at least one.
    el.disabled = several && mine && on.length === 1;
  });
  if (list.dataset.on === shown || !list.offsetParent) return;
  list.dataset.on = shown;
  // Bring the chosen topic into view without moving the page.
  const row = list.querySelector<HTMLElement>('[aria-pressed="true"]');
  const box = scroller(list);
  if (!row) { box.scrollTop = 0; return; }
  const [t, b] = [row.getBoundingClientRect(), box.getBoundingClientRect()];
  const covered = list === box ? 0 : list.closest('dialog')!.querySelector<HTMLElement>('.stay')!.offsetHeight;
  if (t.top < b.top + covered || t.bottom > b.bottom) box.scrollTop += t.top - b.top - covered - 48;
}
/** What scrolls the topics: the list itself on a laptop, and the whole dialog on a phone. */
const scroller = (list: HTMLElement) => list.closest('dialog') ?? list;

/** How many chosen topics are somewhere, so they can be found again among all the lists. */
function mark(here: (pack: SubjectPack, rung: number) => boolean) {
  if (!isMixed()) return '';
  const n = chosen().map(findSkill).filter(({ pack, skill }) => here(pack, skill.rung)).length;
  return n ? `<sup title="${plural(n, 'topic')} chosen">${n}</sup>` : '';
}

const subjects = (pack: SubjectPack) => `<div class="subjects" role="group" aria-label="Subject">${packs.map((p) => button('pack', p.id, `${p.name.en}${mark((x) => x === p)}`, p.id === pack.id)).join('')}</div>`;

/** One topic on the sheet, or several. */
function howMany() {
  const several = isMixed();
  const n = chosen().length;
  return `<div class="howmany">${toggle('mode', 'Several topics on one sheet', '', several)}
    ${several ? `<p role="status"><span>${n > 1 ? `${n} topics chosen` : 'Tap more topics to add them'}</span>${n > 1 ? button('restart', '', 'Start again') : ''}</p>` : ''}</div>`;
}

const contribute = '<p class="credit"><a href="https://github.com/brokenCart/nirmaan-worksheets" target="_blank" rel="noopener">Help improve this app on GitHub</a></p>';

function renderMast() {
  const on = sheets.map((s) => s.skill);
  const names = (lang: 'en' | 'hi') => on.map((k) => k.name[lang]).join(', ');
  const title = on.length > 1 ? `${on.length} topics` : names('en');
  const under = on.length > 1 ? names('en') : `${levelName(current().pack, on[0].rung)} <span lang="hi">${names('hi')}</span>`;
  $('.mast').innerHTML = `<div class="brand">${logo}${button('tour', 'start', 'How to use', undefined, 'class="quiet" aria-label="How to use this app"')}</div>
    <div class="title"><h1>${title}</h1>${on.length > 1 ? '' : `<p>${under}</p>`}</div>
    <button type="button" class="now" data-act="pick" data-v="" aria-haspopup="dialog"><span class="name"><b>${title}</b><span>${under}</span></span>${icon.down}</button>
    ${printButton()}`;
}
const logo = '<img src="./nirmaan-logo.png" alt="Nirmaan" width="458" height="185" />';

function renderSide() {
  $('.topics .ways').innerHTML = `<div class="brand">${logo}</div>${subjects(listed())}${howMany()}`;
  renderList($('.topics .list'));
  if (!$('.topics .foot').innerHTML) $('.topics .foot').innerHTML = `${button('tour', 'start', 'How to use this app')}${contribute}`;
}

const shut = button('close', '', icon.close, undefined, 'class="icon" aria-label="Close"');

function renderPicker() {
  const several = isMixed();
  $('.picker .ways').innerHTML = `<div class="stay"><header><h2>${several ? 'Choose topics' : 'Choose a topic'}</h2>${several ? button('close', '', 'Done') : shut}</header>${subjects(listed())}</div>${howMany()}`;
  renderList($('.picker .list'));
  if (!$('.picker .foot').innerHTML) $('.picker .foot').innerHTML = contribute;
}

function renderLetters() {
  const { pack, skill } = current();
  const taught = new Set(sheet.spec.taught);
  // Ticks a row or a whole section, or clears it when all of it is ticked. Partly ticked, it can go either way.
  const both = (v: string, label: string, tokens: Token[], inside = '') => {
    const on = tokens.filter((t) => taught.has(t.id)).length;
    const all = on === tokens.length;
    return `${on && !all ? button('unset', v, '<u>Clear</u>', undefined, `class="partly" aria-label="Clear ${label}"`) : ''}${button('set', v, `${inside}<u>${all ? 'Clear' : 'Tick all'}</u>`, all, `class="all"${inside ? '' : ` aria-label="${label}, ${all ? 'clear' : 'tick all'}"`}`)}`;
  };
  $('.letters').innerHTML = `<div>
    <header><h2>${pack.taught!.title}</h2>${button('close', '', 'Done')}</header>
    <p>Tick what your group has learnt. Sheets at ${sharing(pack, skill.rung)} use nothing else. Tap one, or slide across several.</p>
    ${pack.taught!.sections.map((s) => `<section><header class="bar"><h3>${s.label}</h3>${both(s.id, s.label, s.sets.flatMap((x) => x.tokens))}</header>${s.sets.map((set, i) =>
      `<div class="set"><div class="bar">${both(`${s.id}:${i}`, set.label, set.tokens, `<span>${set.label}</span>`)}</div>
        <div class="keys" lang="hi">${set.tokens.map((t) => button('token', t.id, t.show ?? t.id, taught.has(t.id))).join('')}</div></div>`).join('')}</section>`).join('')}</div>`;
}

/** Scales the A4 page to the space on the wall. */
function fit(at = $('.stage').scrollTop / $('.stage').scrollHeight) {
  const stage = $('.stage');
  if (!stage.clientHeight) return;
  const papers = document.querySelectorAll<HTMLElement>('.paper:not(.blank)');
  if (!papers.length) return;
  const style = getComputedStyle(stage);
  const w = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  // With more than one page, the top of the next one shows, so it is clear there is more to see.
  // Beside the settings on a phone, the page fills the width and scrolls, so the questions can still be read.
  const h = style.getPropertyValue('--fit') === 'width' ? Infinity : stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - (papers.length > 1 ? 24 : 0);
  const scale = Math.max(0.1, Math.min(w / PAGE_W, h / PAGE_H, 1.1));
  papers.forEach((paper) => {
    paper.style.width = `${PAGE_W * scale}px`;
    paper.style.height = `${PAGE_H * scale}px`;
    paper.style.setProperty('--scale', String(scale));
  });
  // The same part of the sheet stays in view, whatever size it is now.
  stage.scrollTop = at * stage.scrollHeight;
}
new ResizeObserver(() => fit()).observe($('.stage'));

function print() {
  if (!paper.topics.length) return;
  const title = document.title;
  // Browsers use the title as the file name for "Save as PDF".
  const names = paper.topics.map((t) => t.skill.name.en);
  document.title = `${paper.label} ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}`;
  addEventListener('afterprint', () => { document.title = title; }, { once: true });
  window.print();
}

/** The button that opened the dialog, so the focus can go back to it. */
let opener = '';
function openDialog(name: string) {
  const d = $<HTMLDialogElement>(`dialog.${name}`);
  if (!d.open) {
    const from = document.activeElement as HTMLElement | null;
    opener = from?.dataset.act ? `[data-act="${from.dataset.act}"][data-v="${from.dataset.v}"]` : '';
    d.showModal();
  }
  d.scrollTop = 0;
}

function reseed() {
  state.seed = newSeed();
  state.picks = undefined;
  selected = undefined;
  showKey = false;
  toTop = true;
}

/** Chooses again which questions are on a sheet with several topics. */
function reseedMix() {
  const mix = state.mix!;
  settle(mix, sheets);
  mix.topics.forEach(unsettle);
  mix.seed = newSeed();
  selected = undefined;
  showKey = false;
  toTop = true;
}

/** Puts a topic on the sheet with several, or takes it off. */
function toggleTopic(code: string) {
  const mix = state.mix!;
  if (mix.topics.some((t) => t.skill === code)) removeTopic(mix, code);
  else { addTopic(mix, code); focus = code; }
  selected = undefined;
  showKey = false;
}

function useSkill(code: string) {
  state.mixed = false;
  remember(state, code);
  if (code === state.skill) return;
  // Questions swapped or chosen by hand are kept for when this sheet is opened again.
  if (state.picks) state.kept[state.skill] = { picks: state.picks, seed: state.seed };
  const kept = state.kept[code];
  delete state.kept[code];
  state.skill = code;
  reseed();
  if (kept) Object.assign(state, kept);
}

/** Changes a setting. The questions are made again, so any chosen by hand are let go. */
function put(id: string, value: Value) {
  if (sameValue(sheet.spec.values[id], value)) return;
  selected = undefined;
  const t = topic();
  if (t) {
    settle(state.mix!, sheets);
    t.values = change(t.skill, t.level, sheet.spec.values, id, value);
    unsettle(t);
    return;
  }
  const setup = setupFor(state);
  state.setups[state.skill] = { ...setup, values: change(state.skill, setup.level, setup.values, id, value) };
  state.picks = undefined;
}
function putPicks(picks: number[] | null, full = false) {
  if (!picks?.length || sheet.stream.blocked) return;
  const t = topic();
  if (t) {
    const now = sheet.spec.picks;
    const byHand = t.byHand || now.slice(0, picks.length).some((at, i) => picks[i] !== at);
    settle(state.mix!, sheets.map((s) => (s === sheet ? generateSheet({ ...s.spec, picks }) : s)));
    state.mix!.full = full;
    t.byHand = byHand;
    return;
  }
  state.setups[state.skill] = { ...setupFor(state), count: picks.length, pages: generateSheet({ ...sheet.spec, picks }).pages.length, full };
  state.picks = picks;
}
const setCount = (n: number) => putPicks(withCount(sheet, n));
function setPages(n: number) {
  n = Math.max(1, n);
  if (sheets.length < 2) { putPicks(withPages(sheet, n), true); return; }
  if (!paper.topics.length) return;
  const picks = sharePages(paper.topics, n);
  settle(state.mix!, sheets.map((s) => (s.stream.blocked ? s : generateSheet({ ...s.spec, picks: picks[paper.topics.indexOf(s)] }))));
  state.mix!.full = true;
  selected = undefined;
}
function setNumber(act: string, id: string, n: number) {
  if (!Number.isFinite(n)) return;
  if (act === 'count') { inTopic(id, () => setCount(n)); return; }
  if (act === 'pages') { setPages(n); return; }
  const [name, end] = id.split(':');
  const range = [...sheet.spec.values[name] as [number, number]] as [number, number];
  const s = current().settings.find((x) => x.id === name)!;
  const [min, max] = widest(current().skill.code, s, sheet.spec.values) ?? (s.type === 'range' ? [s.min, s.max] : range);
  // Say why, when a typed number is not kept.
  if (n > max || n < min) tooFar = { id: name, text: n > max ? `The most is ${max}` : `The least is ${min}` };
  n = Math.min(max, Math.max(min, n));
  range[Number(end)] = n;
  // Pushing one end past the other takes it along.
  if (range[0] > range[1]) range[1 - Number(end)] = n;
  put(name, range);
}

/** Swaps everything on the screen for another set of choices, with nothing left open. */
function show(next: State) {
  for (const k of Object.keys(state)) delete state[k as keyof State];
  Object.assign(state, next);
  showKey = optionsOpen = false;
  openProp = '';
  selected = undefined;
  tooFar = shelf = undefined;
  toTop = true;
  actions.close('');
}
function startTour() {
  putAway ??= structuredClone(state);
  show(freshState());
  tour.begin();
}
function endTour() {
  tour.end();
  if (putAway) show(putAway);
  putAway = undefined;
}

const actions: Record<string, (v: string) => void> = {
  pick() {
    openDialog('picker');
    delete $('.picker .list').dataset.on;
    renderPicker();
  },
  // A subject opens at the sheet last used there, or its first one.
  pack(v) {
    const code = state.last[v] ?? packs.find((p) => p.id === v)!.skills[0].code;
    if (!isMixed()) { useSkill(code); return; }
    shelf = findSkill(code).pack;
  },
  skill(v) {
    if (isMixed()) { shelf = listed(); toggleTopic(v); return; }
    useSkill(v);
    $<HTMLDialogElement>('.picker').close();
  },
  mode() {
    const several = !isMixed();
    shelf = undefined;
    selected = undefined;
    showKey = false;
    toTop = true;
    // The last sheet with several topics comes back. The first time, it starts from the sheet that is open.
    if (several && !state.mix) startMix(state);
    state.mixed = several;
  },
  restart() {
    const { code } = sheet.skill;
    state.mix = { seed: newSeed(), topics: [{ skill: code, level: sheet.spec.level, values: startFrom(code, sheet.spec.level).values }] };
    selected = undefined;
    toTop = true;
  },
  topic(v) {
    unfolded = !(unfolded && v === current().skill.code);
    turnTo(v);
    reveal = { code: v };
  },
  close: () => document.querySelectorAll('dialog').forEach((d) => d.close()),
  page: (v) => { showKey = Boolean(v); selected = undefined; toTop = true; },
  reseed: () => (isMixed() ? reseedMix() : reseed()),
  options: () => { optionsOpen = !optionsOpen; unfolded = false; },
  prop: (v) => { openProp = openProp === v ? '' : v; },
  level(v) {
    const t = topic();
    if (t) {
      const level = v as 'easier' | 'harder';
      settle(state.mix!, sheets);
      Object.assign(t, { level, values: sheets.length > 1 ? sharedStart(t.skill, level) : startFrom(t.skill, level).values, count: undefined });
      unsettle(t);
      selected = undefined;
      return;
    }
    const { pages, full } = setupFor(state);
    state.setups[state.skill] = { ...startFrom(state.skill, v as 'easier' | 'harder'), ...(full && { pages, full }) };
    state.picks = undefined;
    selected = undefined;
  },
  count(v) { const [code, by] = split(v); inTopic(code, () => setCount(sheet.spec.picks.length + Number(by))); },
  pages: (v) => setPages(paper.pages.length + Number(v.split(':')[1])),
  num(v) {
    const [name, end, by] = v.split(':');
    const [lo, hi] = sheet.spec.values[name] as [number, number];
    const now = end === '0' ? lo : hi;
    // Bigger steps for bigger numbers. Any number can also be typed.
    const step = now + Number(by) > 10000 || now >= 10000 ? 1000 : now + Number(by) > 1000 || now >= 1000 ? 100 : now + Number(by) > 100 || now > 100 ? 10 : 1;
    const next = Number(by) > 0 ? (Math.floor(now / step) + 1) * step : (Math.ceil(now / step) - 1) * step;
    setNumber('num', `${name}:${end}`, next);
  },
  one(v) { const [id, value] = split(v); put(id, value); },
  many(v) {
    const [id, value] = split(v);
    const now = sheet.spec.values[id] as string[];
    // The last one stays on: a sheet needs at least one.
    if (now.length === 1 && now[0] === value) return;
    put(id, now.includes(value) ? now.filter((x) => x !== value) : [...now, value]);
  },
  select(v) {
    const [code, slot] = split(v);
    const same = code === sheet.skill.code && Number(slot) === selected;
    if (v) turnTo(code);
    selected = !v || same ? undefined : Number(slot);
  },
  swap() { if (selected !== undefined) putPicks(withSwap(sheet, selected), topic() ? state.mix!.full : setupFor(state).full); },
  remove() {
    if (selected === undefined || sheet.spec.picks.length < 2) return;
    const next = without(sheet, selected);
    selected = undefined;
    putPicks(next);
  },
  choose() { emptied = false; selected = undefined; openDialog('chooser'); renderChooser(); },
  item: (v) => markAll.item([v], !isOn(Number(v))),
  clear() { emptied = true; },
  fill() { emptied = false; markAll.item(choices().map(({ i }) => String(i)), true); },
  example() {
    state.example = !state.example;
    // Questions not chosen by hand are fitted to the pages again, as the example takes or frees some room.
    if (state.picks?.every((p, i) => p === i)) state.picks = undefined;
  },
  digits: (v) => { state.devanagariDigits = Boolean(v); },
  key: () => { state.withKey = !state.withKey; },
  letters(v) { turnTo(v); openDialog('letters'); renderLetters(); },
  tick(v) { const [code, ids] = v.split('|'); turnTo(code); changeTaught((set) => ids.split(' ').forEach((t) => set.add(t))); },
  token: (v) => markAll.token([v], !sheet.spec.taught.includes(v)),
  set(v) {
    const tokens = tokensIn(v);
    markAll.token(tokens, !tokens.every((t) => sheet.spec.taught.includes(t)));
  },
  unset: (v) => markAll.token(tokensIn(v), false),
  zoom() {
    // Opens at the page being looked at.
    const paper = $('.paper');
    const at = Math.round($('.stage').scrollTop / (paper.offsetHeight || 1));
    $('.zoom').innerHTML = '';
    openDialog('zoom');
    renderZoom();
    if (at) document.querySelectorAll('.zoom .page')[at]?.scrollIntoView();
  },
  print,
  tour(v) {
    if (v === 'start') startTour();
    else if (v === 'next') tour.next();
    if (v === 'stop' || tour.finished()) endTour();
  },
};

const split = (v: string): [string, string] => [v.slice(0, v.indexOf(':')), v.slice(v.indexOf(':') + 1)];

/** The letters in a row, e.g. "letters:0", or in a whole section, e.g. "letters". */
function tokensIn(v: string) {
  const [id, i] = v.split(':');
  const { sets } = current().pack.taught!.sections.find((s) => s.id === id)!;
  return (i === undefined ? sets : [sets[Number(i)]]).flatMap((s) => s.tokens.map((t) => t.id));
}

/** Turns several letters, or several questions in the chooser, on or off at once. */
const markAll: Record<'token' | 'item', (ids: string[], on: boolean) => void> = {
  token: (ids, on) => changeTaught((set) => ids.forEach((t) => (on ? set.add(t) : set.delete(t)))),
  item(ids, on) {
    const next = withChosen(sheet, emptied ? [] : sheet.spec.picks, ids.map(Number), on);
    emptied = !next.length;
    putPicks(next);
  },
};

function changeTaught(change: (set: Set<string>) => void) {
  selected = undefined;
  const { pack, skill } = current();
  const set = new Set(taughtFor(state, pack, skill.rung));
  change(set);
  setTaught(state, pack, skill.rung, set);
}

/**
 * Sliding across letters or words does to each what a tap would do to the first: all on, or all off.
 * Sliding up or down on a touch screen still scrolls (see touch-action in app.css), and the browser then cancels the slide.
 */
let slide: { id: number; from: HTMLElement; on: boolean; x: number; y: number; over: Set<HTMLElement> } | undefined;
let slid = false;
document.addEventListener('pointerdown', (e) => {
  slid = false;
  const from = (e.target as HTMLElement).closest<HTMLElement>('.keys button:enabled');
  if (!from || !e.isPrimary || e.button) return;
  slide = { id: e.pointerId, from, on: from.getAttribute('aria-pressed') !== 'true', x: e.clientX, y: e.clientY, over: new Set() };
});
document.addEventListener('pointermove', (e) => {
  if (!slide || e.pointerId !== slide.id) return;
  const { from, on, x, y, over } = slide;
  const keys = from.closest('dialog')!;
  const put = (key: HTMLElement) => {
    if (over.has(key) || (key.getAttribute('aria-pressed') === 'true') === on) return;
    // A sheet holds only so many questions.
    if (on && key.dataset.act === 'item' && keys.querySelectorAll('.keys [aria-pressed="true"]').length >= MAX_QUESTIONS) return;
    over.add(key);
    key.setAttribute('aria-pressed', String(on));
  };
  // A fast finger moves further than a key between two events, so look at the way there too.
  const steps = Math.ceil(Math.hypot(e.clientX - x, e.clientY - y) / 12);
  for (let i = 1; i <= steps; i++) {
    const key = document.elementFromPoint(x + (e.clientX - x) * i / steps, y + (e.clientY - y) * i / steps)?.closest<HTMLElement>('.keys button');
    if (!key || !keys.contains(key) || (key === from && !over.size)) continue;
    // Until it reaches a second key, it is a tap.
    if (!over.size) { put(from); from.setPointerCapture(e.pointerId); }
    put(key);
  }
  slide.x = e.clientX;
  slide.y = e.clientY;
});
function endSlide(e: PointerEvent) {
  if (!slide || e.pointerId !== slide.id) return;
  const { from, on, over } = slide;
  slide = undefined;
  if (!over.size) return;
  slid = true;
  if (e.type === 'pointerup') markAll[from.dataset.act as 'token' | 'item']([...over].map((key) => key.dataset.v!), on);
  render();
}
document.addEventListener('pointerup', endSlide);
document.addEventListener('pointercancel', endSlide);
// Letting go of a mouse also clicks, which would undo the first key or close the dialog. A key pressed later has no pointer.
document.addEventListener('click', (e) => {
  if (slid && e.detail) e.stopPropagation();
  slid = false;
}, true);

document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  if (target instanceof HTMLDialogElement) {
    // Only outside the dialog's own edges, not on an empty part of it.
    const r = target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) target.close();
    return;
  }
  const hit = target.closest<HTMLElement>('[data-act]');
  // A tap anywhere else puts an open setting away.
  if (openProp && !target.closest('.pop, .tour') && hit?.dataset.act !== 'prop') { openProp = ''; if (!hit) render(); }
  if (!hit) return;
  const { act, v = '' } = hit.dataset;
  finishTyping();
  tooFar = undefined;
  // Where the preview is too small to pick the right question from, that happens in the enlarged sheet.
  if (act === 'select' && hit.closest('.stage') && hit.getBoundingClientRect().height < 24 && matchMedia('(max-width: 1079.9px)').matches) {
    actions.zoom('');
    turnTo(split(v)[0]);
    selected = Number(split(v)[1]);
    tour.did(act);
    render();
    document.querySelector(`.zoom li[data-v="${v}"]`)?.scrollIntoView({ block: 'center' });
    return;
  }
  actions[act!](v);
  tour.did(act!);
  if (act !== 'print') render();
});

$('.zoom').addEventListener('close', () => { selected = undefined; render(); });
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('close', () => {
  // Closed with Esc or a tap outside, the page is not drawn again, but the practice run has to move out of the dialog.
  tour.place();
  const active = document.activeElement;
  const elsewhere = active && active !== document.body && !active.closest('dialog');
  if (!opener || elsewhere || document.querySelector('dialog[open]')) return;
  [...document.querySelectorAll<HTMLElement>(opener)].find((el) => el.offsetParent)?.focus({ preventScroll: true });
}));

document.addEventListener('keydown', (e) => {
  const target = e.target as HTMLElement;
  if (e.key === 'Escape' && openProp && !document.querySelector('dialog[open]')) {
    const was = openProp;
    openProp = '';
    render();
    $(`.prop[data-v="${was}"]`).focus();
  }
  if (target.matches('li[data-act]') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); target.click(); }
  if (target.matches('input[data-num]') && e.key === 'Enter') {
    // Leaving the box puts a phone's keyboard away. With a real keyboard, stay to type again.
    if (matchMedia('(pointer: coarse)').matches) target.blur();
    else if ((target as HTMLInputElement).value !== (target as HTMLInputElement).defaultValue) target.dispatchEvent(new Event('change', { bubbles: true }));
  }
});

/**
 * Tapping a button straight after typing a number first ends the typing. Drawing the page again at that moment
 * would take the button away before the tap lands, so it waits until the tap is over.
 */
let typed = false;
let pressing = false;
function finishTyping() {
  if (!typed) return;
  typed = false;
  render();
}
addEventListener('mousedown', () => { pressing = true; }, true);
addEventListener('mouseup', () => { pressing = false; setTimeout(finishTyping); }, true);

document.addEventListener('change', (e) => {
  const target = e.target as HTMLInputElement;
  tooFar = undefined;
  if (target.dataset.num) tour.did(target.dataset.num);
  if (target.dataset.num) setNumber(target.dataset.num, target.dataset.v!, parseInt(target.value.replace(/[,\s]/g, '').replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)), 10));
  else if (target.dataset.pick) turnTo(target.value);
  else if (target.dataset.set) put(target.dataset.set, target.value);
  else return;
  typed = true;
  if (!pressing) setTimeout(finishTyping);
});

if (tour.firstTime()) tour.welcome();
render();
// The answer key and the sheet use different letters. Fetch them all, so nothing prints blank.
for (const weight of [400, 600]) document.fonts?.load(`${weight} 16px Sheet`, 'Aक');

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
