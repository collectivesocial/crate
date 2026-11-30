import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canUpdateCatalogListing,
  catalogEditScope,
  listCatalogListings,
  readCatalogListing,
  updateCatalogListing,
} from './catalog-editor.js';

const collection = 'social.crate.catalog.app';
const sub = 'did:plc:4hodhjl2kposuchzvpiviwps';
const rkey = '3n3kew7547tq2';
const uri = `at://${sub}/${collection}/${rkey}`;
const original = {
  uri,
  cid: 'current-cid',
  value: {
    $type: collection,
    title: 'Planner',
    summary: 'Weekly planning',
    createdAt: '2026-11-30T00:00:00.000Z',
    recommendedRelease: { uri: 'existing-pin', cid: 'existing-cid' },
    appViewUrl: 'https://planner.crate.social/',
  },
};

test('edits only the authenticated publisher listing with its original CID', async () => {
  const calls = [];
  const session = {
    sub,
    getTokenInfo: async () => ({
      scope: `atproto ${catalogEditScope(collection)}`,
    }),
    fetchHandler: async (path, options) => {
      calls.push([path, options]);
      return Response.json(options ? { uri, cid: 'new-cid' } : original);
    },
  };
  const current = await readCatalogListing(session, collection, rkey);
  assert.equal(
    new URL(calls[0][0], 'https://example.com').searchParams.get('repo'),
    sub
  );
  await updateCatalogListing(session, collection, rkey, current, {
    title: 'Updated Planner',
    appViewUrl: null,
    mcpDocs: 'Connector notes',
  });
  const [path, options] = calls[1];
  assert.equal(path, '/xrpc/com.atproto.repo.putRecord');
  const payload = JSON.parse(options.body);
  assert.equal(payload.repo, sub);
  assert.equal(payload.swapRecord, original.cid);
  assert.deepEqual(
    payload.record.recommendedRelease,
    original.value.recommendedRelease
  );
  assert.equal(payload.record.createdAt, original.value.createdAt);
  assert.equal(payload.record.title, 'Updated Planner');
  assert.equal(payload.record.mcpDocs, 'Connector notes');
  assert.equal(payload.record.appViewUrl, undefined);
});

test('refuses foreign URI, unsupported collection or field, insecure URL, and identity-only grants', async () => {
  const session = {
    sub,
    getTokenInfo: async () => ({ scope: 'atproto' }),
    fetchHandler: async () => assert.fail('Unexpected PDS request'),
  };
  await assert.rejects(
    readCatalogListing(session, 'com.atproto.lexicon.schema', rkey)
  );
  await assert.rejects(
    updateCatalogListing(
      session,
      collection,
      rkey,
      {
        ...original,
        uri: uri.replace(sub, 'did:web:other.example'),
      },
      {}
    ),
    /Reload/
  );
  await assert.rejects(
    updateCatalogListing(session, collection, rkey, original, {
      recommendedRelease: null,
    }),
    /Unsupported/
  );
  await assert.rejects(
    updateCatalogListing(session, collection, rkey, original, {
      mcpUrl: 'http://planner.crate.social/mcp',
    }),
    /HTTPS/
  );
  await assert.rejects(
    updateCatalogListing(session, collection, rkey, original, {
      title: 'New title',
    }),
    /Approve catalog editing/
  );
});

test('reports a concurrent revision as a conflict', async () => {
  const session = {
    sub,
    getTokenInfo: async () => ({ scope: catalogEditScope(collection) }),
    fetchHandler: async () =>
      Response.json({ error: 'InvalidSwap' }, { status: 400 }),
  };
  await assert.rejects(
    updateCatalogListing(session, collection, rkey, original, {
      summary: 'New description',
    }),
    /listing changed/
  );
});

test('Skill listing pages filter mismatched records and carry the opaque cursor', async () => {
  const skill = 'social.crate.catalog.skill';
  const prefix = `at://${sub}/${skill}/`;
  const matching = { uri: prefix + rkey, value: { $type: skill } };
  const session = {
    sub,
    fetchHandler: async (path) => {
      const request = new URL(path, 'https://pds.example');
      assert.equal(request.searchParams.get('repo'), sub);
      assert.equal(request.searchParams.get('collection'), skill);
      assert.equal(request.searchParams.get('cursor'), 'opaque/next+page');
      return Response.json({
        records: [
          matching,
          { uri: prefix + 'bad-key', value: { $type: skill } },
          { uri: prefix + rkey, value: { $type: collection } },
          original,
        ],
        cursor: 'another-page',
      });
    },
  };
  assert.deepEqual(
    await listCatalogListings(session, skill, 'opaque/next+page'),
    {
      records: [matching],
      cursor: 'another-page',
    }
  );
});

test('sign-in grants permit updates only in the approved catalog collection', () => {
  const appScope = 'repo:social.crate.catalog.app';
  assert.equal(
    canUpdateCatalogListing('atproto ' + appScope, collection),
    true
  );
  assert.equal(
    canUpdateCatalogListing(appScope + '?action=delete', collection),
    false
  );
  assert.equal(
    canUpdateCatalogListing('repo:social.crate.catalog.skill', collection),
    false
  );
});

test('uploads listing artwork before the revision-checked record update', async () => {
  const file = new Blob(['image fixture'], { type: 'image/png' });
  const blob = {
    $type: 'blob',
    ref: { $link: 'bafkrei' + 'a'.repeat(52) },
    size: file.size,
    mimeType: file.type,
  };
  for (const kind of ['app', 'skill']) {
    const type = 'social.crate.catalog.' + kind;
    const current = {
      ...original,
      uri: `at://${sub}/${type}/${rkey}`,
      value: { ...original.value, $type: type },
    };
    const calls = [];
    const session = {
      sub,
      getTokenInfo: async () => ({ scope: 'repo:' + type }),
      fetchHandler: async (path, options) => {
        calls.push(path);
        if (path.endsWith('.uploadBlob')) {
          assert.deepEqual(
            new Uint8Array(options.body),
            new Uint8Array(await file.arrayBuffer())
          );
          assert.ok(options.signal instanceof AbortSignal);
          return Response.json({ blob });
        }
        const data = JSON.parse(options.body);
        assert.equal(data.swapRecord, original.cid);
        assert.equal(Object.hasOwn(data, 'validate'), false);
        assert.deepEqual(data.record.preview, { image: blob, alt: 'Artwork' });
        assert.deepEqual(
          data.record.recommendedRelease,
          original.value.recommendedRelease
        );
        return Response.json({ uri: current.uri, cid: 'updated' });
      },
    };
    await assert.rejects(
      updateCatalogListing(session, type, rkey, current, {}, { file, alt: '' }),
      /Describe the image/
    );
    assert.equal(calls.length, 0);
    await updateCatalogListing(
      session,
      type,
      rkey,
      current,
      {},
      { file, alt: 'Artwork' }
    );
    assert.deepEqual(calls, [
      '/xrpc/com.atproto.repo.uploadBlob',
      '/xrpc/com.atproto.repo.putRecord',
    ]);
  }
});

test('reports which write the PDS rejected and skips listing save after upload failure', async () => {
  const calls = [];
  const steps = [];
  const session = {
    sub,
    getTokenInfo: async () => ({ scope: 'repo:' + collection }),
    fetchHandler: async (path) => {
      calls.push(path);
      return Response.json({ error: 'BlobQuotaExceeded' }, { status: 413 });
    },
  };
  await assert.rejects(
    updateCatalogListing(
      session,
      collection,
      rkey,
      original,
      {},
      {
        file: new Blob(['fixture'], { type: 'image/png' }),
        alt: 'Artwork',
      },
      (step) => steps.push(step)
    ),
    /Image upload.*HTTP 413 BlobQuotaExceeded/
  );
  assert.deepEqual(calls, ['/xrpc/com.atproto.repo.uploadBlob']);
  assert.deepEqual(steps, ['Uploading image to your account…']);
});
