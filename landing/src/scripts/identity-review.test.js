import test from 'node:test';
import assert from 'node:assert/strict';
import { Secp256k1Keypair } from '@atproto/crypto';
import { blocksToCarFile, MemoryBlockstore, Repo } from '@atproto/repo';
import { cratePds, reviewIdentity, signupLink } from './identity-review.js';

const agentDid = 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa';
const ownerDid = 'did:plc:bbbbbbbbbbbbbbbbbbbbbbbb';
const agentHandle = 'agent.fixture.example';
const ownerHandle = 'owner.fixture.example';
const collection = 'link.ident.endorsement';

async function fixture({
  stale = false,
  declared = ownerDid,
  endorsed = true,
  ownerPds = cratePds,
} = {}) {
  const key = await Secp256k1Keypair.create();
  const commit = await Repo.formatInitCommit(
    new MemoryBlockstore(),
    ownerDid,
    key,
    endorsed
      ? [
          {
            action: 'create',
            collection,
            rkey: agentDid,
            record: { $type: collection, agent: agentDid },
          },
        ]
      : []
  );
  const car = await blocksToCarFile(commit.cid, commit.newBlocks);
  let headReads = 0;
  return async (value) => {
    const url = new URL(value);
    if (url.pathname.endsWith('identity.resolveHandle')) {
      return {
        did:
          url.searchParams.get('handle') === agentHandle ? agentDid : ownerDid,
      };
    }
    if (url.origin === 'https://plc.directory') {
      const did = url.pathname.slice(1);
      return {
        id: did,
        alsoKnownAs:
          did === agentDid
            ? ['at://' + agentHandle, 'https://ident.link/agent-of/' + declared]
            : ['at://' + ownerHandle],
        verificationMethod: [
          {
            id: '#atproto',
            controller: did,
            type: 'Multikey',
            publicKeyMultibase: key.did().slice('did:key:'.length),
          },
        ],
        service: [
          {
            id: '#atproto_pds',
            type: 'AtprotoPersonalDataServer',
            serviceEndpoint: ownerPds,
          },
        ],
      };
    }
    assert.equal(url.origin, cratePds);
    if (url.pathname.endsWith('getLatestCommit')) {
      return {
        cid: stale && ++headReads > 1 ? 'changed' : commit.cid.toString(),
      };
    }
    assert.match(url.pathname, /sync\.getRecord$/);
    return car;
  };
}

test('checks the exact signed pair and stable head', async () => {
  const verified = await reviewIdentity(
    agentHandle,
    ownerHandle,
    await fixture()
  );
  assert.equal(verified.declaration, 'verified');
  assert.equal(verified.endorsement, 'verified');
  assert.equal(
    (await reviewIdentity(agentDid, ownerDid, await fixture({ stale: true })))
      .endorsement,
    'unavailable'
  );
  assert.equal(
    (
      await reviewIdentity(
        agentDid,
        ownerDid,
        await fixture({ endorsed: false })
      )
    ).endorsement,
    'missing'
  );
});

test('requires a reciprocal handle and surfaces the conflicting principal', async () => {
  await assert.rejects(
    reviewIdentity(agentHandle, 'other.fixture.example', await fixture()),
    /handle/
  );
  const conflicting = await reviewIdentity(
    agentDid,
    ownerDid,
    await fixture({ declared: agentDid })
  );
  assert.equal(conflicting.declaration, 'conflicting');
  assert.equal(conflicting.currentPrincipal, agentDid);
});

test('unsupported PDS is not fetched and signup remains restricted to local owners', async () => {
  const pair = await reviewIdentity(
    agentDid,
    ownerDid,
    await fixture({ ownerPds: 'https://untrusted.fixture.example' })
  );
  assert.equal(pair.endorsement, 'unavailable');
  assert.equal(signupLink('agent', pair.owner), null);
  const signup = new URL(signupLink('agent', { did: ownerDid, pds: cratePds }));
  assert.equal(signup.pathname, '/account/agents/new');
  assert.equal(signup.searchParams.get('handle'), 'agent.crate.social');
  assert.equal(signup.searchParams.get('owner'), ownerDid);
});
