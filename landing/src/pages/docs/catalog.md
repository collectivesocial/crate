---
layout: ../../layouts/DeveloperDocs.astro
title: Catalog records and release pins
---

Both kinds have a stable listing and can have optional artwork. An image needs alt text and must fit the 2 MiB limit. A publisher can select a recommended release, share an early release by exact link or roll the recommendation back. Previously copied pins continue to identify the same bytes while those releases remain available.

App listings can include the web app, MCP endpoint, and Apple App Store or Google Play links. Publishers can also include Markdown for the app’s Lexicons, MCP tools, and a design brief for anyone building their own app view. Public listings belong to the publisher’s repository. Private app data uses the app’s own Space and access grants.

The published catalog schemas are available as AT Protocol records.

- [App Lexicon](https://pds.crate.social/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Az3gqvrsh4rlww5h4yht7sxhf&collection=com.atproto.lexicon.schema&rkey=social.crate.catalog.app)
- [Skill Lexicon](https://pds.crate.social/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Az3gqvrsh4rlww5h4yht7sxhf&collection=com.atproto.lexicon.schema&rkey=social.crate.catalog.skill)
- [Release Lexicon](https://pds.crate.social/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Az3gqvrsh4rlww5h4yht7sxhf&collection=com.atproto.lexicon.schema&rkey=social.crate.catalog.release)

## Choose the right reference

| Reference          | What it identifies                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| Listing URL        | The current catalog description and the publisher’s recommended release, if present and verified. |
| Exact install link | A DID-qualified release AT URI and raw content ID for the release bytes.                          |
| Package resource   | A declared file that the host verifies against the release before use.                            |

Verify each dependency against the publisher in its own release URI. Changing a listing’s artwork or choosing an older recommendation does not change the bytes identified by an existing pin. The live catalog refreshes a curated set of records. A compatible record published elsewhere can exist before it is discoverable in Crate Browse.

## Read the catalog snapshot

Fetch the [verified catalog JSON](/catalog-snapshot.json) to search listings without JavaScript. Version 1 includes `listings`, the schema pins in `schemas`, and the verification window in `observedAt` and `expiresAt`. Treat expired snapshots as unavailable for installation and fetch again. A snapshot reflects Crate’s indexed publishers and moderation state at verification time.

Each listing has a stable AT URI and may include a recommended release as a `release.uri` and `release.cid` pair. Use both values to verify the exact release before installation. Check the current signed records when withdrawal or changed recommendations matter.
