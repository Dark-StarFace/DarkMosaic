import { siteDisplayName, titlesMatchAuto } from "./sites.js";

/** Fresh install: Google apps only (user adds the rest). */
const DEFAULT_LINKS = [
  { title: "Gmail", href: "https://mail.google.com", color: "#3a2218", titleAuto: true, colorAuto: false },
  { title: "Drive", href: "https://drive.google.com", color: "#1e2f3a", titleAuto: true, colorAuto: false },
  { title: "YouTube", href: "https://www.youtube.com", color: "#7a1f2e", titleAuto: true, colorAuto: false },
  { title: "Maps", href: "https://maps.google.com", color: "#1a3328", titleAuto: true, colorAuto: false },
  { title: "Calendar", href: "https://calendar.google.com", color: "#1a2838", titleAuto: true, colorAuto: false },
  { title: "Photos", href: "https://photos.google.com", color: "#2a2418", titleAuto: true, colorAuto: false },
];

const ENGINES = ["google", "duckduckgo", "bing", "brave", "youtube"];
const DATE_FORMATS = ["long", "medium", "short", "iso", "weekday", "compact"];
const CLOCK_FORMATS = ["24", "12"];
const GREETING_MODES = ["auto", "custom"];

export const defaultSettings = {
  tabTitle: "New Tab",
  searchEngine: "google",
  searchPlaceholder: "",
  clockFormat: "24",
  showSeconds: false,
  dateFormat: "long",
  greetingName: "",
  greetingMode: "auto",
  customQuote: "",
  showGreeting: true,
  showClock: true,
  showDate: true,
  showSearch: true,
  showHero: true,
  showWeather: false,
  weatherQuery: "",
  weatherName: "",
  weatherLat: null,
  weatherLon: null,
  weatherUnit: "celsius",
  mosaicClickable: true,
  accentColor: "#0D9488",
  veilStrength: 70,
  /** off | check | install — GitHub updates when a new tab opens */
  autoUpdate: "check",
  lastUpdateCheckAt: 0,
  lastUpdateApplyAt: 0,
  lastUpdateApplyTarget: "",
  updateAvailable: false,
  updateAvailableVersion: "",
  /** Top-left brand mark (data URL) + optional wordmark */
  brandLogo: "",
  /** Display size of brand mark (100 = default ~32px) */
  brandLogoScale: 100,
  showBrandText: true,
  /**
   * Left half-panel wallpaper (image or muted video). Media blob in IndexedDB;
   * optional legacy `src` data URL for old image uploads. Media stays upright;
   * slanted mask + overlay blend into the mosaic pocket.
   */
  leftArt: {
    enabled: false,
    kind: "image",
    hasMedia: false,
    /** Active library item id (IndexedDB). Empty = none selected. */
    activeId: "",
    src: "",
    /** Free pan on the “paper”: 50=center, 0/100=mostly off-page (peek). Zoom sizes the sheet. */
    posX: 50,
    posY: 50,
    zoom: 100,
    /**
     * Soft edge into mosaic (mask only — does not resize/pan the media).
     * blendStart = still fully opaque · blendEnd = fully gone
     */
    blendStart: 42,
    blendEnd: 68,
    /** Look (DarkPortal-basic) */
    brightness: 100,
    contrast: 100,
    saturate: 100,
    blur: 0,
    overlay: 28,
    /** off | tab | interval */
    cycleMode: "off",
    cycleEveryMin: 15,
    lastCycleAt: 0,
  },
  heroTitle: "Your links, as a living wall",
  heroAccent: "living wall",
  heroSubtitle: "Every cover is a quicklink — add your own in Customize.",
  scales: {
    clock: 100,
    date: 100,
    greeting: 100,
    hero: 100,
    search: 100,
    weather: 100,
  },
  /** manual | alpha | frequent */
  linksSort: "manual",
  links: DEFAULT_LINKS,
};

const SORT_MODES = ["manual", "alpha", "frequent"];
const AUTO_UPDATE = ["off", "check", "install"];
const CYCLE_MODES = ["off", "tab", "interval"];
const WEATHER_UNITS = ["celsius", "fahrenheit"];

const KEY = "darkmosaic.settings";

function sanitizeLink(raw) {
  if (!raw || typeof raw !== "object") return null;
  let title = String(raw.title || "").trim().slice(0, 40);
  let href = String(raw.href || "").trim();
  try {
    const u = new URL(href);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    href = u.href;
    if (!title) title = siteDisplayName(href);
  } catch {
    return null;
  }
  const color = /^#[0-9a-fA-F]{6}$/.test(String(raw.color || ""))
    ? String(raw.color)
    : "#2a2a2e";
  if (!title) return null;
  const titleAuto =
    typeof raw.titleAuto === "boolean" ? raw.titleAuto : titlesMatchAuto(title, href);
  const colorAuto = typeof raw.colorAuto === "boolean" ? raw.colorAuto : false;
  const iconModes = ["auto", "letter", "custom"];
  const iconMode = iconModes.includes(raw.iconMode) ? raw.iconMode : "auto";
  const iconCustom = String(raw.iconCustom || "").trim().slice(0, 500_000);
  const iconScale = clamp(raw.iconScale ?? 100, 60, 180);
  return {
    id: String(raw.id || crypto.randomUUID()),
    title,
    href,
    color,
    clickCount: Math.max(0, Number(raw.clickCount) || 0),
    titleAuto,
    colorAuto,
    iconMode,
    iconCustom: iconMode === "custom" ? iconCustom : iconCustom || "",
    iconScale,
  };
}

/** Order links for mosaic + editor. Manual keeps stored array order. */
export function sortedLinks(links, mode = "manual") {
  const list = Array.isArray(links) ? links.slice() : [];
  if (mode === "alpha") {
    return list.sort((a, b) =>
      String(a.title || a.href || "").localeCompare(String(b.title || b.href || ""), undefined, {
        sensitivity: "base",
      })
    );
  }
  if (mode === "frequent") {
    return list.sort((a, b) => (b.clickCount || 0) - (a.clickCount || 0));
  }
  return list;
}

function clamp(n, min, max) {
  const v = Number(n);
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function normalizeScales(raw = {}) {
  const base = { ...defaultSettings.scales, ...(raw || {}) };
  return {
    clock: clamp(base.clock, 60, 160),
    date: clamp(base.date, 60, 160),
    greeting: clamp(base.greeting, 60, 160),
    hero: clamp(base.hero, 60, 160),
    search: clamp(base.search, 60, 160),
    weather: clamp(base.weather ?? 100, 60, 160),
  };
}

function normalizeLeftArt(raw = {}) {
  const base = { ...defaultSettings.leftArt, ...(raw || {}) };
  const src = String(base.src || "").trim();
  const okSrc =
    src.startsWith("data:image/") || /^https?:\/\//i.test(src) ? src.slice(0, 2_500_000) : "";
  const kind = base.kind === "video" ? "video" : "image";
  const activeId = String(base.activeId || "").slice(0, 64);
  const hasMedia = base.hasMedia === true || Boolean(okSrc) || Boolean(activeId);
  // Migrate old extent/fade (resized the box) → blendStart/blendEnd (mask only)
  let blendStart = base.blendStart;
  let blendEnd = base.blendEnd;
  if (blendStart == null && base.extent != null) {
    const extent = Number(base.extent);
    const fade = Number(base.fade);
    blendEnd = Number.isFinite(extent) ? extent : 68;
    blendStart = Number.isFinite(fade) ? Math.max(8, blendEnd - fade) : 42;
  }
  blendStart = clamp(blendStart ?? 42, 0, 85);
  blendEnd = clamp(blendEnd ?? 68, 20, 96);
  if (blendEnd < blendStart + 8) blendEnd = Math.min(96, blendStart + 8);
  return {
    enabled: base.enabled === true,
    kind,
    hasMedia,
    activeId,
    src: okSrc,
    posX: clamp(base.posX ?? 50, 0, 100),
    posY: clamp(base.posY ?? 50, 0, 100),
    zoom: clamp(base.zoom ?? 100, 50, 250),
    blendStart,
    blendEnd,
    brightness: clamp(base.brightness ?? 100, 40, 160),
    contrast: clamp(base.contrast ?? 100, 50, 150),
    saturate: clamp(base.saturate ?? 100, 0, 200),
    blur: clamp(base.blur ?? 0, 0, 20),
    overlay: clamp(base.overlay ?? 28, 0, 70),
    cycleMode: CYCLE_MODES.includes(base.cycleMode) ? base.cycleMode : "off",
    cycleEveryMin: clamp(base.cycleEveryMin ?? 15, 1, 180),
    lastCycleAt: Math.max(0, Number(base.lastCycleAt) || 0),
  };
}

function normalizeBrandLogo(raw) {
  const src = String(raw || "").trim();
  if (src.startsWith("data:image/") || /^https?:\/\//i.test(src)) {
    return src.slice(0, 1_500_000);
  }
  return "";
}

export function formatDate(now, format) {
  switch (format) {
    case "medium":
      return now.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    case "short":
      return now.toLocaleDateString(undefined);
    case "iso": {
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, "0");
      const d = String(now.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
    case "weekday":
      return now.toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      });
    case "compact":
      return now.toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
    case "long":
    default:
      return now.toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      });
  }
}

export function formatClock(now, { clockFormat = "24", showSeconds = false } = {}) {
  const use12 = clockFormat === "12";
  let h = now.getHours();
  const m = String(now.getMinutes()).padStart(2, "0");
  const s = String(now.getSeconds()).padStart(2, "0");
  if (use12) {
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    const core = showSeconds ? `${h}:${m}:${s}` : `${h}:${m}`;
    return `${core} ${ampm}`;
  }
  const hh = String(h).padStart(2, "0");
  return showSeconds ? `${hh}:${m}:${s}` : `${hh}:${m}`;
}

export function normalizeSettings(raw = {}) {
  const base = { ...defaultSettings, ...raw };
  // Empty array is valid (user cleared all). Only fall back when key missing.
  const links = Array.isArray(raw.links)
    ? raw.links.map(sanitizeLink).filter(Boolean)
    : null;
  const accent = /^#[0-9a-fA-F]{6}$/.test(String(base.accentColor || ""))
    ? String(base.accentColor)
    : defaultSettings.accentColor;

  // migrate old displayName → greetingName
  const greetingName = String(
    base.greetingName || base.displayName || ""
  ).slice(0, 40);

  return {
    tabTitle: String(base.tabTitle || "New Tab").slice(0, 60) || "New Tab",
    searchEngine: ENGINES.includes(base.searchEngine) ? base.searchEngine : "google",
    searchPlaceholder: String(base.searchPlaceholder || "").slice(0, 60),
    clockFormat: CLOCK_FORMATS.includes(base.clockFormat) ? base.clockFormat : "24",
    showSeconds: base.showSeconds === true,
    dateFormat: DATE_FORMATS.includes(base.dateFormat) ? base.dateFormat : "long",
    greetingName,
    greetingMode: GREETING_MODES.includes(base.greetingMode) ? base.greetingMode : "auto",
    customQuote: String(base.customQuote || "").slice(0, 120),
    showGreeting: base.showGreeting !== false,
    showClock: base.showClock !== false,
    showDate: base.showDate !== false,
    showSearch: base.showSearch !== false,
    showHero: base.showHero !== false,
    showWeather: base.showWeather === true,
    weatherQuery: String(base.weatherQuery || "").slice(0, 80),
    weatherName: String(base.weatherName || "").slice(0, 80),
    weatherLat:
      base.weatherLat == null || base.weatherLat === ""
        ? null
        : Number.isFinite(Number(base.weatherLat))
          ? Number(base.weatherLat)
          : null,
    weatherLon:
      base.weatherLon == null || base.weatherLon === ""
        ? null
        : Number.isFinite(Number(base.weatherLon))
          ? Number(base.weatherLon)
          : null,
    weatherUnit: WEATHER_UNITS.includes(base.weatherUnit) ? base.weatherUnit : "celsius",
    mosaicClickable: base.mosaicClickable !== false,
    accentColor: accent,
    veilStrength: clamp(base.veilStrength ?? 70, 0, 95),
    autoUpdate: AUTO_UPDATE.includes(base.autoUpdate) ? base.autoUpdate : "check",
    lastUpdateCheckAt: Math.max(0, Number(base.lastUpdateCheckAt) || 0),
    lastUpdateApplyAt: Math.max(0, Number(base.lastUpdateApplyAt) || 0),
    lastUpdateApplyTarget: String(base.lastUpdateApplyTarget || "").slice(0, 32),
    updateAvailable: base.updateAvailable === true,
    updateAvailableVersion: String(base.updateAvailableVersion || "")
      .replace(/^v/i, "")
      .slice(0, 32),
    brandLogo: normalizeBrandLogo(base.brandLogo),
    brandLogoScale: clamp(base.brandLogoScale ?? 100, 60, 220),
    showBrandText: base.showBrandText !== false,
    leftArt: normalizeLeftArt(base.leftArt),
    heroTitle: String(base.heroTitle || defaultSettings.heroTitle).slice(0, 80),
    heroAccent: String(base.heroAccent || "").slice(0, 40),
    heroSubtitle: String(base.heroSubtitle || "").slice(0, 140),
    scales: normalizeScales(base.scales),
    linksSort: SORT_MODES.includes(base.linksSort) ? base.linksSort : "manual",
    links: links !== null ? links : defaultSettings.links.map(sanitizeLink),
  };
}

export async function loadSettings() {
  const data = await chrome.storage.local.get(KEY);
  return normalizeSettings(data[KEY] || {});
}

export async function saveSettings(partial) {
  const current = await loadSettings();
  const merged = { ...current, ...partial };
  if (partial?.scales) {
    merged.scales = { ...current.scales, ...partial.scales };
  }
  if (partial?.leftArt) {
    merged.leftArt = { ...current.leftArt, ...partial.leftArt };
  }
  const next = normalizeSettings(merged);
  await chrome.storage.local.set({ [KEY]: next });
  return next;
}

export { DEFAULT_LINKS, KEY };
