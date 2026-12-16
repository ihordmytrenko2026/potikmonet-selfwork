(() => {
  const root = document.documentElement;
  const preference = matchMedia('(prefers-color-scheme: dark)');
  const storageKey = 'potik-theme';
  let selected;
  try { selected = localStorage.getItem(storageKey); } catch {}

  function apply(theme) {
    root.classList.toggle('dark', theme === 'dark');
    root.dataset.theme = theme;
    document.querySelector('#theme-toggle')?.setAttribute('aria-pressed', String(theme === 'dark'));
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#090809' : '#f7f9f7');
  }

  const systemTheme = () => preference.matches ? 'dark' : 'light';
  apply(selected === 'light' || selected === 'dark' ? selected : systemTheme());
  preference.addEventListener('change', () => {
    if (!selected) apply(systemTheme());
  });
  document.addEventListener('DOMContentLoaded', () => {
    apply(root.dataset.theme);
    document.querySelector('#theme-toggle').addEventListener('click', () => {
      selected = root.dataset.theme === 'dark' ? 'light' : 'dark';
      apply(selected);
      try { localStorage.setItem(storageKey, selected); } catch {}
    });
  });
})();
