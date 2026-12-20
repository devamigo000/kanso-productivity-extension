# Kanso

Lightweight workspaces, focus timer and quick capture for Chrome. Local-first: all data stays in `browser.storage.local`. See `prd.md` for the full product spec.

## Develop

```bash
npm install
npm run dev      # opens Chrome with Kanso loaded and hot reload
npm run build    # production build in .output/chrome-mv3
npm run zip      # zip for the Chrome Web Store
npm run compile  # type check

npm run dev:firefox / build:firefox / zip:firefox   # Firefox (MV3)
npm run zip:edge                                    # Edge Add-ons
```

To load a build by hand: open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and pick `.output/chrome-mv3`.

## Features

- **Focus timer** with toolbar badge; blocks your listed sites during focus sessions; optional white/pink/brown noise
- **Daily time limits** per site with a 5-minute warning, then blocked until midnight
- **Feed hiding** for YouTube, X and LinkedIn (optional, asks for access per site)
- **Sessions & workspaces**: save and close a window's tabs, restore them later; pin workspaces to the dashboard
- **Corral**: auto-archive tabs unused for 1–24 hours
- **Capture**: tasks, notes, "Save this page", and right-click "Save highlight to Kanso"
- **Text snippets**: `/sig`, `/standup`… with `{{date}}`, `{{time}}`, `{{clipboard}}` (optional, asks for all-sites access)
- **Command palette**: `Ctrl+Shift+K` (`Cmd+Shift+K` on Mac, `Alt+Shift+K` on Firefox). Change it at `chrome://extensions/shortcuts`.
- **Dashboard** (`dashboard.html`, from the popup's ⌂ button): Top 3 priorities, timer, pinned workspaces. Chrome's New Tab page is left alone.
- **Side panel** (Chrome) / sidebar (Firefox)
- **Settings**: theme, timer, sounds, blocked sites, limits, feeds, workspaces, auto-archive, snippets, sync, JSON/Markdown export and import

Optional permissions are requested only when a feature is turned on, so the install prompt stays small.

## Layout

- `entrypoints/` popup, background worker (and later content scripts)
- `lib/` types, storage helpers, Zustand store, theme hook
- `components/` shared React components
- `assets/tailwind.css` Tailwind v4 plus Light / Dark / OLED theme tokens
