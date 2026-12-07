# Ammar Ali — 3D Portfolio Website

A static site: no build step needed. Works on desktop and mobile.

## Put it online (free)
- **Netlify Drop:** go to app.netlify.com/drop and drag this whole folder onto the page.
- **Vercel / GitHub Pages / Cloudflare Pages:** upload this folder as-is.

The 3D scene loads Three.js and the fonts from public CDNs, so it needs an internet connection.
Opening `index.html` by double-clicking won't run the 3D part. It has to be served over http, which any of the hosts above does.

## Preview on your Mac
```
python3 -m http.server 5178
```
Run that inside this folder, then open http://localhost:5178

## Change content
- **Reels (ring + reel wall), brands & brand-book pages, design images, experience, skill levels:** `js/media.js`
- **Text (hero, about, projects, certification, contact):** `index.html`
- **Colours:** top of `css/style.css` (`--vio`, `--vio2`, `--amb`)

## Add a new reel
1. Put a short muted loop in `media/preview/NAME.mp4`, the full video in `media/full/NAME.mp4`, and a still frame in `media/poster/NAME.jpg`.
2. Add `{ id: "NAME", title: "…", tag: "…" }` to `reels` in `js/media.js`.
