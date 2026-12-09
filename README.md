# 🧩 DarkMosaic

Chrome MV3 **New Tab** — dinding mosaic quicklink miring (Victie-style) + widget kiri + wallpaper image/video + Customize.

Brand family: **Darklyra · DarkAstra · Darkbinary · DarkPortal · DarkMosaic** (`Dark-StarFace`)

[![Release](https://img.shields.io/github/v/release/Dark-StarFace/DarkMosaic?style=flat-square)](https://github.com/Dark-StarFace/DarkMosaic/releases)
[![License](https://img.shields.io/github/license/Dark-StarFace/DarkMosaic?style=flat-square)](LICENSE)

---

## ✨ Highlights

- 🧱 **Mosaic quicklinks** — tilted covers, auto favicon/name/color, right-click edit
- 🖼️ **Left wallpaper** — image or muted video, free pan X/Y, soft blend into mosaic
- 🏷️ **Brand mark** — ecosystem-style icon + optional custom logo
- 🔎 **Search** — engines + **search by image** (Lens / Bing Visual / DDG)
- 🔄 **In-app updates** — check / notify / optional auto-install from GitHub Releases
- 🎛️ **Customize** — clock, date, greeting, headline, sort (manual / alpha / frequent)

---

## 🚀 Load unpacked

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. **Load unpacked** → folder with `manifest.json`
4. Open a new tab

Reload the same folder after updates. Settings live in `chrome.storage.local` (`darkmosaic.settings`).

---

## 📦 Versioning

SemVer: **MAJOR.MINOR.PATCH**

| Bump | When |
|------|------|
| 🚀 **Major** `x.0.0` | Breaking / first public milestone |
| ✨ **Minor** `0.x.0` | Features (backward compatible) |
| 🩹 **Patch** `0.0.x` | Fixes / polish |

Current: see [`VERSION`](VERSION) ↔ `manifest.json`.

---

## 🔄 Updates (in-app)

**Customize → General**

- 🔕 Off
- 🔔 **Check only (notify)** — default; badge + toast when a release is newer
- ⚡ Auto install — after you run **Update now** once (pick Load unpacked folder + Allow)

Release assets: `DarkMosaic-x.y.z.zip` (GitHub attaches SHA-256 for integrity).

---

## 🛠️ Stack

`manifest.json` · `newtab.html` · `css/` · `js/` (storage, mosaic, favicons, media, **updater**) · `icons/`

Sibling: [DarkPortal](https://github.com/Dark-StarFace/DarkPortal) — similar updater & favicon patterns; keep repos separate.

---

## 📄 License

MIT — see sibling projects under `Dark-StarFace`.
