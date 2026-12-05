// Theme is a presentation preference, independent of the financial model.
const picker = document.querySelector<HTMLSelectElement>('#theme')!;
const system = matchMedia('(prefers-color-scheme: dark)');
const key = 'uk-investment-simulator-theme';
try {
  const saved = localStorage.getItem(key);
  if (saved === 'light' || saved === 'dark' || saved === 'system') picker.value = saved;
} catch { /* Storage is optional (e.g. private browsing). */ }
function applyTheme(): void {
  document.documentElement.dataset.theme = picker.value === 'system'
    ? (system.matches ? 'dark' : 'light') : picker.value;
  document.documentElement.dataset.bsTheme = document.documentElement.dataset.theme;
}
picker.addEventListener('change', () => {
  applyTheme();
  try { localStorage.setItem(key, picker.value); } catch { /* Storage is optional. */ }
});
system.addEventListener('change', applyTheme);
applyTheme();
