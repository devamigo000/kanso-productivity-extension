// Stops a build whose files hold something that must not reach users: source, source maps, secrets, paths from the
// computer it was built on, or code that is loaded or made at run time. wxt.config.ts runs it after every release build.
import { readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { extname, join, relative } from 'node:path';

/** The only kinds of file a package needs. */
const ALLOWED = ['.js', '.css', '.html', '.json', '.png'];

const FORBIDDEN = [
  ['a source map', /[#@]\s*sourceMappingURL=/],
  ['a Supabase secret key', /sb_secret_[\w-]{8,}/],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['a Google client secret', /GOCSPX-[\w-]{10,}/],
  ['a GitHub token', /\bgh[pousr]_\w{20,}/],
  ['eval', /(?<![\w$.])eval\s*\(/],
  ['new Function', /new Function\s*\(/],
  ['a script from another website', /<script[^>]+src=["']?(?:https?:)?\/\//i],
];

/** Whether a key is one of Supabase's that skips every access rule. */
export function isSecretKey(key) {
  if (key.startsWith('sb_secret_')) return true;
  try {
    return JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString()).role === 'service_role';
  } catch {
    return false;
  }
}

/** Throws an error that lists every problem in a build folder. */
export function checkPackage(folder) {
  const problems = [];
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const name = relative(folder, path);
    if (!ALLOWED.includes(extname(path)) || entry.name.startsWith('.')) {
      problems.push(`${name} should not be in the package`);
      continue;
    }
    if (extname(path) === '.png') continue;
    const text = readFileSync(path, 'utf8');
    for (const [what, pattern] of FORBIDDEN) if (pattern.test(text)) problems.push(`${name} contains ${what}`);
    for (const token of text.match(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g) ?? []) if (isSecretKey(token)) problems.push(`${name} contains a service_role key`);
    if (text.includes(homedir()) || text.includes(process.cwd())) problems.push(`${name} contains a path from this computer`);
  }
  if (problems.length) throw new Error(`This build is not safe to publish:\n- ${problems.join('\n- ')}`);
}
