# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Volunteers with Nirmaan who teach Hindi and maths to small groups of children. Each child can be at a different level in each subject. Volunteers make sheets on phones and laptops about equally, sometimes outdoors in sunlight, and many are new to the app.

## Product Purpose

Makes printable A4 worksheets with answer keys. A volunteer chooses a topic, checks the sheet, changes anything that does not suit the group, and prints. Success is a new volunteer reaching a sheet that suits their group without help.

## Positioning

Hindi sheets use only the letters and signs a group has been taught. Any single question can be swapped or removed while the rest stay the same. Sums and answers are worked out by code from the settings.

## Operating Context

Used while preparing for a class, then printed or saved as a PDF. Works offline after the first visit, with no login and no server. A label on each sheet matches it to its answer key.

## Capabilities and Constraints

- Two subjects, Hindi and maths, each with five named levels, and topics in teaching order.
- One topic or several on a sheet, from any level and either subject.
- Settings per topic: questions, pages, difficulty, number ranges, question types. Per sheet: solved example, numerals, answer key.
- A sheet can be shared as a link, and a mistake reported by email.
- No server, outside fonts, scripts or images, and no runtime dependencies.
- The printed sheet is a separate design with its own stylesheet. It is not part of the app's look.
- New Hindi stays marked as a draft until a Hindi reader has approved it.
- What volunteers have saved on their device must keep working.
- A practice run points at real controls by selector and names them in its text. It never makes anyone tap something to go on.

## Brand Commitments

The name "Nirmaan Worksheets" and the logo in `public/nirmaan-logo.png`, unaltered. Words on the screen are short, simple, in sentence case, and say what a tap does.

## Evidence on Hand

The real topics, words and questions in `src/packs`, and the line drawings in `src/sheet/drawings.ts`. There are no testimonials, usage figures or photographs. Do not invent any, and never use a real child's name or details.

## Product Principles

1. The sheet is what matters: every control should show its effect on it.
2. A first-time volunteer should see where to start.
3. Reaching a topic takes as few steps as possible.
4. Controls used every time come before those used now and then.
5. Phones and laptops matter equally.

## Accessibility & Inclusion

Text contrast of 7:1 or more, so it can be read in sunlight. Works at 320 and 390 px wide as well as on laptops. Works by keyboard. Devanagari must be as easy to read as the English beside it.
