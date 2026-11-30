const themeButton = document.getElementById('theme');

function applyTheme(value) {
  document.documentElement.dataset.theme = value;
  const label =
    value === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  themeButton.setAttribute('aria-label', label);
  themeButton.title = label;
  themeButton.querySelector('.header-theme-label').textContent = label;
  themeButton.hidden = false;
}
try {
  applyTheme(
    localStorage.getItem('crate-prototype-theme') ||
      (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  );
} catch {
  applyTheme('light');
}
themeButton.addEventListener('click', () => {
  const value =
    document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(value);
  try {
    localStorage.setItem('crate-prototype-theme', value);
  } catch {}
});
