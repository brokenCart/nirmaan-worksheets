import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const css = readFileSync('src/app/app.css', 'utf8');
const tokens = (from: string) => {
  const start = css.indexOf(from);
  expect(start, from).toBeGreaterThan(-1);
  return Object.fromEntries([...css.slice(start, css.indexOf('}', start)).matchAll(/--([\w-]+): (#[0-9a-f]{3,6});/g)].map((m) => [m[1], m[2]]));
};
const themes = { light: tokens(':root, .paper:not(.blank)'), dark: tokens(":root[data-theme='dark'] {") };

function brightness(hex: string) {
  const full = hex.length === 4 ? hex.replace(/[0-9a-f]/g, '$&$&') : hex;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [brightness(a), brightness(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** What is written on what. */
const text: Record<string, string[]> = {
  ink: ['page', 'raised', 'side', 'side-fill', 'fill', 'on', 'picked', 'tint'],
  soft: ['page', 'raised', 'side', 'side-fill', 'fill'],
  pen: ['page', 'raised', 'side'],
  deep: ['side', 'raised', 'on'],
  'pen-text': ['pen', 'deep'],
};

test.each(Object.entries(themes))('text can be read in the %s theme', (_, theme) => {
  for (const [ink, grounds] of Object.entries(text)) {
    for (const ground of grounds) expect(contrast(theme[ink], theme[ground]), `${ink} on ${ground}`).toBeGreaterThanOrEqual(7);
  }
  for (const ground of ['page', 'raised', 'side', 'fill']) expect(contrast(theme.edge, theme[ground]), `edge on ${ground}`).toBeGreaterThanOrEqual(3);
});

test('both themes have the same colours', () => {
  expect(Object.keys(themes.dark).sort()).toEqual(Object.keys(themes.light).sort());
});
