# Product Requirements Document (PRD): Kanso

**Product Name:** Kanso  
**Tagline:** Lightweight Workspaces, Focus Timer & Command Palette  
**Target Platforms:** Chrome, Firefox, Edge, Brave, Opera, and Safari (WebExtensions Manifest V3)  
**Document Version:** 1.0  
**Status:** Ready for Engineering  

---

## 1. Executive Summary & Vision

Modern knowledge workers juggle dozens of open tabs, distracting algorithmic feeds, and fragmented capture tools across multiple devices and browsers. Existing market leaders excel at single jobs (*OneTab* for tabs, *StayFocusd* for blocking, *Text Blaze* for snippets, *Raindrop.io* for bookmarks), forcing users to install 4–6 separate extensions that consume RAM and behave inconsistently across browsers.

**Vision:** Kanso is a lightweight, local-first, cross-browser productivity hub that unifies **Tab & Workspace Management**, **Focus & Distraction Blocking**, **Instant Capture & Highlighting**, **Text Expansion**, and **Calm Browsing Utilities** into a single fast, privacy-respecting extension.

---

## 2. Competitive Benchmark & Feature Mapping

| Category | Market Benchmarks | Winning Feature Adopted into Kanso |
| :--- | :--- | :--- |
| **Tab & Session Management** | OneTab, Workona, Toby | One-click tab collapse (~95% RAM reduction), project-based workspaces, idle tab auto-archive, and keyboard Command Palette. |
| **Focus & Distraction Blocking** | StayFocusd, Forest, News Feed Eradicator | Pomodoro timer with toolbar badge, `declarativeNetRequest` site blocking, daily per-domain time budgets, and algorithmic feed eradication. |
| **Task & Web Capture** | Todoist, Raindrop.io, Glasp | Two-click capture via popup/right-click menu, webpage text highlighting, and saving tasks/bookmarks with automatic source URL metadata. |
| **Text Expansion & Writing** | Text Blaze, LanguageTool | Keyword snippet triggers (e.g., `/standup`, `/sig`) with dynamic placeholders (`{{date}}`, `{{time}}`, `{{clipboard}}`) inside text fields. |
| **Clean Browsing & Utility** | Momentum, Dark Reader | Minimal New Tab dashboard (Top 3 priorities + timer + pinned workspaces) and crisp Light / Dark / OLED theme modes. |

---

## 3. Target Audience

* **Developers & Designers:** Managing dozens of tabs across docs, staging environments, and client projects; need fast keyboard navigation (`Ctrl/Cmd + Shift + K`) and low RAM overhead.
* **Remote Workers & Students:** Looking to block algorithmic feeds, stay on track with Pomodoro intervals, and capture research highlights/tasks without switching apps.
* **Multi-Browser Users:** Working across Chrome/Edge on desktop and Firefox or Safari on personal devices; need local-first storage with frictionless export/import.

---

## 4. Functional Requirements

### 4.1 Module A: Smart Workspace & Tab Manager
*Benchmarked from OneTab, Workona, and Toby*

| ID | Feature | Requirement Description | Release |
| :--- | :--- | :--- | :--- |
| **FR-A1** | One-Click Session Collapse | Collapse all open tabs in the current window into a named, saved Session list and close them to reclaim RAM. | v1.0 (MVP) |
| **FR-A2** | Flexible Session Restore | Restore a saved session in the current window, in a new window, or open individual links one by one. | v1.0 (MVP) |
| **FR-A3** | Project Workspaces | Group saved sessions under custom color-coded Workspaces (e.g., *Work*, *Research*, *Reading*). | v1.0 (MVP) |
| **FR-A4** | Command Palette (`Ctrl/Cmd + Shift + K`) | Raycast-style fuzzy-search modal overlay inside any webpage to jump to open tabs, saved sessions, and quick actions without using the mouse. | v1.0 (MVP) |
| **FR-A5** | Auto-Archive Idle Tabs ("Corral") | Configurable timer (1–24 hours) that automatically moves unused tabs into a restorable "Corral" list instead of closing them permanently. | v1.1 |

### 4.2 Module B: Focus Engine & Distraction Blocking
*Benchmarked from StayFocusd, Forest, and News Feed Eradicator*

| ID | Feature | Requirement Description | Release |
| :--- | :--- | :--- | :--- |
| **FR-B1** | Pomodoro & Deep Work Timer | Built-in countdown timer (default: 25m work / 5m short break / 15m long break) backed by `browser.alarms`, displaying remaining time on the toolbar badge. | v1.0 (MVP) |
| **FR-B2** | Active Focus Site Blocking | Block user-defined distracting domains during active focus sessions using `declarativeNetRequest`. Redirect blocked requests to a local "Stay Focused" page showing remaining session time. | v1.0 (MVP) |
| **FR-B3** | Daily Domain Time Budgets | Set daily usage limits per domain (e.g., `youtube.com`: 20 mins/day) with a soft warning notification at 5 minutes remaining. | v1.1 |
| **FR-B4** | Feed Eradicator Toggles | Optional CSS injection rules that hide algorithmic home feeds (YouTube recommendations, X/Twitter home feed, LinkedIn feed) while keeping search and messaging functional. | v1.1 |
| **FR-B5** | Local Ambient Focus Audio | Lightweight Web Audio API generator providing white, pink, or brown noise during focus sessions with zero external streaming. | v1.1 |

### 4.3 Module C: Instant Capture, Highlighting & Writing
*Benchmarked from Todoist, Raindrop.io, Glasp, and Text Blaze*

| ID | Feature | Requirement Description | Release |
| :--- | :--- | :--- | :--- |
| **FR-C1** | Quick-Capture Popup / Side Panel | Minimal, fast-loading popup (and side panel where supported) to create quick Markdown notes, bookmarks, or todo checkboxes. | v1.0 (MVP) |
| **FR-C2** | Two-Click Context Save & Highlighting | Right-click menu (`contextMenus`) or shortcut to save selected webpage text (highlights) or the current URL directly to tasks/notes with auto-attached source URL metadata. | v1.0 (MVP) |
| **FR-C3** | Text Snippet Expander | User-defined short keyword triggers (e.g., `/email`, `/standup`, `/meeting`) that expand into full templates inside `<input>`, `<textarea>`, and `contenteditable` fields. Supports `{{date}}`, `{{time}}`, and `{{clipboard}}`. | v1.1 |

### 4.4 Module D: Calm Browsing, Privacy & Cross-Browser Sync
*Benchmarked from Momentum & Dark Reader*

| ID | Feature | Requirement Description | Release |
| :--- | :--- | :--- | :--- |
| **FR-D1** | Local-First Storage | Store all workspaces, tasks, notes, highlights, blocklists, and snippets locally via `browser.storage.local` with no mandatory signup or offline failures. | v1.0 (MVP) |
| **FR-D2** | JSON & Markdown Export / Import | One-click export of all extension data to JSON (and notes/sessions/highlights to Markdown) plus import to migrate seamlessly between Chrome, Firefox, Edge, and Safari. | v1.0 (MVP) |
| **FR-D3** | Optional Cross-Browser Sync | Sync lightweight settings, blocklists, and snippets using `browser.storage.sync`. | v1.1 |
| **FR-D4** | Theme System (Light / Dark / OLED) | Clean, high-contrast theme modes across popup, command palette, blocked page, and dashboard. | v1.0 (MVP) |
| **FR-D5** | Minimal New Tab Dashboard | Optional, toggleable New Tab override showing Today's Top 3 Priorities, Active Focus Timer status, and Pinned Workspaces with zero heavy stock-photo bloat. | v2.0 |

---

## 5. Non-Functional Requirements

* **Performance:** Idle background memory footprint under ~30 MB; popup UI initial render under ~100 ms.
* **Privacy & Security:** Zero third-party analytics, zero remote code execution (strictly compliant with MV3), and minimal host permissions.
* **Cross-Browser Parity:** Consistent UX and keyboard shortcuts across Chrome, Firefox, Edge, Brave, Opera, and Safari (automatically adapting `Cmd` on macOS vs. `Ctrl` on Windows/Linux).
* **Accessibility:** Full keyboard navigability, ARIA labels on interactive controls, and WCAG AA contrast ratios.

---

## 6. Technical Architecture & Cross-Browser Compatibility

### 6.1 Recommended Stack
* **Build Framework:** WXT (WebExtension Framework) — generates browser-specific Manifest V3 builds from a single codebase.
* **UI Layer:** React + TypeScript + Tailwind CSS.
* **API Standardization:** `wxt/browser` / `webextension-polyfill` for promise-based `browser.*` APIs across all engines.
* **State Management:** Zustand persisted to `browser.storage.local`.

### 6.2 Browser Support Matrix
| Requirement | Chrome / Edge / Brave / Opera | Firefox | Safari |
| :--- | :--- | :--- | :--- |
| **Manifest** | MV3 (`service_worker`) | MV3 (`background.scripts` fallback via WXT) | MV3 (converted via Xcode) |
| **Site Blocking** | `declarativeNetRequest` | `declarativeNetRequest` | `declarativeNetRequest` |
| **Side Panel** | Native `chrome.sidePanel` | `sidebar_action` | Graceful fallback to Popup / Drawer |
| **Packaging** | `.zip` to Web Store / Partner Center | `.zip` to AMO | `xcrun safari-web-extension-converter` (macOS) |

### 6.3 Minimal Permissions
* `tabs` & `tabGroups` *(optional)*: Reading and collapsing open tabs.
* `storage`: Local-first persistence and optional sync.
* `alarms`: Reliable Pomodoro countdown and auto-archive triggers when background workers sleep.
* `declarativeNetRequest` & `declarativeNetRequestFeedback`: Distraction blocking without reading page contents.
* `contextMenus`: Right-click to save highlights and URLs.
* `activeTab`: On-demand access for the Command Palette and quick capture without broad `<all_urls>` permission warnings.

---

## 7. Data Schema (`types/store.ts`)

```typescript
export interface ExtensionStore {
  workspaces: Workspace[];
  tasks: Task[];
  notes: Note[];
  corralTabs: SavedTab[]; // Auto-archived idle tabs (v1.1)
  focusConfig: {
    workMinutes: number;
    shortBreakMinutes: number;
    longBreakMinutes: number;
    blocklist: string[]; // e.g., ["twitter.com", "reddit.com"]
    dailyBudgets: Record<string, number>; // domain -> minutes
    feedEradicator: {
      youtube: boolean;
      linkedin: boolean;
      twitter: boolean;
    };
  };
  focusState: {
    isActive: boolean;
    mode: "work" | "shortBreak" | "longBreak";
    endTime: number | null; // epoch timestamp
  };
  snippets: { id: string; trigger: string; content: string }[];
  settings: {
    theme: "light" | "dark" | "oled" | "system";
    autoArchiveHours: number | null;
    newTabEnabled: boolean;
    ambientNoise: "off" | "white" | "pink" | "brown";
  };
}

export interface Workspace {
  id: string;
  name: string;
  color: string;
  sessions: {
    id: string;
    title: string;
    createdAt: number;
    tabs: SavedTab[];
  }[];
}

export interface SavedTab {
  title: string;
  url: string;
  favIconUrl?: string;
  archivedAt?: number;
}

export interface Task {
  id: string;
  text: string;
  completed: boolean;
  sourceUrl?: string;
  createdAt: number;
}

export interface Note {
  id: string;
  content: string;
  highlightText?: string;
  sourceUrl?: string;
  createdAt: number;
  updatedAt: number;
}