/**
 * Light or dark. It follows the device until someone chooses the other one here. Kept apart from State, which is
 * swapped for another while a shared sheet or the practice run is open.
 */
type Theme = 'light' | 'dark';

/** index.html reads this too, before the app loads. */
const STORE = 'nirmaan-worksheets-theme';
const dark = matchMedia('(prefers-color-scheme: dark)');
const device = (): Theme => (dark.matches ? 'dark' : 'light');

/** Left out while the device decides. */
let chosen: Theme | undefined;
try {
  const kept = localStorage.getItem(STORE);
  if (kept === 'light' || kept === 'dark') chosen = kept;
} catch { /* Private browsing. */ }

function apply() {
  const root = document.documentElement;
  root.dataset.theme = chosen ?? device();
  // The bar a phone draws above the page.
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = getComputedStyle(root).getPropertyValue('--page').trim();
}

export function switchTheme() {
  const next: Theme = (chosen ?? device()) === 'dark' ? 'light' : 'dark';
  // Back to what the device has: from now on it decides again.
  chosen = next === device() ? undefined : next;
  try {
    if (chosen) localStorage.setItem(STORE, chosen);
    else localStorage.removeItem(STORE);
  } catch { /* It lasts until the page is closed. */ }
  apply();
}

dark.addEventListener('change', apply);
apply();
