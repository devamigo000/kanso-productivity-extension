/** Turn user input like "https://www.YouTube.com/watch" into "youtube.com". Returns null if invalid. */
export function normalizeDomain(input: string): string | null {
  let s = input.trim().toLowerCase();
  if (!s) return null;
  if (!/^[a-z]+:\/\//.test(s)) s = `https://${s}`;
  try {
    let host = new URL(s).hostname;
    if (host.startsWith('www.')) host = host.slice(4);
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) return null;
    return host;
  } catch {
    return null;
  }
}

/** Pages that can be saved and opened again. Leaves out the browser's own pages and addresses that run code. */
export function isSavable(url: string | undefined): url is string {
  return !!url && /^(https?|file|ftp):/i.test(url) && URL.canParse(url);
}

/** Match patterns covering a domain and all its subdomains. */
export function originsFor(domain: string): string[] {
  return [`*://${domain}/*`, `*://*.${domain}/*`];
}

export function hostOf(url: string | undefined): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
