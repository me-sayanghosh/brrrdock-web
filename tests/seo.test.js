// What search engines read: every page in the sitemap, and that it is published.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = join(import.meta.dirname, '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const site = 'https://brrrdock.pages.dev/';
const pages = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => {
  assert.ok(url.startsWith(site), url);
  const folder = url.slice(site.length);
  return { url, folder, file: `${folder}index.html` };
});
const decode = (text) => text.replaceAll('&amp;', '&');

test('each page has its own title, description, heading and canonical address', () => {
  const seen = new Set();
  for (const { url, file } of pages) {
    const html = read(file);
    const title = decode(html.match(/<title>(.*?)<\/title>/)[1]);
    const description = html.match(/<meta name="description" content="(.*?)">/)[1];
    assert.ok(title.length <= 60, `${file}: title is ${title.length} characters`);
    assert.ok(description.length <= 160, `${file}: description is ${description.length} characters`);
    assert.ok(!seen.has(title) && !seen.has(description), `${file}: repeats another page`);
    seen.add(title).add(description);
    assert.equal(html.match(/<h1[\s>]/g).length, 1, file);
    assert.equal(html.match(/<link rel="canonical" href="(.*?)">/)[1], url, file);
    assert.ok(!html.includes('noindex'), file);
  }
});

test('structured data is valid JSON', () => {
  for (const { file } of pages) {
    for (const [, json] of read(file).matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) {
      assert.equal(JSON.parse(json)['@context'], 'https://schema.org', file);
    }
  }
});

test('local links and pictures lead somewhere', () => {
  for (const { file } of pages) {
    for (const [, ref] of read(file).matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|mailto:|data:)/.test(ref)) continue;
      const [path, anchor] = ref.split('#');
      let target = path ? join(dirname(join(root, file)), path.split('?')[0]) : join(root, file);
      assert.ok(existsSync(target), `${file}: ${ref}`);
      if (statSync(target).isDirectory()) target = join(target, 'index.html');
      if (anchor) assert.ok(readFileSync(target, 'utf8').includes(`id="${anchor}"`), `${file}: ${ref}`);
    }
  }
});

test('the deploy uploads every page, the sitemap and robots.txt', () => {
  const copied = read('tools/deploy.sh').match(/cp -R ([\s\S]*?)"\$out\/"/)[1].split(/[\s\\]+/);
  const needed = ['robots.txt', 'sitemap.xml', ...pages.map(({ folder }) => folder.replace(/\/$/, '') || 'index.html')];
  for (const name of needed) assert.ok(copied.includes(name), name);
  assert.ok(read('robots.txt').includes(`Sitemap: ${site}sitemap.xml`));
});
