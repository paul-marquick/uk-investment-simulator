// Theme is a presentation preference, independent of the financial model.
type Theme = 'system' | 'light' | 'dark';
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-theme-choice]');
const picker = document.querySelector<HTMLElement>('.theme-picker')!;
const trigger = document.querySelector<HTMLButtonElement>('#theme-trigger')!;
const options = document.getElementById('theme-options')!;
const icon = document.getElementById('theme-icon')!;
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
    const active = button.dataset.themeChoice === preference;
    button.setAttribute('aria-pressed', String(active));
    if (active) {
      icon.replaceChildren(button.querySelector('svg')!.cloneNode(true));
      trigger.setAttribute('aria-label', 'Colour theme: ' + preference);
    }
  }
}

function setOpen(open: boolean): void {
  options.hidden = !open;
  trigger.setAttribute('aria-expanded', String(open));
}
trigger.addEventListener('click', () => setOpen(options.hidden));
document.addEventListener('pointerdown', event => {
  if (!picker.contains(event.target as Node)) setOpen(false);
});
picker.addEventListener('focusout', event => {
  if (!picker.contains(event.relatedTarget as Node | null)) setOpen(false);
});
picker.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !options.hidden) {
    event.preventDefault();
    setOpen(false);
    trigger.focus();
  }
});
for (const button of buttons) {
  button.addEventListener('click', () => {
    preference = button.dataset.themeChoice as Theme;
    applyTheme();
    setOpen(false);
    trigger.focus();
    try { localStorage.setItem(key, preference); } catch { /* Storage is optional. */ }
  });
}
system.addEventListener('change', applyTheme);
applyTheme();
