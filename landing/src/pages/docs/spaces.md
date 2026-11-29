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

## Create or Connect a Space

[Install the published Create or Connect a Space Skill](https://crate.social/library#install/at%3A%2F%2Fdid%3Aplc%3Az3gqvrsh4rlww5h4yht7sxhf%2Fsocial.crate.catalog.release%2Fcreate-or-connect-a-space-v1/bafkreideyti2ftotaefhyyk45pftcu5s46fb4cpbg5zo2itr3bsscabiuu) with a host that can verify the exact Crate release.

The published Skill can create or verify the owner’s private personal Space on a compatible PDS. For Planner’s weekly notebook, it uses the reviewed `social.crate.planner.notebook` template and the key `weekly`. Choose **connect** to verify the existing notebook. Choose **create** only when the owner has reviewed and approved that exact Space and the PDS can issue the required grant.

If the result of creation is uncertain, run **connect** for the same target before retrying. Keep the setup receipt private. The Skill verifies the Space descriptor. Sharing membership, granting agent access, and configuring shared rooms require separate workflows.
