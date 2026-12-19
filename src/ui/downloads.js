// The download buttons and the release list, filled in from what GitHub says.
import { releasesPage, megabytes } from '../releases.js';

export function showDownloads(found, onMac, root = document) {
  const latest = found.releases?.[0];
  for (const link of root.querySelectorAll('[data-download]')) {
    const main = link.dataset.download === 'button';
    if (found.state !== 'none') {
      link.href = latest?.url ?? releasesPage();
      link.removeAttribute('aria-disabled');
      if (main) link.textContent = 'Download for Mac';
    } else if (main) {
      // Nothing to download yet: say so rather than linking to a page that isn't there.
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      link.textContent = 'Download coming soon';
    }
  }
  const file = root.querySelector('[data-dmg]');
  if (file) file.href = latest?.url ?? releasesPage();
  const parts = [];
  if (found.state === 'none') parts.push('The first release is not published yet.');
  else if (latest) parts.push(`Version ${latest.version}, ${megabytes(latest.size)}.`);
  parts.push(onMac ? 'For macOS 13 or later, Apple silicon and Intel.' : 'Brrrdock is for Mac. Open this page there to install it.');
  for (const note of root.querySelectorAll('[data-download-note]')) note.textContent = parts.join(' ');
  listReleases(found, root.querySelector('#release-list'));
}

function listReleases(found, list) {
  if (found.state !== 'ready') {
    list.textContent = found.state === 'none'
      ? 'No releases yet. The first one will appear here as soon as it is published.'
      : 'GitHub could not be reached just now. The download button opens the list of releases there.';
    return;
  }
  const date = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  list.replaceChildren(...found.releases.map((release) => {
    const item = document.createElement('article');
    const link = make('a', `Download ${release.version}, ${megabytes(release.size)}`);
    link.href = release.url;
    item.append(
      make('h3', `Version ${release.version}`),
      make('p', release.date ? date.format(new Date(release.date)) : '', 'when'),
      // Release notes are shown as text, never as markup.
      make('p', release.notes || 'No notes for this version.', 'notes-text'),
      link,
    );
    return item;
  }));
}
