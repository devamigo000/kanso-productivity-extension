# Chrome Web Store listing: Kanso

Copy each field into the Developer Dashboard.

## Store listing tab

**Name:** Kanso: Site Blocker & Day Planner
(from `name` in `wxt.config.ts`; the short name is Kanso)

**Summary (max 132 characters):** the form takes it from `description` in `wxt.config.ts`, so there is nothing to type:
Focus timer, site blocking, tab sessions, quick capture, snippets and a command palette. Your data is stored locally by default.

**Category:** Productivity → Workflow & Planning

**Language:** English

**Description:**

Kanso brings the essentials of a calm, focused browser into one lightweight extension, so you don't need five different ones.

FOCUS WITHOUT THE NOISE
• Pomodoro timer (25 / 5 / 15 minutes, adjustable) with time left shown on the toolbar
• Blocks the distracting sites you choose, during focus sessions or at set times
• Name your schedules, such as Work and Study, and give each its own sites and hours
• Optional strict mode: type a sentence before you can stop early
• Pause before opening: distracting sites ask if you really want to go there
• Name your goal before a session and write your next step after it
• Notifies you when it's time for a break
• Daily time limits per site, with a warning 5 minutes before
• Hide feeds on YouTube, TikTok, Instagram, Facebook, X, LinkedIn and Reddit, and choose what to hide on each: home feed, Shorts, Reels, Explore, stories and more
• Distraction pad: write down a stray thought with one shortcut and see it in your break
• Optional focus sounds: your own audio files, a link such as a YouTube video, or white, pink or brown noise

CLOSE TABS, KEEP THEM
• Save every tab in a window as a named session and close them to free up memory
• Group sessions into color-coded workspaces like Work, Research and Reading
• Restore a session in the current window, a new window, or one link at a time
• Auto-archive tabs you haven't used for hours into a restorable Corral
• Snooze one tab or several until tonight, tomorrow or any time you pick
• Work routines: one click opens your websites and saved tabs and starts a focus session
• Close duplicate tabs in one click
• Open Kanso in Chrome's side panel

UNIVERSAL SEARCH
• Press Ctrl+Shift+K (Cmd+Shift+K on Mac) on any page
• Search open tabs, saved and snoozed tabs, sessions, tasks, notes, highlights and snippets in one place, with filters
• Start a focus session or a routine, or add a task, without touching the mouse

CAPTURE IN TWO CLICKS
• Right-click selected text to save it as a highlight with its source link
• Click a highlight's link to go back to the page, right at the saved text
• Add tasks and notes from the popup, save the current page, and click any of them for a larger view
• Sticky notes: put a note on a page, a section, several sites or every website, with checklists, any color you like, reminders and times that open the right video at that moment
• Set a reminder on any task or note
• Text snippets: type /sig or /standup in any text box to expand templates with {{date}}, {{time}} and {{clipboard}}

PLAN YOUR DAY
• Write down everything on your mind, pick your top 3 and give each task a time on a timeline
• Star what's important and note why it matters, so it comes before what's only urgent
• Give a task you keep putting off one small first step, with a reminder
• See planned against actual time, and get a better length for similar work
• Start the focus timer right from the notification when a block starts, or let it start by itself
• Plan tomorrow the evening before, and give each weekday a theme
• Finish your day in two minutes: see what you got done, sort out the rest and set tomorrow's top 3
• Move unfinished blocks to later or to tomorrow when the day slips

EVERYTHING IN ONE POPUP
• A tab for each part of Kanso, with its settings inside that tab
• Today shows your top 3 and what to do now and next
• Weekly report of your focus time and what pulled you away, with optional time per site that stops while you're away

PRIVATE BY DESIGN
• Kanso stores your data locally by default. If you enable Sync across browsers, Chrome syncs selected settings and snippets through your Google account. Kanso's developer does not receive that data.
• Your tabs, tasks and notes are never synced. No analytics, no ads
• No account and no sign-in
• Export everything to JSON or Markdown and import it anywhere
• Light, Dark and OLED themes

Developed by algoMigo.

**Graphics:**
- Icon: `store/icon-128.png`
- Screenshots (1280×800): `1-focus.png`, `2-sessions.png`, `3-command-palette.png`, `4-capture.png` and `5-today.png` in `store/screenshots/`
- Small promo tile (440×280): `store/promo-tile-440x280.png`
- Marquee promo tile (1400×560): `store/marquee-1400x560.png`

**Homepage URL:** https://devamigo000.github.io/kanso-productivity-extension/
**Support URL:** https://github.com/devamigo000/kanso-productivity-extension/issues
**Mature content:** No

## Privacy practices tab

**Single purpose:**
Kanso helps people stay focused on their planned work in the browser. It blocks the distracting sites the user lists while a focus timer or schedule runs. Everything else in it supports that: planning the day's tasks, putting away tabs that aren't needed now, and noting a thought or a page so the user can go back to work.

**Permission justifications:**
- **tabs:** Read titles and URLs of open tabs to save them as sessions and to list them in the command palette; close, snooze and reopen tabs and find duplicates on the user's request; open the pages of a work routine without opening one twice; tell whether the current page has one of the user's sticky notes; count time on sites with a daily limit and, only if the user turns it on, time per site for the weekly report.
- **storage:** Save the user's sessions, tasks, notes and settings locally. If the user enables Sync across browsers, sync selected settings and snippets through the browser's own sync storage.
- **unlimitedStorage:** Users may save many sessions and notes over time; avoids losing data at the default quota.
- **alarms:** Run the focus timer, scheduled blocking, daily time limit tracking, snoozed tabs, task, note and end-of-day reminders and idle-tab auto-archive while the service worker is asleep.
- **idle:** Pause time-limit and weekly report counting while the user is away from the computer.
- **offscreen:** Play focus sounds (generated noise, or an audio file or audio link the user added) during focus sessions and read the clipboard for the {{clipboard}} snippet placeholder (MV3 service workers can't do either).
- **sidePanel:** Show Kanso in the browser's side panel when the user opens it there, so tasks, notes and the timer stay visible beside the page.
- **declarativeNetRequest:** Block the sites the user lists during a focus session or at times the user set, show the pause page before sites on the user's pause list, block sites that reached the user's daily time limit, and let the focus sound's own window open if the user blocks its website.
- **notifications:** Tell the user when a focus session or break ends, a schedule starts or ends, a time limit is close, a block in the day plan starts, a snoozed tab is back, a task or note reminder is due, or it is the time the user chose to finish their day.
- **contextMenus:** Add "Save highlight / link / page to Kanso", "Add as Kanso task", "Add sticky note to this page" and "Snooze tab" to the right-click menu.
- **scripting:** Inject the command palette into the current tab when the user presses the shortcut; show the user's own sticky notes on pages of sites they granted access to; read the current time, address and title of the page's video when the user writes a sticky note, to offer it as a link, and move the video to that time when the user clicks the link; register the optional feed-hiding and snippet scripts after the user turns them on and grants site access.
- **activeTab:** Get temporary access to the current tab only when the user invokes the command palette.
- **Optional host permissions (`*://*/*`, `<all_urls>`):** Nothing is requested at install. Requested only when the user acts: one site at a time for blocked sites (to show Kanso's "Stay focused" page instead of an error), for sites on the pause list, for the sites the user puts a sticky note on (to show the note there), and for feed hiding on YouTube/TikTok/Instagram/Facebook/X/LinkedIn/Reddit; all sites only when the user turns on text snippets, which must detect triggers in any text field, or sets a sticky note to show on every website.
- **Optional clipboardRead:** Requested only if the user allows the {{clipboard}} snippet placeholder.
- **Remote code:** No, Kanso does not use remote code. All code is in the package.

**Data usage:** Tick **Web history** (saved tab addresses and the optional time per site) and **Website content** (text the user saves from a page as a highlight). Leave the rest unticked. Nothing is sent to the developer, but Google's policy also covers data that is only stored on the device.
Certify: tick all three statements (data isn't sold or passed on, isn't used for unrelated purposes, isn't used for creditworthiness).

**Privacy policy URL:** https://devamigo000.github.io/kanso-productivity-extension/privacy.html (source: `docs/privacy.html`; keep it in step with `store/PRIVACY.md`)

## Submission checklist
1. Register a Chrome Web Store developer account (one-time $5 fee, with 2-Step Verification on the Google account) at https://chrome.google.com/webstore/devconsole
2. The privacy policy is live on GitHub Pages (see the URL above)
3. Run `npm run zip` and upload `.output/kanso-<version>-chrome.zip`. Don't upload a zip from `docs/downloads/`: those carry the website's fixed extension ID
4. Fill in the Store listing and Privacy practices tabs from this file
5. On the Settings page, add the publisher's contact email and open the link in the message Google sends to verify it. The address shows on the public listing, so don't put it in this file
6. Distribution: Public, all regions; then Submit for review

## Firefox (addons.mozilla.org)

Fields in the order of the form at https://addons.mozilla.org/developers/. Choose "On this site".

**Upload:** `.output/kanso-<version>-firefox.zip`, from `npm run zip:firefox`. Tick Firefox only. Kanso isn't tested on Firefox for Android.

**Source code:** answer Yes, because the code is bundled, and upload `.output/kanso-<version>-sources.zip`. `BUILD.md` inside it has the build steps.

**Name and Summary:** filled in from the zip. The summary limit is 250 characters.

**Description:** the Chrome description above with three changes: "Ctrl+Shift+K (Cmd+Shift+K on Mac)" becomes "Alt+Shift+K" (Firefox uses Ctrl+Shift+K for its console), "Open Kanso in Chrome's side panel" becomes "Open Kanso in Firefox's sidebar", and "Chrome syncs selected settings and snippets through your Google account" becomes "Firefox syncs selected settings and snippets through your Mozilla account".

**Experimental:** No
**Requires payment, non-free services or hardware:** No
**Categories (up to 2):** Tabs; Alerts & Updates (Firefox has no productivity category)
**Support website:** https://github.com/devamigo000/kanso-productivity-extension/issues
**Support email:** optional and public, so it isn't in this file
**License:** All Rights Reserved (the repository has no license file; change both together if that is decided)
**Privacy policy:** tick it and paste `store/PRIVACY.md`. Firefox only requires one when data leaves the device, but Kanso has one.
**Homepage (after submitting, on the edit page):** https://devamigo000.github.io/kanso-productivity-extension/

**Notes for reviewers:**
Kanso has no account, so no test login is needed. All features work right after installation.

How to try it:
1. Click the Kanso icon. Everything is in the popup, with one tab for each part.
2. Focus: press Start. The time left shows on the icon, and the sites listed under Blocking are blocked until it ends.
3. Press Alt+Shift+K on a normal web page to open the command palette.
4. Select text on a page and right-click it to save it as a highlight.

Source code: the add-on is bundled and minified with WXT (Vite). BUILD.md in the source package has the steps: Node.js 24 and npm 11, then "npm ci" and "npm run build:firefox". The result is in .output/firefox-mv3.

Validator warnings: the innerHTML warnings come from React's own code. Kanso's source never sets innerHTML.

Data: Kanso stores data locally by default, and its developer receives none of it, so data collection is declared as "none". "Sync across browsers" is off by default. If the user enables it, selected settings and snippets are saved with browser.storage.sync, so Firefox syncs them through the user's Mozilla account. There is no analytics and no remote code. Site access is optional and is asked for only when the user turns on a feature that needs it. If the user adds a link as a focus sound, the browser opens or plays it from that website.

**Pictures:** `store/icon-128.png`, and the six in `store/screenshots/firefox/` (1280×800), in number order. Firefox has no promo tiles.

**Data collection:** shows "none", from `data_collection_permissions` in `wxt.config.ts`.

**Add-on ID:** `kanso@kanso-extension` in `wxt.config.ts`. It can't change after the first upload.

## Microsoft Edge Add-ons
Upload `.output/kanso-<version>-edge.zip` (from `npm run zip:edge`) at https://partner.microsoft.com/dashboard/microsoftedge and reuse the same listing text and screenshots.

## Safari
Needs a Mac with Xcode: `xcrun safari-web-extension-converter .output/chrome-mv3`, then build and submit through App Store Connect (Apple Developer account, $99/year).
