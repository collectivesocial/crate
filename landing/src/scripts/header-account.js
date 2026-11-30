import { publisherProfile } from './catalog-card.js';

const link = document.getElementById('header-account');
const name = link.querySelector('span');
const avatar = link.querySelector('img');
let currentDid;

avatar.addEventListener('error', () => {
  if (avatar.getAttribute('src') !== '/crate-social.svg') {
    avatar.src = '/crate-social.svg';
  }
});

async function showAccount(session) {
  currentDid = session?.sub;
  const did = currentDid;
  link.toggleAttribute('data-signed-in', Boolean(did));
  name.hidden = Boolean(did);
  avatar.hidden = !did;
  if (!did) {
    link.removeAttribute('aria-label');
    avatar.removeAttribute('src');
    return;
  }

  link.setAttribute('aria-label', 'Your account');
  avatar.src = '/crate-social.svg';
  const profile = await publisherProfile(did);
  if (!profile || currentDid !== did) return;
  link.setAttribute('aria-label', 'Your account, @' + profile.handle);
  if (profile.avatar) avatar.src = profile.avatar;
}

void import('./oauth-session.js')
  .then(async ({ getSession, onSessionChange }) => {
    onSessionChange(showAccount);
    await showAccount(await getSession());
  })
  .catch(() => {});
