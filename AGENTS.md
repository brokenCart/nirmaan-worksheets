# Notes for coding agents

Read `README.md` first: it covers what the app is, how to change the content, and how to keep old sheet codes working. This file has only what an agent also needs.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app |
| `npm test` | All tests, about 30 seconds |
| `npx vitest run tests/code.test.ts` | One test file |
| `npm run build` | Checks types, then builds `dist/` |
| `npm run pdfs` | Prints every sheet and reports clipped or overlapping content |
| `npm run pdfs -- H` | The same for one subject: `H` for Hindi, `M` for maths |

Before saying a change is done, run `npm test` and `npm run build`. The tests do not check types; the build does. If you changed `src/sheet`, `kinds.json`, or how questions are made, run `npm run pdfs` too.

**Pushing to `main` publishes the site.** Volunteers use it. Commit or push only when the person asks.

## Rules that are easy to break

- **A printed sheet must come back the same from its code.** Codes hold positions in lists, so never delete or reorder entries, options, letters or skill codes, even to tidy up. The README has the steps for adding and retiring them.
- **If a test on old codes fails, the code is wrong, not the test.** Never edit `tests/old-codes.json`. The snapshot in `tests/__snapshots__` may change for only two reasons: a spelling was fixed, or content was added under a raised `contentVersion`. Check that the difference is just that, and tell the person, before running `npx vitest run -u`.
- **Never use `Math.random` for what is on a sheet.** Use `ctx.rng('label')`. Each label has its own generator, so give a new choice a new label instead of drawing more numbers from an existing one, which changes old sheets.
- **Asking for more questions must not change the ones already there.** See `Stream` in `src/core/types.ts`.
- **`src/core` knows nothing about any subject.** Anything about Hindi or maths goes in `src/packs/<subject>`.
- **The app and the printed sheet share no class names,** because both stylesheets load on one page. `tests/code.test.ts` checks this. For the same reason, do not style bare elements such as `svg` or `li` in `app.css`.
- **Never set `"reviewed": true` yourself.** It means a person who reads Hindi has approved the entry. New Hindi starts at `false`.
- **Do not write `needs` by hand.** `npm run tag` fills it in from the spelling.
- **No real child's name or details,** in content, tests or examples.
- **It has to work offline.** No server, no outside fonts, scripts or images, and no dependencies in the app itself: everything in `package.json` is for development.

## Two words that look alike

`Level` in the code is `easier` or `harder`, where a sheet's settings start. The levels 1 to 5 that people see are `rung`.

## The screen

- `src/app/main.ts` keeps one `state`, and `render()` draws the screen again from it after every action. Buttons carry `data-act` and `data-v`, and `actions` has a function for each `data-act`. Change `state` in an action, not the page.
- In `app.css`, plain rules are for phones, and `@media (min-width: 1080px)` holds the laptop layout. `--tap`, `--rim` and `--round` at the top set button height, edges and corners on both.
- Many volunteers use it on a phone. Keep text contrast at 7:1 or more, so it can be read in sunlight, and check at 320 and 390 px wide as well as 1366.
- `src/app/tour.ts` points at real controls by selector and names them in its text. After moving or renaming a control, update it, and go through the practice run on a phone-sized and a wide screen. No test covers this.
- What volunteers have saved is in `localStorage`. If its shape changes, `loadState` in `src/app/state.ts` must still read the old one.

## Style

- Imports name the file with its ending: `./state.ts`.
- Comments say why, in plain English, and only where the code cannot.
- Words on the screen are short and simple, in sentence case, and say what a tap does.
- Commit messages start with a verb and say what changed for the person using the app: "Slide across letters and words to tick several".
