// Theme is a presentation preference, independent of the financial model.
type Theme = 'system' | 'light' | 'dark';
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-theme-choice]');
const system = matchMedia('(prefers-color-scheme: dark)');
const key = 'uk-investment-simulator-theme';
let preference: Theme = 'system';

try {
  const saved = localStorage.getItem(key);
  if (saved === 'light' || saved === 'dark' || saved === 'system') preference = saved;
} catch { /* Storage is optional. */ }

function applyTheme(): void {
  const theme = preference === 'system' ? (system.matches ? 'dark' : 'light') : preference;
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.bsTheme = theme;
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button.dataset.themeChoice === preference));
  }
}

for (const button of buttons) {
  button.addEventListener('click', () => {
    preference = button.dataset.themeChoice as Theme;
    applyTheme();
    try { localStorage.setItem(key, preference); } catch { /* Storage is optional. */ }
  });
}
system.addEventListener('change', applyTheme);
applyTheme();
