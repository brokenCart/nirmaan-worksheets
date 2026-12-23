// Building blocks for worksheets, shared by every subject pack.
import { drawings } from './drawings.ts';

export const esc = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** A simple line drawing. */
export const pic = (id: string, cls = 'pic') => {
  if (!drawings[id]) throw new Error(`No drawing called ${id}`);
  return `<svg class="${cls}" viewBox="0 0 48 48">${drawings[id]}</svg>`;
};

/**
 * A ruled writing line for Hindi. Letters hang from the solid top line, as they do in a ruled copy.
 * Everything is in em, so CSS font-size sets how big the writing is. 0.625em is the headline height of the sheet font.
 */
export function writeLine(text = '', style: 'solid' | 'trace' | 'model' = 'solid', align: 'start' | 'middle' = 'start') {
  const rules = style === 'model' ? '' :
    '<line x1="0" x2="100%" y1=".36em" y2=".36em"/><line class="base" x1="0" x2="100%" y1=".985em" y2=".985em"/>';
  const letters = text &&
    `<text class="${style}" x="${align === 'middle' ? '50%' : '.15em'}" y=".96em" text-anchor="${align}">${esc(text)}</text>`;
  return `<svg class="write">${rules}${letters}</svg>`;
}

/** An empty or filled box for one number. */
export const box = (value: string | number = '', cls = '') => `<span class="box ${cls}">${value}</span>`;

export const traceBox = (value: string) =>
  `<span class="box"><svg class="tracenum"><text class="trace" x="50%" y=".98em" text-anchor="middle">${value}</text></svg></span>`;

export const ring = (content: string, on: boolean) => `<span class="pickme${on ? ' ringed' : ''}">${content}</span>`;

/** 12,560 and 1,25,000, as numbers are written in India. */
export const comma = (n: number | string) => String(n).replace(/\B(?=(\d\d)*\d{3}$)/g, ',');
