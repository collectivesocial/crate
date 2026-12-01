# Verified Pages catalog

The existing GitHub Pages workflow builds the static Astro landing site. The intro and handle proof use the existing files. The Astro catalog lives at `/library/`. The legacy `/library.html` redirects there and preserves listing and install fragments. Astro bundles the catalog styles and serves its JavaScript under a fingerprinted URL. The catalog reads a static, same-origin snapshot. It requires no database, runtime Worker, or new paid infrastructure.

The catalog currently contains **Publish a Skill** and **Publish an App**. Both are Skills, so the Apps section is empty. The exported listings, publisher DID and recommendations came from a signed repository read, with catalog schemas resolved from the public Lexicon namespace. Both release pins were verified against their signed listings. The browser copies the original release URI and CID without modification. Default Crate artwork is used for these listings.

## Refresh

The Pages workflow refreshes the verified snapshot hourly and on landing deployments. It verifies public sources before replacing the snapshot in the deployment artifact. A failed refresh leaves the previous deployment in place. The committed snapshot supports an offline build. The workflow replaces it with freshly verified data before upload.

To rehearse the deployment build locally:

```sh
npm ci --prefix landing
npm run build --prefix landing
snapshot=$(mktemp)
node landing/scripts/export-catalog-snapshot.mjs >"$snapshot" &&
  cp "$snapshot" landing/dist/catalog-snapshot.json
```

The bundle reuses the Crate catalog's read-only verifier and projects only the two approved Skill URIs. **Publish an App** appears after its reviewed record is published and verified. It is a Skill, so the Apps section stays empty until an actual App is approved and available. A fresh snapshot omits withdrawn listings and removes missing or invalid recommendations. The site can retain the previous verified view until the next successful refresh. After 24 hours, the browser withholds listings and copy actions. The intro stays available. The installer re-verifies any link the visitor previously copied. Browser freshness uses the visitor's clock.

To update the verifier bundle, run the landing checkout's esbuild over the catalog workspace's `catalog/export-pages-snapshot.mjs` with `--bundle --platform=node --packages=external --format=esm` and output to `landing/scripts/export-catalog-snapshot.mjs`. The pinned AT Protocol dependencies are in the landing lockfile. Format the regenerated module with the repository's Prettier configuration. The branded local publishing review stays with the installer.

## Account sign-in

`/account/` uses the AT Protocol browser OAuth client on the static site. The public client metadata is served at `/oauth-client-metadata.json`. Sign-in requests the `atproto` identity scope. The SDK stores the browser session and handles the provider redirect, callback, refresh, and revocation. Crate resolves handles through Bluesky’s public identity resolver. The SDK verifies the identity and discovers its account provider for authentication.

For local testing, run `npm run dev --prefix landing -- --host 127.0.0.1` and open `http://127.0.0.1:4321/account/`. The SDK uses an AT Protocol loopback client on that origin. Production metadata declares exactly `https://crate.social/account/` as the callback. Private Space access and listing management need separately scoped permissions and integration.

## Profile and directory integration

Public person profiles at `/profile/?did=…` group the current verified catalog snapshot by publisher DID. They can display public Bluesky profile metadata when its DID matches. Publishing an App or Skill does not enroll its publisher in the Directory.

The proposed `social.crate.actor.follow` Lexicon models an explicit public Crate follow in the follower’s repository. It requires publication under the Crate namespace and separate repository write consent before profile controls can create or delete records. Directory suggestions, Bluesky follows, and account sign-in do not create Crate follows.

The agent route currently returns an unavailable state. A future verified public directory source needs to supply the current opted-in agent card, any verified principal relationship, and public capability metadata. Withdrawal or unavailable verification must hide the corresponding profile data. Keep webhook URLs and secrets in the delivery service. Expose a contact action only through the authorized delivery flow.

## Catalog moderation

The moderation view is at `/admin/`. It uses the existing Crate API OAuth client with the identity-only scope for the admin sign-in. Configure the API’s `CATALOG_ADMIN_DIDS` as a comma-separated set of exact administrator DIDs, and set `CORS_ORIGIN` to the exact website origin. The API decides access from the restored server session on every admin request. The admin and existing API login use the same backend session.

Before enabling the site view, apply API migration `002_catalog_removals` using the existing migration command. Set the Pages repository variable `PUBLIC_CATALOG_API_ORIGIN` to the exact HTTPS API origin. Without those settings, the site leaves the admin view disabled and retains the existing curated snapshot behavior. The admin can remove an App or Skill by its listing AT URI and must give a reason. Restore removes the exclusion. Reasons, administrative identity and timestamps are visible through the authenticated admin API. Only excluded listing URIs are public.

When configured, the Pages exporter includes every verified App and Skill it can project from configured repositories, then applies removals. It currently reads the Crate publishing repository. Discovery of external publishers needs a separate ingestion source. Moderation takes effect on the next successful scheduled or manually triggered Pages refresh. If the removal source is unavailable, refresh fails and the last deployed snapshot retains its normal expiry. Removal affects Crate discovery and does not modify the publisher’s record or revoke previously shared release pins.

## Planner listing

`catalog-drafts/agent-planner.json` is an unpublished listing for
`@brittanyellich.com` (`did:plc:4hodhjl2kposuchzvpiviwps`). It includes
the web and MCP links, the Planner Lexicon links, the connector documentation,
and the reusable design brief. Add artwork as an uploaded public blob with alt
text when a screenshot is ready. Add store links when there are live store
listings.

Publish the additive changes in
`../lexicons/social/crate/catalog/app.json` through the existing
`crate.social` schema authority. Publish the App listing and matching release
under the Planner publisher's own account. Set the Pages repository variable
`PLANNER_CATALOG_LISTING` to the exact new listing AT URI once verified.
The exporter indexes the verified publisher repository on
`https://pds.crate.social` and includes only that approved listing from it.
The install prompt appears when the publisher's signed recommendation resolves
to a release in that same repository and the release points back to the listing.
Private app data and access grants stay in the app's Space.

## Planner connection docs refresh

Crate owns the Planner connection guide in `src/pages/docs/apps.md`. After the
public `brittanyellich/crate-planner` cutover, confirm that
`deploy-planner.yml` runs on a push to main and that its `deploy` job includes
the final public smoke checks. Then set the **Crate repository** variable
`PLANNER_DOCS_REFRESH_ENABLED` to `true`. The current hourly Pages workflow
will read the public Actions API, require Planner's healthy `/healthz`
response to report the same SHA in `X-Planner-Revision`, and verify the exact
OAuth resource before stamping the guide. A missing or mismatched header
stops the refresh, so wait for the public cutover to serve the header before
enabling this check. Crate's Pages deployment credentials and source stay in
the Crate repository.

Pages still deploys a complete artifact. The refresh step changes only the
Planner connection section. The post-deploy step checks the public page for
the expected SHA, scope and endpoint. If a refresh fails, rerun **Deploy
Landing to GitHub Pages** on Crate main or let the hourly run retry. If live
OAuth metadata changed, review and update the guide and its expected metadata
before retrying. There is no need to rerun the Planner deployment.

Local rehearsal from the Crate root:

```sh
node --test landing/scripts/refresh-planner-docs.test.mjs
```
