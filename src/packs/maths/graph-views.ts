// How a question about a graph looks on paper. The graph itself is in graphs.ts.
import type { KindView } from '../../core/types.ts';
import { esc } from '../../sheet/parts.ts';
import type { GraphItem } from './graphs.ts';
import { view } from './views.ts';

export const graphViews: Record<string, KindView> = {
  graph: view<GraphItem>((i, f, s) => `<div class="askgraph"><p>${esc(i.text)}</p><span class="writehere">${s ? f.n(i.answer) : ''}</span></div>`, (i, f) => f.n(i.answer)),
};
