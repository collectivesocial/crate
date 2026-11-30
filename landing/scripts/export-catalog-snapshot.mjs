// Bundled from crate-social-design/catalog/export-pages-snapshot.mjs. See landing/CATALOG.md.

// ../../../Users/brittany/.paseo/plugin-data/workbench/coordinators/crate-social-design/catalog/published-catalog.mjs
import { cidForRawBytes, isCid } from '@atproto/lex-data';
import { cborToLexRecord as cborToLexRecord2 } from '@atproto/repo';

// ../../../Users/brittany/.paseo/plugin-data/workbench/coordinators/crate-social-design/catalog/lexicons/app.json
var app_default = {
  lexicon: 1,
  id: 'social.crate.catalog.app',
  defs: {
    main: {
      type: 'record',
      key: 'tid',
      description: 'Public crate.social app listing.',
      record: {
        type: 'object',
        required: ['title', 'summary', 'createdAt'],
        properties: {
          title: {
            type: 'string',
            minLength: 1,
            maxLength: 300,
          },
          summary: {
            type: 'string',
            minLength: 1,
            maxLength: 1500,
          },
          category: {
            type: 'string',
            maxLength: 100,
          },
          createdAt: {
            type: 'string',
            format: 'datetime',
          },
        },
      },
    },
  },
};

// ../../../Users/brittany/.paseo/plugin-data/workbench/coordinators/crate-social-design/catalog/lexicons/skill.json
var skill_default = {
  lexicon: 1,
  id: 'social.crate.catalog.skill',
  defs: {
    main: {
      type: 'record',
      key: 'tid',
      description: 'Public crate.social skill listing.',
      record: {
        type: 'object',
        required: ['title', 'summary', 'createdAt'],
        properties: {
          title: {
            type: 'string',
            minLength: 1,
            maxLength: 300,
          },
          summary: {
            type: 'string',
            minLength: 1,
            maxLength: 1500,
          },
          category: {
            type: 'string',
            maxLength: 100,
          },
          createdAt: {
            type: 'string',
            format: 'datetime',
          },
        },
      },
    },
  },
};

// ../../../Users/brittany/.paseo/plugin-data/workbench/coordinators/crate-social-design/catalog/index.mjs
var schemas = /* @__PURE__ */ new Map([
  [app_default.id, app_default],
  [skill_default.id, skill_default],
]);
var catalogCollections = Object.freeze([...schemas.keys()]);
var encoder = new TextEncoder();
function normalizeEvent(
  { operation, did: did2, collection, rkey, record },
  schema = schemas.get(collection)
) {
  if (
    schema?.id !== collection ||
    !catalogCollections.includes(collection) ||
    !/^did:[a-z0-9]+:[a-zA-Z0-9._:%-]*[a-zA-Z0-9._%-]$/.test(did2) ||
    !/^[234567abcdefghij][234567abcdefghijklmnopqrstuvwxyz]{12}$/.test(rkey)
  )
    return null;
  const uri = `at://${did2}/${collection}/${rkey}`;
  if (operation === 'delete') return { uri };
  if (!['create', 'update'].includes(operation) || record?.$type !== collection)
    return null;
  if (
    !schema.defs.main.record.required.every((key) => Object.hasOwn(record, key))
  )
    return null;
  for (const [key, rule] of Object.entries(
    schema.defs.main.record.properties
  )) {
    if (!Object.hasOwn(record, key)) continue;
    const value = record[key];
    if (
      ['preview', 'recommendedRelease'].includes(key) &&
      ['object', 'ref'].includes(rule.type)
    )
      continue;
    if (rule.type !== 'string' || typeof value !== 'string') return null;
    const length = encoder.encode(value).length;
    if (length < (rule.minLength ?? 0) || length > (rule.maxLength ?? Infinity))
      return null;
    if (rule.format === 'uri' && !httpsUrl(value)) return null;
    if (
      rule.format === 'datetime' &&
      (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(
        value
      ) ||
        !Number.isFinite(Date.parse(value)))
    )
      return null;
  }
  const { title, summary, category, createdAt } = record;
  return {
    uri,
    publisherDid: did2,
    kind: collection === app_default.id ? 'app' : 'skill',
    title,
    summary,
    category,
    createdAt,
    ...(collection === app_default.id &&
      Object.fromEntries(
        [
          'mcpUrl',
          'appViewUrl',
          'appleStoreUrl',
          'googlePlayUrl',
          'lexiconDocs',
          'mcpDocs',
          'designBrief',
        ]
          .filter(
            (key) =>
              Object.hasOwn(schema.defs.main.record.properties, key) &&
              record[key]
          )
          .map((key) => [key, record[key]])
      )),
  };
}
function httpsUrl(value) {
  if (typeof value !== 'string' || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password;
}

function createFixtureIndex() {
  const listings2 = /* @__PURE__ */ new Map();
  return {
    apply(event, schema, metadata) {
      const listing = normalizeEvent(event, schema);
      if (!listing) return false;
      if (event.operation === 'delete') listings2.delete(listing.uri);
      else listings2.set(listing.uri, { ...listing, ...metadata });
      return true;
    },
    search(query = '', { kind, category, newest, after, limit } = {}) {
      const needle = query.trim().toLowerCase();
      const order = (left, right) =>
        (newest
          ? Date.parse(right.createdAt) - Date.parse(left.createdAt)
          : 0) || (left.uri < right.uri ? -1 : Number(left.uri !== right.uri));
      const matches = [...listings2.values()].filter(
        (listing) =>
          (!kind || listing.kind === kind) &&
          (!category || listing.category === category) &&
          (!after || order(listing, after) > 0) &&
          [listing.title, listing.summary, listing.category].some((value) =>
            value?.toLowerCase().includes(needle)
          )
      );
      return matches.sort(order).slice(0, limit);
    },
    get(uri) {
      return listings2.get(uri);
    },
  };
}

// ../../../Users/brittany/.paseo/plugin-data/workbench/coordinators/crate-social-design/catalog/install-link.mjs
var releaseUriPattern =
  /^at:\/\/did:[a-z0-9]+:[A-Za-z0-9._:%-]+\/social\.crate\.catalog\.release\/[A-Za-z0-9._~:-]{1,512}$/;
var rawSha256CidPattern = /^bafkrei[a-h][a-z2-7]{50}[aeimquy4]$/;
function formatInstallLink(catalogUrl, { uri, cid }) {
  const catalog2 = new URL(catalogUrl);
  if (
    !['http:', 'https:'].includes(catalog2.protocol) ||
    catalog2.username ||
    catalog2.password
  ) {
    throw new Error('Install links require an HTTP(S) catalog origin.');
  }
  if (
    !releaseUriPattern.test(uri) ||
    /\/(?:\.|\.\.)$/.test(uri) ||
    !rawSha256CidPattern.test(cid)
  ) {
    throw new Error(
      'Install links require an AT release URI and a canonical raw SHA-256 CIDv1.'
    );
  }
  return new URL(
    '/library#install/' + encodeURIComponent(uri) + '/' + cid,
    catalog2.origin
  ).href;
}

// ../../../Users/brittany/.paseo/plugin-data/workbench/coordinators/crate-social-design/catalog/pilot-recovery-http.mjs
import { parseDidKey } from '@atproto/crypto';

// ../../../Users/brittany/.paseo/plugin-data/workbench/coordinators/crate-social-design/catalog/verified-catalog-car.mjs
import { cborToLexRecord, readCarWithRoot, verifyRepo } from '@atproto/repo';
async function verifySignedRepository({ did: did2, signingKey, car }) {
  if (
    !did2 ||
    typeof signingKey !== 'string' ||
    !signingKey.startsWith('did:key:')
  ) {
    throw new TypeError(
      'Expected a publisher DID and trusted AT Protocol signing key.'
    );
  }
  const { root, blocks } = await readCarWithRoot(car);
  const { creates, commit } = await verifyRepo(blocks, root, did2, signingKey, {
    ensureLeaves: true,
  });
  return { blocks, creates, commit };
}

// ../../../Users/brittany/.paseo/plugin-data/workbench/coordinators/crate-social-design/catalog/pilot-recovery-http.mjs
var carType = 'application/vnd.ipld.car';
var didTypes = [
  'application/did+json',
  'application/did+ld+json',
  'application/json',
  'application/ld+json',
];
var hostname =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/;
function pdsOrigin(value) {
  if (typeof value !== 'string' || !URL.canParse(value))
    throw new Error('Invalid PDS origin.');
  const url = new URL(value);
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    !hostname.test(url.hostname)
  )
    throw new Error('Invalid PDS origin.');
  return url.origin;
}
function didEndpoint(did2) {
  if (/^did:plc:[a-z2-7]{24}$/.test(did2))
    return 'https://plc.directory/' + did2;
  if (did2.startsWith('did:web:') && hostname.test(did2.slice(8))) {
    return 'https://' + did2.slice(8) + '/.well-known/did.json';
  }
  throw new Error('Unsupported pilot DID.');
}
function fragment(entry, did2, value) {
  return entry?.id === value || entry?.id === did2 + value;
}
async function readBounded(fetch2, url, { types, maxBytes, timeoutMs }) {
  const response = await fetch2(url, {
    method: 'GET',
    headers: { Accept: types.join(', ') },
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
  });
  const type = response.headers
    .get('content-type')
    ?.split(';', 1)[0]
    .trim()
    .toLowerCase();
  if (
    !response.ok ||
    response.redirected ||
    !types.includes(type) ||
    !response.body ||
    Number(response.headers.get('content-length')) > maxBytes
  ) {
    await response.body?.cancel().catch(() => {});
    throw new Error('Rejected repository recovery response.');
  }
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes)
        throw new Error('Repository recovery response exceeds its byte limit.');
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let position = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, position);
    position += chunk.byteLength;
  }
  return bytes;
}
function createPublisherReads({
  publishers,
  fetch: fetch2 = globalThis.fetch,
  timeoutMs = 5e3,
  maxDidBytes = 64 * 1024,
  maxCarBytes = 16 * 1024 * 1024,
}) {
  if (
    !Array.isArray(publishers) ||
    !publishers.length ||
    typeof fetch2 !== 'function' ||
    [timeoutMs, maxDidBytes, maxCarBytes].some(
      (limit) => !Number.isSafeInteger(limit) || limit < 1
    )
  ) {
    throw new TypeError(
      'Configure publishers and finite positive request limits.'
    );
  }
  const bindings = new Map(
    publishers.map(({ did: did2, allowedPdsOrigins }) => {
      if (
        !did2 ||
        !Array.isArray(allowedPdsOrigins) ||
        !allowedPdsOrigins.length
      ) {
        throw new TypeError(
          'Each pilot publisher needs a DID and approved PDS origins.'
        );
      }
      return [
        did2,
        {
          documentUrl: didEndpoint(did2),
          origins: new Set(allowedPdsOrigins.map(pdsOrigin)),
        },
      ];
    })
  );
  if (bindings.size !== publishers.length)
    throw new TypeError('Configured publisher DIDs must be unique.');
  return {
    async resolveIdentity(did2) {
      const binding = bindings.get(did2);
      if (!binding)
        throw new Error('Publisher is outside the pilot allowlist.');
      const bytes = await readBounded(fetch2, binding.documentUrl, {
        types: didTypes,
        maxBytes: maxDidBytes,
        timeoutMs,
      });
      const document = JSON.parse(
        new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      );
      if (
        document?.id !== did2 ||
        !Array.isArray(document.verificationMethod) ||
        !Array.isArray(document.service)
      ) {
        throw new Error('DID document does not match the pilot publisher.');
      }
      const service = document.service.find(
        (entry) =>
          fragment(entry, did2, '#atproto_pds') &&
          entry.type === 'AtprotoPersonalDataServer'
      );
      const pds2 = pdsOrigin(service?.serviceEndpoint);
      if (!binding.origins.has(pds2))
        throw new Error('Publisher PDS is outside its approved origins.');
      for (const key of document.verificationMethod) {
        if (
          !fragment(key, did2, '#atproto') ||
          key.type !== 'Multikey' ||
          key.controller !== did2 ||
          typeof key.publicKeyMultibase !== 'string'
        )
          continue;
        const signingKey = 'did:key:' + key.publicKeyMultibase;
        try {
          parseDidKey(signingKey);
        } catch {
          continue;
        }
        return { did: did2, pds: pds2, signingKey };
      }
      throw new Error('DID document has no valid publisher signing key.');
    },
    fetchExport({ did: did2, pds: pds2 }) {
      const origin = pdsOrigin(pds2);
      if (!bindings.get(did2)?.origins.has(origin))
        throw new Error('Publisher PDS is outside its approved origins.');
      const url = new URL('/xrpc/com.atproto.sync.getRepo', origin);
      url.searchParams.set('did', did2);
      return readBounded(fetch2, url.href, {
        types: [carType],
        maxBytes: maxCarBytes,
        timeoutMs,
      });
    },
  };
}

// ../../../Users/brittany/.paseo/plugin-data/workbench/coordinators/crate-social-design/catalog/schema-cache.mjs
function createSchemaCache({
  fetchSchema,
  freshnessMs,
  retryMs,
  now = Date.now,
}) {
  const entries = /* @__PURE__ */ new Map();
  const pending = /* @__PURE__ */ new Map();
  const retryAfter = /* @__PURE__ */ new Map();
  function refresh(nsid) {
    if (pending.has(nsid)) return pending.get(nsid);
    const check = Promise.resolve()
      .then(async () => {
        const previous = entries.get(nsid);
        try {
          const remote = await fetchSchema(nsid);
          const checkedAt = now();
          if (remote === null) {
            const missing = {
              schema: null,
              updatedAt:
                previous?.schema === null ? previous.updatedAt : checkedAt,
              checkedAt,
            };
            entries.set(nsid, missing);
            retryAfter.delete(nsid);
            return missing;
          }
          if (
            remote.schema?.id !== nsid ||
            remote.schema.lexicon !== 1 ||
            !remote.schema.defs ||
            !remote.cid ||
            !remote.authorityDid ||
            !remote.uri
          ) {
            throw new Error('Unexpected Lexicon record for ' + nsid);
          }
          const same =
            previous?.cid === remote.cid &&
            previous.authorityDid === remote.authorityDid;
          const entry = same
            ? { ...previous, checkedAt }
            : { ...remote, updatedAt: checkedAt, checkedAt };
          entries.set(nsid, entry);
          retryAfter.delete(nsid);
          return entry;
        } catch (error) {
          retryAfter.set(nsid, now() + retryMs);
          if (!previous) throw error;
          return previous;
        }
      })
      .finally(() => pending.delete(nsid));
    pending.set(nsid, check);
    return check;
  }
  return {
    async view(nsid, waitUntil) {
      const cached = entries.get(nsid);
      if (now() < (retryAfter.get(nsid) ?? 0)) {
        if (cached) return cached;
        throw new Error('Lexicon refresh temporarily unavailable for ' + nsid);
      }
      if (!cached) return refresh(nsid);
      if (now() - cached.checkedAt >= freshnessMs) {
        const refreshing = refresh(nsid);
        waitUntil?.(refreshing);
      }
      return cached;
    },
  };
}

// ../../../Users/brittany/.paseo/plugin-data/workbench/coordinators/crate-social-design/catalog/published-catalog.mjs
var schemaCollection = 'com.atproto.lexicon.schema';
var releaseCollection = 'social.crate.catalog.release';
var nsids = [...catalogCollections, releaseCollection];
var imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
var imageLimit = 2 * 1024 * 1024;
var graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });
var encoder2 = new TextEncoder();
var dnsType = 'application/dns-json';
function recordSchema(schema, nsid) {
  const { main } = schema.defs ?? {};
  return (
    schema.$type === schemaCollection &&
    schema.id === nsid &&
    schema.lexicon === 1 &&
    main?.type === 'record' &&
    main.key === (nsid === releaseCollection ? 'any' : 'tid') &&
    main.record?.type === 'object' &&
    Array.isArray(main.record.required) &&
    main.record.properties &&
    typeof main.record.properties === 'object'
  );
}
function publisherImage(preview) {
  const { image, alt } = preview ?? {};
  const ref = image?.ref;
  const cid =
    isCid(ref) &&
    ref.version === 1 &&
    ref.code === 85 &&
    ref.multihash.code === 18
      ? ref.toString()
      : null;
  if (
    image?.$type !== 'blob' ||
    !imageTypes.includes(image.mimeType) ||
    !Number.isSafeInteger(image.size) ||
    image.size < 1 ||
    image.size > imageLimit ||
    typeof cid !== 'string' ||
    !/^bafkrei[a-h][a-z2-7]{50}[aeimquy4]$/.test(cid) ||
    typeof alt !== 'string' ||
    !alt.trim() ||
    encoder2.encode(alt).length > 1200 ||
    [...graphemes.segment(alt)].length > 300
  )
    return null;
  return { cid, mimeType: image.mimeType, size: image.size, alt };
}
function createPublishedCatalog({
  publishers,
  fetch: fetch2 = globalThis.fetch,
  now = Date.now,
}) {
  const reads = createPublisherReads({ publishers, fetch: fetch2 });
  const indexed = publishers.filter((publisher) => publisher.index === true);
  const activeReads = /* @__PURE__ */ new Map();
  function verifiedRepo(did2) {
    if (!activeReads.has(did2)) {
      const pending = (async () => {
        const identity = await reads.resolveIdentity(did2);
        const car = await reads.fetchExport(identity);
        const current = await reads.resolveIdentity(did2);
        if (
          current.pds !== identity.pds ||
          current.signingKey !== identity.signingKey
        )
          throw new Error('Publisher authority changed during fetch.');
        return {
          identity,
          ...(await verifySignedRepository({
            did: did2,
            signingKey: identity.signingKey,
            car,
          })),
        };
      })().finally(() => activeReads.delete(did2));
      activeReads.set(did2, pending);
    }
    return activeReads.get(did2);
  }
  async function authorityDid(nsid) {
    const name = '_lexicon.' + nsid.split('.').slice(0, -1).reverse().join('.');
    const url = new URL('https://cloudflare-dns.com/dns-query');
    url.search = new URLSearchParams({ name, type: 'TXT' });
    const bytes = await readBounded(fetch2, url.href, {
      types: [dnsType],
      maxBytes: 16 * 1024,
      timeoutMs: 5e3,
    });
    const result = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    );
    if (result.Status !== 0 || result.TC || !Array.isArray(result.Answer))
      throw new Error('Lexicon authority unavailable.');
    const dids = new Set(
      result.Answer.filter(
        (answer) =>
          answer.type === 16 &&
          answer.name?.toLowerCase().replace(/\.$/, '') === name
      )
        .map((answer) =>
          /^(?:"did=(did:[a-z0-9]+:[a-zA-Z0-9._:%-]+)"|did=(did:[a-z0-9]+:[a-zA-Z0-9._:%-]+))$/.exec(
            answer.data
          )
        )
        .filter(Boolean)
        .map((match) => match[1] ?? match[2])
    );
    if (dids.size !== 1) throw new Error('Expected one Lexicon authority DID.');
    return [...dids][0];
  }
  async function fetchSchema(nsid) {
    const did2 = await authorityDid(nsid);
    const { creates, blocks } = await verifiedRepo(did2);
    const entry = creates.find(
      (row) => row.collection === schemaCollection && row.rkey === nsid
    );
    if (!entry) return null;
    const schema = cborToLexRecord2(blocks.get(entry.cid));
    if (!recordSchema(schema, nsid))
      throw new Error('Invalid published catalog Lexicon.');
    return {
      schema,
      authorityDid: did2,
      cid: entry.cid.toString(),
      uri: `at://${did2}/${schemaCollection}/${nsid}`,
    };
  }
  const schemaCache = createSchemaCache({
    fetchSchema,
    freshnessMs: 6e4,
    retryMs: 1e4,
    now,
  });
  let snapshot;
  let pendingSnapshot;
  async function buildIndex(schemas3) {
    const index2 = createFixtureIndex();
    const images = /* @__PURE__ */ new Map();
    for (const { did: did2 } of indexed) {
      const { creates, blocks } = await verifiedRepo(did2);
      const releases = /* @__PURE__ */ new Map();
      const releaseSchema = schemas3.get(releaseCollection);
      for (const entry of creates.filter(
        (row) => row.collection === releaseCollection
      )) {
        const record = cborToLexRecord2(blocks.get(entry.cid));
        if (
          record.$type !== releaseCollection ||
          typeof record.listing !== 'string' ||
          !releaseSchema.defs.main.record.required.every((key) =>
            Object.hasOwn(record, key)
          )
        )
          continue;
        const release = {
          uri: `at://${did2}/${releaseCollection}/${entry.rkey}`,
          cid: record.releaseCid,
        };
        try {
          formatInstallLink('https://catalog.example', release);
        } catch {
          continue;
        }
        releases.set(release.uri, { ...release, listing: record.listing });
      }
      for (const entry of creates.filter((row) =>
        catalogCollections.includes(row.collection)
      )) {
        const record = cborToLexRecord2(blocks.get(entry.cid));
        const uri = `at://${did2}/${entry.collection}/${entry.rkey}`;
        const schema = schemas3.get(entry.collection);
        const image = schema.defs.main.record.properties.preview
          ? publisherImage(record.preview)
          : null;
        const pin = schema.defs.main.record.properties.recommendedRelease
          ? record.recommendedRelease
          : null;
        const candidate = releases.get(pin?.uri);
        const release =
          candidate?.listing === uri && candidate.cid === pin.cid
            ? { uri: candidate.uri, cid: candidate.cid }
            : null;
        const metadata = {
          ...(image && {
            preview: {
              alt: image.alt,
              cid: image.cid,
              src:
                '/api/listing/image?' +
                new URLSearchParams({ uri, cid: image.cid }),
            },
          }),
          ...(release && { release }),
        };
        const applied = index2.apply(
          {
            operation: 'create',
            did: did2,
            collection: entry.collection,
            rkey: entry.rkey,
            record,
          },
          schema,
          metadata
        );
        if (applied && image) images.set(uri, { ...image, did: did2 });
      }
    }
    return {
      ...index2,
      async image(uri, cid) {
        const image = images.get(uri);
        if (!image || image.cid !== cid) return null;
        const { pds: pds2 } = await reads.resolveIdentity(image.did);
        const url = new URL('/xrpc/com.atproto.sync.getBlob', pds2);
        url.search = new URLSearchParams({ did: image.did, cid });
        const bytes = await readBounded(fetch2, url.href, {
          types: [image.mimeType],
          maxBytes: image.size,
          timeoutMs: 5e3,
        });
        if (
          bytes.byteLength !== image.size ||
          (await cidForRawBytes(bytes)).toString() !== cid
        )
          return null;
        return new Response(bytes, {
          headers: {
            'Content-Type': image.mimeType,
            'X-Content-Type-Options': 'nosniff',
          },
        });
      },
    };
  }
  async function readSchemas(waitUntil) {
    const entries = await Promise.all(
      nsids.map((nsid) => schemaCache.view(nsid, waitUntil))
    );
    if (entries.some((entry) => !entry.schema))
      throw new Error('Published catalog Lexicon unavailable.');
    return entries;
  }
  return {
    readSchemas,
    async index(waitUntil) {
      if (!indexed.length)
        throw new Error('Configure at least one indexed publisher.');
      const entries = await readSchemas(waitUntil);
      const schemaKey = JSON.stringify(
        entries.map((entry) => [entry.authorityDid, entry.cid])
      );
      if (
        snapshot?.schemaKey === schemaKey &&
        now() - snapshot.checkedAt < 15e3
      )
        return snapshot.index;
      if (!pendingSnapshot || pendingSnapshot.schemaKey !== schemaKey) {
        const schemas3 = new Map(
          entries.map((entry) => [entry.schema.id, entry.schema])
        );
        const pending = buildIndex(schemas3)
          .then((index2) => {
            if (pendingSnapshot?.pending === pending)
              snapshot = { index: index2, schemaKey, checkedAt: now() };
            return index2;
          })
          .finally(() => {
            if (pendingSnapshot?.pending === pending) pendingSnapshot = void 0;
          });
        pendingSnapshot = { schemaKey, pending };
      }
      return pendingSnapshot.pending;
    },
  };
}

// ../../../Users/brittany/.paseo/plugin-data/workbench/coordinators/crate-social-design/catalog/export-pages-snapshot.mjs
var did = 'did:plc:z3gqvrsh4rlww5h4yht7sxhf';
var pds = 'https://pds.crate.social';
const plannerPublisher = 'did:plc:4hodhjl2kposuchzvpiviwps';
const plannerListing = process.env.PLANNER_CATALOG_LISTING;
const plannerPrefix = 'at://' + plannerPublisher + '/social.crate.catalog.app/';
if (
  plannerListing &&
  (!plannerListing.startsWith(plannerPrefix) ||
    !/^[234567abcdefghij][234567abcdefghijklmnopqrstuvwxyz]{12}$/.test(
      plannerListing.slice(plannerPrefix.length)
    ))
)
  throw new Error('Invalid Planner catalog listing URI.');
var approvedListings = [
  '3n3gaq2dmdxlt',
  '3n3gg24kxdt3c',
  '3n3gqx2qampmi',
  '3n3kdtjc2yjsd',
  '3n3k4hmpmuqfv',
].map((key) => 'at://' + did + '/social.crate.catalog.skill/' + key);
if (plannerListing) approvedListings.push(plannerListing);
const publisherDids = new Set([
  did,
  ...(plannerListing ? [plannerPublisher] : []),
]);
var catalog = createPublishedCatalog({
  publishers: [...publisherDids].map((did) => ({
    did,
    allowedPdsOrigins: [pds],
    index: true,
  })),
  async fetch(input, options) {
    const url = new URL(input);
    if (
      options.method !== 'GET' ||
      options.credentials !== 'omit' ||
      options.redirect !== 'error' ||
      !(
        url.href ===
          'https://cloudflare-dns.com/dns-query?name=_lexicon.catalog.crate.social&type=TXT' ||
        (url.origin === 'https://plc.directory' &&
          !url.search &&
          publisherDids.has(url.pathname.slice(1))) ||
        (url.origin === pds &&
          url.pathname === '/xrpc/com.atproto.sync.getRepo' &&
          url.searchParams.size === 1 &&
          publisherDids.has(url.searchParams.get('did'))) ||
        (url.origin === pds &&
          url.pathname === '/xrpc/com.atproto.sync.getBlob' &&
          url.searchParams.size === 2 &&
          publisherDids.has(url.searchParams.get('did')) &&
          /^bafkrei[a-z2-7]{52}$/.test(url.searchParams.get('cid')))
      )
    ) {
      throw new Error('Unexpected public snapshot read target.');
    }
    return fetch(input, options);
  },
});
var schemas2 = await catalog.readSchemas();
if (schemas2.some((schema) => schema.authorityDid !== did))
  throw new Error('Unexpected Lexicon authority.');
var index = await catalog.index();
const moderationOrigin = process.env.PUBLIC_CATALOG_API_ORIGIN;
let candidates;
if (moderationOrigin) {
  const origin = new URL(moderationOrigin);
  if (
    origin.protocol !== 'https:' &&
    !(origin.protocol === 'http:' && origin.hostname === '127.0.0.1')
  )
    throw new Error('Invalid catalog API origin.');
  if (origin.origin !== moderationOrigin)
    throw new Error('Expected an exact catalog API origin.');
  const response = await fetch(new URL('/api/catalog/removals', origin), {
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Catalog removal list unavailable.');
  const { removed } = await response.json();
  if (
    !Array.isArray(removed) ||
    !removed.every((uri) => typeof uri === 'string')
  )
    throw new Error('Invalid catalog removal list.');
  const blocked = new Set(removed);
  candidates = (await index.search()).filter((row) => !blocked.has(row.uri));
} else {
  candidates = (
    await Promise.all(approvedListings.map((uri) => index.get(uri)))
  ).filter(Boolean);
}
const listings = await Promise.all(
  candidates
    .filter(
      (row) =>
        row.publisherDid !== plannerPublisher || row.uri === plannerListing
    )
    .map(
      async ({
        uri,
        publisherDid,
        title,
        summary,
        category,
        createdAt,
        kind,
        release,
        preview,
        ...app
      }) => ({
        ...app,
        ...(kind === 'app' && preview && (await snapshotImage(uri, preview))),
        uri,
        publisherDid,
        title,
        summary,
        category,
        createdAt,
        kind,
        ...(release && { release }),
      })
    )
);
async function snapshotImage(uri, preview) {
  const image = await index.image(uri, preview.cid).catch(() => null);
  if (!image) {
    console.error(
      'Skipping an unavailable or invalid catalog preview for ' + uri
    );
    return {};
  }
  const encoded = Buffer.from(await image.arrayBuffer()).toString('base64');
  return {
    preview: {
      alt: preview.alt,
      src: 'data:' + image.headers.get('Content-Type') + ';base64,' + encoded,
    },
  };
}

var observedAt = /* @__PURE__ */ new Date();
console.log(
  JSON.stringify(
    {
      version: 1,
      observedAt: observedAt.toISOString(),
      expiresAt: new Date(
        observedAt.getTime() + 24 * 60 * 60 * 1e3
      ).toISOString(),
      schemas: Object.fromEntries(
        schemas2.map((schema) => [schema.schema.id, schema.cid])
      ),
      listings,
    },
    null,
    2
  )
);
