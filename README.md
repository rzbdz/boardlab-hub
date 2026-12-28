# BoardLab module hub

This public repository publishes immutable BoardLab module archives from GitHub Releases. `dist/registry.json` is the marketplace registry consumed by BoardLab; each module includes metadata and a `versions` list with immutable asset URLs and SHA-256 digests. The top-level `schema` and latest-version fields remain for the hub checker and older index consumers.

## Add a public module

Only modules from `boardlab-modules-pub` belong here. Do not publish modules from the private SpacemiT market, credentials, site configuration, firmware, certificates or vendor binaries.

1. Build and test the module in `boardlab-modules-pub`.
2. Create a GitHub Release in this repository with an immutable tag such as `console-serial-mux-v1.0.0`.
3. Run the publisher against the reviewed module directory:

```sh
node scripts/publish.mjs \
  --source /path/to/boardlab-modules-pub/console-serial-mux \
  --id console-serial-mux \
  --version 1.0.0 \
  --tag console-serial-mux-v1.0.0 \
  --repository rzbdz/boardlab-hub
```

The command creates `dist/<id>-<version>.tgz`, computes SHA-256, and updates `dist/registry.json`. Commit the registry and archive, then upload the archive with the matching name to the GitHub Release before publishing the commit. The URL is immutable because it includes the release tag and asset name.

## Verify an archive

Download the asset and compare its digest with the registry entry:

```sh
sha256sum console-serial-mux-1.0.0.tgz
```

The hexadecimal output must equal the `sha256` field for the same `id` and `version` in `dist/registry.json`. A consumer must verify the digest before extracting or installing an archive.

## Registry format

```json
{
  "schema": 1,
  "schemaVersion": 1,
  "name": "BoardLab public module hub",
  "updatedAt": "2026-12-26T00:00:00.000Z",
  "modules": [
    {
      "id": "console-serial-mux",
      "name": "Console serial mux",
      "category": "console",
      "description": "...",
      "contracts": [],
      "version": "1.0.0",
      "downloadUrl": "https://github.com/rzbdz/boardlab-hub/releases/download/console-serial-mux-v1.0.0/console-serial-mux-1.0.0.tgz",
      "sha256": "...",
      "versions": [{
        "version": "1.0.0",
        "downloadUrl": "https://github.com/rzbdz/boardlab-hub/releases/download/console-serial-mux-v1.0.0/console-serial-mux-1.0.0.tgz",
        "sha256": "..."
      }]
    }
  ]
}
```
