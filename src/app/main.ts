import './app.css';
import '../sheet/sheet.css';
import groups from '../groups.json';
import { decodeSpec } from '../core/code.ts';
import { generateSheet, MAX_QUESTIONS, mostPages, withCount, withOneMore, withPages, withSwap, type Sheet } from '../core/generate.ts';
import { change, findSkill, packs, widest } from '../core/packs.ts';
import type { Notice, Setting, Value } from '../core/types.ts';
import { esc } from '../sheet/parts.ts';
import { inOrder, keyPages, sheetPages } from '../sheet/render.ts';
import { loadState, newSeed, presetOf, saveState, setTaught, setupFor, skillsFor, specFor, startFrom, taughtFor, unpin } from './state.ts';

const state = loadState();
let showKey = false;
let optionsOpen = false;
let codeError = '';
let pickerMode: 'list' | 'code' = 'list';
/** The question being changed, by its place on the sheet. */
let selected: number | undefined;
/** Set when the next page shown is a different one, so it opens at the top. */
let toTop = true;
/** Set when a number that was typed is outside what a setting allows. */
let tooFar: { id: string; text: string } | undefined;
/** Set while a group that has no worksheets is selected. */
let emptyGroup = '';

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector<T>(q)!;
const PAGE_W = 210 * 96 / 25.4;
const PAGE_H = 297 * 96 / 25.4;

$('#app').innerHTML = `
  <nav class="board" aria-label="Choose a sheet"></nav>
  <main class="wall">
    <div class="wallbar"></div>
    <div class="notices" role="status"></div>
    <div class="easel"><div class="stage"></div><div class="corner"></div></div>
  </main>
  <section class="dado" aria-label="Sheet settings"></section>
  <dialog class="picker" aria-label="All sheets"></dialog>
  <dialog class="letters" aria-label="Letters taught"></dialog>
  <dialog class="chooser" aria-label="Choose questions"></dialog>
  <dialog class="zoom" aria-label="Sheet, full size"></dialog>`;

const button = (act: string, value: string | number, label: string, on?: boolean, extra = '') =>
  `<button type="button" data-act="${act}" data-v="${value}"${on === undefined ? '' : ` aria-pressed="${on}"`} ${extra}>${label}</button>`;
const choice = (label: string, buttons: string, hint = '') =>
  `<div class="choice" role="group" aria-label="${label}"><span>${label}${hint && `<small>${hint}</small>`}</span><div>${buttons}</div></div>`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

let sheet: Sheet;

const current = () => findSkill(state.pinned?.skill ?? state.skill);

function render() {
  const active = document.activeElement as HTMLElement | null;
  const refocus = active?.dataset.act ? `[data-act="${active.dataset.act}"][data-v="${active.dataset.v}"]` : '';

  sheet = generateSheet(specFor(state));
  const { blocked, notice: hint } = sheet.stream;
  const ready = !blocked && !emptyGroup;
  if (!state.withKey) showKey = false;
  if (selected !== undefined && selected >= sheet.spec.picks.length) selected = undefined;

  const at = toTop ? 0 : $('.stage').scrollTop / $('.stage').scrollHeight;
  toTop = false;

  renderBoard();
  $('.wallbar').innerHTML = ready ? `<div class="tabs" role="group" aria-label="Pages">${button('page', '', 'Sheet', !showKey)}${state.withKey ? button('page', '1', 'Answers', showKey) : ''}</div>${button('reseed', '', 'New questions')}` : '';
  $('.notices').innerHTML = emptyGroup ? '' : [
    state.pinned && `<p>Opened from code ${sheet.code}. Changing anything makes a new sheet.</p>`,
    ready && hint && notice(hint),
  ].filter(Boolean).join('');
  $('.stage').innerHTML = emptyGroup
    ? `<div class="paper blank"><p>${groups.find((g) => g.id === emptyGroup)!.note}</p></div>`
    : blocked
    ? `<div class="paper blank"><div>${notice(blocked, true)}</div></div>`
    : (showKey ? keyPages(sheet) : sheetPages(sheet)).map((html) => `<div class="paper">${html}</div>`).join('');
  $('.corner').innerHTML = !ready ? '' : `${button('zoom', '', '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6M10 7v6M7 10h6"/></svg>', undefined, 'class="enlarge" aria-label="Enlarge, or change one question"')}`;
  $('#print').innerHTML = ready ? [...sheetPages(sheet), ...(state.withKey ? keyPages(sheet) : [])].join('') : '';
  makeTappable($('.stage'));

  renderControls();
  if ($<HTMLDialogElement>('.picker').open) renderPicker();
  if ($<HTMLDialogElement>('.letters').open) renderLetters();
  if ($<HTMLDialogElement>('.chooser').open) renderChooser();
  if ($<HTMLDialogElement>('.zoom').open) renderZoom();
  renderFix();
  fit(at);
  saveState(state);
  if (refocus) [...document.querySelectorAll<HTMLElement>(refocus)].find((el) => el.offsetParent)?.focus({ preventScroll: true });
}

function notice(n: Notice, blocked = false) {
  const { pack } = current();
  const show = new Map(pack.taught?.sections.flatMap((s) => s.sets.flatMap((x) => x.tokens.map((t) => [t.id, t.show ?? t.id] as const))));
  const quick = n.tick?.length ? button('tick', n.tick.join(' '), !blocked ? 'Tick these' : n.tick.length > 6 ? `Tick all ${n.tick.length}` : `Tick <span lang="hi">${n.tick.map((t) => show.get(t) ?? t).join(' ')}</span>`) : '';
  return `<p>${n.text}</p>${quick || (blocked && pack.taught) ? `<div class="acts">${quick}${blocked && pack.taught ? button('letters', '', 'Choose letters') : ''}</div>` : ''}`;
}

const stepper = (act: string, id: string, value: number, min: number, max: number, label: string, stop = false) =>
  `<span class="stepper">${button(act, `${id}:-1`, '−', undefined, `aria-label="${label}, less" ${value <= min ? 'disabled' : ''}`)}<input data-num="${act}" data-v="${id}" inputmode="numeric" autocomplete="off" aria-label="${label}" value="${value}" />${button(act, `${id}:1`, '+', undefined, `aria-label="${label}, more" ${value >= max || stop ? 'disabled' : ''}`)}</span>`;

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

function renderControls() {
  const { pack, skill, settings } = current();
  const { spec, stream } = sheet;
  const taught = new Set(spec.taught);
  const blocked = Boolean(stream.blocked);
  const count = blocked ? setupFor(state).count : spec.picks.length;
  const full = !blocked && !withOneMore(sheet);
  const pages = blocked ? setupFor(state).pages : sheet.pages.length;
  $('#app').classList.toggle('choosing', optionsOpen && !emptyGroup);
  if (emptyGroup) { $('.dado').innerHTML = ''; return; }
  const scroll = $('.dado .options')?.scrollTop ?? 0;
  const preset = presetOf(skill.code, spec.values);
  $('.dado').innerHTML = `
    <div class="lines${pack.taught ? '' : ' solo'}">
      ${pack.taught ? button('letters', '', `<span>Letters taught<small>${tally(taught)}</small></span>${chevron}`) : ''}
      <button type="button" class="summary" data-act="options" data-v="" aria-expanded="${optionsOpen}">${optionsOpen ? '<span>Close settings</span>' : `<span>Settings<small>${plural(count, 'question')}${pages > 1 ? `, ${pages} pages` : ''}</small></span>`}${chevron}</button>
    </div>
    <div class="options${optionsOpen ? ' open' : ''}">
      ${stream.choose && !blocked ? `<div class="lines pick">${button('choose', '', `<span>Choose the ${stream.choose}<small>${plural(count, stream.choose.replace(/s$/, ''))} on this sheet</small></span>${chevron}`)}</div>` : ''}
      <div class="choice" role="group" aria-label="Questions"><span>Questions${full && count < MAX_QUESTIONS ? '<small>No more to add</small>' : ''}</span><div>${stepper('count', '', count, 1, MAX_QUESTIONS, 'Questions', full)}</div></div>
      <div class="choice" role="group" aria-label="Pages"><span>Pages</span><div>${stepper('pages', '', pages, 1, blocked ? pages : mostPages(sheet), 'Pages')}</div></div>
      ${choice('Start from', button('level', 'easier', 'Easier', preset === 'easier') + button('level', 'harder', 'Harder', preset === 'harder'), preset ? '' : 'Changed by you')}
      ${inPanelOrder(settings).filter((s) => !s.when || s.when.is.some((v) => spec.values[s.when!.id].includes(v as never))).map((s) => control(s, spec.values[s.id])).join('')}
      ${choice('Solved example', button('example', '1', 'Yes', spec.example) + button('example', '', 'No', !spec.example))}
      ${choice('Print numbers as', button('digits', '', '1 2 3', !spec.devanagariDigits) + button('digits', '1', '१ २ ३', spec.devanagariDigits))}
      ${choice('Answer key', button('key', '1', 'Yes', state.withKey) + button('key', '', 'No', !state.withKey))}
    </div>
    <div class="finish">
      <button type="button" class="print" data-act="print" data-v="" ${blocked ? 'disabled' : ''}>Print ${pages > 1 ? `${pages} pages` : 'sheet'}${state.withKey ? ' and answers' : ''}${!blocked && !sheet.reviewed ? '<small>Draft: Hindi not reviewed yet</small>' : ''}</button>
    </div>`;
  $('.dado .options').scrollTop = scroll;
}

/** Lets each question on a page be tapped to change it. */
function makeTappable(root: HTMLElement) {
  if (showKey) return;
  root.querySelectorAll<HTMLElement>('li[data-slot]').forEach((li) => {
    li.dataset.act = 'select';
    li.dataset.v = li.dataset.slot;
    li.tabIndex = 0;
    li.setAttribute('role', 'button');
    li.setAttribute('aria-pressed', String(Number(li.dataset.slot) === selected));
  });
}

/** The bar for changing one question, wherever the sheet is being looked at. */
function renderFix() {
  document.querySelectorAll('.fix').forEach((el) => el.remove());
  if (showKey || emptyGroup || sheet.stream.blocked) return;
  const number = inOrder(sheet).findIndex((x) => x.slot === selected) + 1;
  const bar = `<div class="fix${number ? '' : ' hint'}">${number
    ? `<b>Question ${number}</b>${button('swap', '', 'Swap')}${button('remove', '', 'Remove', undefined, sheet.spec.picks.length < 2 ? 'disabled' : '')}${button('select', '', 'Done')}`
    : '<span>Tap any question to swap or remove it</span>'}</div>`;
  $($<HTMLDialogElement>('.zoom').open ? '.zoom' : '.wall').insertAdjacentHTML('beforeend', bar);
}

function renderZoom() {
  const full = $('.zoom .full');
  const html = (showKey ? keyPages(sheet) : sheetPages(sheet)).join('');
  if (full) full.innerHTML = html;
  else $('.zoom').innerHTML = `<header>${button('close', '', 'Close')}</header><div class="full">${html}</div>`;
  makeTappable($('.zoom'));
}

function renderChooser() {
  const { stream, spec } = sheet;
  const on = new Set(spec.picks);
  const full = !withOneMore(sheet);
  const list = stream.items.map((item, i) => ({ i, label: item.label ?? item.key }));
  const long = Math.max(...list.map((x) => x.label.length)) > 14;
  $('.chooser').innerHTML = `<div class="sheetboard">
    <header><h2>Choose the ${stream.choose}</h2>${button('close', '', 'Done')}</header>
    <p>${plural(spec.picks.length, 'question')} on the sheet.${full ? ' That is the most a sheet can hold: take one off to add another.' : ' Tap to add or take off.'}</p>
    ${button('clear', '', 'Clear all but the first')}
    <div class="keys${long ? ' longkeys' : ' wordkeys'}" lang="hi">${list.sort((a, b) => a.label.localeCompare(b.label, 'hi', { numeric: true })).map(({ i, label }) => button('item', i, label, on.has(i), !on.has(i) && full ? 'disabled' : '')).join('')}</div></div>`;
}

function tally(taught: Set<string>) {
  const sections = current().pack.taught!.sections;
  const count = (i: number) => sections[i].sets.flatMap((s) => s.tokens).filter((t) => taught.has(t.id)).length;
  const rest = sections.slice(1).reduce((sum, _, i) => sum + count(i + 1), 0);
  return `${plural(count(0), 'letter')}${rest ? `<span class="roomy">, ${plural(rest, 'sign')}</span>` : ''}`;
}

const picked = () => {
  const { pack, skill } = current();
  return { pack: pack.id, group: emptyGroup || skill.group };
};

/** Every sheet for the chosen group and subject, in teaching order. */
function skillList() {
  const { pack, group } = picked();
  const { skill } = current();
  return `<ol>${skillsFor(pack, group).map((k) =>
    `<li>${button('skill', k.code, `<b>${k.name.en}</b><span lang="hi">${k.name.hi}</span>`, k.code === skill.code)}</li>`).join('')}</ol>`;
}

const chevron = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>';

function renderBoard() {
  const { pack, group } = picked();
  const { skill } = current();
  const list = $('.board .list');
  const scroll = list?.scrollTop ?? -1;
  $('.board').innerHTML = `
    <div class="who">
      <span class="label">Group</span><span class="label">Subject</span>
      <div class="groups" role="group" aria-label="Group">${groups.map((g) => button('group', g.id, `<b><i>Group </i>${g.id}</b><span>${g.about}</span>`, g.id === group, `aria-label="${g.name}"`)).join('')}</div>
      <div class="subjects" role="group" aria-label="Subject">${packs.map((p) => button('pack', p.id, p.name.en, !emptyGroup && p.id === pack, emptyGroup ? 'disabled' : '')).join('')}</div>
    </div>
    ${emptyGroup ? '' : `
      <button type="button" class="now" data-act="pick" data-v="" aria-haspopup="dialog"><span><span lang="hi">${skill.name.hi}</span><b>${skill.name.en}</b></span><em>All sheets ${chevron}</em></button>
      <div class="list">${skillList()}</div>`}
    ${button('code', '', 'Reprint from a sheet code')}`;
  const fresh = $('.board .list');
  if (!fresh) return;
  if (scroll >= 0) fresh.scrollTop = scroll;
  const row = fresh.querySelector<HTMLElement>('[aria-pressed="true"]');
  // Bring the chosen sheet into view without moving the page.
  if (row && (row.offsetTop < fresh.scrollTop || row.offsetTop + row.offsetHeight > fresh.scrollTop + fresh.clientHeight)) fresh.scrollTop = row.offsetTop - 60;
}

function renderPicker() {
  const { pack, group } = picked();
  $('.picker').innerHTML = pickerMode === 'list'
    ? `<div class="sheetboard"><header><h2>Group ${group}, ${packs.find((p) => p.id === pack)!.name.en}</h2>${button('close', '', 'Close')}</header>
        ${skillList()}${button('code', '', 'Reprint from a sheet code')}</div>`
    : `<div class="sheetboard"><header><h2>Reprint a sheet</h2>${button('close', '', 'Close')}</header>
        <form class="codeform"><label for="code">Type the code from the bottom left of the printed page</label>
          <div><input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="MC01-…" /><button>Open sheet</button></div>
          <p role="alert">${codeError}</p></form></div>`;
}

function renderLetters() {
  const { pack, skill } = current();
  const taught = new Set(taughtFor(state, pack, skill.group));
  const group = groups.find((g) => g.id === skill.group)!;
  $('.letters').innerHTML = `<div>
    <header><h2>${pack.taught!.title}, ${group.name}</h2>${button('close', '', 'Done')}</header>
    <p>Tick what this group has learnt. Sheets will only use these.</p>
    ${pack.taught!.sections.map((s) => `<section><h3>${s.label}</h3>${s.sets.map((set, i) => {
      const all = set.tokens.every((t) => taught.has(t.id));
      return `<div class="set"><button type="button" class="all" data-act="set" data-v="${s.id}:${i}" aria-pressed="${all}"><span>${set.label}</span><u>${all ? 'Clear' : 'Tick all'}</u></button>
        <div class="keys" lang="hi">${set.tokens.map((t) => button('token', t.id, t.show ?? t.id, taught.has(t.id))).join('')}</div></div>`;
    }).join('')}</section>`).join('')}</div>`;
}

/** Scales the A4 page to the space on the wall. */
function fit(at = $('.stage').scrollTop / $('.stage').scrollHeight) {
  const stage = $('.stage');
  const papers = document.querySelectorAll<HTMLElement>('.paper');
  if (!papers.length) return;
  const style = getComputedStyle(stage);
  const w = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  // With more than one page, the top of the next one shows, so it is clear there is more to see.
  const h = stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - (papers.length > 1 ? 24 : 0);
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
  const title = document.title;
  // Browsers use the title as the file name for "Save as PDF".
  document.title = `${sheet.code} ${sheet.skill.name.en}`;
  addEventListener('afterprint', () => { document.title = title; }, { once: true });
  window.print();
}

function openDialog(name: string) {
  const d = $<HTMLDialogElement>(`dialog.${name}`);
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}

function reseed() {
  state.seed = newSeed();
  state.picks = undefined;
  selected = undefined;
  showKey = false;
  toTop = true;
}

function useSkill(code: string) {
  const { pack, skill } = findSkill(code);
  state.pinned = undefined;
  emptyGroup = '';
  state.last[`${pack.id}:${skill.group}`] = code;
  if (code !== state.skill) { state.skill = code; reseed(); }
}

/** Switches group or subject straight to the sheet last used there, or the first one. */
function goTo(packId: string, group: string) {
  useSkill(state.last[`${packId}:${group}`] ?? skillsFor(packId, group)[0].code);
}

const edit = (change: () => void) => { unpin(state); change(); };

/** Changes a setting. The questions are made again, so any chosen by hand are let go. */
function put(id: string, value: Value) {
  edit(() => {
    const setup = setupFor(state);
    state.setups[state.skill] = { ...setup, values: change(state.skill, setup.level, setup.values, id, value) };
    state.picks = undefined;
    selected = undefined;
  });
}
function putPicks(picks: number[] | null, full = false) {
  if (!picks?.length) return;
  edit(() => {
    state.setups[state.skill] = { ...setupFor(state), count: picks.length, pages: generateSheet({ ...sheet.spec, picks }).pages.length, full };
    state.picks = picks;
  });
}
const setCount = (n: number) => putPicks(withCount(sheet, n));
const setPages = (n: number) => putPicks(withPages(sheet, Math.max(1, n)), true);
function setNumber(act: string, id: string, n: number) {
  if (!Number.isFinite(n)) return;
  if (act === 'count') { setCount(n); return; }
  if (act === 'pages') { setPages(n); return; }
  const [name, end] = id.split(':');
  const range = [...sheet.spec.values[name] as [number, number]] as [number, number];
  const s = current().settings.find((x) => x.id === name)!;
  const [min, max] = widest(current().skill.code, s, sheet.spec.values) ?? (s.type === 'range' ? [s.min, s.max] : range);
  // Say why, when a typed number is not kept.
  if (n > max || n < min) tooFar = { id: name, text: n > max ? `${max} is the most here` : `${min} is the least here` };
  n = Math.min(max, Math.max(min, n));
  range[Number(end)] = n;
  // Pushing one end past the other takes it along.
  if (range[0] > range[1]) range[1 - Number(end)] = n;
  put(name, range);
}

const actions: Record<string, (v: string) => void> = {
  pick() { pickerMode = 'list'; openDialog('picker'); },
  code() { pickerMode = 'code'; codeError = ''; openDialog('picker'); },
  group(v) {
    if (groups.find((g) => g.id === v)!.note) { emptyGroup = v; return; }
    goTo(current().pack.id, v);
  },
  pack: (v) => goTo(v, picked().group),
  skill(v) { useSkill(v); $<HTMLDialogElement>('.picker').close(); },
  close: () => document.querySelectorAll('dialog').forEach((d) => d.close()),
  page: (v) => { showKey = Boolean(v); selected = undefined; toTop = true; },
  reseed: () => edit(reseed),
  options: () => { optionsOpen = !optionsOpen; },
  level: (v) => edit(() => {
    const { pages, full } = setupFor(state);
    state.setups[state.skill] = { ...startFrom(state.skill, v as 'easier' | 'harder'), ...(full && { pages, full }) };
    state.picks = undefined; selected = undefined; }),
  count: (v) => setCount(sheet.spec.picks.length + Number(v.split(':')[1])),
  pages: (v) => setPages(sheet.pages.length + Number(v.split(':')[1])),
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
  select(v) { selected = v === '' || Number(v) === selected ? undefined : Number(v); },
  swap() { if (selected !== undefined) putPicks(withSwap(sheet, selected)); },
  remove() {
    const { picks } = sheet.spec;
    if (selected === undefined || picks.length < 2) return;
    const next = picks.filter((_, i) => i !== selected);
    selected = undefined;
    putPicks(next);
  },
  choose() { openDialog('chooser'); renderChooser(); },
  item(v) {
    const at = Number(v);
    const { picks } = sheet.spec;
    const next = picks.includes(at) ? picks.filter((p) => p !== at) : [...picks, at];
    if (next.length <= MAX_QUESTIONS) putPicks(next);
  },
  clear: () => putPicks(sheet.spec.picks.slice(0, 1)),
  example: (v) => edit(() => { state.example = Boolean(v); state.picks = state.picks && [...state.picks]; }),
  digits: (v) => edit(() => { state.devanagariDigits = Boolean(v); }),
  key: (v) => { state.withKey = Boolean(v); },
  letters() { edit(() => {}); openDialog('letters'); renderLetters(); },
  tick: (v) => edit(() => changeTaught((set) => v.split(' ').forEach((t) => set.add(t)))),
  token: (v) => changeTaught((set) => { if (!set.delete(v)) set.add(v); }),
  set(v) {
    const [id, i] = v.split(':');
    const tokens = current().pack.taught!.sections.find((s) => s.id === id)!.sets[Number(i)].tokens.map((t) => t.id);
    changeTaught((set) => {
      const all = tokens.every((t) => set.has(t));
      tokens.forEach((t) => (all ? set.delete(t) : set.add(t)));
    });
  },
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
};

const split = (v: string): [string, string] => [v.slice(0, v.indexOf(':')), v.slice(v.indexOf(':') + 1)];

function changeTaught(change: (set: Set<string>) => void) {
  const { pack, skill } = current();
  const set = new Set(taughtFor(state, pack, skill.group));
  change(set);
  setTaught(state, pack, skill.group, set);
}

document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  if (target instanceof HTMLDialogElement) { target.close(); return; }
  const hit = target.closest<HTMLElement>('[data-act]');
  if (!hit) return;
  const { act, v = '' } = hit.dataset;
  tooFar = undefined;
  actions[act!](v);
  if (act !== 'print') render();
});

$('.zoom').addEventListener('close', () => { selected = undefined; render(); });

document.addEventListener('keydown', (e) => {
  const target = e.target as HTMLElement;
  if (target.matches('li[data-act]') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); target.click(); }
  if (target.matches('input[data-num]') && e.key === 'Enter') target.blur();
});

document.addEventListener('change', (e) => {
  const target = e.target as HTMLInputElement;
  tooFar = undefined;
  if (target.dataset.num) setNumber(target.dataset.num, target.dataset.v!, parseInt(target.value.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)), 10));
  else if (target.dataset.set) put(target.dataset.set, target.value);
  else return;
  render();
});

function openCode(text: string): boolean {
  const spec = decodeSpec(text);
  if (!spec) return false;
  state.pinned = spec;
  emptyGroup = '';
  selected = undefined;
  showKey = false;
  toTop = true;
  return true;
}

document.addEventListener('submit', (e) => {
  e.preventDefault();
  const typed = $<HTMLInputElement>('#code').value;
  if (openCode(typed)) {
    codeError = '';
    $<HTMLDialogElement>('.picker').close();
    render();
    return;
  }
  codeError = 'That code does not match any sheet. Check each letter and number against the printed page.';
  renderPicker();
  $<HTMLInputElement>('#code').value = typed;
  $('#code').focus();
});

// A link ending in #CODE opens that sheet, so codes can be shared in a message.
const fromLink = () => { if (location.hash.length > 1 && openCode(decodeURIComponent(location.hash.slice(1)))) render(); };
addEventListener('hashchange', fromLink);

render();
fromLink();

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
