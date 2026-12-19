import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toReleases, fetchReleases, latestDownload, megabytes } from '../src/releases.js';
import { sleepsUntilChristmas, sleepsLabel } from '../src/ui/countdown.js';
import { decemberFor } from '../src/ui/calendar.js';

const site = { releasesRepo: 'someone/app-releases', asset: 'App.dmg' };
const release = (over = {}) => ({
  tag_name: 'v1.2.0', published_at: '2026-12-19T10:00:00Z', body: 'Fixes.\n', draft: false, prerelease: false,
  assets: [{ name: 'App.dmg', size: 2_400_000, browser_download_url: 'https://github.com/someone/app-releases/releases/download/v1.2.0/App.dmg' }],
  ...over,
});
const answer = (status, body) => async () => ({ status, ok: status < 300, json: async () => body });

test('only published releases that carry the app are listed', () => {
  const list = toReleases([release(), release({ draft: true }), release({ prerelease: true }), release({ assets: [] })], 'App.dmg');
  assert.equal(list.length, 1);
  assert.deepEqual([list[0].version, list[0].notes, list[0].size], ['1.2.0', 'Fixes.', 2_400_000]);
});

test('a download link that is not on GitHub is refused', () => {
  const bad = release({ assets: [{ name: 'App.dmg', size: 1, browser_download_url: 'javascript:alert(1)' }] });
  assert.deepEqual(toReleases([bad], 'App.dmg'), []);
  assert.deepEqual(toReleases({ message: 'Not Found' }, 'App.dmg'), []);
});

test('says whether there is a release, none yet, or no way to tell', async () => {
  assert.equal((await fetchReleases(site, answer(200, [release()]))).state, 'ready');
  assert.equal((await fetchReleases(site, answer(200, []))).state, 'none');
  assert.equal((await fetchReleases(site, answer(404, {}))).state, 'none');
  assert.equal((await fetchReleases(site, answer(403, {}))).state, 'unknown');
  assert.equal((await fetchReleases(site, async () => { throw new Error('offline'); })).state, 'unknown');
});

test('the latest link never changes between releases', () => {
  assert.equal(latestDownload(site), 'https://github.com/someone/app-releases/releases/latest/download/App.dmg');
  assert.equal(megabytes(2_400_000), '2.4 MB');
});

test('the calendar shows this December, starting on the right weekday', () => {
  const december = decemberFor(new Date(2026, 11, 19));
  assert.deepEqual(december.cells.slice(0, 4), [null, null, 1, 2]);
  assert.equal(december.cells.length, 33);
  assert.equal(december.today, 19);
  assert.equal(decemberFor(new Date(2027, 0, 3)).today, null);
});

test('counts the sleeps to Christmas', () => {
  assert.equal(sleepsUntilChristmas(new Date(2026, 11, 19, 23, 59)), 6);
  assert.equal(sleepsUntilChristmas(new Date(2026, 11, 25, 1)), 0);
  assert.equal(sleepsUntilChristmas(new Date(2026, 11, 26)), 364);
  assert.equal(sleepsLabel(1), '1 sleep to go');
  assert.equal(sleepsLabel(0), 'Merry Christmas');
});
