const toggle = document.getElementById('header-menu-toggle');
const navigation = document.getElementById('header-navigation');

function closeMenu() {
  toggle.setAttribute('aria-expanded', 'false');
  navigation.removeAttribute('data-open');
}

toggle.hidden = false;
toggle.addEventListener('click', () => {
  if (navigation.hasAttribute('data-open')) {
    closeMenu();
  } else {
    toggle.setAttribute('aria-expanded', 'true');
    navigation.setAttribute('data-open', '');
    navigation.querySelector('a[href]')?.focus();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !navigation.hasAttribute('data-open')) return;
  closeMenu();
  toggle.focus();
});
document.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (navigation.contains(target) && !target.closest('a[href]')) return;
  if (!toggle.contains(target)) closeMenu();
});
matchMedia('(max-width: 760px)').addEventListener('change', closeMenu);
