# Notes for coding agents

Read `README.md` first: it covers what the app is, and how to change the content. This file has only what an agent also needs.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app |
| `npm test` | All tests, about 30 seconds |
| `npx vitest run tests/sheet.test.ts` | One test file |
| `npm run build` | Checks types, then builds `dist/` |
| `npm run pdfs` | Prints every sheet and reports clipped or overlapping content |
| `npm run pdfs -- H` | The same for one subject: `H` for Hindi, `M` for maths |

Before saying a change is done, run `npm test` and `npm run build`. The tests do not check types; the build does. If you changed `src/sheet`, `kinds.json`, or how questions are made, run `npm run pdfs` too.

**Pushing to `main` publishes the site.** Volunteers use it. Commit or push only when the person asks.

## Rules that are easy to break

- **A sheet must stay the same until it is changed.** It is made again from its settings and seed after every tap. It does not have to survive an update to the app, so content can be added, reordered or deleted freely.
- **Never use `Math.random` for what is on a sheet.** Use `ctx.rng('label')`. Each label has its own generator, so one choice never disturbs another.
- **Asking for more questions must not change the ones already there.** See `Stream` in `src/core/types.ts`.
- **`src/core` knows nothing about any subject.** Anything about Hindi or maths goes in `src/packs/<subject>`.
- **The app and the printed sheet share no class names,** because both stylesheets load on one page. `tests/sheet.test.ts` checks this. For the same reason, do not style bare elements such as `svg` or `li` in `app.css`.
- **Never set `"reviewed": true` yourself.** It means a person who reads Hindi has approved the entry. New Hindi starts at `false`.
- **Do not write `needs` by hand.** `npm run tag` fills it in from the spelling.
- **No real child's name or details,** in content, tests or examples.
- **It has to work offline.** No server, no outside fonts, scripts or images, and no dependencies in the app itself: everything in `package.json` is for development.

## Headings and levels

Topics are listed under headings, called `areas` in the code. There are no numbered levels. `Level` in the code is `easier` or `harder`, where a sheet's settings start.

## One topic or several

A `Sheet` is one topic. A `Paper` is what gets printed: one `Sheet`, or several laid out together by `makePaper`. In `main.ts`, `sheets` is everything on the screen, `sheet` is the topic the settings are for, and `paper` is what is shown and printed. `tests/mix.test.ts` covers this.

## The screen

- `src/app/main.ts` keeps one `state`, and `render()` draws the screen again from it after every action. Buttons carry `data-act` and `data-v`, and `actions` has a function for each `data-act`. Change `state` in an action, not the page.
- In `app.css`, plain rules are for phones, and `@media (min-width: 1080px)` holds the laptop layout. `--tap` and `--round` at the top set button height and corners on both. On a phone the bar at the bottom has everything in the order a sheet is made: Topic, Letters (Hindi only), Settings, Print. On a laptop each is a button above the sheet that opens a small box (`Prop` in `main.ts`).
- Many volunteers use it on a phone. Keep text contrast at 7:1 or more, so it can be read in sunlight, and check at 320 and 390 px wide as well as 1366.
- There is a light and a dark theme (`src/app/theme.ts`). Every colour that differs is a token at the top of `app.css`, set once for each, so use a token and never a colour in a rule. The sheet stays white with black print in both, on the screen and on paper. `tests/theme.test.ts` checks the contrast of both.
- `src/app/tour.ts` points at real controls by selector and names them in its text. `poseFor` in `main.ts` sets the screen up for each step. After moving or renaming a control, update both, and go through the practice run on a phone-sized and a wide screen, once with Next alone and once using each control. No test covers this.
- A sheet opened from a link is shown in place of the volunteer's own work, which waits in `own` in `main.ts`. Nothing is saved until they go back. Anyone can write a link, so `readLink` must check everything in it.
- What volunteers have saved is in `localStorage`. If its shape changes, `loadState` in `src/app/state.ts` must still read the old one.

## Style

- Imports name the file with its ending: `./state.ts`.
- Comments say why, in plain English, and only where the code cannot.
- Words on the screen are short and simple, in sentence case, and say what a tap does.
- Commit messages start with a verb and say what changed for the person using the app: "Slide across letters and words to tick several".
