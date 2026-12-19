import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SITE } from '../src/config.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const script = read('install.sh');
const page = read('index.html');

test('the installer is valid shell and takes the same file as the download button', () => {
  execFileSync('sh', ['-n', fileURLToPath(new URL('../install.sh', import.meta.url))]);
  assert.ok(script.includes(`github.com/${SITE.releasesRepo}/releases/latest/download`));
  assert.ok(script.includes(`$releases/${SITE.asset}"`));
  assert.ok(script.includes(`$releases/${SITE.asset}.sha256"`));
});

test('every command on the page fetches the script from the site, and the site serves it', () => {
  const site = /property="og:url" content="([^"]+)"/.exec(page)[1];
  const commands = page.match(/curl [^<]+/g);
  assert.ok(commands.length >= 2);
  for (const command of commands) assert.equal(command, `curl -fsSL ${site}install.sh | sh`);
  assert.match(read('tools/deploy.sh'), /cp -R .*\binstall\.sh\b/);
});
