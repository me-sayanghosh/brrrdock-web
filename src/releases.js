// What the download button and the release list show, read from the releases repository.
import { SITE } from './config.js';

export const latestDownload = (site = SITE) => `https://github.com/${site.releasesRepo}/releases/latest/download/${site.asset}`;

/** GitHub's release list, down to what the page shows. Only releases that carry the app count. */
export function toReleases(json, asset) {
  if (!Array.isArray(json)) return [];
  return json
    .filter((r) => r && !r.draft && !r.prerelease)
    .map((r) => {
      const file = (r.assets ?? []).find((a) => a.name === asset);
      return file && {
        version: String(r.tag_name ?? '').replace(/^v/, ''),
        date: r.published_at ?? null,
        notes: String(r.body ?? '').trim(),
        url: file.browser_download_url,
        size: file.size,
      };
    })
    .filter((r) => r && typeof r.url === 'string' && r.url.startsWith('https://github.com/'));
}

export const megabytes = (bytes) => `${(bytes / 1_000_000).toFixed(1)} MB`;

/**
 * @returns {Promise<{state:'ready', releases:ReturnType<typeof toReleases>} | {state:'none'} | {state:'unknown'}>}
 * `none`: nothing is published yet. `unknown`: GitHub could not be asked (offline, rate limit).
 */
export async function fetchReleases(site = SITE, request = globalThis.fetch) {
  try {
    const response = await request(`https://api.github.com/repos/${site.releasesRepo}/releases?per_page=6`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (response.status === 404) return { state: 'none' };
    if (!response.ok) return { state: 'unknown' };
    const releases = toReleases(await response.json(), site.asset);
    return releases.length ? { state: 'ready', releases } : { state: 'none' };
  } catch {
    return { state: 'unknown' };
  }
}
