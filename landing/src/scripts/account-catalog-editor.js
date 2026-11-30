import {
  canUpdateCatalogListing,
  editableCatalogFields,
  listCatalogListings,
  readCatalogListing,
  updateCatalogListing,
} from './catalog-editor.js';

import { catalogSignInScope } from './oauth-session.js';

const editor = document.getElementById('catalog-editor');
const select = document.getElementById('catalog-collection');
const status = document.getElementById('catalog-editor-status');
const list = document.getElementById('catalog-listings');
const more = document.getElementById('catalog-more');
const form = document.getElementById('catalog-edit-form');
const title = document.getElementById('catalog-edit-title');
const fields = document.getElementById('catalog-edit-fields');
const approval = document.getElementById('catalog-edit-approval');
const pendingKey = 'crate.catalog.pending-edit';
const consent = document.getElementById('catalog-edit-consent');
const save = document.getElementById('catalog-edit-save');

const labels = {
  title: 'Title',
  summary: 'Summary',
  category: 'Category',
  mcpUrl: 'MCP endpoint',
  appViewUrl: 'App website',
  appleStoreUrl: 'App Store URL',
  googlePlayUrl: 'Google Play URL',
  lexiconDocs: 'Lexicons (Markdown)',
  mcpDocs: 'MCP documentation (Markdown)',
  designBrief: 'Design brief (Markdown)',
};
let session;
let client;
let cursor;
let editing;
let revision = 0;

export function showCatalogEditor(nextSession, oauthClient) {
  session = nextSession;
  client = oauthClient;
  editor.hidden = !session;
  editing = null;
  form.hidden = true;
  list.replaceChildren();
  more.hidden = true;
  status.textContent = '';
  revision += 1;
  if (session) void resumeListing();
}

async function resumeListing() {
  const current = session;
  let pending;
  try {
    pending = JSON.parse(sessionStorage.getItem(pendingKey));
    sessionStorage.removeItem(pendingKey);
  } catch {}
  const resume =
    pending?.did === current.sub &&
    Array.from(select.options).some(
      ({ value }) => value === pending.collection
    );
  if (resume) select.value = pending.collection;
  const next = revision + 1;
  await loadListings();
  if (resume && session === current && revision === next) {
    await openListing(pending.collection, pending.rkey);
  }
}

async function loadListings(nextCursor) {
  const request = ++revision;
  const collection = select.value;
  editing = null;
  form.hidden = true;
  if (!nextCursor) list.replaceChildren();
  more.hidden = true;
  status.textContent = 'Loading your listings…';
  try {
    const page = await listCatalogListings(session, collection, nextCursor);
    if (request !== revision) return;
    for (const record of page.records) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = record.value.title;
      button.addEventListener('click', () => {
        void openListing(collection, record.uri.split('/').at(-1));
      });
      item.append(button);
      list.append(item);
    }
    cursor = page.cursor;
    more.hidden = !cursor;
    status.textContent = list.children.length
      ? ''
      : 'No listings of this type.';
  } catch (error) {
    if (request === revision) status.textContent = error.message;
  }
}

async function openListing(collection, rkey) {
  const request = ++revision;
  const current = session;
  editing = null;
  form.hidden = true;
  status.textContent = 'Loading listing…';
  try {
    const original = await readCatalogListing(current, collection, rkey);
    const { scope } = await current.getTokenInfo();
    if (request !== revision) return;
    const authorized = canUpdateCatalogListing(scope, collection);
    const controls = editableCatalogFields(collection).map((field) => {
      const label = document.createElement('label');
      const multiline = field.name === 'summary' || field.maxLength > 2048;
      const control = document.createElement(multiline ? 'textarea' : 'input');
      if (multiline) control.rows = field.name === 'summary' ? 3 : 6;
      if (field.format === 'uri') control.type = 'url';
      control.maxLength = field.maxLength;
      control.required = Boolean(field.minLength);
      control.value = original.value[field.name] ?? '';
      control.readOnly = !authorized;
      label.append(labels[field.name], control);
      return { name: field.name, control, label };
    });
    title.textContent = 'Edit ' + original.value.title;
    fields.replaceChildren(...controls.map(({ label }) => label));
    editing = { collection, rkey, original, controls };
    approval.hidden = authorized;
    fields.hidden = !authorized;
    consent.disabled = false;
    save.hidden = !authorized;
    save.disabled = false;
    form.hidden = false;
    status.textContent = '';
    (authorized ? controls[0].control : consent).focus();
  } catch (error) {
    if (request === revision) status.textContent = error.message;
  }
}

select.addEventListener('change', () => void loadListings());
more.addEventListener('click', () => void loadListings(cursor));
consent.addEventListener('click', async () => {
  if (!session || !editing) return;
  const request = revision;
  consent.disabled = true;
  status.textContent = 'Opening your account provider for approval…';
  try {
    const { collection, rkey } = editing;
    try {
      sessionStorage.setItem(
        pendingKey,
        JSON.stringify({ did: session.sub, collection, rkey })
      );
    } catch {}
    await client.signInRedirect(session.sub, {
      scope: catalogSignInScope,
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    try {
      sessionStorage.removeItem(pendingKey);
    } catch {}
    if (request !== revision) return;
    consent.disabled = false;
    status.textContent =
      'Could not request listing edit permission. Try again.';
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!session || !editing || save.disabled) return;
  const request = revision;
  const { collection, rkey, original, controls } = editing;
  const changes = Object.fromEntries(
    controls
      .filter(
        ({ name, control }) => control.value !== (original.value[name] ?? '')
      )
      .map(({ name, control }) => [name, control.value || null])
  );
  if (!Object.keys(changes).length) {
    status.textContent = 'No changes to save.';
    return;
  }

  save.disabled = true;
  status.textContent = 'Saving to your account…';
  try {
    await updateCatalogListing(session, collection, rkey, original, changes);
    if (request !== revision) return;
    await loadListings();
    if (request + 1 === revision) {
      status.textContent =
        'Saved to your account. The public catalog may take time to refresh.';
    }
  } catch (error) {
    if (request !== revision) return;
    status.textContent = error.message;
    save.disabled = false;
  }
});
