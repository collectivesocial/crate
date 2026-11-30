import { isValidDid } from '@atproto/syntax';
import {
  element,
  listingCard,
  loadSnapshot,
  publisherProfile,
} from './catalog-card.js';

const heading = document.getElementById('profile-name');
const initials = document.getElementById('profile-initials');
const avatar = document.getElementById('profile-avatar');
const handle = document.getElementById('profile-handle');
const status = document.getElementById('profile-status');
const content = document.getElementById('profile-content');
const results = document.getElementById('profile-listings');

async function renderProfile() {
  const did = new URLSearchParams(location.search).get('did');
  if (!isValidDid(did)) {
    status.textContent = 'This profile link needs a valid account identifier.';
    return;
  }

  const [profile, snapshot] = await Promise.all([
    publisherProfile(did),
    loadSnapshot().catch(() => null),
  ]);
  const render = () => {
    const fresh = snapshot && Date.now() < snapshot.expiresAt;
    const listings = fresh
      ? snapshot.data.listings.filter((row) => row.publisherDid === did)
      : [];

    if (!profile && !listings.length) {
      heading.textContent = 'Profile';
      status.textContent = 'No public profile is available for this account.';
      content.hidden = true;
      results.replaceChildren();
      return;
    }

    heading.textContent =
      profile?.displayName ||
      (profile ? '@' + profile.handle : 'Publisher profile');
    initials.textContent = heading.textContent
      .replace(/^@/, '')
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0])
      .join('')
      .toUpperCase();
    handle.textContent = profile?.displayName ? '@' + profile.handle : '';
    handle.hidden = !handle.textContent;
    if (profile?.avatar && !avatar.hasAttribute('src')) {
      avatar.addEventListener(
        'load',
        () => {
          avatar.hidden = false;
          initials.hidden = true;
        },
        { once: true }
      );
      avatar.src = profile.avatar;
    }
    document.title = heading.textContent + ' · Crate';
    status.textContent = '';
    content.hidden = false;
    results.replaceChildren(
      ...(listings.length
        ? listings.map(listingCard)
        : [
            element(
              'p',
              fresh
                ? 'No verified listings yet.'
                : 'Verified listings are temporarily unavailable.',
              'muted'
            ),
          ])
    );
  };

  render();
  if (snapshot && Date.now() < snapshot.expiresAt) {
    setTimeout(render, snapshot.expiresAt - Date.now());
    addEventListener('pageshow', () => {
      if (Date.now() >= snapshot.expiresAt) render();
    });
  }
}

void renderProfile();
