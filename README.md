# Brrrdock website

The page for [Brrrdock](https://github.com/me-sayanghosh/brrrdock-releases), with a Mac screen you can play with.
Plain HTML, CSS and JavaScript: no dependencies and no build step.

```sh
npm start   # http://127.0.0.1:4173
npm test    # the snow, the friends and the release list
```

## Publishing

On GitHub: Settings → Pages → Deploy from a branch → `main`, `/ (root)`. The repository has to be public
(or the account on a paid plan). The address is then `https://me-sayanghosh.github.io/brrrdock-web/`.
If it lives somewhere else, change `og:image` in `index.html`.

## Downloads and releases

The download buttons and the release list are read from
[brrrdock-releases](https://github.com/me-sayanghosh/brrrdock-releases), so publishing a version there is all it
takes; nothing here needs editing. Until the first release, the buttons say "Download coming soon".

A version is published from the app's repository:

```sh
scripts/release.sh 1.0.0 notes.md
```

`src/config.js` holds the releases repository, the download's file name, and `notarised`. Set that to `true` once
builds are notarised, and the "Open Anyway" steps disappear from the page.

## Where things are

| | |
|---|---|
| `index.html`, `styles.css` | the page |
| `src/engine/` | the demo's snow, lights and characters, ported from the app |
| `src/ui/` | the draggable windows, the settings window and the downloads |
| `assets/atlas.png` | the app's own character art, exported from it |
