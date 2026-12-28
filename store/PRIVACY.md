# Kanso Privacy Policy

_Last updated: December 28, 2026_

Kanso is a browser extension for managing tabs, focusing and capturing notes. It keeps what you save on your device.

## Your account

Kanso works without an account. It asks you to sign in with Google only when you copy or download something from it, such as a backup. If you never do, Kanso sends nothing about you to any server. When you sign in, Google shares your name, email address, profile picture link and Google account ID with Kanso. They are stored with Supabase, the service that runs Kanso's sign-in, along with sign-in records such as the time and IP address. A sign-in token, your name, your email and the picture link are also kept in your browser so you stay signed in, and Kanso can show which account you're using. The picture itself is loaded from Google when you open Kanso signed in.

This information is used only to create your account, sign you in and show you which account you're using. It is never sold or used for advertising. Kanso never sees your Google password. See the [Supabase privacy policy](https://supabase.com/privacy).

Kanso's use of information received from Google APIs follows the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements. The use of all user data also complies with the Limited Use requirements of the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/limited-use).

## What Kanso stores

Kanso stores the following on your device only, using your browser's local extension storage:

- Saved tab sessions (page titles, URLs and site icons) and the workspaces you group them into
- Tasks, notes and highlights you save, including reminder times, what you note about a task (whether it's important or urgent, why, and a first step), the address of the page they came from and whether to show them there
- Your focus timer settings, focus session counts, session goals and next-step notes, and your lists of blocked and paused sites with their schedules
- Your preferences, such as the theme
- The focus sounds you add: names, links and audio files
- Your text snippets, your work routines (the websites, workspace and focus goal you give each one), your Top 3 priorities, your day plans and day themes (what you planned and when), tabs auto-archived to the Corral and tabs you snoozed
- How many minutes you spent today on sites you gave a daily time limit (only those sites, reset every day)
- Thoughts you write down during a focus session, until you remove them, and when you last finished your day
- How much focus time your tasks and planned blocks took, for the last 200 you finished, to compare with your plan. You can delete it in the Report tab under Settings
- Daily totals for the weekly report, kept for 14 days: focus time, finished sessions and how often you opened or turned back from a paused site, and how often each kind of distraction you chose pulled you away
- If you turn on time per site for the weekly report: the name of each site you visit (like example.com, never the full page address) and how long you spent there, kept for 14 days. This is off by default, skips private windows, and can be deleted in the Report tab under Settings

## What Kanso does not do

- Kanso does not send your tabs, tasks, notes, snippets, settings or browsing activity to the developer or to any server. Only the account details above leave your device.
- If you turn on "Sync across browsers", your settings, blocked sites, schedules, pause list, time limits and snippets are stored in your browser's own sync storage (for Chrome, your Google account). Kanso never sees it. Sessions, tasks, notes, routines, your day plan and the thoughts you write down are never synced.
- Focus sounds made on your device and your own audio files are never uploaded. If you choose a suggested video or add a link, your browser opens or plays it from that website, such as YouTube, when a focus session starts, and the website's own privacy policy applies. Kanso tells the website nothing about you.
- Kanso does not use analytics, tracking, advertising or third-party scripts.
- Kanso does not sell your data, and shares your account details only with Supabase to run sign-in.
- Kanso does not read the content of the pages you visit. It only reads text you select when you choose "Save highlight to Kanso", "Add as Kanso task" or "Add sticky note to this page" from the right-click menu. When you write or open a sticky note on a page with a video, it checks the video's current time and length, and whether an advert is playing. When you add a time to a note, Kanso saves the video's address and title with it, so that the time can open that video again. "Find on page" asks the browser to look for your own highlight on the page. When you open a saved highlight, task or note's page, Kanso adds words from it to the address so the browser can go to that text; the browser keeps that part and doesn't send it to the website. None of this is sent anywhere.
- If you turn on text snippets, Kanso checks what you type in text boxes for your triggers (like /sig) so it can expand them. Typed text is never stored or sent anywhere.
- If you turn on feed hiding for a site (YouTube, TikTok, Instagram, Facebook, X, LinkedIn or Reddit), Kanso adds styles to that site to hide the parts you chose, pauses videos inside them, and can open YouTube Shorts as normal videos. It uses the page's address to tell which page you are on. It does not collect or send anything from those sites.

## How Kanso protects your data

- **Page access:** The parts of Kanso that run inside web pages can't open its storage. They get only what they need, such as the notes for that page, and never your sign-in.
- **Palette:** A website gets nothing from the command palette unless you open the palette there, and Kanso doesn't load the icons of your other tabs on that page.
- **Private windows:** Private tabs are never auto-archived, and show in the command palette only in a private window.
- **Sign-in:** Kanso keeps one sign-in token in your browser. Logging out also ends that sign-in on the server when you're online.
- **Imports:** Imported files and synced settings are checked, and anything Kanso doesn't recognize is left out.

Your data is not encrypted on your device, so anyone who can use your computer account can read it.

## Permissions

- **Tabs:** to read the titles and addresses of open tabs when you save a session or search tabs in the command palette, to find duplicates, to see whether the page you are on has a sticky note, to skip pages a work routine finds already open, and to close, snooze or reopen tabs when you ask. Also to count time on sites with a daily limit and, if you turn it on, time per site for the weekly report.
- **Storage / unlimited storage:** to keep your data on your device.
- **Alarms:** to run the focus timer, scheduled blocking, time limits, snoozed tabs, reminders and auto-archive reliably.
- **Idle:** so time limits and the weekly report don't count time while you're away from your computer.
- **Identity:** to open the Google sign-in window when you copy or download something.
- **Offscreen:** to play focus sounds and read the clipboard for snippets in the background.
- **Side panel:** to open Kanso in the browser's side panel when you choose to.
- **Declarative Net Request:** to block the sites you list during a focus session or at the times you set, block sites that reached your daily time limit, and show the pause page before sites on your pause list. It also lets the window of a focus sound you chose open if you block its website. Kanso never sees your browsing traffic; Chrome applies the rules.
- **Optional site access:** when you add a site to your blocklist or pause list, Kanso asks for access to that one site so it can show its "Stay focused" or pause page instead of Chrome's error page. You can decline.
- **Optional site access for sticky notes:** when you put a sticky note on a site, Kanso asks for access to that site so it can show the note on the page. If you choose several sites, it asks for those. It asks for access to all sites only if you choose "Show on every website". The note is drawn by Kanso where the website can't read it, and Kanso keeps what you type in it from the website, except from one that was already watching every key when the note appeared. You can decline; the note is still saved, and Kanso's icon shows a count there instead. Kanso gives the access back when no note or other feature needs it.
- **Context menus:** to add "Save to Kanso", "Add sticky note" and "Snooze tab" items to the right-click menu.
- **Notifications:** to tell you when a focus session or break ends, a schedule starts or ends, a time limit is close, a block in the day plan starts, a snoozed tab is back, a reminder is due or it's time to finish your day.
- **Scripting and active tab:** to open the command palette on the current page when you press the keyboard shortcut, to show your sticky notes on sites you allowed, and to run the optional feed hiding and snippet features.
- **Optional access to YouTube, TikTok, Instagram, Facebook, X, LinkedIn and Reddit:** asked for only when you turn on feed hiding for that site, and given back when you turn it off.
- **Optional access to all sites:** asked for only when you turn on text snippets, and given back when you turn them off, unless another feature still needs it.
- **Optional clipboard read:** asked for only if you allow {{clipboard}} in snippets. Kanso reads the clipboard only at the moment a snippet using it expands.

## Your control

You can export all your data as JSON or Markdown, import it into another browser, or delete it at any time by removing the extension. Exporting asks you to sign in with Google; importing and deleting don't. Logging out removes the sign-in from your browser, and Kanso keeps working. To delete your account, use the contact below.

## Contact

Questions about this policy: open an issue at https://github.com/devamigo000/kanso-productivity-extension/issues
