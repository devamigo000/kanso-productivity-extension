import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// Public half of Kanso's signing key. Chrome and Edge derive the extension ID from it, so every
// copy installed from the website's download zip gets the same ID (ijdjhcleabpjcolkbnohglhnbnommgfg)
// and the same Google sign-in redirect URL. Only `npm run zip:download` uses it; the store
// builds leave it out because the stores assign their own ID. The private key is kept off GitHub.
const DOWNLOAD_KEY =
  'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAsorFg1vlBbVvyYp5wzJYt5vvtICwCDVj/GhmBv2dP2BRUNp6LYq43RYAoQTbnpd0k2TACodQOc8dyRlRONKrVaUVprJALusaiBhLD4n6bG8SEGHs76fvZNtf7hA8L/oG+zBhRR3xcAUFM/bP3ofx56OVl4iM0YjKXViWH085gQSDwv8ghPyza2ECc67f3UhkMA82mEuCWk5S6nf2kujfM21yxjySJN7dgZuHbAz49nEHkLx7ZKXY7ivHLk4rMbZs6lqaDzq7+QKqJYZS7BX/qfnEUiMmVol3GqVHqZy+d6XPlrZzRk5Gy40NV7WWisfMHhYxIkf+RrOvts+5bu7dwQIDAQAB';

// The config runs in Node; declared here so the type check needs no @types/node.
declare const process: { env: Record<string, string | undefined> };

// Set by scripts/zip-download.mjs for the website's download packages.
const download = process.env.KANSO_DOWNLOAD === '1';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  ...(download && {
    outDirTemplate: '{{browser}}-mv{{manifestVersion}}-download',
    zip: { artifactTemplate: 'kanso-{{version}}-{{browser}}-download.zip' },
  }),
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  hooks: {
    'build:before': (wxt) => {
      // Kanso is locked until the user signs in, so a release without these would lock everyone out.
      if (wxt.config.command === 'build' && !(import.meta.env.WXT_SUPABASE_URL && import.meta.env.WXT_SUPABASE_KEY)) {
        throw new Error('Set WXT_SUPABASE_URL and WXT_SUPABASE_KEY in .env before building. See "Set up Google sign-in" in README.md.');
      }
    },
  },
  manifest: ({ browser }) => {
    const firefox = browser === 'firefox';
    return {
      name: 'Kanso',
      ...(download && !firefox && { key: DOWNLOAD_KEY }),
      description: 'Focus timer, site blocking, tab sessions, quick capture, snippets and a command palette. Your data stays on your device.',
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
        // Opens the Google sign-in window.
        'identity',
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
            data_collection_permissions: { required: ['authenticationInfo', 'personallyIdentifyingInfo'] },
          },
        },
      }),
    };
  },
});
