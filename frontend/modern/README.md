# Modern

An optional BoardLab workbench with a compact top navigation and board cards.
Install and enable the module, then choose Modern in the workbench settings.
SimpleUI is still available through the same picker. Modern uses the host's
existing board, console, and module APIs.

This package requires the frontend entry contract proposed in BoardLab PR #36.

## Rebuild

Run `pnpm install --frozen-lockfile` and `pnpm run build` from this directory with Node.js 24. The Hub packages the checked-in browser assets in `ui/`.
