import {
  artworkTypes,
  canUpdateCatalogListing,
  editableCatalogFields,
  listCatalogListings,
  readCatalogListing,
  updateCatalogListing,
  validateArtwork,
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
const saveStatus = document.getElementById('catalog-save-status');
const save = document.getElementById('catalog-edit-save');

const artwork = document.getElementById('catalog-edit-artwork');
const artworkFile = document.getElementById('catalog-artwork-file');
const artworkAlt = document.getElementById('catalog-artwork-alt');
const artworkPreview = document.getElementById('catalog-artwork-preview');
const artworkConsent = document.getElementById('catalog-artwork-consent');
const actions = document.getElementById('catalog-edit-actions');
const previewLink = document.getElementById('catalog-edit-preview');
function clearArtwork() {
  artworkPreview.hidden = true;
  artworkFile.value = '';
}

async function drawArtwork(blob, isCurrent) {
  const image = await createImageBitmap(blob);
  try {
    if (!isCurrent()) return;
    const scale = Math.min(1, 640 / Math.max(image.width, image.height));
    artworkPreview.width = Math.max(1, Math.round(image.width * scale));
    artworkPreview.height = Math.max(1, Math.round(image.height * scale));
    artworkPreview
      .getContext('2d')
      .drawImage(image, 0, 0, artworkPreview.width, artworkPreview.height);
    artworkPreview.hidden = false;
  } finally {
    image.close();
  }
}

async function showSavedArtwork(current, preview, request) {
  const image = preview?.image;
  const cid = image?.ref?.$link;
  if (
    image?.$type !== 'blob' ||
    !/^bafkrei[a-h][a-z2-7]{50}[aeimquy4]$/.test(cid) ||
    !artworkTypes.includes(image.mimeType) ||
    !Number.isSafeInteger(image.size) ||
    image.size < 1 ||
    image.size > 2 * 1024 * 1024
  )
    return;
  const isCurrent = () => request === revision && !artworkFile.files.length;
  try {
    const params = new URLSearchParams({ did: current.sub, cid });
    const response = await current.fetchHandler(
      '/xrpc/com.atproto.sync.getBlob?' + params,
      {
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!response.ok || !isCurrent()) return;
    const blob = await response.blob();
    if (blob.type !== image.mimeType || blob.size !== image.size) return;
    await drawArtwork(blob, isCurrent);
  } catch {
    // The saved listing is still editable when its image cannot be loaded.
  }
}

artworkFile.addEventListener('change', async () => {
  artworkPreview.hidden = true;
  const file = artworkFile.files[0];
  if (!file) {
    if (editing)
      void showSavedArtwork(session, editing.original.value.preview, revision);
    return;
  }
  if (!artworkTypes.includes(file.type) || file.size > 2 * 1024 * 1024) return;
  try {
    await drawArtwork(file, () => artworkFile.files[0] === file);
  } catch {
    if (artworkFile.files[0] === file) {
      status.textContent =
        'This image could not be opened. Choose a different file.';
      clearArtwork();
    }
  }
});

function renderFields(controls) {
  const basics = controls.filter(({ name }) =>
    ['title', 'category', 'summary'].includes(name)
  );
  const links = controls.filter(({ control }) => control.type === 'url');
  const docs = controls.filter(({ name }) =>
    ['lexiconDocs', 'mcpDocs', 'designBrief'].includes(name)
  );
  fields.replaceChildren();
  for (const [title, group] of [
    ['Basics', basics],
    ['Links', links],
    ['Docs', docs],
  ]) {
    if (!group.length) continue;
    const section = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = title;
    section.append(legend);
    if (title === 'Docs') {
      const nav = document.createElement('div');
      nav.className = 'editor-doc-tabs';
      nav.setAttribute('aria-label', 'Markdown fields');
      const buttons = group.map(({ name }, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = labels[name].replace(' (Markdown)', '');
        button.addEventListener('click', () => selectDoc(index));
        return button;
      });
      function selectDoc(index) {
        group.forEach(({ label }, position) => {
          label.hidden = position !== index;
          buttons[position].setAttribute(
            'aria-pressed',
            String(position === index)
          );
        });
      }
      nav.append(...buttons);
      section.append(nav);
      selectDoc(0);
    }
    section.append(...group.map(({ label }) => label));
    fields.append(section);
  }
}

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
  clearArtwork();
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
  clearArtwork();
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
      button.dataset.listing = record.uri;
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
  clearArtwork();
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
    renderFields(controls);
    previewLink.href = '/library/#listing/' + encodeURIComponent(original.uri);
    list.querySelectorAll('button').forEach((button) => {
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.listing === original.uri)
      );
    });
    artworkAlt.value = original.value.preview?.alt ?? '';
    artwork.hidden = !authorized;
    actions.hidden = !authorized;
    const uploadAllowed = scope
      .split(/\s+/)
      .some((grant) => grant.startsWith('blob?') || grant.startsWith('blob:'));
    artworkConsent.hidden = uploadAllowed;
    artworkFile.disabled = !uploadAllowed;
    artworkAlt.disabled = !uploadAllowed;
    editing = { collection, rkey, original, controls };
    approval.hidden = authorized;
    fields.hidden = !authorized;
    consent.disabled = false;
    save.hidden = !authorized;
    save.disabled = false;
    saveStatus.textContent = '';
    form.hidden = false;
    status.textContent = '';
    (authorized ? controls[0].control : consent).focus();
    if (authorized)
      void showSavedArtwork(current, original.value.preview, request);
  } catch (error) {
    if (request === revision) status.textContent = error.message;
  }
}

select.addEventListener('change', () => void loadListings());
more.addEventListener('click', () => void loadListings(cursor));
document
  .getElementById('catalog-edit-discard')
  .addEventListener('click', () => {
    if (editing) void openListing(editing.collection, editing.rkey);
  });
consent.addEventListener('click', requestConsent);
artworkConsent.addEventListener('click', requestConsent);

async function requestConsent(event) {
  const button = event.currentTarget;
  if (!session || !editing) return;
  const request = revision;
  button.disabled = true;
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
    button.disabled = false;
    status.textContent = 'Could not request catalog permission. Try again.';
  }
}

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
  const file = artworkFile.files[0];
  const alt = artworkAlt.value.trim();
  if (!Object.keys(changes).length && !file) {
    saveStatus.textContent = 'No changes to save.';
    return;
  }

  save.disabled = true;
  saveStatus.textContent = 'Checking your changes…';
  try {
    if (file) validateArtwork(file, alt);
    await updateCatalogListing(
      session,
      collection,
      rkey,
      original,
      changes,
      file ? { file, alt } : undefined,
      (message) => {
        if (request === revision) saveStatus.textContent = message;
      }
    );
    if (request !== revision) return;
    await loadListings();
    if (request + 1 === revision) {
      status.textContent =
        'Saved to your account. The public catalog may take time to refresh.';
    }
  } catch (error) {
    if (request !== revision) return;
    saveStatus.textContent = error.message;
    save.disabled = false;
  }
});
