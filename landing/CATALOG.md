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
