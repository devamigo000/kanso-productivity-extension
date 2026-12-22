import { hostOf } from './domains';

/** Domain -> when its pass runs out. A pass opens a paused site without asking again. */
type Passes = Record<string, number>;

const PASSES_KEY = 'pausePasses';
export const PASS_MINUTES = 5;

export async function loadPasses(now = Date.now()): Promise<Passes> {
  const passes = ((await browser.storage.session.get(PASSES_KEY))[PASSES_KEY] as Passes | undefined) ?? {};
  return Object.fromEntries(Object.entries(passes).filter(([, until]) => until > now));
}

export async function grantPass(domain: string): Promise<void> {
  const passes = await loadPasses();
  await browser.storage.session.set({ [PASSES_KEY]: { ...passes, [domain]: Date.now() + PASS_MINUTES * 60_000 } });
}

/** The paused site a page address belongs to. Null for anything else, so the pause page can't be used to open other links. */
export function pausedDomain(url: string, sites: string[]): string | null {
  if (!/^https?:\/\//.test(url)) return null;
  const host = hostOf(url);
  return sites.find((d) => host === d || host.endsWith(`.${d}`)) ?? null;
}
