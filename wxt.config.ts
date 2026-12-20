import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: ({ browser }) => {
    const firefox = browser === 'firefox';
    return {
      name: 'Kanso',
      description: 'Focus timer, site blocking, tab sessions, quick capture, snippets and a command palette. Local-first and private.',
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
      },
      web_accessible_resources: [{ resources: ['blocked.html'], matches: ['<all_urls>'] }],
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
