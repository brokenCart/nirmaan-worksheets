import './app.css';
import '../sheet/sheet.css';
import { alike, generateSheet, makePaper, MAX_QUESTIONS, mostPages, sharePages, withChosen, withCount, withOneMore, without, withPages, withSwap, type Paper, type Sheet } from '../core/generate.ts';
import { change, findSkill, packs, sameValue, widest } from '../core/packs.ts';
import type { Notice, Setting, Skill, SubjectPack, Token, Value } from '../core/types.ts';
import { esc } from '../sheet/parts.ts';
import { inOrder, keyPages, sheetPages } from '../sheet/render.ts';
import { MARK, readLink, writeLink } from './link.ts';
import { search } from './search.ts';
import { address, REPORT_TO, toReport, toShare, type Way } from './send.ts';
import { addTopic, freshState, headingsOf, loadState, newSeed, presetOf, remember, removeTopic, saveState, setTaught, settle, setupFor, sharedStart, skillsFor, specFor, specsFor, startFrom, startMix, taughtFor, ticksOf, unsettle, type State, type Topic } from './state.ts';
import { switchTheme } from './theme.ts';
import * as tour from './tour.ts';

const state = loadState();
let showKey = false;
let optionsOpen = false;
/** The setting that is open on a laptop, where each is a button above the sheet. */
let openProp = '';
/** The topic the settings are for, on a sheet with several. */
let focus = '';
/** The subject whose topics are listed, when it is not the sheet's own, as looking around must not change the sheet. */
let shelf: SubjectPack | undefined;
/** What is typed in the search above the topics. */
let query = '';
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
/** The volunteer's own work, while a sheet from a link is open. It stays saved, and nothing done to the other sheet is. */
let own: State | undefined;
/** Set when a link could not be read. */
let badLink = false;
/** Set when the app has been updated, and this page is still the old one. */
let updated = false;

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector<T>(q)!;
const PAGE_W = 210 * 96 / 25.4;
const PAGE_H = 297 * 96 / 25.4;

const line = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
/** Drawn once, not at every render, so typing is never interrupted. */
const seek = `<div class="seek" role="search"><label>${line('M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20')}<input type="search" placeholder="Search topics" aria-label="Search topics" autocomplete="off" spellcheck="false" enterkeyhint="search" /></label><button type="button" class="icon" data-act="unseek" data-v="" aria-label="Clear the search" hidden>${line('M6 6l12 12M18 6L6 18')}</button><p role="status"></p></div>`;

$('#app').innerHTML = `
  <nav class="topics" aria-label="Choose a topic"><div class="ways"></div>${seek}<div class="list"></div><div class="foot"></div></nav>
  <main class="wall">
    <div class="news" role="status"></div>
    <div class="mast"></div>
    <div class="props"></div>
    <div class="wallbar"></div>
    <div class="notices" role="status"></div>
    <div class="stage"></div>
  </main>
  <section class="dado" aria-label="Sheet settings"></section>
  <dialog class="picker" aria-label="All topics" tabindex="-1" autofocus><div class="ways"></div>${seek}<div class="list"></div></dialog>
  <dialog class="letters" aria-label="Letters taught"></dialog>
  <dialog class="chooser" aria-label="Choose questions"></dialog>
  <dialog class="zoom" aria-label="Sheet, full size"></dialog>
  <dialog class="send" aria-labelledby="send-title"></dialog>
  <dialog class="guide" aria-labelledby="guide-title"></dialog>`;

const button = (act: string, value: string | number, label: string, on?: boolean, extra = '') =>
  `<button type="button" data-act="${act}" data-v="${value}"${on === undefined ? '' : ` aria-pressed="${on}"`} ${extra}>${label}</button>`;
const choice = (label: string, buttons: string, hint = '') =>
  `<div class="choice" role="group" aria-label="${label}"><span>${label}${hint && `<small>${hint}</small>`}</span><div>${buttons}</div></div>`;
/** A setting that is on or off. All of it can be tapped. */
const toggle = (act: string, label: string, hint: string, on: boolean) =>
  `<button type="button" class="toggle" role="switch" data-act="${act}" data-v="" aria-checked="${on}"><span>${label}${hint && `<small>${hint}</small>`}</span><i></i></button>`;
const icon = {
  down: line('M5 9l7 7 7-7'),
  topics: line('M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01'),
  letters: line('M4 5h16v14H4zM8 12.5l3 3 5.5-6.5'),
  settings: line('M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5'),
  back: line('M15 5l-7 7 7 7'),
  next: line('M9 5l7 7-7 7'),
  print: line('M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7z'),
  close: line('M5 5l14 14M19 5L5 19'),
  less: line('M6 12h12'),
  more: line('M6 12h12M12 6v12'),
  enlarge: line('M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7'),
  again: line('M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5'),
  share: line('M12 15V3.5M7.5 8L12 3.5 16.5 8M7 11.5H5V20h14v-8.5h-2'),
  flag: line('M6 21V4M6 4.5h12l-3 4 3 4H6'),
  help: line('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 16.6v.1'),
  moon: line('M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z'),
  sun: line('M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3L7 7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7'),
  github: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .5C5.37.5 0 5.78 0 12.292c0 5.211 3.438 9.63 8.205 11.188.6.111.82-.254.82-.567 0-.28-.01-1.022-.015-2.005-3.338.711-4.042-1.582-4.042-1.582-.546-1.361-1.335-1.725-1.335-1.725-1.087-.731.084-.716.084-.716 1.205.082 1.838 1.215 1.838 1.215 1.07 1.803 2.809 1.282 3.495.981.108-.763.417-1.282.76-1.577-2.665-.295-5.466-1.309-5.466-5.827 0-1.287.465-2.339 1.235-3.164-.135-.298-.54-1.497.105-3.121 0 0 1.005-.316 3.3 1.209.96-.262 1.98-.392 3-.398 1.02.006 2.04.136 3 .398 2.28-1.525 3.285-1.209 3.285-1.209.645 1.624.24 2.823.12 3.121.765.825 1.23 1.877 1.23 3.164 0 4.53-2.805 5.527-5.475 5.817.42.354.81 1.077.81 2.182 0 1.578-.015 2.846-.015 3.229 0 .309.21.678.825.56C20.565 21.917 24 17.495 24 12.292 24 5.78 18.627.5 12 .5z"/></svg>',
};
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Everything on the screen, topic by topic, and the one topic the settings are for. */
let sheets: Sheet[];
let sheet: Sheet;
let paper: Paper;

const isMixed = () => Boolean(state.mixed && state.mix);
const chosen = () => (isMixed() ? state.mix!.topics.map((t) => t.skill) : [state.skill]);
/** With every topic taken off, the single sheet's stands in, so there is always a subject to list. */
const current = () => findSkill(chosen().includes(focus) ? focus : chosen()[0] ?? state.skill);
/** The topic being changed, on a sheet that can have several. */
const topic = (): Topic | undefined => (isMixed() ? state.mix?.topics.find((t) => t.skill === current().skill.code) : undefined);
const listed = () => shelf ?? current().pack;
function turnTo(code: string) {
  if (code !== current().skill.code) selected = undefined;
  focus = code;
}

function make() {
  sheets = specsFor(state).map(generateSheet);
  sheet = sheets.find((s) => s.skill === current().skill) ?? generateSheet(specFor(state));
  paper = makePaper(sheets);
}

function render() {
  const active = document.activeElement as HTMLElement | null;
  const refocus = active && ['act', 'num', 'set', 'pick'].filter((k) => active.dataset[k]).map((k) => `[data-${k}="${active.dataset[k]!.replace('unset', 'set')}"]${k === 'set' || k === 'pick' ? '' : `[data-v="${active.dataset.v}"]`}`)[0];

  make();
  const ready = paper.topics.length > 0;
  if (!state.withKey) showKey = false;
  if (selected !== undefined && selected >= sheet.spec.picks.length) selected = undefined;

  const at = toTop ? 0 : $('.stage').scrollTop / $('.stage').scrollHeight;
  toTop = false;

  renderNews();
  renderMast();
  renderSide();
  $('.wallbar').innerHTML = ready ? `<div class="tabs" role="group" aria-label="Pages">${button('page', '', 'Sheet', !showKey)}${state.withKey ? button('page', '1', 'Answers', showKey) : ''}</div>${button('reseed', '', `${icon.again}New questions`)}${button('zoom', '', icon.enlarge, undefined, 'class="icon" aria-label="Enlarge the sheet"')}` : '';
  $('.notices').innerHTML = ready ? [...leftOut(), ...(sheet.stream.notice ? [notice(sheet.stream.notice)] : [])].map((n) => `<div>${n}</div>`).join('') : '';
  $('.stage').classList.toggle('note', !ready);
  $('.stage').innerHTML = !ready
    ? `<div class="paper blank">${(sheets.length ? leftOut() : [noTopics]).map((n) => `<div>${n}</div>`).join('')}</div>`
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
  watchBack();
  if (!putAway && !own) saveState(state);
  if (refocus) {
    // With a dialog open, only what is inside it can hold the focus.
    const again = [...(document.querySelector('dialog[open]') ?? document).querySelectorAll<HTMLElement>(refocus)].find((el) => el.offsetParent);
    const off = again?.matches(':disabled') && again.closest('.stepper, .bulk')?.querySelector<HTMLElement>('button:enabled');
    (off || again)?.focus({ preventScroll: true });
  }
  tour.place();
}

/** What the volunteer should know about the page itself. Drawn only when it changes, so it is read out once. */
let news = '';
function renderNews() {
  const bar = (text: string, act: string, label: string) => `<div><p>${text}</p>${button(act, '', label)}</div>`;
  const now = putAway ? '' : [
    // Someone sent a sheet should see it first, so this waits until they go to their own.
    !own && tour.firstTime() ? `<div><p>New here? Take a quick look around.</p>${button('tour', 'start', 'Show me')}${button('seen', '', icon.close, undefined, 'class="icon" aria-label="Not now"')}</div>` : '',
    updated ? bar('A new version of the app is ready.', 'refresh', 'Refresh') : '',
    own ? bar('Shared with you. Your own sheets are safe.', 'mine', 'Back to mine') : '',
    badLink ? bar('This link does not open a sheet any more. Ask for a new one.', 'ok', 'OK') : '',
  ].join('');
  if (now !== news) $('.news').innerHTML = now;
  news = now;
}

/** Shown when every topic is taken off. A laptop has the list beside it, so it hides the button. */
const noTopics = `<p>Choose topics and your sheet will show here.</p><div class="acts">${button('pick', '', 'Choose topics')}</div>`;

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
    const why = s.stream.blocked.tick?.length ? ticksOf(pack, s.skill.ticks!) : s;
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
  if (!sheets.length) {
    // No topic, so no settings.
    optionsOpen = false;
    openProp = '';
    $('#app').classList.remove('choosing');
    $('.props').innerHTML = '';
    $('.dado').innerHTML = `<div class="lines">${topicTab}</div><div class="finish">${printButton()}</div>`;
    return;
  }
  const { skill, settings } = current();
  const { spec, stream } = sheet;
  const several = sheets.length > 1;
  const blocked = Boolean(stream.blocked);
  const nothing = !paper.topics.length;
  const names = sheets.map((s) => s.skill);
  const count = !blocked ? spec.picks.length : topic() ? topic()!.count ?? skill.count[topic()!.level] : setupFor(state).count;
  const full = !blocked && !withOneMore(sheet);
  const pages = nothing ? (isMixed() ? state.mix?.pages ?? 1 : setupFor(state).pages) : paper.pages.length;
  const most = nothing ? pages : several ? pages + Number(paper.topics.some((s) => withOneMore(s))) : mostPages(sheet);
  $('#app').classList.toggle('choosing', optionsOpen);
  const scroll = $('.dado .options')?.scrollTop ?? 0;
  const preset = presetOf(skill.code, spec.values, several ? sharedStart : undefined);
  // The letters of the topic being changed, or of the first one that has any.
  const lettered = [sheet, ...sheets].find((s) => findSkill(s.skill.code).pack.taught);

  const which: Prop[] = !several ? [] : [{ id: 'topic', label: 'Topic', value: skill.name.en, html: `<div class="choice wrap menu" role="group" aria-label="Topic to change"><span>Topic to change</span><div>${names.map((k) => button('topic', k.code, k.name.en, k === skill)).join('')}</div></div>` }];
  const pageProp: Prop = { id: 'pages', label: 'Pages', value: String(pages), html: `<div class="choice" role="group" aria-label="Pages"><span>Pages</span><div>${stepper('pages', '', pages, 1, most, 'Pages', false, nothing)}</div></div>` };
  const basics: Prop[] = [
    { id: 'count', label: 'Questions', value: String(count), html: `<div class="choice" role="group" aria-label="Questions"><span>Questions${full && count < MAX_QUESTIONS ? '<small>No more to add</small>' : ''}</span><div>${stepper('count', '', count, 1, MAX_QUESTIONS, 'Questions', full, blocked)}</div></div>` },
    ...(several ? [] : [pageProp]),
    { id: 'level', label: 'Difficulty', value: preset ? { easier: 'Easier', harder: 'Harder' }[preset] : 'Changed by you', html: choice('Difficulty', button('level', 'easier', 'Easier', preset === 'easier') + button('level', 'harder', 'Harder', preset === 'harder'), preset ? '' : 'Changed by you') },
  ];
  const picked = stream.choose ? choices().filter(({ i }) => isOn(i)).length : 0;
  const own: Prop[] = [
    ...(lettered ? [{ id: 'letters', act: 'letters', label: 'Letters taught', value: tally(lettered), html: '' }] : []),
    ...(stream.choose && !blocked ? [{ id: 'choose', act: 'choose', label: stream.choose[0].toUpperCase() + stream.choose.slice(1), value: `${picked} chosen`,
      html: `<div class="lines pick">${button('choose', '', `<span>Choose the ${stream.choose}<small>${plural(picked, stream.choose.replace(/s$/, ''))} on this sheet</small></span>${icon.down}`)}</div>` }] : []),
    ...inPanelOrder(settings).filter((s) => [s.when ?? []].flat().every((w) => w.is.some((v) => spec.values[w.id].includes(v as never))))
      .map((s) => ({ id: `own-${s.id}`, label: s.label, value: inWords(s, spec.values[s.id]), html: control(s, spec.values[s.id]) })),
  ];
  const print: Prop[] = [...(several ? [pageProp] : []), {
    id: 'paper', label: 'Print with', value: [spec.example && 'example', state.withKey && 'answers'].filter(Boolean).join(', ') || 'questions only',
    html: toggle('example', 'Solved example', 'Shows children what to do', spec.example) + toggle('key', 'Answer key', 'Prints on a separate page', state.withKey)
      + choice('Print numbers as', button('digits', '', '1 2 3', !spec.devanagariDigits) + button('digits', '1', '<span lang="hi">१ २ ३</span>', spec.devanagariDigits)),
  }];

  const all = [...which, ...basics, ...own, ...print];
  if (!all.some((x) => x.id === openProp)) openProp = '';
  $('.props').innerHTML = all.map((x) => (x.act
    ? `<div>${button(x.act, x.act === 'letters' ? lettered!.skill.code : '', `<span>${x.label}</span> ${x.value}${icon.down}`, undefined, 'class="prop" aria-haspopup="dialog"')}</div>`
    : `<div>${button('prop', x.id, `<span>${x.label}</span> ${x.value}${icon.down}`, undefined, `class="prop" aria-expanded="${x.id === openProp}"`)}${x.id === openProp ? `<div class="pop">${x.html}</div>` : ''}</div>`)).join('');

  const part = (title: string, some: Prop[]) => { const html = some.map((x) => x.html).join(''); return html && `<section>${title && `<h2>${title}</h2>`}${html}</section>`; };
  $('.dado').innerHTML = `
    <div class="lines">
      ${optionsOpen
    ? '<button type="button" class="summary" data-act="options" data-v="" aria-expanded="true"><span>Settings</span><em>Done</em></button>'
    : `${topicTab}${lettered ? button('letters', lettered.skill.code, `${icon.letters}<span>Letters</span>`, undefined, `aria-haspopup="dialog" aria-label="Letters taught, ${tally(lettered)}"`) : ''}${button('options', '', `${icon.settings}<span>Settings</span>`, undefined, 'aria-expanded="false"')}`}
    </div>
    <div class="options${optionsOpen ? ' open' : ''}">
      ${which.map((x) => x.html).join('')}${part('', basics)}${part('This topic', own)}${part('Printing', print)}
    </div>
    <div class="finish">
      ${blocked && optionsOpen ? `<p class="why" role="status">${stream.blocked!.text}</p>` : ''}
      ${printButton()}
    </div>`;
  $('.dado .options').scrollTop = scroll;
}
/** The first button in a phone's bar, which goes in the order a sheet is made. */
const topicTab = button('pick', '', `${icon.topics}<span>Topic</span>`, undefined, 'aria-haspopup="dialog"');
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
  return `<button type="button" class="print" data-act="print" data-v="" ${nothing ? 'disabled' : ''}>${icon.print}<span>Print${draft ? ' draft' : ''}<small>${!sheets.length ? 'Choose a topic first' : nothing ? 'Tick letters first' : pages > 1 ? `${pages} pages${state.withKey ? ' + answers' : ''}` : state.withKey ? 'With answers' : 'Sheet only'}</small></span></button>`;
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
  const number = questionNumber();
  const all = inOrder(paper).length;
  const bar = `<div class="fix${number ? '' : ' hint'}">${number
    ? `<div class="which">${button('along', -1, icon.back, undefined, `class="icon" aria-label="Question before" ${number === 1 ? 'disabled' : ''}`)}<b>Question ${number}</b>${button('along', 1, icon.next, undefined, `class="icon" aria-label="Next question" ${number === all ? 'disabled' : ''}`)}</div>${button('swap', '', 'Swap', undefined, withSwap(sheet, selected!) ? '' : 'disabled title="No other question of this type"')}${button('remove', '', 'Remove', undefined, sheet.spec.picks.length < 2 ? 'disabled' : '')}${button('select', '', 'Done')}`
    : '<span>Tap any question to swap or remove it</span>'}</div>`;
  $($<HTMLDialogElement>('.zoom').open ? '.zoom' : '.wall').insertAdjacentHTML('beforeend', bar);
}

function renderZoom() {
  const full = $('.zoom .full');
  const html = (showKey ? keyPages(paper) : sheetPages(paper)).join('');
  if (full) full.innerHTML = html;
  else $('.zoom').innerHTML = `<header><div>${button('report', '', `${icon.flag}Report a mistake`)}</div>${button('close', '', 'Close')}</header><div class="full">${html}</div>`;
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

/** Every topic in the subject under its heading, easiest first. */
const gallery = (pack: SubjectPack) => `<div class="foldall">${button('foldall', '', '')}</div>${pack.areas.map((a, i) =>
  areaHtml(button('fold', headingsOf(pack)[i], `<span><b>${a.name}</b><small></small></span>${icon.down}`), skillsFor(pack, a.id))).join('')}`;
const areaHtml = (heading: string, skills: Skill[], inHindi = false) => `<section><h3>${heading}</h3>
  <ul>${skills.map((k) => `<li>${button('skill', k.code, `${k.name.en}${inHindi ? `<small lang="hi">${k.name.hi}</small>` : ''}`, false, `title="${k.name.hi}"`)}</li>`).join('')}</ul></section>`;

/** The topics that were searched for, from every subject, still under their headings. */
function results(): { html: string; count: number } {
  const found = search(packs, query);
  const html = packs.flatMap((pack) => pack.areas.map((a) => {
    const mine = found.filter((x) => x.pack === pack && x.skill.area === a.id).map((x) => x.skill);
    return mine.length ? areaHtml(`${pack.name.en}, <b>${a.name}</b>`, mine, /[\u0900-\u097f]/.test(query)) : '';
  })).join('');
  return { html, count: found.length };
}

const allFolded = (pack: SubjectPack) => headingsOf(pack).every((h) => state.folded.includes(h));
/** Shows or hides the topics under each heading. A collapsed one names what is chosen under it, so that is never lost. */
function renderFolds(list: HTMLElement) {
  list.querySelectorAll<HTMLElement>('[data-act="fold"]').forEach((el) => {
    const topics = el.closest('section')!.querySelector('ul')!;
    topics.hidden = state.folded.includes(el.dataset.v!);
    el.setAttribute('aria-expanded', String(!topics.hidden));
    el.querySelector('small')!.textContent = topics.hidden ? [...topics.querySelectorAll('[aria-pressed="true"]')].map((t) => t.textContent).join(', ') : '';
  });
  const all = list.querySelector('[data-act="foldall"]');
  if (all) all.textContent = allFolded(listed()) ? 'Expand all' : 'Collapse all';
}

/** Lists the topics and shows which are chosen. */
function renderList(list: HTMLElement) {
  const pack = listed();
  const on = chosen();
  const several = isMixed();
  const typed = query.trim();
  const holds = typed ? `search ${typed}` : pack.id;
  // While topics are ticked one after another, or picked from a search, the list stays where it is.
  const shown = several || typed ? `${holds} ${several}` : `${holds} ${on.join(' ')}`;
  const field = list.parentElement!.querySelector('input')!;
  if (field.value !== query) field.value = query;
  list.parentElement!.querySelector<HTMLElement>('[data-act="unseek"]')!.hidden = !query;
  if (list.dataset.pack !== holds) {
    const { html, count } = typed ? results() : { html: gallery(pack), count: 0 };
    list.innerHTML = html;
    list.dataset.pack = holds;
    list.parentElement!.querySelector('.seek p')!.textContent = !typed ? '' : count ? `${plural(count, 'topic')} found` : 'No topic found. Try another word, such as add, tables or story.';
  }
  list.classList.toggle('several', several);
  list.querySelectorAll<HTMLButtonElement>('[data-act="skill"]').forEach((el) => {
    el.setAttribute('aria-pressed', String(on.includes(el.dataset.v!)));
  });
  renderFolds(list);
  if (list.dataset.on === shown || !list.offsetParent) return;
  list.dataset.on = shown;
  // Bring the chosen topic into view without moving the page.
  const chosenRow = list.querySelector<HTMLElement>('[aria-pressed="true"]');
  const row = chosenRow?.offsetParent ? chosenRow : chosenRow?.closest('section');
  const box = scroller(list);
  // While someone types, the search stays where it is.
  if (typed || document.activeElement === field) { list.scrollTop = 0; return; }
  if (!row) { box.scrollTop = 0; return; }
  const [t, b] = [row.getBoundingClientRect(), box.getBoundingClientRect()];
  const covered = list === box ? 0 : list.closest('dialog')!.querySelector<HTMLElement>('.stay')!.offsetHeight;
  // The heading stays at the top, so a topic can be behind that too.
  if (t.top < b.top + covered + 40 || t.bottom > b.bottom) box.scrollTop += t.top - b.top - covered - 48;
}
/** What scrolls the topics: the list itself on a laptop, and the whole dialog on a phone. */
const scroller = (list: HTMLElement) => list.closest('dialog') ?? list;

/** How many chosen topics a subject has, so they can be found again. */
function mark(subject: SubjectPack) {
  if (!isMixed()) return '';
  const n = chosen().map(findSkill).filter(({ pack }) => pack === subject).length;
  return n ? `<sup title="${plural(n, 'topic')} chosen">${n}</sup>` : '';
}

const subjects = (pack: SubjectPack) => `<div class="subjects" role="group" aria-label="Subject">${packs.map((p) => button('pack', p.id, `${p.name.en}${mark(p)}`, p.id === pack.id)).join('')}</div>`;

/** One topic on the sheet, or several. */
function howMany() {
  const several = isMixed();
  const n = chosen().length;
  return `<div class="howmany">${toggle('mode', 'Several topics on one sheet', '', several)}
    ${several ? `<p role="status"><span>${n > 1 ? `${n} topics chosen` : n ? 'Tap more topics to add them' : 'Tap topics to add them'}</span>${n > 1 ? button('restart', '', 'Clear all') : ''}</p>` : ''}</div>`;
}

const contribute = `${button('report', '', `${icon.flag}Report a mistake`)}<a href="https://github.com/brokenCart/nirmaan-worksheets" target="_blank" rel="noopener">${icon.github}Improve this app on GitHub</a>`;

function renderMast() {
  const on = sheets.map((s) => s.skill);
  const names = (lang: 'en' | 'hi') => on.map((k) => k.name[lang]).join(', ');
  const title = !on.length ? 'No topics chosen' : on.length > 1 ? `${on.length} topics` : names('en');
  const under = !on.length ? 'Choose at least one' : on.length > 1 ? names('en') : `${current().pack.areas.find((a) => a.id === on[0].area)!.name} <span lang="hi">${names('hi')}</span>`;
  $('.mast').innerHTML = `<div class="brand">${logo}<div class="help">${paper.topics.length ? button('share', '', `${icon.share}Share`, undefined, 'aria-label="Share this sheet"') : ''}${button('guide', '', `${icon.help}Help`, undefined, 'aria-haspopup="dialog"')}${themeButton}</div></div>
    <div class="title"><h1>${title}</h1><p>${under}</p></div>
    <button type="button" class="now" data-act="pick" data-v="" aria-haspopup="dialog"><b>${title}${icon.down}</b><span>${under}</span></button>
    ${paper.topics.length ? button('share', '', `${icon.share}Share`, undefined, 'class="share-out" aria-label="Share this sheet"') : ''}${printButton()}`;
}
/** Has both pictures, and app.css shows one, so it is right even when the device changes by itself. */
const themeButton = button('theme', '', `${icon.moon}${icon.sun}`, undefined, 'class="icon theme" aria-label="Switch between light and dark" title="Switch between light and dark"');
const logo = '<img src="./nirmaan-logo.png" alt="Nirmaan" width="458" height="185" />';

function renderSide() {
  $('.topics .ways').innerHTML = `<div class="brand">${logo}${themeButton}</div>${subjects(listed())}${howMany()}`;
  renderList($('.topics .list'));
  if (!$('.topics .foot').innerHTML) $('.topics .foot').innerHTML = `${button('guide', '', `${icon.help}How to use this app`, undefined, 'aria-haspopup="dialog"')}${contribute}`;
}

const shut = button('close', '', icon.close, undefined, 'class="icon" aria-label="Close"');

function renderPicker() {
  const several = isMixed();
  $('.picker .ways').innerHTML = `<div class="stay"><header><h2>${several ? 'Choose topics' : 'Choose a topic'}</h2>${several ? button('close', '', 'Done') : shut}</header>${subjects(listed())}<div class="areas" role="group" aria-label="Go to">${listed().areas.map(({ name }, i) => button('area', i, name)).join('')}</div></div>${howMany()}`;
  renderPickerList();
}
function renderPickerList() {
  const picker = $('.picker');
  // What is found comes from every subject, so there is no heading to go to.
  picker.classList.toggle('seeking', Boolean(query.trim()));
  picker.style.setProperty('--stay', `${$('.stay').offsetHeight}px`);
  renderList($('.picker .list'));
  markArea();
}
/** Shows which heading is at the top of the list. */
function markArea() {
  const line = $('.stay').getBoundingClientRect().bottom + 60;
  const at = [...document.querySelectorAll('.picker .list section')].filter((s) => s.getBoundingClientRect().top < line).length - 1;
  const row = $('.areas');
  [...row.children].forEach((el, i) => {
    const b = el as HTMLElement;
    if (i !== Math.max(0, at)) { b.removeAttribute('aria-current'); return; }
    if (b.hasAttribute('aria-current')) return;
    b.setAttribute('aria-current', 'true');
    // The names can be wider than a phone, so the row follows along.
    row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2;
  });
}
$('.picker').addEventListener('scroll', markArea);

/** "How to use": the whole run, or one thing at a time. */
function renderGuide() {
  $('.guide').innerHTML = `<div><header><h2 id="guide-title">How to use</h2>${shut}</header>
    ${button('tour', 'start', `Show me around<small>${tour.LENGTH} short steps on a practice sheet</small>`, undefined, 'class="around"')}
    <h3>Or see one thing</h3>
    <ul>${tour.things.map(({ id, name }) => `<li>${button('tour', `see:${id}`, `<span>${name}</span>${icon.next}`)}</li>`).join('')}</ul>
    <div class="foot">${contribute}</div></div>`;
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
    <p>Tick what your group has learnt, and sheets use nothing else. These ticks are for ${ticksOf(pack, skill.ticks!).name}. Tap one, or slide across several.</p>
    ${pack.taught!.sections.map((s) => `<section><header class="bar"><h3>${s.label}</h3>${both(s.id, s.label, s.sets.flatMap((x) => x.tokens))}</header>${s.sets.map((set, i) =>
      `<div class="set"><div class="bar">${both(`${s.id}:${i}`, set.label, set.tokens, `<span>${set.label}</span>`)}</div>
        <div class="keys" lang="hi">${set.tokens.map((t) => button('token', t.id, t.show ?? t.id, taught.has(t.id))).join('')}</div></div>`).join('')}</section>`).join('')}</div>`;
}

/** A link that opens the sheet on the screen, as it is now. */
const link = () => (paper.topics.length ? `${location.origin}${location.pathname}${writeLink(paper, state.withKey)}` : '');
/** The place in the sheet of the question being changed, counted from 1. 0 if there is none. */
const questionNumber = () => inOrder(paper).findIndex((x) => x.slot === selected && x.topic === sheet.skill.code) + 1;

/** Set while the box is for a mistake, not for sharing. */
let mistake = false;
/** Drawn once each time it opens, so what is being typed is never lost. */
function renderSend() {
  const known = REPORT_TO.whatsapp || REPORT_TO.email;
  const n = paper.topics.length ? questionNumber() : 0;
  const ways = [['whatsapp', 'WhatsApp'], ['email', 'Email']].filter(([way]) => !mistake || !known || REPORT_TO[way as Way]);
  $('.send').innerHTML = `<div>
    <header><h2 id="send-title">${mistake ? 'Report a mistake' : 'Share this sheet'}</h2>${button('unsend', '', icon.close, undefined, 'class="icon" aria-label="Close"')}</header>
    ${mistake
    ? `<label for="wrong">What is wrong${n ? ` in question ${n}` : ''}?</label><textarea id="wrong" rows="3"></textarea>
      <p>${paper.topics.length ? 'A link to this sheet is added for you.' : ''}${known ? ` It goes to ${esc([REPORT_TO.email, REPORT_TO.whatsapp].filter(Boolean).join(' or '))}.` : ' Send it to the person who looks after this app.'}</p>`
    : `<p>Anyone with the link can open this sheet, change their own copy and print it.${paper.topics.some((t) => findSkill(t.skill.code).pack.taught) ? ' The link also holds the letters you ticked.' : ''}</p>
      <input readonly aria-label="Link to this sheet" value="${esc(link())}" />`}
    <div class="ways-out">${ways.map(([way, label]) => button('send', way, label)).join('')}${button('send', 'copy', mistake ? 'Copy' : 'Copy link')}</div>
    <p class="sent" role="status"></p></div>`;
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
    // Over another dialog, the focus goes back to that one, and later to what opened it.
    if (!document.querySelector('dialog[open]')) opener = from?.dataset.act ? `[data-act="${from.dataset.act}"][data-v="${from.dataset.v}"]` : '';
    d.showModal();
    // Not in the search, or a phone would bring up its keyboard over the topics.
    if (document.activeElement?.matches('.seek input')) d.focus();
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
  if (act === 'count') { setCount(n); return; }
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
  query = '';
  for (const k of Object.keys(state)) delete state[k as keyof State];
  Object.assign(state, next);
  showKey = optionsOpen = false;
  openProp = '';
  selected = undefined;
  tooFar = shelf = undefined;
  toTop = true;
  actions.close('');
}
/** Hindi, with every letter ticked, so whichever topic is tried has a sheet to show. */
function practice(): State {
  const next = freshState();
  const pack = packs.find((p) => p.taught)!;
  next.skill = pack.skills[0].code;
  const every = pack.taught!.sections.flatMap((s) => s.sets.flatMap((x) => x.tokens.map((t) => t.id)));
  for (const { id } of pack.taught!.ticks) setTaught(next, pack, id, every);
  return next;
}
function startTour(only?: tour.StepId) {
  putAway ??= structuredClone(state);
  show(practice());
  tour.begin(poseFor, only);
}
/** Sets the screen up so that what a step talks about is there to see. */
function poseFor(id: tour.StepId) {
  actions.close('');
  // They may have taken every topic off, or every tick.
  if (!paper.topics.length) { show(practice()); make(); }
  showKey = optionsOpen = false;
  openProp = '';
  selected = shelf = undefined;
  if (id === 'letters' && !current().pack.taught) useSkill(practice().skill);
  if (id === 'settings') { if (tour.wide()) openProp = 'count'; else optionsOpen = true; }
  if (id === 'question') { const [first] = inOrder(paper); turnTo(first.topic); selected = first.slot; }
  if (id === 'several' && !tour.wide()) { actions.pick(''); $('.picker').scrollTop = 0; }
  toTop = true;
  render();
}
function endTour() {
  tour.end();
  if (putAway) show(putAway);
  putAway = undefined;
}

/** Opens the sheet in the address, if there is one. */
function openLink() {
  if (!location.hash.startsWith(MARK)) return;
  const shared = readLink(location.hash);
  if (putAway) endTour();
  badLink = !shared;
  if (!shared) { dropLink(); return; }
  own ??= structuredClone(state);
  show({ ...shared, folded: own.folded });
}
/**
 * On a phone, Back puts away what is open over the sheet, and does not leave the app. Browsers already do this for a dialog.
 */
let watcher: CloseWatcher | undefined;
function watchBack() {
  const open = (optionsOpen || selected !== undefined) && !tour.wide();
  if (open && !watcher && 'CloseWatcher' in window) {
    watcher = new CloseWatcher();
    watcher.onclose = () => { watcher = undefined; optionsOpen = false; selected = undefined; render(); };
  } else if (!open && watcher) {
    watcher.onclose = null;
    watcher.destroy();
    watcher = undefined;
  }
}
const dropLink = () => history.replaceState(null, '', location.pathname + location.search);

const actions: Record<string, (v: string) => void> = {
  share() { mistake = false; openDialog('send'); renderSend(); },
  report() { mistake = true; openDialog('send'); renderSend(); $('#wrong').focus(); },
  unsend: () => $<HTMLDialogElement>('.send').close(),
  send(v) {
    const message = mistake ? toReport(paper, link(), questionNumber(), $<HTMLTextAreaElement>('#wrong').value) : toShare(paper, link());
    if (v !== 'copy') {
      const to = address(v as Way, message, mistake ? REPORT_TO : undefined);
      if (v === 'email') location.href = to;
      else window.open(to, '_blank', 'noopener');
      return;
    }
    const say = (text: string) => { $('.sent').textContent = text; };
    const failed = () => { say('Your browser did not allow it. Use another button.'); document.querySelector<HTMLInputElement>('.send input')?.select(); };
    if (!navigator.clipboard) { failed(); return; }
    navigator.clipboard.writeText(mistake ? message.text : link()).then(() => say('Copied. Paste it in a message.'), failed);
  },
  mine() {
    if (own) show(own);
    own = undefined;
    dropLink();
  },
  ok() { badLink = false; },
  refresh() {
    // Nothing done to a shared sheet is saved, so it goes in the address, to open as it is now.
    if (own && paper.topics.length) history.replaceState(null, '', link());
    location.reload();
  },
  pick() {
    query = '';
    openDialog('picker');
    delete $('.picker .list').dataset.on;
    renderPicker();
  },
  // A subject opens at the sheet last used there, or its first one.
  pack(v) {
    query = '';
    const code = state.last[v] ?? packs.find((p) => p.id === v)!.skills[0].code;
    // On a phone the sheet is behind the list, so it must not change until a topic is chosen.
    if (!isMixed() && !$<HTMLDialogElement>('.picker').open) { useSkill(code); return; }
    shelf = findSkill(code).pack;
  },
  skill(v) {
    if (isMixed()) { shelf = listed(); toggleTopic(v); return; }
    shelf = undefined;
    useSkill(v);
    $<HTMLDialogElement>('.picker').close();
  },
  fold(v) {
    const shut = !state.folded.includes(v);
    const list = $(`${$<HTMLDialogElement>('.picker').open ? '.picker' : '.topics'} .list`);
    const heading = list.querySelector<HTMLElement>(`[data-v="${v}"]`)!;
    const was = heading.getBoundingClientRect().top;
    state.folded = shut ? [...state.folded, v] : state.folded.filter((h) => h !== v);
    renderFolds(list);
    // The heading stays under the finger, even if its topics had been scrolled halfway past.
    scroller(list).scrollTop += heading.getBoundingClientRect().top - was;
  },
  foldall() {
    const mine = headingsOf(listed());
    const others = state.folded.filter((h) => !mine.includes(h));
    state.folded = allFolded(listed()) ? others : [...others, ...mine];
  },
  area(v) {
    // Going to a heading is to see its topics.
    state.folded = state.folded.filter((h) => h !== headingsOf(listed())[Number(v)]);
    renderFolds($('.picker .list'));
    const section = document.querySelectorAll('.picker .list section')[Number(v)];
    $('.picker').scrollTop += section.getBoundingClientRect().top - $('.stay').getBoundingClientRect().bottom;
  },
  unseek() {
    query = '';
    [...document.querySelectorAll<HTMLElement>('.seek input')].find((el) => el.offsetParent)?.focus();
  },
  mode() {
    const several = !isMixed();
    shelf = undefined;
    selected = undefined;
    showKey = false;
    toTop = true;
    // The last sheet with several topics comes back. The first time, or if all were taken off, it starts from the sheet that is open.
    if (several && !state.mix?.topics.length) startMix(state);
    state.mixed = several;
  },
  restart() {
    shelf = listed();
    state.mix = { seed: newSeed(), topics: [] };
    showKey = false;
    selected = undefined;
    toTop = true;
  },
  topic: turnTo,
  close: () => document.querySelectorAll('dialog').forEach((d) => d.close()),
  page: (v) => { showKey = Boolean(v); selected = undefined; toTop = true; },
  reseed: () => (isMixed() ? reseedMix() : reseed()),
  options: () => { optionsOpen = !optionsOpen; },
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
  count: (v) => setCount(sheet.spec.picks.length + Number(v.split(':')[1])),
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
  /** To the question before or after, as they are small to tap on a phone. */
  along(v) {
    const to = inOrder(paper)[questionNumber() - 1 + Number(v)];
    if (!to) return;
    turnTo(to.topic);
    selected = to.slot;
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
  letters(v) { turnTo(v); openDialog('letters'); sheet = sheets.find((s) => s.skill.code === v)!; renderLetters(); },
  tick(v) { const [code, ids] = v.split('|'); turnTo(code); changeTaught((set) => ids.split(' ').forEach((t) => set.add(t))); },
  token: (v) => markAll.token([v], !sheet.spec.taught.includes(v)),
  set(v) {
    const tokens = tokensIn(v);
    markAll.token(tokens, !tokens.every((t) => sheet.spec.taught.includes(t)));
  },
  unset: (v) => markAll.token(tokensIn(v), false),
  theme: switchTheme,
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
  guide() { openDialog('guide'); renderGuide(); },
  seen: tour.markSeen,
  tour(v) {
    if (v === 'start') startTour();
    else if (v.startsWith('see:')) startTour(v.slice(4) as tour.StepId);
    else if (v === 'next') tour.next();
    else if (v === 'back') tour.back();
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
  const set = new Set(taughtFor(state, pack, skill.ticks));
  change(set);
  setTaught(state, pack, skill.ticks!, set);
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
  // The sheet still shows above a phone's settings, and tapping it goes back to it.
  if (!hit && optionsOpen && !tour.touring() && target.closest('.wall')) { optionsOpen = false; render(); }
  if (!hit) return;
  const { act, v = '' } = hit.dataset;
  finishTyping();
  tooFar = undefined;
  actions[act!](v);
  if (act !== 'print') render();
  if (act === 'select' || act === 'along') document.querySelector(`${$<HTMLDialogElement>('.zoom').open ? '.zoom' : '.stage'} li[aria-pressed="true"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});

$('.zoom').addEventListener('close', () => { selected = undefined; render(); });
$('.picker').addEventListener('close', () => {
  // Looked at another subject and chose nothing: the list goes back to the sheet's own.
  if (shelf && !isMixed()) { shelf = undefined; renderSide(); }
});
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('close', () => {
  // Closed with Esc or a tap outside, the page is not drawn again, but the practice run has to move out of the dialog.
  tour.place();
  const active = document.activeElement;
  const elsewhere = active && active !== document.body && !active.closest('dialog');
  if (!opener || elsewhere || document.querySelector('dialog[open]')) return;
  [...document.querySelectorAll<HTMLElement>(opener)].find((el) => el.offsetParent)?.focus({ preventScroll: true });
}));

document.addEventListener('input', (e) => {
  const target = e.target as HTMLInputElement;
  if (!target.matches('.seek input')) return;
  query = target.value;
  if (target.closest('.picker')) renderPickerList();
  else renderList($('.topics .list'));
});

document.addEventListener('keydown', (e) => {
  const target = e.target as HTMLElement;
  if (target.matches('.seek input')) {
    // Esc clears the search first, and only then closes the list on a phone.
    if (e.key === 'Escape' && query) { e.preventDefault(); actions.unseek(''); render(); return; }
    // Puts a phone's keyboard away, so the topics can be seen.
    if (e.key === 'Enter' && matchMedia('(pointer: coarse)').matches) target.blur();
  }
  if (e.key === 'Escape' && tour.touring() && !document.querySelector('dialog[open]')) { endTour(); render(); return; }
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
  if (target.dataset.num) setNumber(target.dataset.num, target.dataset.v!, parseInt(target.value.replace(/[,\s]/g, '').replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)), 10));
  else if (target.dataset.pick) turnTo(target.value);
  else if (target.dataset.set) put(target.dataset.set, target.value);
  else return;
  typed = true;
  if (!pressing) setTimeout(finishTyping);
});

openLink();
render();
addEventListener('hashchange', () => { openLink(); render(); });
// The answer key and the sheet use different letters. Fetch them all, so nothing prints blank.
for (const weight of [400, 600]) document.fonts?.load(`${weight} 16px Sheet`, 'Aक');

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const { serviceWorker } = navigator;
  // The app opens from what is stored, so a page can be older than the version that has just been fetched. The first
  // visit stores it too, but that page is not old.
  if (serviceWorker.controller) serviceWorker.addEventListener('controllerchange', () => { updated = true; render(); });
  serviceWorker.register('./sw.js').then((stored) => {
    // An installed app can stay open for days, so look again each time it is brought back.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) stored.update().catch(() => { /* Offline. */ }); });
  }, () => { /* Blocked, as in some private windows. The app works without it. */ });
}
