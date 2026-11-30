// Publisher edits go directly to the authenticated account's PDS.
import { isValidDid, isValidTid } from '@atproto/syntax';
import appLexicon from '../../../lexicons/social/crate/catalog/app.json' with { type: 'json' };

const app = 'social.crate.catalog.app';
const skill = 'social.crate.catalog.skill';
const sharedFields = ['title', 'summary', 'category'];
const appFields = [
  ...sharedFields,
  'mcpUrl',
  'appViewUrl',
  'appleStoreUrl',
  'googlePlayUrl',
  'lexiconDocs',
  'mcpDocs',
  'designBrief',
];
const properties = appLexicon.defs.main.record.properties;

export function catalogEditScope(collection) {
  if (collection !== app && collection !== skill) {
    throw new TypeError('Choose an App or Skill listing.');
  }
  return `repo:${collection}?action=update`;
}

export function canUpdateCatalogListing(scope, collection) {
  const permission = catalogEditScope(collection).split('?')[0];
  return scope.split(/\s+/).some((grant) => {
    const [resource, query] = grant.split('?');
    if (resource !== permission) return false;
    if (query === undefined) return true;
    return new URLSearchParams(query).getAll('action').includes('update');
  });
}

export function editableCatalogFields(collection) {
  catalogEditScope(collection);
  const fields = collection === app ? appFields : sharedFields;
  return fields.map((name) => ({ name, ...properties[name] }));
}

export async function listCatalogListings(session, collection, cursor) {
  catalogEditScope(collection);
  if (!session?.sub || !isValidDid(session.sub)) {
    throw new TypeError('A signed-in publisher is required.');
  }
  const params = new URLSearchParams({
    repo: session.sub,
    collection,
    limit: '50',
  });
  if (cursor) params.set('cursor', cursor);
  const response = await session.fetchHandler(
    '/xrpc/com.atproto.repo.listRecords?' + params
  );
  if (!response.ok)
    throw new Error('The publisher listings could not be read.');
  const page = await response.json();
  const prefix = `at://${session.sub}/${collection}/`;
  const records = page.records.filter(
    (record) =>
      typeof record.uri === 'string' &&
      record.uri.startsWith(prefix) &&
      isValidTid(record.uri.slice(prefix.length)) &&
      record.value?.$type === collection
  );
  return { records, cursor: page.cursor };
}

function listingUri(session, collection, rkey) {
  catalogEditScope(collection);
  if (!session?.sub || !isValidDid(session.sub) || !isValidTid(rkey)) {
    throw new TypeError('A signed-in publisher and listing key are required.');
  }
  return `at://${session.sub}/${collection}/${rkey}`;
}

export async function readCatalogListing(session, collection, rkey) {
  const uri = listingUri(session, collection, rkey);
  const params = new URLSearchParams({ repo: session.sub, collection, rkey });
  const response = await session.fetchHandler(
    '/xrpc/com.atproto.repo.getRecord?' + params
  );
  if (!response.ok) throw new Error('The publisher listing could not be read.');

  const record = await response.json();
  if (record.uri !== uri || !record.cid || record.value?.$type !== collection) {
    throw new Error('The publisher listing did not match the request.');
  }
  return record;
}

const previewSchema = appLexicon.defs.preview.properties;
export const artworkTypes = previewSchema.image.accept;

export function validateArtwork(file, alt) {
  if (
    !artworkTypes.includes(file.type) ||
    file.size < 1 ||
    file.size > previewSchema.image.maxSize
  ) {
    throw new Error('Choose a JPEG, PNG, or WebP image up to 2 MiB.');
  }
  const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  if (
    !alt.trim() ||
    new TextEncoder().encode(alt).length > previewSchema.alt.maxLength ||
    [...graphemes.segment(alt)].length > previewSchema.alt.maxGraphemes
  ) {
    throw new Error(
      'Describe the image in up to 300 characters and 1200 UTF-8 bytes.'
    );
  }
}

async function postCatalogChange(session, method, contentType, body, stage) {
  const signal = AbortSignal.timeout(30_000);
  let response;
  let result;
  try {
    response = await session.fetchHandler('/xrpc/com.atproto.repo.' + method, {
      method: 'POST',
      headers: { 'content-type': contentType },
      body,
      signal,
    });
    result = await response.json().catch(() => null);
  } catch {
    // A lost response does not prove that the write failed.
  }
  if (!response || signal.aborted) {
    const reason = signal.aborted
      ? 'timed out'
      : 'lost its connection to the PDS';
    throw new Error(
      stage + ' ' + reason + '. Check the listing before retrying.'
    );
  }
  if (!response.ok) {
    if (result?.error === 'InvalidSwap') {
      throw new Error(
        'This listing changed. Reload it before applying your edits.'
      );
    }
    const code =
      typeof result?.error === 'string' &&
      /^[A-Za-z][A-Za-z0-9]{0,79}$/.test(result.error)
        ? ' ' + result.error
        : '';
    throw new Error(
      stage + ' was rejected by the PDS (HTTP ' + response.status + code + ').'
    );
  }
  if (!result)
    throw new Error(
      stage +
        ' received an unreadable PDS response. Check the listing before retrying.'
    );
  return result;
}

async function uploadArtwork(session, file, alt) {
  validateArtwork(file, alt);
  const { blob } = await postCatalogChange(
    session,
    'uploadBlob',
    file.type,
    await file.arrayBuffer(),
    'Image upload'
  );
  if (
    blob?.$type !== 'blob' ||
    !/^bafkrei[a-z2-7]{52}$/.test(blob.ref?.$link) ||
    blob.size !== file.size ||
    blob.mimeType !== file.type
  ) {
    throw new Error('The PDS returned unexpected artwork metadata.');
  }
  return { image: blob, alt };
}

export async function updateCatalogListing(
  session,
  collection,
  rkey,
  original,
  changes,
  artwork,
  onProgress = () => {}
) {
  const uri = listingUri(session, collection, rkey);
  if (
    original.uri !== uri ||
    !original.cid ||
    original.value?.$type !== collection
  ) {
    throw new Error('Reload the publisher listing before saving.');
  }

  const fields = collection === app ? appFields : sharedFields;
  const record = { ...original.value };
  for (const [key, value] of Object.entries(changes)) {
    if (!fields.includes(key))
      throw new TypeError('Unsupported listing field.');
    const limits = properties[key];
    if (value === null && limits.minLength === undefined) {
      delete record[key];
      continue;
    }
    if (
      typeof value !== 'string' ||
      new TextEncoder().encode(value).length > limits.maxLength ||
      (limits.minLength && !value.trim())
    ) {
      throw new TypeError(`Enter a valid ${key}.`);
    }
    if (limits.format === 'uri') {
      const url = URL.canParse(value) && new URL(value);
      if (!url || url.protocol !== 'https:' || url.username || url.password) {
        throw new TypeError(`Use a public HTTPS URL for ${key}.`);
      }
    }
    record[key] = value;
  }

  const { scope } = await session.getTokenInfo();
  if (!canUpdateCatalogListing(scope, collection)) {
    throw new Error(
      'Approve catalog editing for this listing type before saving.'
    );
  }
  if (artwork) {
    onProgress('Uploading image to your account…');
    record.preview = await uploadArtwork(session, artwork.file, artwork.alt);
  }
  onProgress('Saving the public listing…');
  const result = await postCatalogChange(
    session,
    'putRecord',
    'application/json',
    JSON.stringify({
      repo: session.sub,
      collection,
      rkey,
      record,
      swapRecord: original.cid,
      // Default to validating when the PDS can resolve the listing Lexicon.
    }),
    'Listing save'
  );
  if (result.uri !== uri || !result.cid) {
    throw new Error(
      'The PDS did not confirm the update. Reload to check the current listing.'
    );
  }
  return result;
}
