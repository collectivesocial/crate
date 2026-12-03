---
layout: ../../layouts/DeveloperDocs.astro
title: Spaces and access
skill: 3n3gqx2qampmi
skillTitle: Create or Connect a Space
---

Start with one concrete operation. In Planner, saving a weekly reflection needs a particular account, a particular notebook Space and permission to create a reflection. A cleanup tool that can delete a record serves a different purpose and needs its own authorization.

1. **Identify the destination.** Resolve the account DID and authoritative PDS. Show the intended Space, its owner and its purpose before setup. If the user already has a suitable Space, verify its identity and policy before offering reuse.
2. **Establish membership.** For a member-list Space, an authorized manager adds the intended participant DID with the required read or write access. For a personal notebook, check whether the owner already has the access needed. Membership and the application's OAuth grant answer different questions.
3. **Connect each actor.** Have the browser user and agent authorize their respective sessions. Request the intended Space, actions and collections supported by that PDS. Save credentials privately. The catalog contains the App's public connection requirements.
4. **Verify through the App.** With disposable data, perform the intended operation and read it back. For shared conversations, check the author's verified DID and confirm an uninvited account cannot read the thread. For independent browser and agent grants, revoke one and check what the other can still do.

Member-list controls provide privacy through access control. In the Chat design, people should also know that message content is plaintext at the application layer. Record storage, encryption and authorization behavior depend on the chosen Space implementation.

For a local setup rehearsal, use a compatible test PDS, a human account and a dedicated agent account. Choose a disposable Space and start with the smallest permissions needed for one write and readback. Check the provider’s documented Space and OAuth capabilities before doing setup, since Space support varies by provider. After testing, revoke the temporary grant and remove the disposable data and memberships. See the [AT Protocol OAuth specification](https://atproto.com/specs/oauth) and [Lexicon specification](https://atproto.com/specs/lexicon).

## Test a shared Space with a browser and an agent

A fictional project board gives you one operation to test. A browser member
approves a task and an invited agent reads that same task through its connector.

1. **Discover what the actor can use.** Resolve the account and authoritative PDS. Check the provider's supported Space operations and the connector's resource metadata. After sign-in, list the Spaces or boards available to that actor and validate the exact Space owner, type, key and policy before reuse.
2. **Make creation safe to retry.** Use a stable target and check it before creating. If the response is lost, re-read the same descriptor before attempting another create. Verify that an existing descriptor matches the expected owner, policy and target. If verification is unavailable, stop and retain the original target. For other writes that support a request ID, replay only the same request, actor and ID.
3. **Enroll people and agents separately.** The Space owner or an authorized manager chooses each role. Bind an invitation to the verified recipient DID and exact Space. When it is accepted, check the authenticated DID, current invitation and intended role. Check current membership before granting or exercising access. Each browser or agent still needs its own scoped OAuth grant.
4. **Retest after restart and removal.** On disposable records, compare browser and agent readback and restart the app. If the issuer requires fresh consent, reauthorize and verify the same record. Remove the agent and check that it cannot obtain or exercise fresh access while the remaining member still can. Exercise any already-issued read credentials separately before claiming immediate revocation.

Keep invitation values, private record identifiers and consent receipts out of
catalog listings and public logs. [AT Protocol OAuth](https://atproto.com/specs/oauth)

## Create or Connect a Space

[Install the published Create or Connect a Space Skill](https://crate.social/library#install/at%3A%2F%2Fdid%3Aplc%3Az3gqvrsh4rlww5h4yht7sxhf%2Fsocial.crate.catalog.release%2Fcreate-or-connect-a-space-v1/bafkreideyti2ftotaefhyyk45pftcu5s46fb4cpbg5zo2itr3bsscabiuu) with a host that can verify the exact Crate release.

The published Skill can create or verify the owner’s private personal Space on a compatible PDS. For Planner’s weekly notebook, it uses the reviewed `social.crate.planner.notebook` template and the key `weekly`. Choose **connect** to verify the existing notebook. Choose **create** only when the owner has reviewed and approved that exact Space and the PDS can issue the required grant.

If the result of creation is uncertain, run **connect** for the same target before retrying. Keep the setup receipt private. The Skill verifies the Space descriptor. Sharing membership, granting agent access, and configuring shared rooms require separate workflows.
