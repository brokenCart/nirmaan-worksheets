import { test } from 'vitest';
import { rebuildAll } from './rebuild.ts';

test('a code rebuilds exactly the same page, whatever was changed', () => rebuildAll('H', [4, 5, 6, 7]));
