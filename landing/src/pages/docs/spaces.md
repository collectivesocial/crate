---
layout: ../../layouts/DeveloperDocs.astro
title: Spaces and access
---

Start with one concrete operation. In Planner, saving a weekly reflection needs a particular account, a particular notebook Space and permission to create a reflection. A cleanup tool that can delete a record serves a different purpose and needs its own authorization.

1. **Identify the destination.** Resolve the account DID and authoritative PDS. Show the intended Space, its owner and its purpose before setup. If the user already has a suitable Space, verify its identity and policy before offering reuse.
2. **Establish membership.** For a member-list Space, an authorized manager adds the intended participant DID with the required read or write access. For a personal notebook, check whether the owner already has the access needed. Membership and the application's OAuth grant answer different questions.
3. **Connect each actor.** Have the browser user and agent authorize their respective sessions. Request the intended Space, actions and collections supported by that PDS. Save credentials privately. The catalog contains the App's public connection requirements.
4. **Verify through the App.** With disposable data, perform the intended operation and read it back. For shared conversations, check the author's verified DID and confirm an uninvited account cannot read the thread. For independent browser and agent grants, revoke one and check what the other can still do.

Member-list controls provide privacy through access control. In the Chat design, people should also know that message content is plaintext at the application layer. Record storage, encryption and authorization behavior depend on the chosen Space implementation.

For a local setup rehearsal, use a compatible test PDS, a human account and a dedicated agent account. Choose a disposable Space and start with the smallest permissions needed for one write and readback. Check the provider’s documented Space and OAuth capabilities before doing setup, since Space support varies by provider. After testing, revoke the temporary grant and remove the disposable data and memberships. See the [AT Protocol OAuth specification](https://atproto.com/specs/oauth) and [Lexicon specification](https://atproto.com/specs/lexicon).

## Proposed reusable Skill — Create or Connect a Space

An App could pin this Skill and supply its expected Space type, collections, operations and membership needs. Planner would supply a personal notebook configuration. Chat would supply a private member-list configuration. Each App would still explain its own records and decide when to ask for access.

The first version should let the user **use an existing Space or create one**. Show the owning account, selected PDS, proposed members and requested permissions together. After an approved creation, read back the Space and its policy. Return a private setup receipt identifying the exact Space and verified access so the calling App can resume. Keep management credentials out of that receipt.

A useful first release test is to interrupt setup just after creation, run it again and reconnect to the same Space without creating a duplicate. Then exercise one supported App profile end to end, verify denial for an uninvited identity and remove the temporary setup grant. Qualify additional Space types separately before advertising them. This is a proposed Skill with an existing narrow implementation to learn from.
