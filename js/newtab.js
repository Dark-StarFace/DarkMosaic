import {
  KEY,
  formatClock,
  formatDate,
  loadSettings,
  saveSettings,
  sortedLinks,
} from "./storage.js";
import { renderMosaic } from "./mosaic.js";
import { bindFavicon, faviconUrl, resolveLinkIcon } from "./favicons.js";
import {
  normalizeHref,
  siteDisplayName,
  suggestTileColor,
  titlesMatchAuto,
} from "./sites.js";
import {
  addMedia,
  deleteMedia,
  ensureMediaThumbnail,
  getMediaRecord,
  getMediaThumbUrl,
  listMedia,
  migrateLegacyLeftArt,
  libraryBytes,
  MEDIA_MAX_COUNT,
  MEDIA_LARGE_WARN_BYTES,
} from "./media.js";
import { exportBackupZip, importBackupZip } from "./backup.js";
import { fetchWeather, geocodeCity } from "./weather.js";
import {
  applyUpdateFromZip,
  checkForUpdates,
  isStoreInstall,
  isPackagedReleaseZip,
  localVersion,
  parseSha256Digest,
  shouldSilentCheck,
  tryGetGrantedInstallDir,
  RELEASES_PAGE,
} from "./updater.js";

const SEARCH_URLS = {
  google: (q) => `https://www.google.com/search?q=${q}`,
  duckduckgo: (q) => `https://duckduckgo.com/?q=${q}`,
  bing: (q) => `https://www.bing.com/search?q=${q}`,
  brave: (q) => `https://search.brave.com/search?q=${q}`,
  youtube: (q) => `https://www.youtube.com/results?search_query=${q}`,
};

/** Visual / search-by-image landing (DarkPortal-style). null = hide lens button. */
const SEARCH_LENS = {
  google: "https://lens.google.com/",
  duckduckgo: "https://duckduckgo.com/?q=&iax=images&ia=images",
  bing: "https://www.bing.com/visualsearch",
  brave: null,
  youtube: null,
};

const SEARCH_PLACEHOLDERS = {
  google: "Search Google",
  duckduckgo: "Search DuckDuckGo",
  bing: "Search Bing",
  brave: "Search Brave",
  youtube: "Search YouTube",
};

const els = {
  greeting: document.getElementById("greeting"),
  clock: document.getElementById("clock"),
  date: document.getElementById("date"),
  heroTitle: document.getElementById("heroTitle"),
  heroSubtitle: document.getElementById("heroSubtitle"),
  searchForm: document.getElementById("searchForm"),
  searchInput: document.getElementById("searchInput"),
  lensBtn: document.getElementById("lensBtn"),
  mosaic: document.getElementById("mosaic"),
  veil: document.getElementById("veil"),
  leftArt: document.getElementById("leftArt"),
  leftArtImg: document.getElementById("leftArtImg"),
  leftArtVideo: document.getElementById("leftArtVideo"),
  brand: document.getElementById("brand"),
  brandText: document.getElementById("brandText"),
  settings: document.getElementById("settings"),
  settingsBody: document.getElementById("settingsBody"),
  settingsBtn: document.getElementById("settingsBtn"),
  settingsBadge: document.getElementById("settingsBadge"),
  settingsClose: document.getElementById("settingsClose"),
  settingsBackdrop: document.getElementById("settingsBackdrop"),
  toast: document.getElementById("toast"),
  setTabTitle: document.getElementById("setTabTitle"),
  setAccent: document.getElementById("setAccent"),
  setVeil: document.getElementById("setVeil"),
  veilLabel: document.getElementById("veilLabel"),
  setMosaicClickable: document.getElementById("setMosaicClickable"),
  setAutoUpdate: document.getElementById("setAutoUpdate"),
  checkUpdateBtn: document.getElementById("checkUpdateBtn"),
  applyUpdateBtn: document.getElementById("applyUpdateBtn"),
  openUpdateBtn: document.getElementById("openUpdateBtn"),
  updateStatus: document.getElementById("updateStatus"),
  setLeftArtEnabled: document.getElementById("setLeftArtEnabled"),
  setLeftArtFile: document.getElementById("setLeftArtFile"),
  setLeftArtClear: document.getElementById("setLeftArtClear"),
  setLeftArtPreview: document.getElementById("setLeftArtPreview"),
  setLeftArtMeta: document.getElementById("setLeftArtMeta"),
  setLeftArtWarn: document.getElementById("setLeftArtWarn"),
  leftArtLibrary: document.getElementById("leftArtLibrary"),
  leftArtProgress: document.getElementById("leftArtProgress"),
  leftArtProgressBar: document.getElementById("leftArtProgressBar"),
  leftArtProgressLabel: document.getElementById("leftArtProgressLabel"),
  setLeftArtCycle: document.getElementById("setLeftArtCycle"),
  setLeftArtCycleEvery: document.getElementById("setLeftArtCycleEvery"),
  leftArtCycleEveryVal: document.getElementById("leftArtCycleEveryVal"),
  leftArtCycleEveryWrap: document.getElementById("leftArtCycleEveryWrap"),
  metaWallpaper: document.getElementById("metaWallpaper"),
  exportBackupBtn: document.getElementById("exportBackupBtn"),
  importBackupInput: document.getElementById("importBackupInput"),
  weather: document.getElementById("weather"),
  weatherIcon: document.getElementById("weatherIcon"),
  weatherTemp: document.getElementById("weatherTemp"),
  weatherPlace: document.getElementById("weatherPlace"),
  metaWeather: document.getElementById("metaWeather"),
  setShowWeather: document.getElementById("setShowWeather"),
  setWeatherQuery: document.getElementById("setWeatherQuery"),
  weatherSearchBtn: document.getElementById("weatherSearchBtn"),
  weatherPickWrap: document.getElementById("weatherPickWrap"),
  weatherPick: document.getElementById("weatherPick"),
  weatherStatus: document.getElementById("weatherStatus"),
  setWeatherUnit: document.getElementById("setWeatherUnit"),
  scaleWeather: document.getElementById("scaleWeather"),
  scaleWeatherVal: document.getElementById("scaleWeatherVal"),
  setLeftArtX: document.getElementById("setLeftArtX"),
  setLeftArtY: document.getElementById("setLeftArtY"),
  setLeftArtZoom: document.getElementById("setLeftArtZoom"),
  setLeftArtBlendStart: document.getElementById("setLeftArtBlendStart"),
  setLeftArtBlendEnd: document.getElementById("setLeftArtBlendEnd"),
  setLeftArtBright: document.getElementById("setLeftArtBright"),
  setLeftArtContrast: document.getElementById("setLeftArtContrast"),
  setLeftArtSaturate: document.getElementById("setLeftArtSaturate"),
  setLeftArtBlur: document.getElementById("setLeftArtBlur"),
  setLeftArtOverlay: document.getElementById("setLeftArtOverlay"),
  setLeftArtLookReset: document.getElementById("setLeftArtLookReset"),
  leftArtXVal: document.getElementById("leftArtXVal"),
  leftArtYVal: document.getElementById("leftArtYVal"),
  leftArtZoomVal: document.getElementById("leftArtZoomVal"),
  leftArtBlendStartVal: document.getElementById("leftArtBlendStartVal"),
  leftArtBlendEndVal: document.getElementById("leftArtBlendEndVal"),
  leftArtBrightVal: document.getElementById("leftArtBrightVal"),
  leftArtContrastVal: document.getElementById("leftArtContrastVal"),
  leftArtSaturateVal: document.getElementById("leftArtSaturateVal"),
  leftArtBlurVal: document.getElementById("leftArtBlurVal"),
  leftArtOverlayVal: document.getElementById("leftArtOverlayVal"),
  setShowClock: document.getElementById("setShowClock"),
  setClockFormat: document.getElementById("setClockFormat"),
  setShowSeconds: document.getElementById("setShowSeconds"),
  scaleClock: document.getElementById("scaleClock"),
  scaleClockVal: document.getElementById("scaleClockVal"),
  setShowDate: document.getElementById("setShowDate"),
  setDateFormat: document.getElementById("setDateFormat"),
  scaleDate: document.getElementById("scaleDate"),
  scaleDateVal: document.getElementById("scaleDateVal"),
  setShowGreeting: document.getElementById("setShowGreeting"),
  setGreetingName: document.getElementById("setGreetingName"),
  setGreetingMode: document.getElementById("setGreetingMode"),
  setCustomQuote: document.getElementById("setCustomQuote"),
  scaleGreeting: document.getElementById("scaleGreeting"),
  scaleGreetingVal: document.getElementById("scaleGreetingVal"),
  setShowHero: document.getElementById("setShowHero"),
  setHeroTitle: document.getElementById("setHeroTitle"),
  setHeroAccent: document.getElementById("setHeroAccent"),
  setHeroSubtitle: document.getElementById("setHeroSubtitle"),
  scaleHero: document.getElementById("scaleHero"),
  scaleHeroVal: document.getElementById("scaleHeroVal"),
  setShowSearch: document.getElementById("setShowSearch"),
  setSearchEngine: document.getElementById("setSearchEngine"),
  setSearchPlaceholder: document.getElementById("setSearchPlaceholder"),
  scaleSearch: document.getElementById("scaleSearch"),
  scaleSearchVal: document.getElementById("scaleSearchVal"),
  linkEditor: document.getElementById("linkEditor"),
  linkCount: document.getElementById("linkCount"),
  setLinksSort: document.getElementById("setLinksSort"),
  linksSortHint: document.getElementById("linksSortHint"),
  editIconScale: document.getElementById("editIconScale"),
  editIconScaleVal: document.getElementById("editIconScaleVal"),
  addLinkForm: document.getElementById("addLinkForm"),
  newLinkTitle: document.getElementById("newLinkTitle"),
  newLinkHref: document.getElementById("newLinkHref"),
  newLinkColor: document.getElementById("newLinkColor"),
  ctxMenu: document.getElementById("ctxMenu"),
  ctxEdit: document.getElementById("ctxEdit"),
  ctxOpen: document.getElementById("ctxOpen"),
  ctxRemove: document.getElementById("ctxRemove"),
  editLink: document.getElementById("editLink"),
  editLinkForm: document.getElementById("editLinkForm"),
  editTitle: document.getElementById("editTitle"),
  editHref: document.getElementById("editHref"),
  editColor: document.getElementById("editColor"),
  editIconCustom: document.getElementById("editIconCustom"),
  editIconFile: document.getElementById("editIconFile"),
  editCustomWrap: document.getElementById("editCustomWrap"),
  editCancel: document.getElementById("editCancel"),
  editPreviewTile: document.getElementById("editPreviewTile"),
  editPreviewLetter: document.getElementById("editPreviewLetter"),
  editPreviewImg: document.getElementById("editPreviewImg"),
  editPreviewLabel: document.getElementById("editPreviewLabel"),
};

const SORT_HINTS = {
  manual: "Drag a row, or use ↑ ↓ to reorder.",
  alpha: "Sorted A→Z by name.",
  frequent: "Most-opened tiles first. Opening a tile counts as a hit.",
};

const SORT_META = {
  manual: "manual",
  alpha: "A–Z",
  frequent: "frequent",
};

let settings = null;
let resizeTimer = 0;
let ctxLink = null;
let editLinkId = null;
let editTitleAuto = true;
let editColorAuto = true;
let suppressCtxCloseUntil = 0;
let leftArtObjectUrl = "";
let leftArtActiveId = "";
const leftArtThumbUrls = new Map();
let leftArtNotifyPending = true;
let lastLeftArtError = "";
let lastLeftArtErrorAt = 0;
let toastTimer = 0;
let pendingZipUrl = "";
let pendingPageUrl = "";
let pendingRemoteVersion = "";
let pendingZipDigest = "";
let updateBusy = false;
let autoInstallCancel = false;
let autoInstallCounting = false;

function greetingText() {
  if (settings.greetingMode === "custom" && settings.customQuote.trim()) {
    return settings.customQuote.trim();
  }
  const h = new Date().getHours();
  let hello = "Hello";
  if (h < 5) hello = "Good night";
  else if (h < 12) hello = "Good morning";
  else if (h < 18) hello = "Good afternoon";
  else hello = "Good evening";
  return settings.greetingName ? `${hello}, ${settings.greetingName}` : hello;
}

function highlightTitle(title, accent) {
  const full = String(title || "");
  const needle = String(accent || "").trim();
  if (!needle) return document.createTextNode(full);
  const idx = full.toLowerCase().indexOf(needle.toLowerCase());
  if (idx < 0) return document.createTextNode(full);
  const frag = document.createDocumentFragment();
  if (idx > 0) frag.append(document.createTextNode(full.slice(0, idx)));
  const em = document.createElement("em");
  em.textContent = full.slice(idx, idx + needle.length);
  frag.append(em);
  if (idx + needle.length < full.length) {
    frag.append(document.createTextNode(full.slice(idx + needle.length)));
  }
  return frag;
}

function tickClock() {
  if (!settings) return;
  const now = new Date();
  els.clock.textContent = formatClock(now, {
    clockFormat: settings.clockFormat,
    showSeconds: settings.showSeconds,
  });
  els.date.textContent = formatDate(now, settings.dateFormat);
  if (settings.showGreeting) {
    els.greeting.textContent = greetingText();
  }
}

function applyScales() {
  const root = document.documentElement;
  root.style.setProperty("--scale-clock", String(settings.scales.clock / 100));
  root.style.setProperty("--scale-date", String(settings.scales.date / 100));
  root.style.setProperty("--scale-greeting", String(settings.scales.greeting / 100));
  root.style.setProperty("--scale-hero", String(settings.scales.hero / 100));
  root.style.setProperty("--scale-search", String(settings.scales.search / 100));
  root.style.setProperty("--scale-weather", String((settings.scales.weather || 100) / 100));
}

function readEditIconScale() {
  return Math.max(60, Math.min(180, Number(els.editIconScale?.value) || 100));
}

/** Live-update mosaic tile icon size while Edit popup is open. */
function previewIconScaleOnMosaic(linkId, percent) {
  if (!linkId || !els.mosaic) return;
  const tile = els.mosaic.querySelector(`[data-link-id="${CSS.escape(linkId)}"]`);
  if (!tile) return;
  tile.style.setProperty("--tile-icon-scale", String(percent / 100));
}

function revokeLeftArtUrls() {
  if (leftArtObjectUrl) {
    URL.revokeObjectURL(leftArtObjectUrl);
    leftArtObjectUrl = "";
  }
  leftArtActiveId = "";
  for (const url of leftArtThumbUrls.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      /* ignore */
    }
  }
  leftArtThumbUrls.clear();
}

function stopLeftArtVideo() {
  const v = els.leftArtVideo;
  try {
    v.pause();
  } catch {
    /* ignore */
  }
  v.removeAttribute("src");
  v.load?.();
  v.hidden = true;
}

function clampBlendPair(start, end) {
  let a = Number(start);
  let b = Number(end);
  if (!Number.isFinite(a)) a = 42;
  if (!Number.isFinite(b)) b = 68;
  a = Math.min(85, Math.max(0, a));
  b = Math.min(96, Math.max(20, b));
  if (b < a + 8) b = Math.min(96, a + 8);
  return { start: a, end: b };
}

function activeLeftArtMedia() {
  if (!els.leftArtVideo.hidden && els.leftArtVideo.src) return els.leftArtVideo;
  if (!els.leftArtImg.hidden && els.leftArtImg.getAttribute("src")) return els.leftArtImg;
  return null;
}

function mediaNaturalSize(media) {
  if (!media) return { w: 0, h: 0 };
  if (media.tagName === "VIDEO") {
    return { w: media.videoWidth || 0, h: media.videoHeight || 0 };
  }
  return { w: media.naturalWidth || 0, h: media.naturalHeight || 0 };
}

/** Keep native aspect; zoom = contain-in-paper × zoom; X/Y slide on/off paper. */
function layoutLeftArtMedia(art = settings?.leftArt) {
  if (!art || !els.leftArt || els.leftArt.hidden) return;
  const media = activeLeftArtMedia();
  if (!media) return;

  const paper = els.leftArt.getBoundingClientRect();
  if (paper.width < 8 || paper.height < 8) return;

  const zoom = Math.max(0.5, (Number(art.zoom) || 100) / 100);
  const x = Number(art.posX ?? 50);
  const y = Number(art.posY ?? 50);
  const peek = Math.min(paper.width, paper.height) * 0.06;
  const { w: nw, h: nh } = mediaNaturalSize(media);

  if (nw > 0 && nh > 0) {
    const fit = Math.min(paper.width / nw, paper.height / nh);
    const scale = fit * zoom;
    media.style.width = `${Math.max(1, nw * scale)}px`;
    media.style.height = `${Math.max(1, nh * scale)}px`;
  } else {
    media.style.width = `${paper.width * zoom}px`;
    media.style.height = `${paper.height * zoom}px`;
  }

  const mw = media.offsetWidth || paper.width * zoom;
  const mh = media.offsetHeight || paper.height * zoom;
  const left = peek - mw + (paper.width + mw - 2 * peek) * (x / 100);
  const top = peek - mh + (paper.height + mh - 2 * peek) * (y / 100);
  media.style.left = `${left}px`;
  media.style.top = `${top}px`;
}

function setVideoWallpaperMode(active) {
  els.leftArt?.classList.toggle("left-art--video", active);
  document.body.classList.toggle("has-video-wallpaper", active);
}

function applyLeftArtLook(art = settings?.leftArt, { isVideo = false } = {}) {
  if (!art || !els.leftArt) return;
  const { start, end } = clampBlendPair(art.blendStart, art.blendEnd);
  els.leftArt.style.setProperty("--blend-start", `${start}%`);
  els.leftArt.style.setProperty("--blend-end", `${end}%`);
  const baseOverlay = (art.overlay ?? 28) / 100;
  const bright = (art.brightness ?? 100) / 100;
  // Video skips CSS filters — fold darkening into overlay instead
  const overlay = isVideo
    ? Math.min(0.85, baseOverlay + Math.max(0, 1 - bright) * 0.55)
    : baseOverlay;
  els.leftArt.style.setProperty("--left-art-overlay", String(overlay));
  els.leftArt.style.setProperty("--wp-brightness", String(isVideo ? 1 : bright));
  els.leftArt.style.setProperty("--wp-contrast", String(isVideo ? 1 : (art.contrast ?? 100) / 100));
  els.leftArt.style.setProperty("--wp-saturate", String(isVideo ? 1 : (art.saturate ?? 100) / 100));
  els.leftArt.style.setProperty("--wp-blur", isVideo ? "0px" : `${art.blur ?? 0}px`);
  layoutLeftArtMedia(art);
}

async function resolveActiveLeftArt() {
  const art = settings?.leftArt || {};
  let activeId = String(art.activeId || "");

  // Migrate legacy single-blob → library once, then pin activeId
  try {
    const migratedId = await migrateLegacyLeftArt();
    if (migratedId && !activeId) {
      activeId = migratedId;
      settings = await saveSettings({
        leftArt: {
          ...art,
          activeId,
          hasMedia: true,
          enabled: art.enabled !== false,
        },
      });
    }
  } catch {
    /* ignore */
  }

  if (!activeId) {
    const items = await listMedia();
    if (items.length) {
      activeId = items[items.length - 1].id;
      settings = await saveSettings({
        leftArt: { ...settings.leftArt, activeId, hasMedia: true },
      });
    }
  }

  if (!activeId) return null;
  return getMediaRecord(activeId);
}

async function applyLeftArt({ notify = false } = {}) {
  let mediaUrl = "";
  let kind = "image";
  let recordId = "";
  const wantId = String(settings?.leftArt?.activeId || "");

  try {
    const stored = await resolveActiveLeftArt();
    if (stored?.blob instanceof Blob && stored.blob.size > 0) {
      recordId = stored.id || "";
      if (!leftArtObjectUrl || leftArtActiveId !== recordId) {
        if (leftArtObjectUrl) URL.revokeObjectURL(leftArtObjectUrl);
        leftArtObjectUrl = URL.createObjectURL(stored.blob);
        leftArtActiveId = recordId;
      }
      mediaUrl = leftArtObjectUrl;
      kind =
        stored.kind === "video" || String(stored.type || "").startsWith("video/")
          ? "video"
          : "image";
    }
  } catch (err) {
    console.error("[DarkMosaic] read wallpaper", err);
    hideLeftArtMedia();
    if (notify) toastLeftArtError("Could not read saved wallpaper");
    return false;
  }

  // Re-read after resolve/migrate may have patched settings
  const art = settings?.leftArt || {};
  if (!mediaUrl && art.src) {
    mediaUrl = art.src;
    kind = "image";
  }

  if (!mediaUrl && (wantId || art.activeId) && art.enabled === true) {
    hideLeftArtMedia();
    if (notify) toastLeftArtError("Saved wallpaper is missing from storage");
    return false;
  }

  const on = art.enabled === true && Boolean(mediaUrl);
  const videoOn = on && kind === "video";
  setVideoWallpaperMode(videoOn);
  els.leftArt.hidden = !on;
  els.leftArt.setAttribute("aria-hidden", on ? "false" : "true");
  applyLeftArtLook(art, { isVideo: videoOn });

  if (!on) {
    els.leftArtImg.hidden = true;
    els.leftArtImg.removeAttribute("src");
    stopLeftArtVideo();
    return true;
  }

  let decoded = false;
  if (kind === "video") {
    els.leftArtImg.hidden = true;
    els.leftArtImg.removeAttribute("src");
    els.leftArtVideo.hidden = false;
    els.leftArtVideo.muted = true;
    els.leftArtVideo.defaultMuted = true;
    els.leftArtVideo.loop = true;
    els.leftArtVideo.playsInline = true;
    els.leftArtVideo.setAttribute("playsinline", "");
    els.leftArtVideo.onloadedmetadata = () => layoutLeftArtMedia(settings.leftArt);
    const srcChanged = els.leftArtVideo.getAttribute("src") !== mediaUrl;
    if (srcChanged) els.leftArtVideo.src = mediaUrl;
    decoded = await waitForLeftArtVideo(!srcChanged);
    if (decoded && !document.hidden) {
      const play = els.leftArtVideo.play();
      if (play?.catch) play.catch(() => {});
    }
    if (decoded) layoutLeftArtMedia(art);
  } else {
    stopLeftArtVideo();
    els.leftArtImg.hidden = false;
    const srcChanged = els.leftArtImg.getAttribute("src") !== mediaUrl;
    if (srcChanged) els.leftArtImg.src = mediaUrl;
    decoded = await waitForLeftArtImage(!srcChanged);
    if (decoded) layoutLeftArtMedia(art);
  }

  if (!decoded) {
    hideLeftArtMedia();
    if (notify) toastLeftArtError("This device could not play that wallpaper");
    return false;
  }
  return true;
}

async function fallbackLeftArtIfNeeded() {
  if (!settings?.leftArt?.enabled) return;
  const applied = await applyLeftArt({ notify: false });
  if (applied) return;
  let items = [];
  try {
    items = await listMedia();
  } catch {
    toastLeftArtError("Could not read saved wallpaper");
    return;
  }
  const current = String(settings.leftArt.activeId || "");
  for (const item of items) {
    if (item.id === current) continue;
    const record = await getMediaRecord(item.id).catch(() => null);
    if (!(record?.blob instanceof Blob)) continue;
    const kind =
      record.kind === "video" || String(record.type || "").startsWith("video/") ? "video" : "image";
    if (!(await probeLeftArtDecode(record.blob, kind))) continue;
    settings = await saveSettings({
      leftArt: {
        ...settings.leftArt,
        activeId: item.id,
        kind,
        hasMedia: true,
        enabled: true,
        src: "",
      },
    });
    if (leftArtObjectUrl) URL.revokeObjectURL(leftArtObjectUrl);
    leftArtObjectUrl = "";
    leftArtActiveId = "";
    const ok = await applyLeftArt({ notify: false });
    if (ok) {
      toastLeftArtError("Active wallpaper failed — switched to another library item");
      return;
    }
  }
  toastLeftArtError("This device could not play that wallpaper");
}

async function maybeCycleWallpaper() {
  const art = settings?.leftArt || {};
  if (!art.enabled || art.cycleMode === "off") return;
  let items = [];
  try {
    items = await listMedia();
  } catch {
    return;
  }
  if (items.length < 2) return;
  const now = Date.now();
  if (art.cycleMode === "interval") {
    const wait = Math.max(1, Number(art.cycleEveryMin) || 15) * 60 * 1000;
    if (art.lastCycleAt && now - art.lastCycleAt < wait) return;
  }
  const idx = Math.max(
    0,
    items.findIndex((m) => m.id === art.activeId)
  );
  const next = items[(idx + 1) % items.length];
  if (!next || next.id === art.activeId) return;
  settings = await saveSettings({
    leftArt: {
      ...art,
      activeId: next.id,
      kind: next.kind === "video" ? "video" : "image",
      hasMedia: true,
      lastCycleAt: now,
    },
  });
  if (leftArtObjectUrl) URL.revokeObjectURL(leftArtObjectUrl);
  leftArtObjectUrl = "";
  leftArtActiveId = "";
}

function applyTheme() {
  document.documentElement.style.setProperty("--accent", settings.accentColor);
  els.veil.style.setProperty("--veil", String(settings.veilStrength / 100));
  document.title = settings.tabTitle || "New Tab";
  applyScales();
  void applyLeftArt({ notify: leftArtNotifyPending });
  leftArtNotifyPending = false;
  void refreshWeather();
}

function applyHero() {
  els.heroTitle.replaceChildren(highlightTitle(settings.heroTitle, settings.heroAccent));
  els.heroSubtitle.textContent = settings.heroSubtitle || "";
  els.heroSubtitle.hidden = !settings.heroSubtitle;
}

function applyVisibility() {
  els.greeting.hidden = !settings.showGreeting;
  els.clock.hidden = !settings.showClock;
  els.date.hidden = !settings.showDate;
  els.heroTitle.hidden = !settings.showHero;
  els.heroSubtitle.hidden = !settings.showHero || !settings.heroSubtitle;
  els.searchForm.hidden = !settings.showSearch;
  if (els.weather) els.weather.hidden = settings.showWeather !== true;
}

let weatherCache = { key: "", at: 0, data: null };
let weatherHits = [];

async function refreshWeather() {
  if (!els.weather) return;
  if (settings.showWeather !== true) {
    els.weather.hidden = true;
    return;
  }
  els.weather.hidden = false;
  if (settings.weatherLat == null || settings.weatherLon == null) {
    els.weatherIcon.textContent = "📍";
    els.weatherTemp.textContent = "Set city";
    els.weatherPlace.textContent = "";
    return;
  }
  const key = `${settings.weatherLat},${settings.weatherLon},${settings.weatherUnit}`;
  try {
    let data = weatherCache.data;
    if (weatherCache.key !== key || Date.now() - weatherCache.at > 30 * 60 * 1000) {
      data = await fetchWeather({
        lat: settings.weatherLat,
        lon: settings.weatherLon,
        unit: settings.weatherUnit,
      });
      weatherCache = { key, at: Date.now(), data };
    }
    if (settings.showWeather !== true) {
      els.weather.hidden = true;
      return;
    }
    els.weather.hidden = false;
    els.weatherIcon.textContent = data.icon;
    els.weatherTemp.textContent = `${Math.round(data.temp)}${data.unitLabel}`;
    els.weatherPlace.textContent = settings.weatherName || "";
  } catch {
    if (settings.showWeather !== true) {
      els.weather.hidden = true;
      return;
    }
    els.weatherIcon.textContent = "🌡️";
    els.weatherTemp.textContent = "—";
    els.weatherPlace.textContent = settings.weatherName || "Unavailable";
  }
}

function applySearch() {
  const custom = settings.searchPlaceholder.trim();
  els.searchInput.placeholder =
    custom || SEARCH_PLACEHOLDERS[settings.searchEngine] || "Search the web";
  const lensUrl = SEARCH_LENS[settings.searchEngine] || null;
  if (els.lensBtn) {
    els.lensBtn.hidden = !lensUrl;
    els.lensBtn.title = "Search by image";
    els.lensBtn.setAttribute("aria-label", "Search by image");
  }
}

function showToast(text) {
  if (!els.toast) return;
  els.toast.hidden = false;
  els.toast.textContent = text;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    els.toast.hidden = true;
  }, 4200);
}

function toastLeftArtError(text) {
  const msg = String(text || "").trim();
  if (!msg) return;
  const now = Date.now();
  if (msg === lastLeftArtError && now - lastLeftArtErrorAt < 4000) return;
  lastLeftArtError = msg;
  lastLeftArtErrorAt = now;
  showToast(msg);
}

const LEFT_ART_DECODE_MS = 15000;

function probeLeftArtDecode(blob, kind) {
  if (!(blob instanceof Blob) || blob.size <= 0) return Promise.resolve(false);
  const url = URL.createObjectURL(blob);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* ignore */
      }
      resolve(Boolean(ok));
    };
    const timer = window.setTimeout(() => finish(false), LEFT_ART_DECODE_MS);
    if (kind === "video") {
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      video.addEventListener("loadeddata", () => finish(video.videoWidth > 0), { once: true });
      video.addEventListener("error", () => finish(false), { once: true });
      video.src = url;
    } else {
      const img = new Image();
      img.onload = () => finish(img.naturalWidth > 0);
      img.onerror = () => finish(false);
      img.src = url;
    }
  });
}

function hideLeftArtMedia() {
  if (!els.leftArt) return;
  els.leftArt.hidden = true;
  els.leftArt.setAttribute("aria-hidden", "true");
  setVideoWallpaperMode(false);
  els.leftArtImg.hidden = true;
  els.leftArtImg.removeAttribute("src");
  stopLeftArtVideo();
}

function waitForLeftArtImage(allowReady = true) {
  const img = els.leftArtImg;
  if (allowReady && img.complete && img.naturalWidth > 0) return Promise.resolve(true);
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(false), LEFT_ART_DECODE_MS);
    img.onload = () => {
      window.clearTimeout(timer);
      layoutLeftArtMedia(settings?.leftArt);
      resolve(img.naturalWidth > 0);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
  });
}

function waitForLeftArtVideo(allowReady = true) {
  const video = els.leftArtVideo;
  if (allowReady && video.readyState >= 2 && video.videoWidth > 0) return Promise.resolve(true);
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(false), LEFT_ART_DECODE_MS);
    const ok = () => {
      window.clearTimeout(timer);
      video.removeEventListener("error", fail);
      layoutLeftArtMedia(settings?.leftArt);
      resolve(video.videoWidth > 0);
    };
    const fail = () => {
      window.clearTimeout(timer);
      video.removeEventListener("loadeddata", ok);
      resolve(false);
    };
    video.addEventListener("loadeddata", ok, { once: true });
    video.addEventListener("error", fail, { once: true });
  });
}

function setUpdateStatus(text) {
  if (els.updateStatus) els.updateStatus.textContent = text;
}

function applyUpdateBadge() {
  if (!els.settingsBadge) return;
  const show = Boolean(settings?.updateAvailable);
  els.settingsBadge.hidden = !show;
  els.settingsBadge.setAttribute("aria-hidden", show ? "false" : "true");
  if (els.settingsBtn) {
    els.settingsBtn.title = show
      ? `Customize · Update v${settings.updateAvailableVersion || ""} available`
      : "Customize homepage";
  }
}

function showUpdateActions({ zipUrl = "", htmlUrl = "", remote = "", zipDigest = "" } = {}) {
  pendingZipUrl = isPackagedReleaseZip(zipUrl) ? zipUrl : "";
  pendingPageUrl = htmlUrl || zipUrl || "";
  pendingRemoteVersion = remote || "";
  pendingZipDigest = zipDigest || "";
  if (els.applyUpdateBtn) els.applyUpdateBtn.hidden = !pendingZipUrl;
  if (els.openUpdateBtn) els.openUpdateBtn.hidden = !pendingPageUrl;
}

function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function countdownAutoInstall(remoteLabel) {
  autoInstallCancel = false;
  autoInstallCounting = true;
  try {
    for (let sec = 5; sec >= 1; sec -= 1) {
      if (autoInstallCancel) {
        throw Object.assign(new Error("Auto-install cancelled"), { name: "AbortError" });
      }
      const msg = `Auto-install v${remoteLabel} in ${sec}s — press Esc to cancel`;
      setUpdateStatus(msg);
      showToast(msg);
      await sleepMs(1000);
    }
    if (autoInstallCancel) {
      throw Object.assign(new Error("Auto-install cancelled"), { name: "AbortError" });
    }
  } finally {
    autoInstallCounting = false;
  }
}

async function runUpdateCheck({ silent = false, allowAutoInstall = false } = {}) {
  if (!silent) {
    setUpdateStatus("Checking GitHub…");
    showToast("Checking for updates…");
  }
  try {
    const result = await checkForUpdates();
    settings = await saveSettings({ lastUpdateCheckAt: Date.now() });
    const label =
      `Current v${result.local} · Latest v${result.remote}` +
      (result.source === "branch" ? " (main)" : "");
    setUpdateStatus(label);

    if (result.newer) {
      settings = await saveSettings({
        updateAvailable: true,
        updateAvailableVersion: String(result.remote || ""),
      });
      applyUpdateBadge();
      showUpdateActions({
        zipUrl: result.zipUrl,
        htmlUrl: result.htmlUrl,
        remote: result.remote,
        zipDigest: result.zipDigest || "",
      });
      if (!pendingZipUrl) {
        setUpdateStatus(`${label} · packaged ZIP missing — use Download ZIP`);
        if (!silent) showToast(`Update available: v${result.remote}`);
        return result;
      }

      const mode = settings.autoUpdate || "check";
      const canAuto =
        allowAutoInstall &&
        mode === "install" &&
        pendingZipUrl &&
        result.source === "release" &&
        Boolean(parseSha256Digest(result.zipDigest || ""));

      if (canAuto) {
        const granted = await tryGetGrantedInstallDir();
        if (granted) {
          try {
            await countdownAutoInstall(result.remote);
            setUpdateStatus(`${label} · Auto-installing…`);
            await runApplyUpdate({ allowPick: false, fromAuto: true, requireDigest: true });
          } catch (error) {
            if (error?.name === "AbortError") {
              setUpdateStatus(`${label} · Auto-install cancelled`);
              showToast("Auto-install cancelled");
            } else {
              throw error;
            }
          }
          return result;
        }
        setUpdateStatus(`${label} · Auto-install needs Update now once (folder permission)`);
        showToast(`Update v${result.remote} ready — click Update now once`);
        return result;
      }

      if (allowAutoInstall && mode === "install" && !parseSha256Digest(result.zipDigest || "")) {
        setUpdateStatus(`${label} · No SHA-256 on release — use Update now`);
      }
      showToast(`🔄 Update available: v${result.remote}`);
      return result;
    }

    settings = await saveSettings({
      updateAvailable: false,
      updateAvailableVersion: "",
    });
    applyUpdateBadge();
    showUpdateActions({});
    if (!silent) showToast(`✅ Up to date (v${result.local})`);
    return result;
  } catch (error) {
    const msg = error?.message || "Update check failed";
    setUpdateStatus(`Current v${localVersion()} · ${msg}`);
    showUpdateActions({});
    if (!silent) showToast(msg);
    return null;
  }
}

async function runApplyUpdate({ allowPick = true, fromAuto = false, requireDigest = false } = {}) {
  if (isStoreInstall()) {
    setUpdateStatus(`Current v${localVersion()} · Updates via Chrome Web Store`);
    return;
  }
  if (updateBusy) {
    if (!fromAuto) showToast("Update already running…");
    return;
  }
  if (!pendingZipUrl) {
    setUpdateStatus(`Current v${localVersion()} · No packaged ZIP — use Download ZIP`);
    showToast("No packaged ZIP for Update now");
    return;
  }
  updateBusy = true;
  if (els.applyUpdateBtn) els.applyUpdateBtn.disabled = true;
  try {
    await applyUpdateFromZip(pendingZipUrl, {
      expectedVersion: pendingRemoteVersion,
      expectedDigest: pendingZipDigest,
      requireDigest: requireDigest || fromAuto,
      allowPick,
      onStatus: (text) => {
        setUpdateStatus(text);
        showToast(text);
      },
    });
  } catch (error) {
    const msg = error?.message || "Update failed";
    if (error?.name === "AbortError") {
      setUpdateStatus(`Current v${localVersion()} · Folder pick cancelled`);
      showToast(fromAuto ? "Auto-install cancelled" : "Update cancelled — pick the Load unpacked folder");
    } else {
      setUpdateStatus(`Current v${localVersion()} · ${msg}`);
      showToast(msg);
    }
  } finally {
    updateBusy = false;
    if (els.applyUpdateBtn) els.applyUpdateBtn.disabled = false;
  }
}

async function maybeSilentUpdateCheck() {
  const mode = settings?.autoUpdate || "check";
  const appliedAt = Number(settings?.lastUpdateApplyAt) || 0;
  if (appliedAt && Date.now() - appliedAt < 10 * 60 * 1000) return;
  if (!shouldSilentCheck(settings?.lastUpdateCheckAt, mode)) return;
  await runUpdateCheck({ silent: true, allowAutoInstall: mode === "install" });
}

async function noteUpdateApplyResult() {
  const target = String(settings?.lastUpdateApplyTarget || "").replace(/^v/i, "");
  if (!target) return;
  const local = localVersion();
  const appliedAt = Number(settings?.lastUpdateApplyAt) || 0;
  const recent = appliedAt && Date.now() - appliedAt < 5 * 60 * 1000;
  if (local === target) {
    showToast(`✅ Updated to v${local}`);
    setUpdateStatus(`Current v${local} · update OK`);
    settings = await saveSettings({
      lastUpdateApplyTarget: "",
      lastUpdateApplyAt: 0,
      updateAvailable: false,
      updateAvailableVersion: "",
    });
    applyUpdateBadge();
    return;
  }
  if (recent) {
    showToast(`Wrote v${target} but running v${local} — Reload on chrome://extensions`);
    setUpdateStatus(`Current v${local} · wanted v${target} — reload extension`);
  }
}

async function bumpLinkClick(link) {
  if (!settings || !link?.id) return;
  const next = settings.links.map((item) =>
    item.id === link.id ? { ...item, clickCount: (item.clickCount || 0) + 1 } : item
  );
  settings = await saveSettings({ links: next });
  if (!els.settings.hidden) renderLinkEditor();
  if (settings.linksSort === "frequent") paintMosaic();
}

function hideCtxMenu() {
  els.ctxMenu.hidden = true;
  ctxLink = null;
}

function showCtxMenu(link, event) {
  if (!link || !els.ctxMenu) return;
  ctxLink = link;
  // Chrome often synthesizes a follow-up click after contextmenu — ignore it briefly
  suppressCtxCloseUntil = Date.now() + 450;

  els.ctxMenu.hidden = false;
  const pad = 8;
  const w = els.ctxMenu.offsetWidth || 180;
  const h = els.ctxMenu.offsetHeight || 120;
  let x = event.clientX;
  let y = event.clientY;
  if (x + w > window.innerWidth - pad) x = window.innerWidth - w - pad;
  if (y + h > window.innerHeight - pad) y = window.innerHeight - h - pad;
  els.ctxMenu.style.left = `${Math.max(pad, x)}px`;
  els.ctxMenu.style.top = `${Math.max(pad, y)}px`;
}

function editIconMode() {
  const picked = els.editLinkForm.querySelector('input[name="editIconMode"]:checked');
  return picked?.value || "auto";
}

function refreshEditPreview() {
  const title = els.editTitle.value.trim() || "Title";
  const href = normalizeHref(els.editHref.value) || els.editHref.value.trim();
  const color = els.editColor.value || "#2a2a2e";
  const mode = editIconMode();
  const custom = els.editIconCustom.value.trim();
  const iconScale = readEditIconScale();
  els.editPreviewLabel.textContent = title;
  els.editPreviewLetter.textContent = title.charAt(0).toUpperCase() || "?";
  els.editPreviewTile.style.setProperty("--tile-bg", color);
  els.editPreviewTile.style.setProperty("--tile-icon-scale", String(iconScale / 100));
  if (els.editIconScaleVal) els.editIconScaleVal.textContent = `${iconScale}%`;
  els.editCustomWrap.hidden = mode !== "custom";

  const draft = { href, title, iconMode: mode, iconCustom: custom };
  bindFavicon(els.editPreviewImg, els.editPreviewLetter, draft);
  if (editLinkId) previewIconScaleOnMosaic(editLinkId, iconScale);
}

function openEditLink(link) {
  if (!link) return;
  hideCtxMenu();
  editLinkId = link.id;
  editTitleAuto = link.titleAuto !== false;
  editColorAuto = link.colorAuto === true;
  els.editTitle.value = link.title || "";
  els.editHref.value = link.href || "";
  els.editColor.value = link.color || "#2a2a2e";
  els.editIconCustom.value = link.iconCustom || "";
  els.editIconFile.value = "";
  const scale = Math.max(60, Math.min(180, Number(link.iconScale) || 100));
  if (els.editIconScale) els.editIconScale.value = String(scale);
  if (els.editIconScaleVal) els.editIconScaleVal.textContent = `${scale}%`;
  const mode = link.iconMode || "auto";
  const radio = els.editLinkForm.querySelector(`input[name="editIconMode"][value="${mode}"]`);
  if (radio) radio.checked = true;
  els.editLink.hidden = false;
  refreshEditPreview();
  els.editTitle.focus();
}

function closeEditLink() {
  els.editLink.hidden = true;
  editLinkId = null;
}

async function resizeImageFile(file, size = 128) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  const scale = Math.min(size / bitmap.width, size / bitmap.height);
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const x = Math.round((size - w) / 2);
  const y = Math.round((size - h) / 2);
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(bitmap, x, y, w, h);
  bitmap.close?.();
  return canvas.toDataURL("image/png");
}

function syncLeftArtFormLabels() {
  els.leftArtXVal.textContent = `${els.setLeftArtX.value}%`;
  els.leftArtYVal.textContent = `${els.setLeftArtY.value}%`;
  els.leftArtZoomVal.textContent = `${els.setLeftArtZoom.value}%`;
  els.leftArtBlendStartVal.textContent = `${els.setLeftArtBlendStart.value}%`;
  els.leftArtBlendEndVal.textContent = `${els.setLeftArtBlendEnd.value}%`;
  els.leftArtBrightVal.textContent = `${els.setLeftArtBright.value}%`;
  els.leftArtContrastVal.textContent = `${els.setLeftArtContrast.value}%`;
  els.leftArtSaturateVal.textContent = `${els.setLeftArtSaturate.value}%`;
  els.leftArtBlurVal.textContent = `${els.setLeftArtBlur.value}px`;
  els.leftArtOverlayVal.textContent = `${els.setLeftArtOverlay.value}%`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatBytes(n) {
  const bytes = Number(n) || 0;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

function revokeLeftArtThumb(id) {
  const url = leftArtThumbUrls.get(id);
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    /* ignore */
  }
  leftArtThumbUrls.delete(id);
}

let leftArtLibraryGen = 0;

async function syncLeftArtFormPreview() {
  const art = settings?.leftArt || {};
  const activeId = String(art.activeId || "");
  const gen = ++leftArtLibraryGen;
  let items = [];
  try {
    items = await listMedia();
  } catch {
    items = [];
  }
  if (gen !== leftArtLibraryGen) return;

  const keep = new Set(items.map((m) => m.id));
  for (const id of [...leftArtThumbUrls.keys()]) {
    if (!keep.has(id)) revokeLeftArtThumb(id);
  }

  if (els.leftArtLibrary) {
    els.leftArtLibrary.replaceChildren();
    for (const item of items) {
      if (!item.hasThumb && !leftArtThumbUrls.has(item.id)) {
        void ensureMediaThumbnail(item.id)
          .then((thumb) => {
            if (!thumb || gen !== leftArtLibraryGen) return;
            void syncLeftArtFormPreview();
          })
          .catch(() => {});
      }

      const card = document.createElement("div");
      card.className = `left-art-card${item.id === activeId ? " is-active" : ""}`;
      card.dataset.mediaId = item.id;

      const thumbBtn = document.createElement("button");
      thumbBtn.type = "button";
      thumbBtn.className = "left-art-thumb";
      thumbBtn.title = "Use this wallpaper";

      let thumb = leftArtThumbUrls.get(item.id) || "";
      if (!thumb) {
        try {
          thumb = await getMediaThumbUrl(item.id);
          if (gen !== leftArtLibraryGen) return;
          if (thumb) leftArtThumbUrls.set(item.id, thumb);
        } catch {
          thumb = "";
        }
      }
      if (thumb) {
        const img = document.createElement("img");
        img.alt = "";
        img.decoding = "async";
        img.src = thumb;
        thumbBtn.append(img);
      } else {
        const fallback = document.createElement("span");
        fallback.className = "left-art-thumb-fallback";
        fallback.textContent = item.kind === "video" ? "Video" : "Image";
        thumbBtn.append(fallback);
      }
      const play = document.createElement("span");
      play.className = "left-art-thumb-play";
      play.textContent = item.kind === "video" ? "▶" : "▣";
      thumbBtn.append(play);
      thumbBtn.addEventListener("click", () => {
        void selectLeftArtMedia(item.id);
      });

      const meta = document.createElement("div");
      meta.className = "left-art-card-meta";
      const name = item.name || "Wallpaper";
      meta.innerHTML = `<strong title="${escapeHtml(name)}">${escapeHtml(name)}</strong><span>${
        item.kind === "video" ? "Video" : "Image"
      } · ${formatBytes(item.size)}${item.id === activeId ? " · Active" : ""}</span>`;

      const actions = document.createElement("div");
      actions.className = "left-art-card-actions";

      const useBtn = document.createElement("button");
      useBtn.type = "button";
      useBtn.className = "mini-btn";
      useBtn.textContent = item.id === activeId ? "Active" : "Use";
      useBtn.disabled = item.id === activeId;
      useBtn.addEventListener("click", () => {
        void selectLeftArtMedia(item.id);
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "mini-btn danger";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => {
        if (!window.confirm(`Delete “${item.name || "this wallpaper"}”?`)) return;
        void removeLeftArtMedia(item.id);
      });

      actions.append(useBtn, delBtn);
      const right = document.createElement("div");
      right.className = "left-art-card-right";
      right.append(meta, actions);
      card.append(thumbBtn, right);
      els.leftArtLibrary.append(card);
    }
  }

  const active = items.find((m) => m.id === activeId) || null;
  if (els.setLeftArtMeta) {
    els.setLeftArtMeta.hidden = false;
    if (!items.length) {
      els.setLeftArtMeta.textContent = "No media yet — upload to build a library.";
    } else {
      const label = active?.name ? ` · ${active.name}` : "";
      els.setLeftArtMeta.textContent = `${items.length}/${MEDIA_MAX_COUNT} saved · ${formatBytes(libraryBytes(items))}${label}`;
    }
  }
  if (els.setLeftArtClear) {
    els.setLeftArtClear.hidden = !items.length;
    els.setLeftArtClear.textContent = "Clear library";
  }
  if (els.setLeftArtPreview) {
    els.setLeftArtPreview.hidden = true;
    els.setLeftArtPreview.removeAttribute("src");
  }
  if (els.metaWallpaper) {
    els.metaWallpaper.textContent = items.length ? `${items.length} media` : "Empty";
  }
  if (els.setLeftArtWarn) {
    els.setLeftArtWarn.hidden = !items.some((m) => (Number(m.size) || 0) > MEDIA_LARGE_WARN_BYTES);
  }
}

async function selectLeftArtMedia(id) {
  if (!id || !settings) return;
  let record = null;
  try {
    record = await getMediaRecord(id);
  } catch (err) {
    console.error("[DarkMosaic] read wallpaper", err);
    toastLeftArtError("Could not read saved wallpaper");
    return;
  }
  if (!(record?.blob instanceof Blob) || record.blob.size <= 0) {
    toastLeftArtError("Saved wallpaper is missing from storage");
    return;
  }
  const kind =
    record.kind === "video" || String(record.type || "").startsWith("video/") ? "video" : "image";
  const playable = await probeLeftArtDecode(record.blob, kind);
  if (!playable) {
    toastLeftArtError("This device could not play that wallpaper");
    return;
  }
  const prevLeftArt = { ...settings.leftArt };
  if (leftArtActiveId !== id) {
    if (leftArtObjectUrl) URL.revokeObjectURL(leftArtObjectUrl);
    leftArtObjectUrl = "";
    leftArtActiveId = "";
  }
  settings = await saveSettings({
    leftArt: {
      ...settings.leftArt,
      activeId: id,
      kind,
      hasMedia: true,
      enabled: true,
      src: "",
    },
  });
  if (els.setLeftArtEnabled) els.setLeftArtEnabled.checked = true;
  await syncLeftArtFormPreview();
  const applied = await applyLeftArt({ notify: true });
  if (!applied) {
    settings = await saveSettings({ leftArt: prevLeftArt });
    if (els.setLeftArtEnabled) els.setLeftArtEnabled.checked = settings.leftArt.enabled === true;
    await syncLeftArtFormPreview();
    await applyLeftArt({ notify: false });
    return;
  }
  showToast("Wallpaper applied");
}

async function removeLeftArtMedia(id) {
  if (!id || !settings) return;
  try {
    await deleteMedia(id);
  } catch {
    /* ignore */
  }
  revokeLeftArtThumb(id);
  if (leftArtActiveId === id) {
    if (leftArtObjectUrl) URL.revokeObjectURL(leftArtObjectUrl);
    leftArtObjectUrl = "";
    leftArtActiveId = "";
  }

  const remaining = await listMedia();
  const wasActive = String(settings.leftArt?.activeId || "") === id;
  let nextId = String(settings.leftArt?.activeId || "");
  if (wasActive || !remaining.some((m) => m.id === nextId)) {
    nextId = remaining.length ? remaining[remaining.length - 1].id : "";
  }
  const nextRecord = nextId ? await getMediaRecord(nextId) : null;
  settings = await saveSettings({
    leftArt: {
      ...settings.leftArt,
      activeId: nextId,
      kind: nextRecord?.kind === "video" ? "video" : "image",
      hasMedia: Boolean(nextId),
      enabled: Boolean(nextId) ? settings.leftArt.enabled !== false : false,
      src: "",
    },
  });
    if (els.setLeftArtEnabled) els.setLeftArtEnabled.checked = settings.leftArt.enabled === true;
  await syncLeftArtFormPreview();
  await applyLeftArt({ notify: true });
  showToast("Removed");
}

async function clearLeftArtLibrary() {
  if (!settings) return;
  const items = await listMedia();
  if (!items.length) return;
  await Promise.all(items.map((m) => deleteMedia(m.id).catch(() => {})));
  for (const id of [...leftArtThumbUrls.keys()]) revokeLeftArtThumb(id);
  if (leftArtObjectUrl) URL.revokeObjectURL(leftArtObjectUrl);
  leftArtObjectUrl = "";
  leftArtActiveId = "";
  settings = await saveSettings({
    leftArt: {
      ...settings.leftArt,
      activeId: "",
      hasMedia: false,
      enabled: false,
      src: "",
    },
  });
  if (els.setLeftArtEnabled) els.setLeftArtEnabled.checked = false;
  await syncLeftArtFormPreview();
  await applyLeftArt({ notify: false });
  showToast("Library cleared");
}

function paintMosaic() {
  const links = sortedLinks(settings.links, settings.linksSort);
  renderMosaic(els.mosaic, links, {
    clickable: settings.mosaicClickable,
    onOpen: (item) => {
      void bumpLinkClick(item);
    },
    onContext: (item, event) => {
      showCtxMenu(item, event);
    },
  });

  // Backup: capture on mosaic root (survives odd <a> link menus)
  els.mosaic.oncontextmenu = (e) => {
    const tile = e.target.closest?.(".tile:not(.is-ghost)");
    if (!tile?.dataset.linkId) return;
    e.preventDefault();
    e.stopPropagation();
    const link =
      settings.links.find((l) => l.id === tile.dataset.linkId) ||
      links.find((l) => l.id === tile.dataset.linkId);
    if (link) showCtxMenu(link, e);
  };
}

function paint() {
  applyTheme();
  applyVisibility();
  applySearch();
  applyHero();
  tickClock();
  paintMosaic();
  updateLinksMeta();
  applyUpdateBadge();
}

function updateLinksMeta() {
  const sort = SORT_META[settings.linksSort] || "manual";
  els.linkCount.textContent = `${settings.links.length} · ${sort}`;
}

function setScaleLabels() {
  els.scaleClockVal.textContent = `${settings.scales.clock}%`;
  els.scaleDateVal.textContent = `${settings.scales.date}%`;
  els.scaleGreetingVal.textContent = `${settings.scales.greeting}%`;
  els.scaleHeroVal.textContent = `${settings.scales.hero}%`;
  els.scaleSearchVal.textContent = `${settings.scales.search}%`;
  els.scaleClock.value = String(settings.scales.clock);
  els.scaleDate.value = String(settings.scales.date);
  els.scaleGreeting.value = String(settings.scales.greeting);
  els.scaleHero.value = String(settings.scales.hero);
  els.scaleSearch.value = String(settings.scales.search);
  if (els.scaleWeather) els.scaleWeather.value = String(settings.scales.weather || 100);
  if (els.scaleWeatherVal) els.scaleWeatherVal.textContent = `${settings.scales.weather || 100}%`;
}

function fillSettingsForm() {
  els.setTabTitle.value = settings.tabTitle;
  els.setAccent.value = settings.accentColor;
  els.setVeil.value = String(settings.veilStrength);
  els.veilLabel.textContent = `${settings.veilStrength}%`;
  els.setMosaicClickable.checked = settings.mosaicClickable;
  els.setAutoUpdate.value = settings.autoUpdate || "check";
  setUpdateStatus(
    settings.updateAvailable
      ? `Current v${localVersion()} · Update v${settings.updateAvailableVersion} available`
      : `Current v${localVersion()}`
  );
  if (settings.updateAvailable && settings.updateAvailableVersion) {
    showUpdateActions({
      remote: settings.updateAvailableVersion,
      htmlUrl: RELEASES_PAGE,
    });
  }

  const art = settings.leftArt || {};
  els.setLeftArtEnabled.checked = art.enabled === true;
  els.setLeftArtX.value = String(art.posX ?? 50);
  els.setLeftArtY.value = String(art.posY ?? 50);
  els.setLeftArtZoom.value = String(art.zoom ?? 100);
  els.setLeftArtBlendStart.value = String(art.blendStart ?? 42);
  els.setLeftArtBlendEnd.value = String(art.blendEnd ?? 68);
  els.setLeftArtBright.value = String(art.brightness ?? 100);
  els.setLeftArtContrast.value = String(art.contrast ?? 100);
  els.setLeftArtSaturate.value = String(art.saturate ?? 100);
  els.setLeftArtBlur.value = String(art.blur ?? 0);
  els.setLeftArtOverlay.value = String(art.overlay ?? 28);
  if (els.setLeftArtCycle) els.setLeftArtCycle.value = art.cycleMode || "off";
  if (els.setLeftArtCycleEvery) els.setLeftArtCycleEvery.value = String(art.cycleEveryMin ?? 15);
  if (els.leftArtCycleEveryVal) els.leftArtCycleEveryVal.textContent = `${art.cycleEveryMin ?? 15} min`;
  if (els.leftArtCycleEveryWrap) els.leftArtCycleEveryWrap.hidden = (art.cycleMode || "off") !== "interval";
  syncLeftArtFormLabels();
  void syncLeftArtFormPreview();

  els.setShowClock.checked = settings.showClock;
  els.setClockFormat.value = settings.clockFormat;
  els.setShowSeconds.checked = settings.showSeconds;

  els.setShowDate.checked = settings.showDate;
  els.setDateFormat.value = settings.dateFormat;

  els.setShowGreeting.checked = settings.showGreeting;
  els.setGreetingName.value = settings.greetingName;
  els.setGreetingMode.value = settings.greetingMode;
  els.setCustomQuote.value = settings.customQuote;

  els.setShowHero.checked = settings.showHero;
  els.setHeroTitle.value = settings.heroTitle;
  els.setHeroAccent.value = settings.heroAccent;
  els.setHeroSubtitle.value = settings.heroSubtitle;

  if (els.setShowWeather) els.setShowWeather.checked = settings.showWeather === true;
  if (els.setWeatherQuery) els.setWeatherQuery.value = settings.weatherQuery || settings.weatherName || "";
  if (els.setWeatherUnit) els.setWeatherUnit.value = settings.weatherUnit || "celsius";
  if (els.weatherStatus) {
    els.weatherStatus.textContent = settings.weatherName ? `Using ${settings.weatherName}` : "No city yet.";
  }
  if (els.metaWeather) {
    els.metaWeather.textContent = settings.showWeather
      ? settings.weatherName || "On"
      : "Off";
  }

  els.setShowSearch.checked = settings.showSearch;
  els.setSearchEngine.value = settings.searchEngine;
  els.setSearchPlaceholder.value = settings.searchPlaceholder;
  els.setLinksSort.value = settings.linksSort;
  els.linksSortHint.textContent = SORT_HINTS[settings.linksSort] || SORT_HINTS.manual;

  setScaleLabels();
  renderLinkEditor();
  updateLinksMeta();
  applyStoreUpdateUi();
}

function collapseAllAccordions() {
  els.settingsBody?.querySelectorAll(".accordion").forEach((section) => {
    const head = section.querySelector(".accordion-head");
    const body = section.querySelector(".accordion-body");
    if (head) head.setAttribute("aria-expanded", "false");
    if (body) body.hidden = true;
  });
}

function openSettings() {
  if (!settings) return;
  collapseAllAccordions();
  fillSettingsForm();
  els.settings.hidden = false;
  els.settingsBtn.setAttribute("aria-expanded", "true");
}

function closeSettings() {
  els.settings.hidden = true;
  els.settingsBtn.setAttribute("aria-expanded", "false");
  collapseAllAccordions();
}

function setPreview(img, href) {
  const src = faviconUrl(href);
  img.classList.remove("is-empty");
  if (!src) {
    img.removeAttribute("src");
    img.classList.add("is-empty");
    return;
  }
  img.src = src;
  img.onerror = () => {
    img.removeAttribute("src");
    img.classList.add("is-empty");
  };
}

function renderLinkEditor() {
  const manual = settings.linksSort === "manual";
  const links = sortedLinks(settings.links, settings.linksSort);
  const frag = document.createDocumentFragment();

  links.forEach((link, index) => {
    const li = document.createElement("li");
    li.className = "link-row";
    li.dataset.id = link.id;
    li.dataset.clicks = String(link.clickCount || 0);
    li.dataset.titleAuto = link.titleAuto ? "1" : "0";
    li.dataset.colorAuto = link.colorAuto ? "1" : "0";
    li.dataset.prevHref = link.href;
    li.draggable = manual;

    const handle = document.createElement("span");
    handle.className = "link-drag";
    handle.textContent = "⋮⋮";
    handle.title = "Drag to reorder";
    handle.setAttribute("aria-hidden", "true");
    handle.hidden = !manual;

    const preview = document.createElement("img");
    preview.className = "link-preview";
    preview.alt = "";
    preview.draggable = false;
    setPreview(preview, link.href);

    const title = document.createElement("input");
    title.className = "link-title";
    title.type = "text";
    title.maxLength = 40;
    title.value = link.title;
    title.setAttribute("aria-label", "Title");
    title.title = link.titleAuto ? "Auto name (edit to lock)" : "Custom name";

    const href = document.createElement("input");
    href.className = "link-href";
    href.type = "url";
    href.value = link.href;
    href.setAttribute("aria-label", "URL");

    const meta = document.createElement("span");
    meta.className = "link-meta";
    meta.textContent = link.clickCount ? `${link.clickCount}×` : "";
    meta.title = "Open count";

    const color = document.createElement("input");
    color.className = "link-color";
    color.type = "color";
    color.value = link.color;
    color.title = link.colorAuto ? "Auto from favicon (pick to lock)" : "Custom tile color";
    color.setAttribute("aria-label", "Tile color");

    const up = document.createElement("button");
    up.type = "button";
    up.className = "mini-btn";
    up.dataset.move = "up";
    up.dataset.id = link.id;
    up.textContent = "↑";
    up.title = "Move up";
    up.disabled = !manual || index === 0;

    const down = document.createElement("button");
    down.type = "button";
    down.className = "mini-btn";
    down.dataset.move = "down";
    down.dataset.id = link.id;
    down.textContent = "↓";
    down.title = "Move down";
    down.disabled = !manual || index === links.length - 1;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "mini-btn danger";
    remove.dataset.removeId = link.id;
    remove.setAttribute("aria-label", "Remove");
    remove.textContent = "✕";

    li.append(handle, preview, title, href, meta, color, up, down, remove);
    frag.append(li);
  });
  els.linkEditor.replaceChildren(frag);
}

function editorHasInvalidHref() {
  return [...(els.linkEditor?.querySelectorAll(".link-href") || [])].some(
    (input) => !normalizeHref(input.value)
  );
}

function readLinksFromEditor() {
  const byId = new Map(settings.links.map((l) => [l.id, l]));
  return [...els.linkEditor.querySelectorAll(".link-row")]
    .map((row) => {
      const prev = byId.get(row.dataset.id) || {};
      const href = normalizeHref(row.querySelector(".link-href").value);
      // Keep the last valid link while a URL is mid-edit — sanitizeLink would drop it.
      if (!href) return prev.id ? { ...prev } : null;
      let title = row.querySelector(".link-title").value.trim();
      const titleAuto = row.dataset.titleAuto === "1";
      if (!title) {
        title = siteDisplayName(href);
      }
      return {
        id: row.dataset.id || prev.id || crypto.randomUUID(),
        title,
        href,
        color: row.querySelector(".link-color").value,
        clickCount: Number(prev.clickCount || row.dataset.clicks || 0),
        titleAuto,
        colorAuto: row.dataset.colorAuto === "1",
        iconMode: prev.iconMode || "auto",
        iconCustom: prev.iconCustom || "",
        iconScale: prev.iconScale ?? 100,
      };
    })
    .filter(Boolean);
}

/** Manual: editor order is stored order. Other sorts: patch fields, keep stored order. */
function commitLinksFromEditor() {
  const edited = readLinksFromEditor();
  const customizeOpen = Boolean(els.settings && !els.settings.hidden);
  // Customize open → editor DOM is truth (including empty = user cleared all).
  if (!customizeOpen && !edited.length) return settings.links;
  if (settings.linksSort === "manual" && els.setLinksSort.value === "manual") {
    return edited;
  }
  const editedById = new Map(edited.map((l) => [l.id, l]));
  return settings.links
    .filter((l) => editedById.has(l.id))
    .map((l) => {
      const e = editedById.get(l.id);
      return {
        id: l.id,
        title: e.title,
        href: e.href,
        color: e.color,
        clickCount: l.clickCount || 0,
        titleAuto: e.titleAuto,
        colorAuto: e.colorAuto,
        iconMode: l.iconMode || "auto",
        iconCustom: l.iconCustom || "",
        iconScale: l.iconScale ?? 100,
      };
    });
}

async function applyHrefChangeToRow(row) {
  const hrefInput = row.querySelector(".link-href");
  const titleInput = row.querySelector(".link-title");
  const colorInput = row.querySelector(".link-color");
  const preview = row.querySelector(".link-preview");
  const href = normalizeHref(hrefInput.value);
  if (!href) return false;

  hrefInput.value = href;
  const prevHref = row.dataset.prevHref || "";
  if (href === prevHref) return false;

  const titleAuto = row.dataset.titleAuto !== "0";
  if (titleAuto || !titleInput.value.trim() || titlesMatchAuto(titleInput.value, prevHref)) {
    titleInput.value = siteDisplayName(href);
    row.dataset.titleAuto = "1";
    titleInput.title = "Auto name (edit to lock)";
  }

  setPreview(preview, href);

  if (row.dataset.colorAuto !== "0") {
    colorInput.value = await suggestTileColor(href);
    row.dataset.colorAuto = "1";
    colorInput.title = "Auto from favicon (pick to lock)";
  }

  row.dataset.prevHref = href;
  return true;
}

async function moveLink(id, dir) {
  if (!settings || settings.linksSort !== "manual") return;
  const source = settings.links.slice();
  const from = source.findIndex((l) => l.id === id);
  if (from < 0) return;
  const to = dir === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= source.length) return;
  [source[from], source[to]] = [source[to], source[from]];
  settings = await saveSettings({ links: source });
  paint();
  renderLinkEditor();
}

async function persistFromForm() {
  if (!settings) return;
  const nextLinks = commitLinksFromEditor();
  settings = await saveSettings({
    tabTitle: els.setTabTitle.value.trim(),
    accentColor: els.setAccent.value,
    veilStrength: Number(els.setVeil.value),
    mosaicClickable: els.setMosaicClickable.checked,
    autoUpdate: els.setAutoUpdate.value,
    leftArt: {
      ...settings.leftArt,
      enabled: els.setLeftArtEnabled.checked,
      posX: Number(els.setLeftArtX.value),
      posY: Number(els.setLeftArtY.value),
      zoom: Number(els.setLeftArtZoom.value),
      blendStart: Number(els.setLeftArtBlendStart.value),
      blendEnd: Number(els.setLeftArtBlendEnd.value),
      brightness: Number(els.setLeftArtBright.value),
      contrast: Number(els.setLeftArtContrast.value),
      saturate: Number(els.setLeftArtSaturate.value),
      blur: Number(els.setLeftArtBlur.value),
      overlay: Number(els.setLeftArtOverlay.value),
      cycleMode: els.setLeftArtCycle?.value || "off",
      cycleEveryMin: Number(els.setLeftArtCycleEvery?.value || 15),
    },
    showClock: els.setShowClock.checked,
    clockFormat: els.setClockFormat.value,
    showSeconds: els.setShowSeconds.checked,
    showDate: els.setShowDate.checked,
    dateFormat: els.setDateFormat.value,
    showGreeting: els.setShowGreeting.checked,
    greetingName: els.setGreetingName.value.trim(),
    greetingMode: els.setGreetingMode.value,
    customQuote: els.setCustomQuote.value.trim(),
    showHero: els.setShowHero.checked,
    heroTitle: els.setHeroTitle.value.trim(),
    heroAccent: els.setHeroAccent.value.trim(),
    heroSubtitle: els.setHeroSubtitle.value.trim(),
    showSearch: els.setShowSearch.checked,
    showWeather: els.setShowWeather?.checked === true,
    weatherQuery: els.setWeatherQuery?.value.trim() || "",
    weatherUnit: els.setWeatherUnit?.value || "celsius",
    searchEngine: els.setSearchEngine.value,
    searchPlaceholder: els.setSearchPlaceholder.value.trim(),
    linksSort: els.setLinksSort.value,
    scales: {
      clock: Number(els.scaleClock.value),
      date: Number(els.scaleDate.value),
      greeting: Number(els.scaleGreeting.value),
      hero: Number(els.scaleHero.value),
      search: Number(els.scaleSearch.value),
      weather: Number(els.scaleWeather?.value || 100),
    },
    links: nextLinks,
  });
  els.linksSortHint.textContent = SORT_HINTS[settings.linksSort] || SORT_HINTS.manual;
  paint();
  setScaleLabels();
  if (!els.settings.hidden && !editorHasInvalidHref()) renderLinkEditor();
}

els.settingsBody.addEventListener("click", (e) => {
  const head = e.target.closest(".accordion-head");
  if (!head) return;
  const section = head.closest(".accordion");
  const body = section?.querySelector(".accordion-body");
  if (!body) return;
  const open = head.getAttribute("aria-expanded") === "true";
  head.setAttribute("aria-expanded", open ? "false" : "true");
  body.hidden = open;
});

els.settingsBtn.addEventListener("click", openSettings);
els.settingsClose.addEventListener("click", closeSettings);
els.settingsBackdrop.addEventListener("click", closeSettings);

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (autoInstallCounting) {
    autoInstallCancel = true;
    return;
  }
  if (!els.editLink.hidden) {
    closeEditLink();
    return;
  }
  if (!els.ctxMenu.hidden) {
    hideCtxMenu();
    return;
  }
  if (!els.settings.hidden) closeSettings();
});

els.checkUpdateBtn?.addEventListener("click", () => {
  void runUpdateCheck({ silent: false, allowAutoInstall: false });
});
els.applyUpdateBtn?.addEventListener("click", () => {
  void runApplyUpdate({ allowPick: true });
});
els.openUpdateBtn?.addEventListener("click", () => {
  window.open(pendingPageUrl || RELEASES_PAGE, "_blank", "noopener,noreferrer");
});

const persistEls = [
  els.setTabTitle,
  els.setAccent,
  els.setMosaicClickable,
  els.setAutoUpdate,
  els.setLeftArtEnabled,
  els.setShowClock,
  els.setClockFormat,
  els.setShowSeconds,
  els.setShowDate,
  els.setDateFormat,
  els.setShowGreeting,
  els.setGreetingName,
  els.setGreetingMode,
  els.setCustomQuote,
  els.setShowHero,
  els.setHeroTitle,
  els.setHeroAccent,
  els.setHeroSubtitle,
  els.setShowSearch,
  els.setSearchEngine,
  els.setSearchPlaceholder,
  els.setLinksSort,
  els.setShowWeather,
  els.setWeatherUnit,
];

persistEls.forEach((el) => {
  el?.addEventListener("change", () => {
    void persistFromForm();
  });
});

[
  els.setTabTitle,
  els.setGreetingName,
  els.setCustomQuote,
  els.setHeroTitle,
  els.setHeroAccent,
  els.setHeroSubtitle,
  els.setSearchPlaceholder,
  els.setWeatherQuery,
].forEach((el) => {
  el?.addEventListener("blur", () => {
    void persistFromForm();
  });
});

els.setVeil.addEventListener("input", () => {
  els.veilLabel.textContent = `${els.setVeil.value}%`;
  els.veil.style.setProperty("--veil", String(Number(els.setVeil.value) / 100));
});
els.setVeil.addEventListener("change", () => {
  void persistFromForm();
});

function previewLeftArtLive() {
  syncLeftArtFormLabels();
  if (!settings) return;
  const has =
    settings.leftArt?.hasMedia === true || Boolean(settings.leftArt?.src) || Boolean(leftArtObjectUrl);
  const enabled = els.setLeftArtEnabled.checked && has;
  els.leftArt.hidden = !enabled;
  if (!enabled) return;
  const pair = clampBlendPair(els.setLeftArtBlendStart.value, els.setLeftArtBlendEnd.value);
  if (String(pair.start) !== els.setLeftArtBlendStart.value) {
    els.setLeftArtBlendStart.value = String(pair.start);
  }
  if (String(pair.end) !== els.setLeftArtBlendEnd.value) {
    els.setLeftArtBlendEnd.value = String(pair.end);
  }
  applyLeftArtLook(
    {
      ...settings.leftArt,
      posX: Number(els.setLeftArtX.value),
      posY: Number(els.setLeftArtY.value),
      zoom: Number(els.setLeftArtZoom.value),
      blendStart: pair.start,
      blendEnd: pair.end,
      brightness: Number(els.setLeftArtBright.value),
      contrast: Number(els.setLeftArtContrast.value),
      saturate: Number(els.setLeftArtSaturate.value),
      blur: Number(els.setLeftArtBlur.value),
      overlay: Number(els.setLeftArtOverlay.value),
    },
    { isVideo: document.body.classList.contains("has-video-wallpaper") }
  );
}

[
  els.setLeftArtX,
  els.setLeftArtY,
  els.setLeftArtZoom,
  els.setLeftArtBlendStart,
  els.setLeftArtBlendEnd,
  els.setLeftArtBright,
  els.setLeftArtContrast,
  els.setLeftArtSaturate,
  els.setLeftArtBlur,
  els.setLeftArtOverlay,
].forEach((el) => {
  el.addEventListener("input", previewLeftArtLive);
  el.addEventListener("change", () => {
    void persistFromForm();
  });
});

els.setLeftArtLookReset.addEventListener("click", () => {
  els.setLeftArtBright.value = "100";
  els.setLeftArtContrast.value = "100";
  els.setLeftArtSaturate.value = "100";
  els.setLeftArtBlur.value = "0";
  els.setLeftArtOverlay.value = "28";
  previewLeftArtLive();
  void persistFromForm();
});

function setLeftArtProgress(done, total, label) {
  if (!els.leftArtProgress) return;
  if (!total) {
    els.leftArtProgress.hidden = true;
    return;
  }
  els.leftArtProgress.hidden = false;
  const pct = Math.max(4, Math.round((done / total) * 100));
  if (els.leftArtProgressBar) els.leftArtProgressBar.style.width = `${pct}%`;
  if (els.leftArtProgressLabel) els.leftArtProgressLabel.textContent = label || "Adding…";
}

els.setLeftArtFile.addEventListener("change", () => {
  const files = [...(els.setLeftArtFile.files || [])];
  els.setLeftArtFile.value = "";
  if (!files.length) return;
  void (async () => {
    let added = 0;
    let lastPlayable = null;
    let anyLarge = false;
    try {
      showToast(files.length > 1 ? `Adding ${files.length} files…` : "Adding wallpaper…");
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        setLeftArtProgress(i, files.length, `Adding ${i + 1}/${files.length} · ${file.name}`);
        const meta = await addMedia(file);
        added += 1;
        if ((Number(meta.size) || file.size || 0) > MEDIA_LARGE_WARN_BYTES) anyLarge = true;
        const record = await getMediaRecord(meta.id);
        const kind = meta.kind === "video" ? "video" : "image";
        const playable =
          record?.blob instanceof Blob && (await probeLeftArtDecode(record.blob, kind));
        if (playable) lastPlayable = { meta, kind };
      }
      setLeftArtProgress(files.length, files.length, "Done");
      await syncLeftArtFormPreview();
      if (!lastPlayable) {
        showToast(
          added
            ? "Saved, but this device could not play those files"
            : "Could not add media"
        );
        return;
      }
      const prevLeftArt = { ...settings.leftArt };
      if (leftArtObjectUrl) URL.revokeObjectURL(leftArtObjectUrl);
      leftArtObjectUrl = "";
      leftArtActiveId = "";
      settings = await saveSettings({
        leftArt: {
          ...settings.leftArt,
          src: "",
          kind: lastPlayable.kind,
          activeId: lastPlayable.meta.id,
          hasMedia: true,
          enabled: true,
        },
      });
      els.setLeftArtEnabled.checked = true;
      await syncLeftArtFormPreview();
      const applied = await applyLeftArt({ notify: true });
      if (!applied) {
        settings = await saveSettings({ leftArt: prevLeftArt });
        els.setLeftArtEnabled.checked = settings.leftArt.enabled === true;
        await syncLeftArtFormPreview();
        await applyLeftArt({ notify: false });
        showToast("Saved, but this device could not play that file");
        return;
      }
      showToast(
        anyLarge
          ? `Added ${added} · large media may affect performance`
          : added > 1
            ? `Added ${added} to wallpaper library`
            : "Added to wallpaper library"
      );
    } catch (err) {
      console.error("[DarkMosaic] add wallpaper", err);
      await syncLeftArtFormPreview();
      showToast(err?.message || "Could not add media");
    } finally {
      window.setTimeout(() => setLeftArtProgress(0, 0), 600);
    }
  })();
});

els.setLeftArtClear.addEventListener("click", () => {
  if (!window.confirm("Clear the whole wallpaper library?")) return;
  void clearLeftArtLibrary();
});

els.setLeftArtCycle?.addEventListener("change", () => {
  if (els.leftArtCycleEveryWrap) {
    els.leftArtCycleEveryWrap.hidden = els.setLeftArtCycle.value !== "interval";
  }
  void persistFromForm();
});
els.setLeftArtCycleEvery?.addEventListener("input", () => {
  if (els.leftArtCycleEveryVal) {
    els.leftArtCycleEveryVal.textContent = `${els.setLeftArtCycleEvery.value} min`;
  }
});
els.setLeftArtCycleEvery?.addEventListener("change", () => {
  void persistFromForm();
});

const scaleMap = [
  [els.scaleClock, els.scaleClockVal, "--scale-clock"],
  [els.scaleDate, els.scaleDateVal, "--scale-date"],
  [els.scaleGreeting, els.scaleGreetingVal, "--scale-greeting"],
  [els.scaleHero, els.scaleHeroVal, "--scale-hero"],
  [els.scaleSearch, els.scaleSearchVal, "--scale-search"],
  [els.scaleWeather, els.scaleWeatherVal, "--scale-weather"],
];

scaleMap.forEach(([input, label, cssVar]) => {
  if (!input || !label) return;
  input.addEventListener("input", () => {
    label.textContent = `${input.value}%`;
    document.documentElement.style.setProperty(cssVar, String(Number(input.value) / 100));
  });
  input.addEventListener("change", () => {
    void persistFromForm();
  });
});

els.linkEditor.addEventListener("input", (e) => {
  const row = e.target.closest(".link-row");
  if (!row) return;
  if (e.target.classList.contains("link-title")) {
    row.dataset.titleAuto = "0";
    e.target.title = "Custom name";
  }
  if (e.target.classList.contains("link-color")) {
    row.dataset.colorAuto = "0";
    e.target.title = "Custom tile color";
  }
});

els.linkEditor.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const hrefInput = e.target.closest(".link-href");
  if (!hrefInput) return;
  e.preventDefault();
  const row = hrefInput.closest(".link-row");
  void applyHrefChangeToRow(row).then((changed) => {
    if (changed) void persistFromForm();
  });
});

els.linkEditor.addEventListener("change", (e) => {
  const row = e.target.closest(".link-row");
  if (row && e.target.classList.contains("link-href")) {
    void applyHrefChangeToRow(row).then(() => persistFromForm());
    return;
  }
  void persistFromForm();
});

let dragLinkId = "";

els.linkEditor.addEventListener("dragstart", (e) => {
  const row = e.target.closest(".link-row");
  if (!row || settings?.linksSort !== "manual") return;
  dragLinkId = row.dataset.id || "";
  row.classList.add("is-dragging");
  e.dataTransfer?.setData("text/plain", dragLinkId);
  if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
});

els.linkEditor.addEventListener("dragend", (e) => {
  e.target.closest?.(".link-row")?.classList.remove("is-dragging");
  dragLinkId = "";
});

els.linkEditor.addEventListener("dragover", (e) => {
  if (!dragLinkId || settings?.linksSort !== "manual") return;
  e.preventDefault();
  const over = e.target.closest(".link-row");
  const dragging = els.linkEditor.querySelector(".link-row.is-dragging");
  if (!over || !dragging || over === dragging) return;
  const rect = over.getBoundingClientRect();
  const before = e.clientY < rect.top + rect.height / 2;
  els.linkEditor.insertBefore(dragging, before ? over : over.nextSibling);
});

els.linkEditor.addEventListener("drop", (e) => {
  if (settings?.linksSort !== "manual") return;
  e.preventDefault();
  void persistFromForm();
});

els.linkEditor.addEventListener("click", (e) => {
  const moveBtn = e.target.closest("[data-move]");
  if (moveBtn?.dataset.id) {
    void moveLink(moveBtn.dataset.id, moveBtn.dataset.move);
    return;
  }
  const btn = e.target.closest("[data-remove-id]");
  if (!btn || !settings) return;
  const nextLinks = settings.links.filter((l) => l.id !== btn.dataset.removeId);
  void saveSettings({ links: nextLinks }).then((next) => {
    settings = next;
    paint();
    renderLinkEditor();
  });
});

let addTitleAuto = true;
let addColorAuto = true;

async function refreshAddFormFromUrl() {
  const href = normalizeHref(els.newLinkHref.value);
  if (!href) return;
  els.newLinkHref.value = href;
  if (addTitleAuto || !els.newLinkTitle.value.trim()) {
    els.newLinkTitle.value = siteDisplayName(href);
    addTitleAuto = true;
  }
  if (addColorAuto) {
    els.newLinkColor.value = await suggestTileColor(href);
  }
}

els.newLinkHref.addEventListener("change", () => {
  void refreshAddFormFromUrl();
});

els.newLinkHref.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  void refreshAddFormFromUrl().then(() => {
    els.newLinkTitle.focus();
  });
});

els.newLinkTitle.addEventListener("input", () => {
  addTitleAuto = false;
});

els.newLinkColor.addEventListener("input", () => {
  addColorAuto = false;
});

els.addLinkForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!settings) return;
  void (async () => {
    const href = normalizeHref(els.newLinkHref.value);
    if (!href) return;

    let title = els.newLinkTitle.value.trim();
    const titleAuto = addTitleAuto || !title;
    if (!title) title = siteDisplayName(href);

    let color = els.newLinkColor.value || "#2a2a2e";
    let colorAuto = addColorAuto;
    if (colorAuto) {
      color = await suggestTileColor(href);
    }

    settings = await saveSettings({
      links: [
        ...settings.links,
        {
          id: crypto.randomUUID(),
          title,
          href,
          color,
          clickCount: 0,
          titleAuto,
          colorAuto,
          iconMode: "auto",
          iconCustom: "",
          iconScale: 100,
        },
      ],
    });
    els.addLinkForm.reset();
    els.newLinkColor.value = "#2a2a2e";
    addTitleAuto = true;
    addColorAuto = true;
    paint();
    renderLinkEditor();
    els.newLinkHref.focus();
  })();
});

els.ctxEdit.addEventListener("click", (e) => {
  e.preventDefault();
  e.stopPropagation();
  const link = ctxLink;
  if (link) openEditLink(link);
});

els.ctxOpen.addEventListener("click", (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (!ctxLink?.href) return;
  const link = ctxLink;
  hideCtxMenu();
  void bumpLinkClick(link);
  window.open(link.href, "_blank", "noopener,noreferrer");
});

els.ctxRemove.addEventListener("click", (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (!ctxLink || !settings) return;
  const id = ctxLink.id;
  hideCtxMenu();
  void saveSettings({ links: settings.links.filter((l) => l.id !== id) }).then((next) => {
    settings = next;
    paint();
    if (!els.settings.hidden) renderLinkEditor();
  });
});

document.addEventListener(
  "pointerdown",
  (e) => {
    if (Date.now() < suppressCtxCloseUntil) return;
    if (e.button !== 0) return;
    if (els.ctxMenu.hidden) return;
    if (els.ctxMenu.contains(e.target)) return;
    hideCtxMenu();
  },
  true
);

window.addEventListener("blur", hideCtxCloseSafe);

function hideCtxCloseSafe() {
  if (Date.now() < suppressCtxCloseUntil) return;
  hideCtxMenu();
}

els.editCancel.addEventListener("click", closeEditLink);
els.editLink.addEventListener("click", (e) => {
  if (e.target === els.editLink) closeEditLink();
});

["input", "change"].forEach((evt) => {
  els.editTitle.addEventListener(evt, () => {
    if (evt === "input") editTitleAuto = false;
    refreshEditPreview();
  });
  els.editHref.addEventListener(evt, () => {
    void (async () => {
      if (evt === "change") {
        const href = normalizeHref(els.editHref.value);
        if (href) {
          els.editHref.value = href;
          if (editTitleAuto || !els.editTitle.value.trim()) {
            els.editTitle.value = siteDisplayName(href);
            editTitleAuto = true;
          }
          if (editColorAuto) {
            els.editColor.value = await suggestTileColor(href);
          }
        }
      }
      refreshEditPreview();
    })();
  });
  els.editColor.addEventListener(evt, () => {
    if (evt === "input") editColorAuto = false;
    refreshEditPreview();
  });
  els.editIconCustom.addEventListener(evt, refreshEditPreview);
});

els.editLinkForm.querySelectorAll('input[name="editIconMode"]').forEach((radio) => {
  radio.addEventListener("change", () => {
    if (editIconMode() === "custom" && !els.editIconCustom.value.trim()) {
      const resolved = resolveLinkIcon({
        href: normalizeHref(els.editHref.value) || els.editHref.value,
        iconMode: "auto",
      });
      if (resolved.src) els.editIconCustom.value = resolved.src;
    }
    refreshEditPreview();
  });
});

els.editIconScale?.addEventListener("input", () => {
  refreshEditPreview();
});

els.editIconFile.addEventListener("change", () => {
  const file = els.editIconFile.files?.[0];
  if (!file) return;
  void resizeImageFile(file, 512)
    .then((dataUrl) => {
      const customRadio = els.editLinkForm.querySelector('input[name="editIconMode"][value="custom"]');
      if (customRadio) customRadio.checked = true;
      els.editIconCustom.value = dataUrl;
      refreshEditPreview();
    })
    .catch(() => {
      /* ignore bad files */
    });
});

els.editLinkForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!settings || !editLinkId) return;
  const href = normalizeHref(els.editHref.value);
  if (!href) return;
  let title = els.editTitle.value.trim();
  if (!title) {
    title = siteDisplayName(href);
    editTitleAuto = true;
  }
  const mode = editIconMode();
  let iconCustom = els.editIconCustom.value.trim();
  if (mode !== "custom") iconCustom = mode === "auto" ? "" : iconCustom;

  const nextLinks = settings.links.map((l) =>
    l.id === editLinkId
      ? {
          ...l,
          title,
          href,
          color: els.editColor.value || l.color,
          titleAuto: editTitleAuto,
          colorAuto: editColorAuto,
          iconMode: mode,
          iconCustom,
          iconScale: readEditIconScale(),
        }
      : l
  );
  void saveSettings({ links: nextLinks }).then((next) => {
    settings = next;
    closeEditLink();
    paint();
    if (!els.settings.hidden) renderLinkEditor();
  });
});

els.searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!settings) return;
  const q = els.searchInput.value.trim();
  if (!q) return;
  const build = SEARCH_URLS[settings.searchEngine] || SEARCH_URLS.google;
  location.href = build(encodeURIComponent(q));
});

els.lensBtn?.addEventListener("click", () => {
  if (!settings) return;
  const lensUrl = SEARCH_LENS[settings.searchEngine];
  if (!lensUrl) return;
  window.open(lensUrl, "_blank", "noopener,noreferrer");
});

window.addEventListener("resize", () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    if (settings) {
      paintMosaic();
      layoutLeftArtMedia(settings.leftArt);
    }
  }, 120);
});

document.addEventListener("visibilitychange", () => {
  const v = els.leftArtVideo;
  if (!v || v.hidden || !v.src) return;
  if (document.hidden) {
    try {
      v.pause();
    } catch {
      /* ignore */
    }
  } else {
    const play = v.play();
    if (play?.catch) play.catch(() => {});
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes[KEY]) return;
  void loadSettings().then((s) => {
    settings = s;
    paint();
    if (!els.settings.hidden) fillSettingsForm();
  });
});

function applyStoreUpdateUi() {
  if (!isStoreInstall()) return;
  if (els.setAutoUpdate) {
    els.setAutoUpdate.value = "off";
    els.setAutoUpdate.disabled = true;
  }
  if (els.applyUpdateBtn) els.applyUpdateBtn.hidden = true;
  if (els.openUpdateBtn) els.openUpdateBtn.hidden = true;
  if (els.checkUpdateBtn) els.checkUpdateBtn.hidden = true;
  setUpdateStatus(`Current v${localVersion()} · Updates via Chrome Web Store`);
}

els.weatherSearchBtn?.addEventListener("click", () => {
  void (async () => {
    try {
      if (els.weatherStatus) els.weatherStatus.textContent = "Searching…";
      weatherHits = await geocodeCity(els.setWeatherQuery?.value || "");
      if (els.weatherPick) {
        els.weatherPick.replaceChildren();
        weatherHits.forEach((hit, i) => {
          const opt = document.createElement("option");
          opt.value = String(i);
          opt.textContent = hit.name;
          els.weatherPick.append(opt);
        });
      }
      if (els.weatherPickWrap) els.weatherPickWrap.hidden = weatherHits.length < 2;
      const hit = weatherHits[0];
      settings = await saveSettings({
        weatherQuery: els.setWeatherQuery?.value.trim() || hit.name,
        weatherName: hit.name,
        weatherLat: hit.lat,
        weatherLon: hit.lon,
        showWeather: true,
      });
      if (els.setShowWeather) els.setShowWeather.checked = true;
      if (els.weatherStatus) els.weatherStatus.textContent = `Using ${hit.name}`;
      weatherCache = { key: "", at: 0, data: null };
      paint();
      showToast("Weather city set");
    } catch (err) {
      if (els.weatherStatus) els.weatherStatus.textContent = err?.message || "City lookup failed";
      showToast(err?.message || "City lookup failed");
    }
  })();
});

els.weatherPick?.addEventListener("change", () => {
  const hit = weatherHits[Number(els.weatherPick.value)];
  if (!hit) return;
  void saveSettings({
    weatherName: hit.name,
    weatherLat: hit.lat,
    weatherLon: hit.lon,
    showWeather: true,
  }).then((next) => {
    settings = next;
    if (els.weatherStatus) els.weatherStatus.textContent = `Using ${hit.name}`;
    weatherCache = { key: "", at: 0, data: null };
    paint();
  });
});

els.exportBackupBtn?.addEventListener("click", () => {
  void (async () => {
    try {
      showToast("Preparing backup…");
      await exportBackupZip();
      showToast("Backup downloaded");
    } catch (err) {
      showToast(err?.message || "Backup failed");
    }
  })();
});

els.importBackupInput?.addEventListener("change", () => {
  const file = els.importBackupInput.files?.[0];
  els.importBackupInput.value = "";
  if (!file) return;
  if (!window.confirm("Import backup and replace current settings + wallpaper library?")) return;
  void (async () => {
    try {
      showToast("Importing backup…");
      settings = await importBackupZip(file);
      if (leftArtObjectUrl) URL.revokeObjectURL(leftArtObjectUrl);
      leftArtObjectUrl = "";
      leftArtActiveId = "";
      for (const id of [...leftArtThumbUrls.keys()]) revokeLeftArtThumb(id);
      weatherCache = { key: "", at: 0, data: null };
      paint();
      fillSettingsForm();
      showToast("Backup imported");
    } catch (err) {
      showToast(err?.message || "Import failed");
    }
  })();
});

async function boot() {
  settings = await loadSettings();
  await maybeCycleWallpaper();
  paint();
  await fallbackLeftArtIfNeeded();
  applyUpdateBadge();
  setUpdateStatus(`Current v${localVersion()}`);
  applyStoreUpdateUi();
  window.setInterval(tickClock, 1000);
  window.setInterval(() => {
    if (settings?.leftArt?.cycleMode !== "interval") return;
    const before = String(settings.leftArt.activeId || "");
    void maybeCycleWallpaper().then(() => {
      if (String(settings?.leftArt?.activeId || "") === before) return;
      void applyLeftArt({ notify: false });
      if (!els.settings.hidden) void syncLeftArtFormPreview();
    });
  }, 60 * 1000);
  await noteUpdateApplyResult();
  if (!isStoreInstall()) void maybeSilentUpdateCheck();
}

boot();
