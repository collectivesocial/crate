export function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content) node.textContent = content;
  if (className) node.className = className;
  return node;
}

export function link(label, href) {
  const node = element('a', label);
  node.href = href;
  return node;
}

export function artwork(preview) {
  if (
    preview?.alt &&
    /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(preview.src)
  ) {
    const figure = element('div', '', 'listing-preview');
    const image = element('img');
    image.src = preview.src;
    image.alt = preview.alt;
    image.loading = 'lazy';
    figure.append(image);
    return figure;
  }
  const background = element('div', '', 'art');
  const icon = element('img');
  icon.src = '/crate-social.svg';
  icon.alt = '';
  icon.width = 56;
  icon.height = 56;
  background.append(icon);
  return background;
}

const crateDid = 'did:plc:z3gqvrsh4rlww5h4yht7sxhf';
const publisherProfiles = new Map();

export function publisherProfile(did) {
  if (did === crateDid)
    return Promise.resolve({
      handle: 'crate.social',
      displayName: 'Crate',
      avatar: '/crate-social.svg',
    });
  if (!publisherProfiles.has(did)) {
    const url = new URL(
      'https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile'
    );
    url.searchParams.set('actor', did);
    publisherProfiles.set(
      did,
      fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(5000) })
        .then(async (response) => {
          if (!response.ok) return null;
          const profile = await response.json();
          if (
            profile.did !== did ||
            typeof profile.handle !== 'string' ||
            profile.handle.length > 253 ||
            !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(
              profile.handle
            )
          )
            return null;
          const avatar =
            typeof profile.avatar === 'string' && URL.canParse(profile.avatar)
              ? new URL(profile.avatar)
              : null;
          return {
            handle: profile.handle,
            displayName:
              typeof profile.displayName === 'string'
                ? profile.displayName.trim()
                : '',
            avatar:
              avatar?.origin === 'https://cdn.bsky.app' &&
              !avatar.username &&
              !avatar.password
                ? avatar.href
                : null,
          };
        })
        .catch(() => null)
    );
  }
  return publisherProfiles.get(did);
}

export function publisherAttribution(did) {
  const line = element('div', '', 'publisher');
  const avatar = element('span', '•', 'publisher-avatar');
  avatar.setAttribute('aria-hidden', 'true');
  const identity = element('div', '', 'publisher-identity');
  const name = element('strong');
  name.hidden = true;
  const handle = link(
    'View publisher profile',
    '/profile/?did=' + encodeURIComponent(did)
  );
  handle.className = 'muted';
  identity.append(name, handle);
  line.append(avatar, identity);
  void publisherProfile(did).then((profile) => {
    if (!profile) return;
    name.textContent = profile.displayName;
    name.hidden = !profile.displayName;
    handle.textContent = '@' + profile.handle;
    avatar.textContent = profile.handle[0].toUpperCase();
    if (!profile.avatar) return;
    const image = element('img');
    image.alt = '';
    image.width = 32;
    image.height = 32;
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('load', () => avatar.replaceChildren(image), {
      once: true,
    });
    image.src = profile.avatar;
  });
  return line;
}

export function listingCard(row) {
  const card = element('article', '', 'card');
  const body = element('div');
  const heading = element('h3');
  heading.append(
    link(row.title, '/library/#listing/' + encodeURIComponent(row.uri))
  );
  body.append(
    element(
      'p',
      [row.kind === 'app' ? 'App' : 'Skill', row.category]
        .filter(Boolean)
        .join(' · '),
      'badge'
    ),
    heading,
    element('p', row.summary),
    publisherAttribution(row.publisherDid)
  );
  card.append(artwork(row.preview), body);
  return card;
}

export async function loadSnapshot() {
  const response = await fetch('/catalog-snapshot.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('Catalog unavailable');
  const data = await response.json();
  const expiresAt = Date.parse(data.expiresAt);
  if (
    data.version !== 1 ||
    !Array.isArray(data.listings) ||
    !Number.isFinite(expiresAt)
  )
    throw new Error('Invalid snapshot');
  return { data, expiresAt };
}
