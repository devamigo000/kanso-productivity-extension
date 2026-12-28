# Chrome Web Store listing: Kanso

Copy each field into the Developer Dashboard.

## Store listing tab

**Name:** Kanso: Site Blocker & Day Planner
(from `name` in `wxt.config.ts`; the short name is Kanso)

**Summary (max 132 characters):**
Focus timer, site blocking, day planner, tab sessions, sticky notes, snippets and universal search. Your data stays on your device.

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
• Your tabs, tasks and notes stay on your device. No analytics, no ads
• No account needed to start. Sign in with Google only to copy or download from Kanso
• Export everything to JSON or Markdown and import it anywhere
• Optional sync of settings and snippets through your browser account
• Light, Dark and OLED themes

Developed by algoMigo.

**Graphics:**
- Icon: `store/icon-128.png`
- Screenshots (1280×800): `1-focus.png`, `2-sessions.png`, `3-command-palette.png`, `4-capture.png` and `5-today.png` in `store/screenshots/`
- Small promo tile (440×280): `store/promo-tile-440x280.png`

## Privacy practices tab

**Single purpose:**
Kanso helps users stay focused and organized while browsing: a focus timer with site blocking, saving, snoozing and restoring tabs, capturing notes and tasks and showing them on the pages they belong to, and a keyboard command palette to reach these actions.

**Permission justifications:**
- **tabs:** Read titles and URLs of open tabs to save them as sessions and to list them in the command palette; close, snooze and reopen tabs and find duplicates on the user's request; open the pages of a work routine without opening one twice; tell whether the current page has one of the user's sticky notes; count time on sites with a daily limit and, only if the user turns it on, time per site for the weekly report.
- **storage:** Save the user's sessions, tasks, notes and settings locally.
- **unlimitedStorage:** Users may save many sessions and notes over time; avoids losing data at the default quota.
- **alarms:** Run the focus timer, scheduled blocking, daily time limit tracking, snoozed tabs, task, note and end-of-day reminders and idle-tab auto-archive while the service worker is asleep.
- **idle:** Pause time-limit and weekly report counting while the user is away from the computer.
- **identity:** Open the Google sign-in window (launchWebAuthFlow). Asked for only when the user exports their data or copies from Kanso; everything else works without an account.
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

**Data usage:** Check **Personally identifiable information** (name, email address), **Authentication information** (sign-in tokens), both only for users who sign in, and **Web history** (saved tab addresses and the optional time per site; Google's policy covers data that is only stored locally). Name, email and tokens go to Supabase, which runs Kanso's sign-in, and are used only for the account. Everything else stays in local extension storage; optional sync uses the browser's own sync storage.
Certify: data is not sold, not used for unrelated purposes, not used for creditworthiness.

**Privacy policy URL:** https://devamigo000.github.io/kanso-productivity-extension/privacy.html (source: `docs/privacy.html`; keep it in step with `store/PRIVACY.md`)

## Submission checklist
1. Register a Chrome Web Store developer account (one-time $5 fee, with 2-Step Verification on the Google account) at https://chrome.google.com/webstore/devconsole
2. The privacy policy is live on GitHub Pages (see the URL above)
3. Set up Google sign-in (see README), then run `npm run zip` and upload `.output/kanso-<version>-chrome.zip`. Don't upload a zip from `docs/downloads/`: those carry the website's fixed extension ID
4. Fill in the Store listing and Privacy practices tabs from this file
5. Distribution: Public, all regions; then Submit for review

**After the first upload:** the dashboard shows Kanso's store item ID. Add exactly `https://<item ID>.chromiumapp.org/`, without `*`, to the Redirect URLs in Supabase before you submit, or sign-in fails for everyone who installs from the store, including Google's reviewer. In the Google Auth Platform, publish the app (Audience > Publish app), or only test users can sign in.

## Firefox (addons.mozilla.org)
1. Check that `https://b16efcac1681b3178d2cce7f132745ad71dcfba7.extensions.allizom.org/` is in the Redirect URLs in Supabase, or sign-in fails in Firefox.
2. Run `npm run zip:firefox`. It creates `.output/kanso-<version>-firefox.zip` and `kanso-<version>-sources.zip`.
3. Upload the first at https://addons.mozilla.org/developers/ and the sources zip when asked (AMO wants it because the code is bundled). The build steps for the reviewer are in `BUILD.md` inside that zip. It also holds `.env`, without which the build stops; both values are public.
4. Reuse the description above. Change "Ctrl+Shift+K (Cmd+Shift+K on Mac)" to "Alt+Shift+K" (Firefox uses Ctrl+Shift+K for its console), and "Chrome's side panel" to "Firefox's sidebar".
5. The add-on ID is `kanso@kanso-extension` in `wxt.config.ts`. Change it before the first upload if you want; it can't change later. Changing it also changes the redirect URL above.

## Microsoft Edge Add-ons
Upload `.output/kanso-<version>-edge.zip` (from `npm run zip:edge`) at https://partner.microsoft.com/dashboard/microsoftedge and reuse the same listing text and screenshots.

## Safari
Needs a Mac with Xcode: `xcrun safari-web-extension-converter .output/chrome-mv3`, then build and submit through App Store Connect (Apple Developer account, $99/year).
