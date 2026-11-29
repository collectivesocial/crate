# Verified Pages catalog

The existing GitHub Pages workflow builds the static Astro landing site. The intro and handle proof use the existing files. Both `/library/` and `/library.html` render the same catalog, so links from the intro continue to work. The catalog reads a static, same-origin snapshot. It requires no database, runtime Worker, or new paid infrastructure.

The first candidate contains only **Publish a Skill**. The Apps section is empty. The exported listing, publisher DID and recommendation came from a signed repository read, with catalog schemas resolved from the public Lexicon namespace. The release pin was verified against the signed listing. The browser copies the original release URI and CID without modification. Default Crate artwork is used for this listing.

## Refresh

Run the read-only exporter in the catalog implementation workspace and stage its output as `landing/public/catalog-snapshot.json` in this repository. Use a temporary file so an unsuccessful verifier read leaves the current snapshot alone.

```sh
snapshot=$(mktemp)
node /path/to/crate-social-design/catalog/export-pages-snapshot.mjs >"$snapshot" &&
  cp "$snapshot" landing/public/catalog-snapshot.json
npm ci --prefix landing
npm run build --prefix landing
```

The exporter only projects explicitly approved listing URIs. Refresh at release time and before the snapshot's 24-hour expiry. A fresh snapshot drops a withdrawn listing and removes a withdrawn or invalid recommendation, including on direct listing URLs. Between refreshes the static site may retain the last verified view for up to 24 hours. After expiry, the browser withholds listings and copy actions and shows a status message. The intro remains available. A link already copied still needs live verification by the installer. Browser freshness uses the visitor's clock.

This candidate does not configure automatic refresh. Before launch, decide who will run the read-only refresh and Pages publication, including urgent withdrawal. An automated refresh can be added separately with explicit approval. Publishing an App, automatically indexing arbitrary publishers, and distributing a refreshed snapshot are separate changes. The local branded publishing review page stays with the installer.
