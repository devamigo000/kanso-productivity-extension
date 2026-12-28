# Build Kanso for Firefox

For Mozilla's reviewers. These steps rebuild the submitted add-on from this source package.

- **System:** Ubuntu 24.04, or any system with Node.js 24 and npm 11. No other tools are needed.
- **Dependencies:** all from the public npm registry, at the versions in `package-lock.json`.

```sh
npm ci
npm run build:firefox
```

The add-on is in `.output/firefox-mv3`. `npm run zip:firefox` also makes the zip.

`.env` holds the address and the publishable key of the server that runs Google sign-in. Both are public and end up in the built add-on. The build stops without them.

The code is bundled and minified by WXT (Vite). It isn't obfuscated, and nothing is loaded from a server at run time. `innerHTML` in the built files comes from React's own code; Kanso's source never sets it.
