---
name: Nirmaan Worksheets
description: A quiet page that a worksheet sits on
colors:
  ink: "#2f2e2b"
  soft: "#4f4d48"
  page: "#ffffff"
  side: "#f7f7f5"
  fill: "#f1f1ee"
  on: "#e6e5e1"
  edge: "#85827b"
  pen: "#17549b"
  deep: "#0f3f78"
  tint: "#e4eefa"
typography:
  title:
    fontFamily: "App, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.018em"
  heading:
    fontFamily: "App, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.012em"
  body:
    fontFamily: "App, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "App, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.35
  lead:
    fontFamily: "App, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.4
  side-note:
    fontFamily: "App, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.45
  letter-key:
    fontFamily: "App, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.2
rounded:
  paper: "2px"
  tick: "4px"
  inner: "6px"
  group: "8px"
  switch: "12px"
  control: "7px"
  print: "9px"
  dialog: "14px"
components:
  print:
    backgroundColor: "{colors.pen}"
    textColor: "{colors.page}"
    rounded: "{rounded.print}"
    padding: "4px 16px"
  print-hover:
    backgroundColor: "{colors.deep}"
  setting:
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "34px"
  setting-open:
    backgroundColor: "{colors.on}"
  topic-chosen:
    backgroundColor: "{colors.on}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
---

# Design System: Nirmaan Worksheets

## Overview

**Creative North Star: "The Quiet Page"**

The app is a quiet page that a worksheet sits on. The list of topics is plain text on light grey, the page is white, and every setting is a small grey button that says what it is now and opens only when it is needed. The sheet is the one picture on the screen.

It is used by volunteers, many of them new, on phones in daylight and on laptops. So text is dark, controls are easy to hit, and each screen has one main action: Print. Earlier rounds with small pictures of sheets, a panel of settings beside the sheet, and several colours were turned down as crowded, boxy and childish.

**Key Characteristics:**

- One blue, for Print and for what is switched on
- Settings say what they are now, “Questions 5”, “Difficulty Easier”, and an arrow shows that they open
- No borders around controls, only a grey ground
- The printed sheet is the only picture

This is about the app. The printed sheet has its own styles in `src/sheet/sheet.css`. The tokens are at the top of `src/app/app.css`.

## Colors

Warm greys and one blue.

### Primary

- **Pen Blue** (#17549b): Print, what is ticked or on, and links.
- **Deep Blue** (#0f3f78): Print while pointed at or pressed.
- **Blue Tint** (#e4eefa): The question being changed, and news about the page.

### Neutral

- **Ink** (#2f2e2b): All main text.
- **Soft Ink** (#4f4d48): Labels, hints, and the subject in headings of search results.
- **White** (#ffffff): The page, dialogs and the sheet.
- **Side Grey** (#f7f7f5): The list of topics, and behind the sheet while settings are open on a phone.
- **Control Grey** (#f1f1ee): The ground of a control.
- **Chosen Grey** (#e6e5e1): The chosen topic or subject, and an open setting.
- **Line Grey** (#cfcdc7): The line between two groups of topics.
- **Outline Grey** (#85827b): Outlines of tick boxes, and a switch that is off.

### Dark

The same names with other values, in the second list at the top of `app.css`.

| | Dark | |
|---|---|---|
| Ink, Soft Ink | #eceae5, #c9c6bf | |
| Page | #1e1d1b | |
| Raised | #282724 | Dialogs and what opens over the page. White in light |
| Side Grey, and a control on it | #171614, #262522 | |
| Control Grey, Chosen Grey | #33312e, #403e39 | |
| Picked | #504d47 | The chosen one of a few short options. White in light |
| Pen Blue, Deep Blue | #9cc5f8, #c0dbfc | Light, so it can be read as a link too. Text on it is #10233b |
| Blue Tint | #1f3550 | News only |

**The Paper Stays White Rule.** The sheet, and the question marked on it, look the same in both themes, as that is what will be printed. The logo has a file of its own for dark, `public/nirmaan-logo-dark.png`, where the dark blue letters are Ink and the see-through parts of the four pictures are filled white.

### Named Rules

**The One Blue Rule.** Blue means Print, on, or a link. It never decorates.

**The Seven to One Rule.** All text that can be used has a contrast of 7:1 or more against what is behind it.

## Typography

**Font:** `App`, which is Inter for Latin letters and Noto Sans Devanagari for Hindi, both bundled. Hindi uses the same files as the printed sheet.

### Hierarchy

- **Title** (600, 1.75rem, 1.25): the topic, on a laptop. On a phone it is 1.375rem.
- **Heading** (600, 1.375rem, 1.3): the name of a dialog.
- **Body** (400, 1rem, 1.45): everything else. On a laptop it is 0.9375rem.
- **Lead** (600, 1.125rem, 1.4): the parts of Settings and of the letters. At 400 it is the message on an empty page.
- **Side note** (400, 0.9375rem, 1.45): short lines beside something else, such as “3 topics chosen”.
- **Letter key** (400, 1.5rem, 1.2): one Hindi letter to tick.
- **Label** (400, 0.875rem, 1.35): hints under a control. Headings in the list of topics are the same size at 500.

**The Bold Means Chosen Rule.** Weight 600 is for headings, values that are chosen, and Print. Nothing else.

## Layout

- **Phone:** the topic's name at the top, the whole sheet in the middle, and a bar by the thumb in the order a sheet is made: Topic, Letters (Hindi only), Settings, Print. Settings open below the sheet, so each change can be seen, and Done, Back or a tap on the sheet puts them away.
- **Laptop, from 1080px:** the list of topics at the left, 288px wide. The page has the title and Print, then the settings as a row of buttons, then the sheet.
- **From 1200px:** Sheet, Answers and New questions sit either side of the sheet, which leaves it more height.
- **From 1600px:** everything is an eighth larger.

## Elevation & Depth

Flat, with greys to tell areas apart.

- **Lift** (`0 0 0 1px #2f2e2b1a, 0 4px 18px #2f2e2b17`): the sheet and the practice card.
- **Open** (`0 0 0 1px #2f2e2b1f, 0 10px 34px #2f2e2b2b`): an open setting, and the bar for changing one question.

**The Only What Floats Rule.** Only the sheet and things that open over the page have a shadow.

## Shapes

Corners are 7px on controls, 9px on the large buttons and what opens over the page, and 14px on dialogs. A group of choices has 8px, so the 6px of the choices inside sit evenly in it. The sheet has 2px, so it still looks like paper. Tick boxes are square and single choices are round.

## Components

- **Setting:** its name in Soft Ink, its value in Ink and a small down arrow, on a Control Grey ground, so it is plain that it can be changed. Pointed at or open it is Chosen Grey, and open its arrow points up. It opens a small box under it, and Escape or a tap elsewhere closes it.
- **Topic:** one line of text. The chosen one is bold on Chosen Grey. With several topics on one sheet, each has a tick box.
- **Heading in the list:** a name such as Matras at 600, with a line above it. The heading stays at the top while its topics scroll by.
- **Search:** above the topics, on a grey ground. It looks in every subject, and what it finds is still listed under its headings.
- **Print:** Pen Blue, with a second line that says what will print. With nothing to print it is Control Grey.
- **Help, reporting and GitHub:** an icon and a few words on a grey ground, at the bottom of the list of topics. On a phone, Help is at the top and has the other two inside it. Reporting is also above the enlarged sheet.
- **How to use:** a look around in a few steps, then a list for seeing one thing at a time. The control and the sheet stay lit and the rest is dimmed, so what a control does can be seen. The control works, and Next never waits for it.
- **Go to a heading:** the names in a row above the list of topics, on a phone only. The row slides sideways when they do not all fit. Looking at another subject there does not change the sheet until a topic is chosen.
- **Changing one question:** on a phone, two rows in place of the bar, with arrows to the question before and after, as questions are small to tap.
- **Light or dark:** a moon or a sun, beside the logo on a laptop and at the top right on a phone. Until it is tapped, the app follows the device.
- **Share:** beside Print on a laptop, on a grey ground so Print stays the main action. On a phone it is at the top.
- **News:** one line on Blue Tint across the top, with one button, for a new version or a sheet from someone else.
- **Stepper:** minus, a number that can also be typed, and plus, on one Control Grey ground.
- **Choice:** two or three short options on one Control Grey ground. The chosen one is white with an outline.
- **Switch:** the whole row can be tapped. Outline Grey is off and Pen Blue is on.

## Do's and Don'ts

### Do:

- **Do** put a new setting in as a `Prop` in `main.ts`, so it is a button above the sheet on a laptop and a row in Settings on a phone.
- **Do** keep button height at 44px on a phone and 34px with a mouse (`--tap`).
- **Do** check at 320, 390, 1080 and 1366 px wide.

### Don't:

- **Don't** put a panel of settings beside the sheet.
- **Don't** add small pictures of sheets, badges or illustrations to the list of topics.
- **Don't** add a second accent colour or a border around a group of controls.
- **Don't** use a class name that the printed sheet uses. A test checks this.
