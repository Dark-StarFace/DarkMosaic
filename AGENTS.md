# DarkMosaic — Agent Handoff

Baca file ini dulu. Jangan ingest chat history. **Bukan** DarkPortal — workspace terpisah.

## Apa ini
Chrome MV3 **New Tab**: dinding mosaic quicklink miring (inspirasi Victie) + widget **kiri** (greeting/jam/tanggal/headline/search) + panel **Customize**.

Path: `D:\Tools from Cursor\DarkMosaic`  
Brand family: Darklyra · DarkAstra · Darkbinary · **DarkMosaic** (akun `Dark-StarFace`)  
Load unpacked: `chrome://extensions` → Developer mode → Load unpacked → folder yang berisi `manifest.json`.  
Jangan taruh di `C:\Config`. Jangan campur kode ke DarkPortal.

**Versi:** `1.4.0` (`VERSION` ↔ `manifest.json`). GitHub: `Dark-StarFace/DarkMosaic` — SemVer major/minor/patch + in-app updater.

## Stack
- `manifest.json` — MV3, `chrome_url_overrides.newtab`, storage + host favicon (gstatic / s2)
- `newtab.html` + `css/newtab.css`
- `js/storage.js` — `chrome.storage.local` key `darkmosaic.settings`; format clock/date; `sortedLinks`
- `js/media.js` — IndexedDB wallpaper **library** (multi image/video, thumbs, legacy single-slot migrate)
- `js/backup.js` — export/import zip (settings + library blobs)
- `js/weather.js` — Open-Meteo geocode + current conditions
- `js/favicons.js` — brand icons → faviconV2 → s2 + letter fallback; `iconMode` auto|letter|custom
- `js/sites.js` — `siteDisplayName`, `normalizeHref`, `suggestTileColor` (sample favicon → dark tile bg)
- `js/mosaic.js` — grid tilt; tile size + **gap** dari jumlah link; ghost ambient (warna tetangga); animasi reflow
- `js/newtab.js` — orchestration + Customize accordion (collapse on open/close) + context menu + edit modal
- `icons/` · `scripts/make_icons.py` · `README.md` · `VERSION`

## Keputusan produk (jangan mundur tanpa diminta)
- Signature = mosaic clickable ala Victie (tilt 3D), **bukan** video wallpaper
- Widget stack **kiri**; mosaic **hanya zona kanan** (`left ≥ ~46vw`) — zoom in/out tetap di pocket kanan, jangan nutupi teks
- Tombol **Customize** kanan bawah → side panel accordion; **semua section tertutup** tiap buka/tutup settings
- Mosaic: sedikit link → cover besar + **jarak longgar**; banyak → mengecil/rapat; semua link asli di zona terlihat
- Layout netral: `planGrid` bagi baris merata (beda ≤1, extra di tengah) + center tiap baris — jangan hardcode kasus N tertentu
- Ghost tiles: non-klik; **ambient cinematic** dari warna quicklink tetangga (pudar dengan jarak), bukan hitam flat
- Fresh install defaults: **Google apps only** (Gmail/Drive/YouTube/Maps/Calendar/Photos) — bukan Notion/GPT/Discord pack
- UI copy Customize: **English**, ringkas (tanpa hint panjang)
- Reflow: animasi zoom singkat saat layout/jumlah link berubah
- Favicon: brand override (GitHub/ChatGPT tab-like) → `/favicon.ico` → V2/s2 **64** dulu (hindari apple-touch putih di 128) → 128 last; warna tile auto (`colorAuto`); nama auto (`titleAuto`); edit manual = lock
- Logo: `iconMode` auto | letter | custom (URL atau upload 128px data URL); zona logo atas + label bawah (anti-overlap)
- **Klik kiri** tile → buka di tab yang sama; **klik kanan** → Open in new tab / Edit / Remove
- Ganti URL + Enter: kalau title/color masih auto → update nama + resample warna + favicon
- Sort: `manual` (↑↓) | `alpha` | `frequent` (`clickCount` saat tile dibuka)
- Links http/https only; tiap link punya `id`; **array kosong valid** (jangan reset ke default)
- Watermark kiri atas teks “DarkMosaic” saja (link ke GitHub repo) — tanpa logo/setting brand
- Left wallpaper: image/video mute; **local library** (multi upload, Use/Delete per item, Clear library, cycle off|tab|interval, backup zip); **native aspect** (no cover-crop to panel); contain×zoom + free X/Y pan on/off paper; soft edge `blendStart`→`blendEnd`
- Weather: Open-Meteo, off by default; city search in Customize
- Quicklinks manual sort: drag row + ↑↓
- CWS install (`update_url` present): Chrome Web Store updates, hide GitHub self-install
- Look dasar ala DarkPortal: brightness / contrast / saturate / blur / overlay (+ pos X/Y)
- Icon extension: keluarga Darklyra/Darkbinary; accent default **teal** `#0D9488`
- In-app updater (cek/notify/auto-install) via GitHub Releases `DarkMosaic-x.y.z.zip`
- Belum: drag widget layout, listing CWS (kode store-safe + PRIVACY.md sudah ada)

## Settings (`defaultSettings` di storage.js)
tabTitle, searchEngine (+ youtube), searchPlaceholder, clockFormat (12/24), showSeconds, dateFormat, greetingName/Mode/customQuote, show*, mosaicClickable, accentColor, veilStrength, leftArt{enabled,kind,hasMedia,activeId,src?,posX,posY,zoom,blendStart,blendEnd,brightness,contrast,saturate,blur,overlay}, heroTitle/Accent/Subtitle, scales{…}, linksSort, links[…] (legacy brandLogo fields ignored)

- Search: tombol camera/lens (search by image) — Google Lens / Bing Visual / DDG Images; hide untuk Brave & YouTube

## Customize sections
General · Wallpaper · Clock · Date · Greeting · Headline · Weather · Search · Quicklinks  
(Updates dock selalu di bawah list accordion — bukan di dalam General)

## Cara kerja revisi
1. Edit di `D:\Tools from Cursor\DarkMosaic`
2. User **Reload** extension folder **sama**
3. Jangan commit/push/release kecuali diminta
4. Personal store ringkas: `darkmosaic-handoff.md` → lalu file ini

## Pointer
Inspirasi UI: victie.com hero mosaic. Sibling: DarkPortal (`D:\Tools from Cursor\DarkPortal`) — pola favicon/sort mirip, jangan merge.
