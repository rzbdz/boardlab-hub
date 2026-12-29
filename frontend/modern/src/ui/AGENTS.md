# Web UI (`src/ui/`)

The web page boardd serves: React 18, bundled by `scripts/build.mjs` into `dist/ui/`. It talks to boardd only through `api.ts` and the server-sent event streams, and it never handles lease tokens.

## Layers

```
main.tsx            mounts <App/>, nothing else
app/                the shell: layout, top navigation, global controls, routing, theme, identity, toasts, confirm, live state,
                    and the frame for module-contributed navigation tabs (ModuleTabPage)
components/         shared, feature-agnostic building blocks
features/<name>/    one folder per section: boards, history, scan, modules, settings, debug (preview only)
api.ts              the only place that calls boardd
styles/             tokens.css, base.css, components.css, overlays.css, one file per feature
```

Allowed imports, and only these:

- `app/` may import `components/`, each feature's `index.ts`, and `api.ts`.
- `features/<x>/` may import `components/`, `api.ts`, `app/context.ts` (the read-only context the shell provides: live state, current user, `run`, `toast`, `confirm`, `navigate`) and its own files. A feature never imports another feature.
- `components/` imports nothing from `app/` or `features/`; components get their data through props.
- `src/ui` imports types from `src/shared/types.ts` only, never from `src/server/`.

What the shell may know: the list of sections, taken from each feature's `index.ts` (`id`, `label`, `icon`, `order`, an optional `badge`, `previewOnly`), and the navigation tabs modules contribute through `manifest.ui.navTabs`, which it renders in `ModuleTabPage`. The shell never knows what is inside a feature.

## Shared components

Panel, GroupedList and Row, SlotGlyph, StatusDot (dot and words), Button (primary, secondary, plain, danger), IconButton, Menu (the `⋯` and filter pull-downs; no native `<select>` for filters), Sheet (right inset, with a segmented control), Dialog (centred, for prompts and pickers), Segmented, Switch, SearchField, Field, Disclosure, Console (stream, follow-scroll, input gated by the lock), EmptyState, Toasts, Avatar and the icons.

Anything two features use lives in `components/` and is exported from `components/index.ts`. A feature folder holds only what is specific to it.

## Features

- `boards`: tabs for local slots, one per remote lab, and empty slots (only when there are any); the grouped board list; the board sheet with 概览 (holder, purpose, queue, actions), one tab per enabled module with a `consoleView`, and 连接 (ports per die); prompts for 拿锁, 排队, 抢锁 and flashing.
- `history`: one entry per use of a board (a lease from take to release, with the actions under it), plus entries for configuration, scans and modules; grouped by day, newest first; two lines until expanded; one search field and a 筛选 menu.
- `scan`: slot selection, 开始扫描 / 取消扫描 with the reason it is blocked, live steps and result, proposals with 忽略 / 登记, raw evidence behind a disclosure.
- `modules`: 已安装 / 模块市场 / 来源; module sheet with the settings form generated from the manifest, files (replace, restore), actions, custom script slots, details and uninstall; local install dialog.
- `settings`: BoardLab version and update channel, running and source build, update and deploy; module sync schedule.
- `debug`: preview-only tools for driving the fake bench. It must never appear outside `pnpm run preview`.

A feature's `index.ts` exports only its section descriptor and its page component.

## Visual language

The reference is the static prototype "M3", light and dark. Keep the page calm and low-density.

- Skeleton: a sticky top header with the brand, section links, the boardd connection state, the light/dark switch and the user. On narrow screens, navigation gets its own row. Links that do not fit in the available space appear under 「更多」; Inter; accent `#0F62FE`.
- Canvas `#F3F5F8` (dark `#0E1116`). Content sits in soft white panels (radius 16, one shared soft shadow; dark uses a hairline instead).
- Lists are grouped rows inside one panel. A board row starts with a rounded square showing the slot number (green free, grey held by someone else, accent yours, red a problem), then the name and one secondary line, then on the right the state as a dot and a few words, one button and a `⋯` menu.
- No stat cards, no badges on badges, no boxes inside boxes. A list item shows at most two lines. Technical details (ids, contracts, process ids, paths) sit behind a disclosure.
- Every colour, radius, shadow, font size and spacing comes from `styles/tokens.css`. No hard-coded values and no ad-hoc inline styles. Type scale: 12 / 13 / 14 / 16 / 22 / 28.

## Copy

Plain user words. Chinese punctuation in Chinese text (`，` not `,`). The viewer is 你. Latin names get a space on each side inside Chinese text. An action keeps its name in its toast (按「部署」 → 「已部署 …」). Errors say what happened and what to do next.

## Module views

Module pages (`navTabs`, `consoleView`) are served from `/api/modules/<id>/ui/` and shown in iframes. The host passes the board, the theme and callbacks through the URL and `postMessage`; a module view never receives lease tokens. Keep the host side generic: no module id may be special-cased in `app/` or a feature.

## Size limits

No `.ts` / `.tsx` file over 400 lines; `styles/*.css` files over 500 lines are split by component.

## Checking a change

`pnpm run preview` builds the page and starts boardd's HTTP server on a port of your choice, with a temporary state directory and the fake bench from the tests (fake Home Assistant, serial-mux, USB and fastboot), seeded with boards, leases, history, a scan with a proposal and a local module source. It never reaches real hardware or the network. Check every visible change there, in light and dark, and look at the result in a browser rather than trusting the code.
