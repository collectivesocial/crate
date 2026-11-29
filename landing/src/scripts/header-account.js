import { publisherProfile } from './catalog-card.js';

const link = document.getElementById('header-account');
const name = link.querySelector('span');
const avatar = link.querySelector('img');
let currentDid;

async function showAccount(session) {
  currentDid = session?.sub;
  const did = currentDid;
  name.textContent = did ? 'Your account' : 'Sign in';
  avatar.hidden = true;
  avatar.removeAttribute('src');
  if (!did) return;

  const profile = await publisherProfile(did);
  if (!profile || currentDid !== did) return;
  name.textContent = '@' + profile.handle;
  if (profile.avatar) {
    avatar.src = profile.avatar;
    avatar.hidden = false;
  }
}

void import('./oauth-session.js')
  .then(async ({ getSession, onSessionChange }) => {
    onSessionChange(showAccount);
    await showAccount(await getSession());
  })
  .catch(() => {});
