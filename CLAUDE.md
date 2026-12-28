# Kanso

Browser extension (Manifest V3): focus timer and site blocking, tab sessions, quick capture, snippets, command palette. Built with WXT, React, TypeScript, Tailwind and Zustand. Chrome is the main target; Edge and Firefox also build. `README.md` has the features, commands and folder layout.

## Which model does which task

Match each task to the first row that fits, from top to bottom.

| Model | Effort | Use it for |
| --- | --- | --- |
| `fable` | `high` | Only after the user says yes: very large jobs such as the Safari port or a rewrite across most of the code, or a bug `opus` has failed to fix twice. |
| `opus` | `high` | Work where a mistake loses data, breaks blocking or fails store review. See "Always opus" below. |
| `sonnet` | `medium` | Clear, contained work: UI in `components/`, the popup and side panel; the website in `docs/`; a bug whose cause is known; README, store listing text, release notes and reports. |
| `haiku` | `low` | Work with no judgment in it: finding where something is, summarizing a file or log, fixing a typo, changing a version number, running a build or zip and reporting the result. |

If a task fits none of these, use `sonnet`. If it spans two rows, use the higher one for the whole task.

### Always opus

- `entrypoints/background.ts`
- Sign-in: `lib/auth.ts`
- Saved data: `lib/types.ts`, `lib/storage.ts`, `lib/store.ts`, `lib/sync.ts`, and import in `lib/export.ts`
- Blocking, timer and time limits: `lib/blocking.ts`, `lib/focus.ts`, `lib/schedule.ts`, `lib/pause.ts`, `lib/usage.ts`, `lib/history.ts`
- Scripts that run on other people's pages: `entrypoints/feeds.ts`, `entrypoints/snippets.ts`, `entrypoints/palette.tsx`, `entrypoints/sticky.ts`, `lib/feeds.ts`, `lib/feedSites.ts`
- Permissions or anything else in the manifest (`wxt.config.ts`)
- Security checks: `lib/trust.ts`, `lib/sanitize.ts`, `lib/shadowInput.ts`, `scripts/check-package.mjs`
- Privacy policy changes
- Planning a new feature, finding a bug whose cause is unknown, and the final review before a store release

### How to apply this

1. This file can't change the model of the current session. If the session's model already fits, do the work directly.
2. If a cheaper model fits, hand the task to a subagent with that `model` and `effort`, but only when the task is big enough to be worth it. Subagents start without this conversation, so do quick edits and lookups directly.
3. If a stronger model fits, hand the task to an `opus` subagent, or suggest `/model opus` when the work needs back-and-forth with the user. Never start `fable` without asking; it costs more and may be billed separately.
4. Give a subagent the goal, the files involved, the relevant rules below, and the check to run.
5. If a subagent's result fails its check twice, move up one model instead of trying again.
6. Check a subagent's changes before calling the task done, and say which model did the work.

## Code rules

- All saved data is one `KansoData` object. Read and write it through `lib/storage.ts`, or `useKanso().update` in UI code. Only the sign-in session, sync bookkeeping, daily usage, the weekly report (`lib/history.ts`) and session-only state have their own keys.
- A new top-level field in `KansoData` also goes in `DEFAULT_DATA` and in `pickData` in `lib/store.ts`; without `pickData`, UI saves drop it. A new nested object needs its own merge in `withDefaults`. Users' existing data must still load after an update.
- Strict mode: anything new that stops blocking or loosens it must go through `StrictChallenge` or sit inside `Lockable` (`components/settings/Locked.tsx`).
- Everything is in the popup, in `components/App.tsx`: one tab per part, with that part's settings as the last view inside its tab. Don't add full pages or a general settings list. Open a place with `go()` from `lib/view.ts`, or `openKanso()` in the background.
- The popup closes with a click beside it, a permission prompt or a file picker. Save before asking for access, and pick files through `lib/files.ts`.
- Everything works signed out. Only taking content out of Kanso needs an account: exports, copying a snippet, and copying text from its pages. A new copy or download button checks for one through `lib/signIn.ts`, and goes in `lib/waiting.ts`.
- Change data with pure functions of the form `(data) => newData`, as in `lib/data.ts`.
- The background worker can stop at any time. Use `browser.alarms` for anything that must happen later, and keep state in storage, not in variables.
- Use `browser.*`, not `chrome.*`. Check that an API exists in Firefox before relying on it.
- Use the theme colors from `assets/tailwind.css` (`bg-surface`, `text-fg`, `text-muted`) so Light, Dark and OLED all work. Controls need keyboard access and labels.
- Scripts that run on web pages (`feeds`, `snippets`, `sticky`, `palette`) never use `lib/storage.ts` or `lib/auth.ts`: storage is locked for them. They send a message and get only what that page needs. A new message from a page goes in `FROM_PAGES` in `lib/trust.ts` and must check what the page may see or change.
- Text boxes drawn on web pages go through `guardTyping` in `lib/shadowInput.ts`.
- A new saved field also goes in `lib/sanitize.ts`, or imports and sync drop it. The type check points out a missing one.
- A new server or outside resource also goes in the Content Security Policy in `wxt.config.ts`.
- No analytics or remote code. The only outside server is Supabase Auth, for the Google sign-in (`lib/auth.ts`).
- Give site access back only through `releaseAccess` in `lib/access.ts`, because several features can share one site's access.
- Ask for site access only when the user turns a feature on. A new permission also needs a reason in `store/LISTING.md` and an entry in both `store/PRIVACY.md` and `docs/privacy.html`.

## Decisions that override `prd.md`

- There is no dashboard page and no New Tab override. The user asked for everything inside the popup (2026-12-26).
- Sign-in is asked for only on copy and download, not at the start (2026-12-28).
- Safari is on hold: it needs a Mac with Xcode and a paid Apple developer account.

## Before saying a change is done

There is no automated test suite.

1. Run `npm run compile`.
2. Run `npm run build`. Chrome loads `.output/chrome-mv3`, so a source change does nothing until it is rebuilt and Kanso is reloaded in `chrome://extensions`.
3. Try the change in the browser. If you couldn't, say so and list what the user should check.
4. If the change touches the manifest, the background worker or a browser API, run `npm run build:firefox` too.

## Keep every page up to date

When a feature is added, improved or changed, update everything that describes it in the same branch. Don't wait to be asked.

- `README.md`: the feature list, tables and pictures
- `docs/index.html`: the intro, feature sections, privacy facts, and the version, sizes and files under Download
- `docs/docs.html`: the feature's section, the contents list and Troubleshooting
- `docs/privacy.html` and `store/PRIVACY.md`: what is stored, synced or asked for
- `docs/terms.html`: "What Kanso is"
- `store/LISTING.md`: the summary, description and permission reasons
- Pictures in `docs/assets/screens/` and `store/screenshots/` that show the changed screen, with their alt text

Search all of these for the old wording and numbers before you finish. Say in the final report which pages changed.

## Ask first

- Pushing to GitHub: the repository is public, and pushing `docs/` can update the live website.
- Submitting to any store, or changing the Firefox add-on ID.
- Adding a dependency.

Never commit secrets or personal details.
