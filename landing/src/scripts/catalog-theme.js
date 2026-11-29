const themeButton = document.getElementById('theme');

function applyTheme(value) {
  document.documentElement.dataset.theme = value;
  themeButton.textContent = value === 'dark' ? 'Light mode' : 'Dark mode';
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
