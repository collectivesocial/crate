import { element, loadSnapshot } from './catalog-card.js';

const admin = document.getElementById('catalog-admin');
if (admin) initialize(admin);

function initialize(admin) {
  const api = new URL(admin.dataset.apiOrigin);
  const endpoint = new URL('/api/catalog/moderation', api);
  const status = document.getElementById('moderation-status');
  const login = document.getElementById('moderation-login');
  const tools = document.getElementById('moderation-tools');
  const form = document.getElementById('remove-listing');
  const list = document.getElementById('removed-list');

  function request(method, body) {
    return fetch(endpoint, {
      method,
      credentials: 'include',
      cache: 'no-store',
      ...(body && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
  }

  async function read() {
    const response = await request('GET');
    login.hidden = response.status !== 401;
    tools.hidden = !response.ok;
    if (!response.ok) {
      status.textContent =
        response.status === 403
          ? 'This account is not a catalog administrator.'
          : response.status === 401
            ? 'Sign in with an administrator account.'
            : 'Catalog moderation is unavailable.';
      return false;
    }
    const { removed } = await response.json();
    list.replaceChildren(
      ...removed.map(({ uri, reason }) => {
        const item = element('li');
        const button = element('button', 'Restore listing');
        button.type = 'button';
        button.setAttribute('aria-label', 'Restore listing ' + uri);
        button.addEventListener('click', () =>
          update(button, 'DELETE', { uri })
        );
        item.append(element('code', uri), element('p', reason), button);
        return item;
      })
    );
    if (!removed.length) list.append(element('li', 'No removed listings.'));
    return true;
  }

  async function update(button, method, body) {
    button.disabled = true;
    try {
      const response = await request(method, body);
      if (!response.ok) {
        if ([401, 403].includes(response.status)) await read();
        else
          status.textContent =
            'Could not save this change. Check the listing URI and reason.';
        return false;
      }
      status.textContent =
        method === 'PUT' ? 'Listing removal saved.' : 'Listing restored.';
      await read();
      document.getElementById('listing-uri').focus();
      return true;
    } catch {
      status.textContent =
        'Could not verify the change. Reload to check the current removal list.';
      return false;
    } finally {
      button.disabled = false;
    }
  }

  login.action = new URL('/oauth/login', api).href;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(form));
    if (await update(event.submitter, 'PUT', body)) form.reset();
  });

  void read()
    .then((allowed) => {
      if (!allowed) return;
      status.textContent = '';
      return loadSnapshot()
        .then(({ data, expiresAt }) => {
          if (Date.now() >= expiresAt) return;
          const options = document.getElementById('verified-listings');
          options.replaceChildren(
            ...data.listings.map(({ title, uri }) => {
              const option = element('option', title);
              option.value = uri;
              return option;
            })
          );
        })
        .catch(() => {});
    })
    .catch(() => {
      status.textContent = 'Could not load catalog moderation.';
    });
}
