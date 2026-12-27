# Nirmaan Worksheets

Makes printable A4 worksheets in Hindi and maths, with answer keys, for volunteers teaching small groups.
It is a static web app: no server, no login, no AI, and it works offline after the first visit.

**Use it: https://nirmaan-worksheets.vercel.app/**

## Run it

```
npm install
npm run dev        # work on it
npm test           # maths, Hindi letters, page layout
npm run build      # makes dist/, ready to upload
```

Every push to `main` is tested and, if it passes, published by Vercel (`vercel.json`). The tests are part of the build there, so a version that fails them never goes live. To host it elsewhere, upload `dist/` to any free static host (Netlify, Cloudflare Pages). It works from any folder. Offline use needs https.

`npm run pdfs` prints every skill to `pdf-out/` and checks for clipped or overlapping content. `npm run pdfs:all` also checks full pages of every question type and 25 random settings per skill. Both need `npx playwright install chromium` once.

## Links, reports, updates and the dark theme

- **Share** makes a link that holds the whole sheet (`src/app/link.ts`), so no server is needed. Opening one never touches the volunteer's own sheets or ticks. A link may stop working, or show other questions, after an update to the app.
- **Report a mistake** writes an email with the sheet's link in it, to the address in `REPORT_TO` in `src/app/send.ts`. A WhatsApp number can be added there too. That file is public. With both empty, the volunteer chooses who to send it to.
- **Light or dark** follows the device until someone taps the moon or sun at the top. Sheets are always white, and print the same in both.
- When a new version has been published, the app says so and offers Refresh.
- The description and picture shown when the site's link is sent in a message are in `index.html` and `public/preview.png`. They hold the site's address, so change it there if the site moves.

## Change the content

Everything a sheet says is JSON in `src/packs/<subject>/`.

| To change | Edit | Then run |
|---|---|---|
| Skills, their heading and order, question types, settings and limits | `<subject>/skills.json` | `npm test` |
| Instructions, and the space each question type takes | `<subject>/kinds.json` | `npm test`, `npm run pdfs:all` |
| Words, number names, sentences, stories | `hindi/*.json` | `npm run tag`, `npm test` |
| Opposites, masculine and feminine, one and many | `hindi/pairs.json` | `npm run tag`, `npm test` |
| Which words have a drawing | `hindi/word-pictures.json`, `src/sheet/drawings.ts` | `npm test` |
| Word problems, price list questions | `maths/templates.json`, `maths/shop.json` | `npm test` |
| Word problems with fractions, units, times, rates, trade, area and equations. `how` names the sum, in `problems.ts` | `maths/problems.json` | `npm test` |
| Days, months and calendar questions | `maths/calendar.json` | `npm test` |
| Things to choose a unit for | `maths/measures.json` | `npm test` |
| Names of shapes and angles, graphs and the questions about them | `maths/shapes.json`, `maths/graphs.json` | `npm test` |
| Pie charts, double bars, line graphs and histograms | `maths/charts.json` | `npm test` |
| Words to turn into expressions, true or false about shapes, direct or inverse, how likely | `maths/statements.json` | `npm test` |
| Nouns with their usual prices, names | `maths/word-parts.json` | `npm test` |
| Letters to tick, letter pictures | `hindi/letters.json` | `npm test` |

Topics are listed under headings such as Matras or Money and time. These are `areas` in the pack's `index.ts`, and `area` in `skills.json` says which one a skill is under. There can be as many as are needed. Under each heading, skills are listed easiest first. A skill can move to another heading at any time, because its `code` says nothing about headings. A new skill takes the next free number in its subject (`H29`, `M122`), wherever it goes in the list. In Hindi there are two sets of ticked letters, listed in `taught.ticks`, and `ticks` in `skills.json` says which one a skill uses. Phones save ticks under the set's `id`, so never change it.

In `skills.json`, `also` has other words people may search for a skill by, such as "plus" and "jod" for adding. They are never shown. `kinds` lists the question types a skill offers, and `settings` lists its other settings: a `range` of numbers, `one` choice or `many`. `easier` and `harder` are only starting values. A range with `follows` (the answers to a sum) is worked out again, by a rule in the pack's `index.ts`, whenever the settings it follows change. All sums and answers are made by code from these settings.

`row` in `kinds.json` is the least height of a question in mm. Sheets fill pages from these heights (`src/core/generate.ts`), so if a question is given too little, `npm run pdfs:all` reports it.

In a word problem, `{a}` is a number, `{thing}` a noun and `{thing?थे|थीं}` picks the form that agrees with it. `nums` gives sensible limits, `things` the nouns that make sense, and `steps` the working, from which the answer is computed (`r` is the result so far, `r1` and `r2` those of earlier steps). `"wide": true` marks a story that multiplies or divides past the tables. `"twist": "extra"` marks one with a number that is not needed: call that number `{d}`, and leave it out of `steps`.

In `pairs.json`, `notWith` lists words that could also pass as an answer, so they are never printed as a wrong choice.

- **Reviewing:** new Hindi starts with `"reviewed": false`, and sheets that use it carry a Draft line. `npm run review-list` writes what is left to `REVIEW.md`. Set `true` once a Hindi reader has approved the entry.
- **Never put a real child's name or details here.** Names in word problems are made up.

## Sheets with several topics

"Several topics on one sheet", above the list of topics (on a phone, tap Topic first), puts any number of skills on one sheet, from either subject. Each topic has its own settings, and ordinary sheets are not changed by them.

- Every topic can be taken off, one by one or with "Clear all". Print is then off until one is chosen.
- Questions with the same instruction share one heading, so adding and subtracting can sit under one. A story or price list keeps its own questions below it.
- A topic starts with only the first question type in its `easier` or `harder` list, because every type takes a heading and an example. `"together": true` in a skill's `kinds` keeps them all, as for questions about one story.
- The sheet starts with the fewest pages that give each topic about three questions, and shares the room equally.

## What can be changed freely

Words, sentences, stories, letters, question types and settings can be added, reordered or deleted at any time. A sheet cannot be made again after it has been printed: to keep one, save it as a PDF.

- Phones remember the sheet that is open and what was chosen, so an update can change its questions. Nothing breaks: anything that no longer exists is dropped.
- That is saved under each skill's `code` and the `id` of its settings and options, so do not give an old one a new meaning.
- The label on a sheet, such as `K7P2`, is only for matching it to its answer key.

## Add a subject

Make `src/packs/english/` with an `index.ts` that exports a `SubjectPack` (see `src/core/types.ts`, and `maths/` for a small example). The app finds it by itself.

## The practice run

On the first visit a line at the top offers a look around. "How to use this app" ("Help" on a phone) has it too, and a list for seeing one thing at a time. It uses a practice sheet, so nothing done in it is saved, and their own sheet and ticks come back at the end.

The steps are at the top of `src/app/tour.ts`. Each one points at a real control by its selector. The control works, and Next goes on without it. After renaming or moving a control, go through the run once on a phone-sized screen and once on a wide one.

## Where things are

- `src/core`: types, random generator, generation. Knows nothing about any subject.
- `src/packs`: one folder per subject, with its content and question types.
- `src/sheet`: the printed page and line drawings.
- `src/app`: the screen.
- `AGENTS.md`: rules for AI coding agents, and a short guide to the code for anyone new to it.

## Licence

[MIT](LICENSE): anyone may use, change and share this. The bundled fonts (Noto Sans Devanagari, Inter) are under the SIL Open Font License instead; see `public/fonts`.
