import type { Paper } from '../core/generate.ts';

/**
 * Who hears about mistakes: a WhatsApp number with its country code and only digits, and an email address.
 * This file is public. Only the ways filled in are offered. With both empty, the volunteer chooses who to send it to.
 */
export const REPORT_TO = { whatsapp: '', email: 'yathartgpta@gmail.com' };

export type Way = 'whatsapp' | 'email';
export interface Message { subject: string; text: string }

function named(paper: Paper) {
  const names = paper.topics.map((t) => t.skill.name.en);
  return `${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}`;
}

export const toShare = (paper: Paper, link: string): Message => ({
  subject: `Worksheet: ${named(paper)}`,
  text: `Worksheet ${paper.label}: ${named(paper)}\n${link}`,
});

/** With no sheet on the screen, it is about the app. */
export const toReport = (paper: Paper, link: string, question: number, wrong: string): Message => ({
  subject: `Mistake in ${paper.topics.length ? `worksheet ${paper.label}` : 'Nirmaan Worksheets'}`,
  text: [
    paper.topics.length ? `Mistake in worksheet ${paper.label}: ${named(paper)}` : 'Mistake in Nirmaan Worksheets',
    question && `Question ${question}`,
    `What is wrong: ${wrong.trim()}`,
    link,
  ].filter(Boolean).join('\n'),
});

export function address(way: Way, { subject, text }: Message, to = { whatsapp: '', email: '' }): string {
  return way === 'whatsapp'
    ? `https://wa.me/${to.whatsapp}?text=${encodeURIComponent(text)}`
    : `mailto:${to.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text.replace(/\n/g, '\r\n'))}`;
}
