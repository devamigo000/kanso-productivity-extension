<div align="center">

<img src="store/icon-128.png" alt="Kanso logo" width="96" height="96">

# Kanso

**A focus timer, site blocker, day planner, tab manager, sticky notes and one search box in one calm browser extension.**

Your tabs, tasks and notes stay on your device. No account needed; sign in with Google only to copy or download what's in it.

[Website](https://devamigo000.github.io/kanso-productivity-extension/) · [User guide](https://devamigo000.github.io/kanso-productivity-extension/docs.html) · [Privacy policy](https://devamigo000.github.io/kanso-productivity-extension/privacy.html) · [Report an issue](https://github.com/devamigo000/kanso-productivity-extension/issues)

<img src="docs/assets/screens/today.png" alt="Kanso's popup on the Today tab, with the top 3 for the day and all of its tabs on the left" width="800">

Developed by **algoMigo**.

</div>

> [!NOTE]
> Kanso isn't in the browser stores yet. [Download it from the website](https://devamigo000.github.io/kanso-productivity-extension/#download) for Chrome, Edge or Firefox, or [install it from source](#install-from-source).

## Contents

- [Features](#features)
- [Install from source](#install-from-source)
- [Set up Google sign-in](#set-up-google-sign-in)
- [Getting started](#getting-started)
- [Sticky notes](#sticky-notes)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Privacy and permissions](#privacy-and-permissions)
- [Development](#development)

## Features

### Focus

- **Focus timer:** 25-minute sessions with 5 and 15-minute breaks, all adjustable. The time left shows on the toolbar icon, and every fourth session earns a long break.
- **Session goal and next step:** name what you're working on before you start. When you stop, write your next step and Kanso shows it when you come back.
- **Site blocking:** the sites you list, subdomains included, are blocked while a focus session is running.
- **Scheduled blocking:** block those sites at set times, such as weekdays from 9 to 5, without starting a timer. Each schedule has a name and its own choice of sites, and you can skip it for a day.
- **Strict mode:** optional. While sites are blocked, you have to type a sentence to stop early, change the timer or blocking settings or import a backup.
- **Pause before opening:** sites you pick ask if you really want to open them, after a short wait.
- **Daily time limits:** set the minutes per day for a site. Kanso warns you 5 minutes before the limit, then blocks the site until midnight.
- **Feed hiding:** hide the distracting parts of YouTube, TikTok, Instagram, Facebook, X, LinkedIn and Reddit. You choose what to hide on each site, such as the home feed, Shorts, Reels, Explore, stories or comments. Search and messages stay.
- **Focus sounds:** play what helps you focus during each session: noise made on your device, your own audio files, a link such as a YouTube video, playlist or radio station, or one of the suggested videos (lofi, ambient, classical, rain, ocean, coffee shop, birds, fireplace).
- **Distraction pad:** press `Alt+Shift+D` during a focus session to write down a stray thought and go back to work. Kanso keeps it for your break, and you can note what pulled you away.
- **Weekly report:** focus time, finished sessions, pauses, distractions, and planned against actual time for the last 7 days, in its own tab. Time per site is optional and off by default, and counts only the tab in front while you're using the browser.

### Day plan

- **Brain dump:** write down everything on your mind. Each line becomes a task.
- **Important first:** mark a task as important or urgent while you add it, or later, and note why it matters. Important tasks go to the top of the list and are suggested for your top 3.
- **Top 3:** pick the three that matter most today.
- **Timeboxing:** drag a task onto the timeline, or press **Plan**, to give it a start time and a length. Blocks never overlap.
- **Planned and actual time:** Kanso adds up the focus time each task really took, and suggests a better length when you plan similar work.
- **Start on time:** when a block starts, press **Start focus** on the notification to run the focus timer until the block ends, or let Kanso start it by itself. If you miss it, Kanso's icon says **Go**. Firefox has no buttons on notifications, so there you click the notification.
- **Plan tomorrow:** switch to **Tomorrow** and the plan is ready in the morning.
- **Day themes:** give a weekday one kind of work, such as "Monday: Management".
- **Finish your day:** a two-minute routine shows what you finished, sorts out what is left and sets tomorrow's top 3, with an optional daily reminder.
- **When the day slips:** move unfinished blocks to later today or to tomorrow in one click, or copy your last plan.

### Tabs

- **Sessions:** save a window's tabs under a name and close them in one click. Restore them in the same window, in a new one, or one link at a time. Pinned tabs are left alone.
- **Workspaces:** group sessions by project, each with its own color.
- **Corral:** automatically archive tabs you haven't used for 1 to 24 hours, and restore them when you need them. Pinned, active and playing tabs are never archived.
- **Snooze:** close one tab or several and have them open again later, such as tomorrow at 9 AM.
- **Work routines:** open your websites and a workspace's saved tabs and start a focus session in one click.
- **Duplicate cleanup:** close extra copies of pages you already have open.

### Capture

- **Tasks and notes:** add them from the popup, or save the current page. Tasks, notes and sticky notes each have their own list, and finished tasks fold away. Click one to read it in a larger view.
- **First small step:** for a task that's hard to start, write one small step and when you'll take it. The reminder shows that step and starts the timer.
- **Back to the text:** the link on a highlight or a task saved from a page opens that page at the saved text. If the text isn't there, the page opens as usual.
- **Sticky notes:** put a note or checklist on a page, a site, several sites or every website, and take notes on videos with the exact time. See [Sticky notes](#sticky-notes).
- **Reminders:** set a time on a task or note and get a notification.
- **Right-click menu:** save selected text as a highlight with a link to its source, turn it into a task, or save a link or page.
- **Text snippets:** type a trigger such as `/sig` or `/standup` in a text box and it expands into your template. Templates can use `{{date}}`, `{{time}}` and `{{clipboard}}`.

### Everywhere

- **Universal search:** the command palette searches open, saved, snoozed and archived tabs, sessions, tasks, notes, highlights, snippets and actions, with filters, or type to add a task or note.
- **One popup:** everything is in the popup, with a tab for each part and its settings inside that tab. The timer stays in view, and the popup opens again where you left off. Your New Tab page is left alone.
- **Side panel:** keep Kanso open beside the page (a sidebar in Firefox).
- **Themes:** Light, Dark, OLED, or match your system.
- **Keyboard and screen readers:** move between tabs and choices with the arrow keys, undo a deleted task or note, and read text and fields with clear contrast in every theme.
- **No account to start:** everything works without signing in. Kanso asks for a Google sign-in only when you export your data, copy a snippet from the command palette or copy text from Kanso's own pages.
- **Backup and sync:** export to JSON or Markdown (with a Google sign-in), import from JSON, and optionally sync settings and snippets through your browser account.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screens/focus.png" alt="Focus tab with a session running and its goal"></td>
    <td width="50%"><img src="docs/assets/screens/tasks.png" alt="Tasks tab with a reminder"></td>
  </tr>
  <tr>
    <td><img src="docs/assets/screens/sessions.png" alt="Saved tabs tab with a saved session and snooze"></td>
    <td><img src="docs/assets/screens/report.png" alt="Report tab with focus time and the most used sites of the last 7 days"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/assets/screens/day-plan.png" alt="The day plan, with a list of tasks beside a timeline of blocks"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/assets/screens/finish-day.png" alt="The end-of-day routine, picking tomorrow's top 3"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="docs/assets/screens/task-view.png" width="80%" alt="A task open in the larger view, marked as important, with why it matters and a small first step"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/assets/screens/palette.png" alt="Universal search showing saved tabs, a task, a note, a highlight, a snippet and a session"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="docs/assets/screens/note-view.png" width="80%" alt="A highlight open in the larger view, with a link to the page it came from"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/assets/screens/sticky.png" alt="A reminder and a checklist as sticky notes on a web page"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/assets/screens/routines.png" alt="Editing a work routine"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/assets/screens/schedule.png" alt="Blocking tab with a Work schedule and a Study schedule"></td>
  </tr>
</table>

| Tab | What's in it |
| --- | --- |
| Today | Top 3, what to do now, the day plan, finishing the day |
| Focus | Timer, sounds, session lengths, strict mode |
| Blocking | Blocked sites, schedules, time limits, the pause page, feed hiding |
| Routines | Start, add and change work routines |
| Tasks | To-do list with reminders |
| Notes | Notes, highlights and sticky notes |
| Saved tabs | Sessions, snoozed and archived tabs, workspaces, auto-archive |
| Snippets | Text that expands as you type |
| Report | The last 7 days, and what the report records |
| General | Sync, backups and help |

For step-by-step instructions on every feature, see the [user guide](https://devamigo000.github.io/kanso-productivity-extension/docs.html).

## Install from source

You need [Node.js](https://nodejs.org/) 22.12 or newer.

```bash
git clone https://github.com/devamigo000/kanso-productivity-extension.git
cd kanso-productivity-extension
npm install
```

**Chrome**

1. [Set up Google sign-in](#set-up-google-sign-in), then run `npm run build`.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `.output/chrome-mv3` folder.

After you pull new code, build again and click the reload arrow on Kanso's card in `chrome://extensions`.

**Edge**

Edge can load the same `.output/chrome-mv3` folder from `edge://extensions`.

**Firefox 140 or newer**

1. [Set up Google sign-in](#set-up-google-sign-in), then run `npm run build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on** and choose `.output/firefox-mv3/manifest.json`. Firefox removes it when you close the browser.

Safari isn't supported yet.

## Set up Google sign-in

Exporting and copying ask the user to sign in with Google, through [Supabase Auth](https://supabase.com/docs/guides/auth/social-login/auth-google). The rest of Kanso works without an account. `npm run build` stops with an error until this is done.

1. **Supabase:** create a project at [supabase.com/dashboard](https://supabase.com/dashboard). Open **Authentication > Sign In / Providers > Google** and copy the callback URL.
2. **Google:** in the [Google Auth Platform](https://console.cloud.google.com/auth/clients), create a client of type **Web application** and paste the callback URL under **Authorized redirect URIs**. Copy the client ID and secret.
3. **Supabase:** paste the ID and secret on the Google provider page and turn Google on. Turn the **Email** provider off, so Google is the only way in. If you add tables to the project, turn on row level security for each one: the publishable key is public.
4. **Supabase:** under **Authentication > URL Configuration > Redirect URLs**, add one URL per browser, including the final `/`. Use exact URLs without `*`, or someone else's extension could receive sign-ins:
   - **Chrome and Edge:** `https://<extension ID>.chromiumapp.org/`, with the ID shown on Kanso's card in `chrome://extensions`. An unpacked copy and the store version have different IDs, so add both.
   - **Website downloads:** `https://ijdjhcleabpjcolkbnohglhnbnommgfg.chromiumapp.org/`. The zips from `npm run zip:download` carry a fixed key, so every Chrome and Edge copy installed from them has this ID.
   - **Firefox:** `https://b16efcac1681b3178d2cce7f132745ad71dcfba7.extensions.allizom.org/`. It is the same for every install, and changes only if the add-on ID in `wxt.config.ts` does.
5. **Kanso:** copy `.env.example` to `.env` and fill in the project URL and publishable key. Then run `npm run build` and reload Kanso.

Until you publish the app under **Audience** in the Google Auth Platform, only the test users you list there can sign in.

## Getting started

1. Pin Kanso to your toolbar and click its icon. There is nothing to sign up for; the first time you export or copy, press **Continue with Google** and your account is created.
2. Open the **Blocking** tab and add the sites you want blocked. Allow access when asked, so Kanso can show its "Stay focused" page instead of the browser's error page.
3. Press **Start focus** in the **Focus** tab.
4. When a window gets crowded, open the **Saved tabs** tab and press **Save & close tabs**.

Schedules, routines, strict mode, the pause page, time limits, feed hiding, focus sounds, auto-archive, snippets and sync are off until you set them up in their tab.

## Sticky notes

Press `Alt+Shift+S` on any page, right-click and choose **Add sticky note to this page**, or open **Notes > Sticky notes**. Write the note, choose where it shows and save it.

| Where it shows | Good for |
| --- | --- |
| This page | A question about a document, a job post or a product you're comparing |
| All of the site | Login hints, house rules, or what you agreed with a client |
| Sites or sections you choose, such as `github.com/acme/app, figma.com` | One project that lives in several tools. Each address covers the pages below it. |
| Every website | Today's to-do list, or a goal to keep in view |

- **Checklists:** press **Checklist** to turn each line into a box you can tick on the page.
- **Focus notes:** tick **Only during focus sessions** to see a note only while the timer runs.
- **On the page:** click a note to read it in a larger view, drag it anywhere, edit, minimize or delete it, or press **+** to add another.
- **Any color:** pick one of five ready-made colors, or press the rainbow circle for a color picker. Drag to the shade you want, or type a color code such as `#ff8800`. The text turns dark or light by itself so it stays readable, and your color looks the same in every theme.

![A note on a web page with the color picker open, with a shade area, a hue bar and a color code](docs/assets/screens/sticky-color.png)

- **Highlights:** a highlight shown as a sticky note has **Find on page**, which takes you back to the text.
- **Hide all:** hide every sticky note from **Notes > Sticky notes** or the command palette before you share your screen.

**Notes on videos**

![A lesson video with a Kanso note beside it, with a time at the start of each line](docs/assets/screens/sticky-video.png)

On a YouTube video, the **Add** button shows the video's time and runs along with it. Each press adds a new line with that exact moment. Each time remembers the video you took it from. In the saved note, click a time to jump there. If another video is playing, or the note is on another page, Kanso opens the right video at that moment, and the time has a small open icon. Use `Alt+Shift+S` for this: its window stays open while you pause or skip, but the popup closes when you click the page.

Times you type yourself, and times in notes from before 1.7.4, use the video whose page the note was written on. If Kanso can't tell which video that was, the time stays plain text.

A note shows on its page only if you allow access to that site. If you don't, the note is still saved and Kanso's icon shows how many notes the page has.

## Keyboard shortcuts

| Browser | Open the command palette |
| --- | --- |
| Chrome and Edge (Windows, Linux) | `Ctrl+Shift+K` |
| Chrome and Edge (Mac) | `Cmd+Shift+K` |
| Firefox | `Alt+Shift+K` |

`Alt+Shift+S` writes a sticky note and `Alt+Shift+D` writes down a distraction, in every browser.

In Chrome you can change them at `chrome://extensions/shortcuts`.

## Privacy and permissions

Your tabs, tasks, notes and settings are stored in the browser on your device. If you sign in, which only exporting and copying need, your Google name, email and profile details go to Supabase, which runs the sign-in, and are used only for your account. If you turn on sync, your theme, timer settings, blocked sites, schedules, pause list, time limits, feed settings and snippets go through your browser's own sync storage. Sessions, tasks, notes, routines, your day plan and the thoughts you write down are never synced.

Kanso asks for no website access when you install it. These are requested only when you use the feature:

| Feature | Access requested |
| --- | --- |
| "Stay focused" page | The site you're blocking |
| Pause before opening | The site you're pausing |
| Sticky notes | The sites you put a note on, or all sites if you choose "Show on every website" |
| Feed hiding | YouTube, TikTok, Instagram, Facebook, X, LinkedIn or Reddit, one at a time |
| Text snippets | All sites, to notice triggers as you type. What you type is never stored or sent. |
| `{{clipboard}}` in snippets | Reading the clipboard |

The [privacy policy](https://devamigo000.github.io/kanso-productivity-extension/privacy.html) explains every permission.

### Security

- Scripts that run inside web pages can't read Kanso's storage. They ask the background worker, which checks who is asking (`lib/trust.ts`) and sends only what that page needs. In Firefox versions without that storage lock, Kanso's scripts still never read it.
- Kanso's own pages run under a strict Content Security Policy: only the code in the package, only Supabase as a server, and no framing by websites.
- Imported files and synced settings are checked field by field (`lib/sanitize.ts`).
- Every release build is checked by `scripts/check-package.mjs`, which stops it if it holds source maps, source files, secret keys, `eval` or paths from your computer. A secret Supabase key in `.env` stops the build too.
- Released code is minified. The stores don't allow obfuscated code, and anyone who installs an extension can read its files, so never put a secret or private logic in Kanso.

## Development

Built with [WXT](https://wxt.dev/), React, TypeScript, Tailwind CSS and Zustand, on Manifest V3.

| Command | What it does |
| --- | --- |
| `npm run dev` | Opens Chrome with Kanso loaded and reloads on changes |
| `npm run dev:firefox` | The same in Firefox |
| `npm run build` | Chrome build in `.output/chrome-mv3` |
| `npm run build:firefox` | Firefox build in `.output/firefox-mv3` |
| `npm run compile` | Type check |
| `npm run zip` | Zip for the Chrome Web Store |
| `npm run zip:edge` | Zip for Edge Add-ons |
| `npm run zip:firefox` | Zip for Firefox Add-ons, plus the source zip Mozilla asks for |
| `npm run zip:download` | The Chrome, Edge and Firefox zips offered on the website, with a fixed extension ID. Copies live in `docs/downloads/` |

### Project structure

```text
entrypoints/     Background worker, popup, side panel, blocked and pause pages, command palette,
                 and the sticky note, feed and snippet scripts
components/      React components. App.tsx holds the tabs, settings/ the settings inside them
lib/             Types, storage, and the logic behind each feature
assets/          Tailwind CSS and theme colors
public/          Extension icons and company logos
store/           Store listing text, privacy policy and screenshots
docs/            Website, served by GitHub Pages
prd.md           Product spec
wxt.config.ts    Manifest and build settings
```

All saved data goes through `lib/storage.ts`, and its shape is defined in `lib/types.ts`. To publish a release, follow the checklist in [`store/LISTING.md`](store/LISTING.md).
