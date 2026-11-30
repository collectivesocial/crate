import { readCarWithRoot, verifyProofs, verifyRecords } from '@atproto/repo';

const plc = /^did:plc:[a-z2-7]{24}$/;
const handle =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const collection = 'link.ident.endorsement';
export const cratePds = 'https://pds.crate.social';

export function signupLink(prefix, owner) {
  if (
    !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(prefix) ||
    owner.pds !== cratePds
  )
    return null;
  const url = new URL('/account/agents/new', cratePds);
  url.searchParams.set('handle', prefix + '.crate.social');
  url.searchParams.set('owner', owner.did);
  return url.href;
}

export async function readPublic(url, bytes = false) {
  const res = await fetch(url, {
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) {
    await res.body?.cancel();
    throw Object.assign(new Error('Public lookup unavailable'), {
      status: res.status,
    });
  }
  let length = 0;
  const chunks = [];
  for await (const chunk of res.body) {
    length += chunk.length;
    if (length > (bytes ? 512 * 1024 : 64 * 1024))
      throw new Error('Public response too large');
    chunks.push(chunk);
  }
  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes ? result : JSON.parse(new TextDecoder().decode(result));
}

export async function resolveIdentity(input, read = readPublic) {
  const name = input.trim().toLowerCase();
  let did = name;
  if (!plc.test(did)) {
    if (name.length > 253 || !handle.test(name))
      throw new Error('Enter a handle or a did:plc.');
    const url = new URL('/xrpc/com.atproto.identity.resolveHandle', cratePds);
    url.searchParams.set('handle', name);
    ({ did } = await read(url));
    if (!plc.test(did))
      throw new Error('This public preview supports PLC identities.');
  }
  const doc = await read(new URL('/' + did, 'https://plc.directory'));
  const aliases = doc.alsoKnownAs ?? [];
  if (
    doc.id !== did ||
    !Array.isArray(aliases) ||
    (name !== did && !aliases.includes('at://' + name))
  ) {
    throw new Error('Identity and handle could not be verified together.');
  }
  const service = doc.service?.filter(
    (entry) =>
      (entry.id === '#atproto_pds' || entry.id === did + '#atproto_pds') &&
      entry.type === 'AtprotoPersonalDataServer'
  );
  const keys = doc.verificationMethod?.filter(
    (entry) =>
      (entry.id === '#atproto' || entry.id === did + '#atproto') &&
      entry.controller === did &&
      entry.type === 'Multikey'
  );
  const pds =
    service?.length === 1
      ? service[0].serviceEndpoint?.replace(/\/$/, '')
      : undefined;
  const key =
    keys?.length === 1 &&
    /^z[1-9A-HJ-NP-Za-km-z]+$/.test(keys[0].publicKeyMultibase)
      ? 'did:key:' + keys[0].publicKeyMultibase
      : undefined;
  return {
    did,
    aliases,
    handle: aliases
      .find((alias) => typeof alias === 'string' && alias.startsWith('at://'))
      ?.slice(5),
    pds,
    key,
  };
}

function supportedPds(origin) {
  return (
    origin === cratePds ||
    /^https:\/\/[a-z0-9-]+\.host\.bsky\.network$/.test(origin ?? '')
  );
}

async function checkEndorsement(agent, owner, read) {
  if (!supportedPds(owner.pds) || !owner.key) return 'unavailable';
  const xrpc = (method, params, bytes) => {
    const url = new URL('/xrpc/' + method, owner.pds);
    url.search = new URLSearchParams({ did: owner.did, ...params });
    return read(url, bytes);
  };
  const latest = () => xrpc('com.atproto.sync.getLatestCommit');
  const { cid } = await latest();
  let car;
  try {
    car = await xrpc(
      'com.atproto.sync.getRecord',
      { collection, rkey: agent.did },
      true
    );
  } catch (error) {
    if (error.status !== 400 && error.status !== 404) throw error;
    car = await xrpc('com.atproto.sync.getRepo', {}, true);
  }
  const { root } = await readCarWithRoot(car);
  if (root.toString() !== cid) return 'unavailable';
  const records = await verifyRecords(car, owner.did, owner.key);
  const record = records.find(
    (entry) => entry.collection === collection && entry.rkey === agent.did
  );
  let result = 'unavailable';
  if (record) {
    if (
      record.record?.$type === collection &&
      record.record.agent === agent.did
    )
      result = 'verified';
  } else {
    const proof = await verifyProofs(
      car,
      [{ collection, rkey: agent.did, cid: null }],
      owner.did,
      owner.key
    );
    if (proof.verified.length === 1) result = 'missing';
  }
  return (await latest()).cid === cid ? result : 'unavailable';
}

export async function reviewIdentity(
  agentInput,
  ownerInput,
  read = readPublic
) {
  const resolve = () =>
    Promise.all([
      resolveIdentity(agentInput, read),
      resolveIdentity(ownerInput, read),
    ]);
  const pair = await resolve();
  const [agent, owner] = pair;
  if (agent.did === owner.did)
    throw new Error('The agent and owner must be different accounts.');
  const prefix = 'https://ident.link/agent-of/';
  const declarations = agent.aliases.filter(
    (alias) => typeof alias === 'string' && alias.startsWith(prefix)
  );
  const declaration = !declarations.length
    ? 'missing'
    : declarations.length === 1 && declarations[0] === prefix + owner.did
      ? 'verified'
      : 'conflicting';
  const endorsement = await checkEndorsement(agent, owner, read).catch(
    () => 'unavailable'
  );
  if (JSON.stringify(pair) !== JSON.stringify(await resolve()))
    throw new Error('The identity changed during verification. Try again.');
  return {
    agent,
    owner,
    declaration,
    endorsement,
    currentPrincipal:
      declarations.length === 1 ? declarations[0].slice(prefix.length) : null,
  };
}
