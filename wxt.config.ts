import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';
// @ts-expect-error A plain script, so Node can also run it by itself.
import { checkPackage } from './scripts/check-package.mjs';

// Public half of Kanso's signing key. Chrome and Edge derive the extension ID from it, so every
// copy installed from the website's download zip gets the same ID (ijdjhcleabpjcolkbnohglhnbnommgfg)
// and keeps its data when the folder moves. Only `npm run zip:download` uses it; the store
// builds leave it out because the stores assign their own ID. The private key is kept off GitHub.
const DOWNLOAD_KEY =
  'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAsorFg1vlBbVvyYp5wzJYt5vvtICwCDVj/GhmBv2dP2BRUNp6LYq43RYAoQTbnpd0k2TACodQOc8dyRlRONKrVaUVprJALusaiBhLD4n6bG8SEGHs76fvZNtf7hA8L/oG+zBhRR3xcAUFM/bP3ofx56OVl4iM0YjKXViWH085gQSDwv8ghPyza2ECc67f3UhkMA82mEuCWk5S6nf2kujfM21yxjySJN7dgZuHbAz49nEHkLx7ZKXY7ivHLk4rMbZs6lqaDzq7+QKqJYZS7BX/qfnEUiMmVol3GqVHqZy+d6XPlrZzRk5Gy40NV7WWisfMHhYxIkf+RrOvts+5bu7dwQIDAQAB';

// The config runs in Node; declared here so the type check needs no @types/node.
declare const process: { env: Record<string, string | undefined> };

// Set by scripts/zip-download.mjs for the website's download packages.
const download = process.env.KANSO_DOWNLOAD === '1';

/** What Kanso's own pages may load. Anything not listed is refused, even if a bug let a page's text in as HTML. */
const contentSecurityPolicy =
  [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    // The icons of saved tabs come from their websites.
    "img-src 'self' https: http: data:",
    // Focus sounds: the user's own files and links.
    "media-src blob: https:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    // No website can put a Kanso page in a frame and trick the user into clicking it.
    "frame-ancestors 'none'",
  ].join('; ');

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  ...(download && {
    outDirTemplate: '{{browser}}-mv{{manifestVersion}}-download',
  }),
  zip: {
    ...(download && { artifactTemplate: 'kanso-{{version}}-{{browser}}-download.zip' }),
    // Mozilla's reviewers get only what the build needs. They rebuild it with the steps in BUILD.md.
    excludeSources: ['docs/**', 'store/**', 'README.md', 'CLAUDE.md', 'prd.md', 'scripts/zip-download.mjs'],
  },
  vite: () => ({
    plugins: [tailwindcss()],
    // The stores allow minified code but refuse obfuscated code.
    build: { sourcemap: false },
  }),
  hooks: {
    'build:done': (wxt) => {
      if (wxt.config.command === 'build') checkPackage(wxt.config.outDir);
    },
  },
  manifest: ({ browser, command }) => {
    const firefox = browser === 'firefox';
    return {
      // Other extensions are called Kanso too, so the stores show what this one does.
      name: 'Kanso: Site Blocker & Day Planner',
      short_name: 'Kanso',
      ...(download && !firefox && { key: DOWNLOAD_KEY }),
      description: 'Focus timer, site blocking, tab sessions, quick capture, snippets and a command palette. Your data is stored locally by default.',
      // The dev server loads scripts from localhost, so only builds are locked down.
      ...(command === 'build' && { content_security_policy: { extension_pages: contentSecurityPolicy } }),
      // The first version with everything Kanso uses, including 30-second alarms.
      ...(!firefox && { minimum_chrome_version: '120' }),
      permissions: [
        'storage',
        'unlimitedStorage',
        'tabs',
        'alarms',
        'contextMenus',
        'declarativeNetRequest',
        'notifications',
        'scripting',
        'activeTab',
        'idle',
        // Chrome plays focus sounds and reads the clipboard in an offscreen document; Firefox uses the background page.
        ...(firefox ? [] : ['offscreen']),
      ],
      // Asked for only when the user allows {{clipboard}} in snippets.
      optional_permissions: ['clipboardRead'],
      // Asked for one site at a time (blocked sites, feed hiding), or all sites when the user turns on snippets.
      optional_host_permissions: ['*://*/*', '<all_urls>'],
      commands: {
        'open-palette': {
          // Firefox uses Ctrl+Shift+K for its web console.
          suggested_key: firefox ? { default: 'Alt+Shift+K' } : { default: 'Ctrl+Shift+K', mac: 'Command+Shift+K' },
          description: 'Open the Kanso command palette',
        },
        'sticky-note': {
          suggested_key: { default: 'Alt+Shift+S' },
          description: 'Write a sticky note',
        },
        'write-distraction': {
          suggested_key: { default: 'Alt+Shift+D' },
          description: 'Write down a distraction and keep it for your break',
        },
      },
      web_accessible_resources: [{ resources: ['blocked.html', 'pause.html'], matches: ['<all_urls>'] }],
      ...(firefox && {
        browser_specific_settings: {
          gecko: {
            id: 'kanso@kanso-extension',
            strict_min_version: '140.0',
            data_collection_permissions: { required: ['none'] },
          },
        },
      }),
    };
  },
});
