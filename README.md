# Brrrdock website

The page for [Brrrdock](https://github.com/me-sayanghosh/brrrdock-releases), with a Mac screen you can play with.
Plain HTML, CSS and JavaScript: no dependencies and no build step.

```sh
npm start   # http://127.0.0.1:4173
npm test    # the snow, the friends, the banners and the release list
```

## Publishing

The site is on Cloudflare Pages at `https://brrrdock.pages.dev/`. After committing:

```bash
npm run deploy
```

It runs the tests, then uploads only the files a visitor needs (see `tools/deploy.sh`).
Pushing to GitHub does not publish anything. `404.html` is the page for unknown addresses, and
`_redirects` sends likely ones such as `/download` to the right place.

`install.sh` is the one-line installer the download buttons show. It takes the newest release's
`Brrrdock.dmg` and checks it against `Brrrdock.dmg.sha256`, which the app's `scripts/release.sh` uploads.
If the address changes, change it in each `index.html` (canonical, `og:`, `twitter:` and structured data),
`sitemap.xml` and `robots.txt`. The home page's title, description and structured data say the app is free:
change them when it is not.

The logo, favicon and share image are drawn by `brand/render.swift` in the app repository; copy its `brand/files` here when they change.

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
| `index.html` | the page |
| `styles.css` | the page's own styles: bar, hero, scene tabs, features, questions and footer |
| `mac.css` | the demo MacBook: lid and notch, menu bar, windows, the penguin menu, its panels and the Dock |
| `src/engine/` | the demo's snow, lights, characters and banners, ported from the app |
| `privacy/`, `terms/`, `support/` | the legal and help pages, plain HTML with `src/page.js` |
| `snow-on-mac/`, `christmas-lights-mac/`, `christmas-countdown-mac/` | guide pages for people searching for one thing |
| `sitemap.xml`, `robots.txt` | what search engines read; add new pages to the sitemap and to `tools/deploy.sh` |
| `google*.html` | proves to Google Search Console that the site is yours; keep it published |
| `assets/shots/` | the guides' pictures, drawn by the app with `Brrrdock --snapshot` |
| `src/ui/` | the penguin menu and its two panels, the draggable windows, the Dock and the downloads |
| `src/fx/` | the one WebGL shader: a soft light and a little snow behind the page |
| `src/audio.js` | the chimes and sleigh bells, silent until the visitor turns sound on |
| `assets/atlas.png` | the app's own character art, exported from it |
| `assets/wallpaper.jpg` | the demo desktop's picture |
| `assets/wallpaper-*.svg` | spare drawn wallpapers, from `tools/wallpaper.py` |

The page's security policy blocks inline styles, so set them from script (`element.style`) or in a stylesheet,
never with a `style` attribute. In the demo, one second of the Snow Timer stands for one minute.
