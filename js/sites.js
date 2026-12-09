import { faviconCandidates, hostFromUrl } from "./favicons.js";

/** Path labels when several products share one host (docs.google.com/…). */
const DOCS_PATH_NAMES = [
  { re: /^\/forms(\/|$)/i, name: "Google Forms" },
  { re: /^\/spreadsheets(\/|$)/i, name: "Google Sheets" },
  { re: /^\/presentation(\/|$)/i, name: "Google Slides" },
  { re: /^\/document(\/|$)/i, name: "Google Docs" },
];

/** Friendly labels for common hosts. */
const DISPLAY_NAMES = {
  "youtube.com": "YouTube",
  "youtu.be": "YouTube",
  "github.com": "GitHub",
  "gist.github.com": "GitHub Gist",
  "mail.google.com": "Gmail",
  "gmail.com": "Gmail",
  "maps.google.com": "Google Maps",
  "google.com": "Google",
  "drive.google.com": "Google Drive",
  "docs.google.com": "Google Docs",
  "sheets.google.com": "Google Sheets",
  "slides.google.com": "Google Slides",
  "forms.google.com": "Google Forms",
  "calendar.google.com": "Google Calendar",
  "photos.google.com": "Google Photos",
  "translate.google.com": "Google Translate",
  "classroom.google.com": "Google Classroom",
  "notion.so": "Notion",
  "chatgpt.com": "ChatGPT",
  "chat.openai.com": "ChatGPT",
  "openai.com": "OpenAI",
  "x.com": "X",
  "twitter.com": "X",
  "reddit.com": "Reddit",
  "open.spotify.com": "Spotify",
  "spotify.com": "Spotify",
  "discord.com": "Discord",
  "discord.gg": "Discord",
  "wikipedia.org": "Wikipedia",
  "en.wikipedia.org": "Wikipedia",
  "netflix.com": "Netflix",
  "twitch.tv": "Twitch",
  "figma.com": "Figma",
  "linear.app": "Linear",
  "claude.ai": "Claude",
  "cursor.com": "Cursor",
  "bing.com": "Bing",
  "duckduckgo.com": "DuckDuckGo",
  "brave.com": "Brave",
  "search.brave.com": "Brave",
  "instagram.com": "Instagram",
  "facebook.com": "Facebook",
  "linkedin.com": "LinkedIn",
  "tiktok.com": "TikTok",
  "amazon.com": "Amazon",
  "amazon.co.jp": "Amazon",
  "whatsapp.com": "WhatsApp",
  "web.whatsapp.com": "WhatsApp",
  "telegram.org": "Telegram",
  "web.telegram.org": "Telegram",
  "medium.com": "Medium",
  "stackoverflow.com": "Stack Overflow",
  "npmjs.com": "npm",
  "vercel.com": "Vercel",
  "netlify.com": "Netlify",
};

function titleCaseHost(host) {
  if (!host) return "Link";
  const base = host.split(".")[0] || host;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

export function normalizeHref(raw) {
  let href = String(raw || "").trim();
  if (!href) return "";
  if (!/^https?:\/\//i.test(href)) href = `https://${href}`;
  try {
    const u = new URL(href);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    return u.href;
  } catch {
    return "";
  }
}

/** Human-readable site name from URL (brand map → host label). */
export function siteDisplayName(url) {
  const host = hostFromUrl(url);
  if (!host) return "Link";
  try {
    const path = new URL(url).pathname || "/";
    if (host === "docs.google.com" || host === "forms.google.com") {
      for (const entry of DOCS_PATH_NAMES) {
        if (entry.re.test(path)) return entry.name;
      }
      if (host === "forms.google.com") return "Google Forms";
    }
  } catch {
    /* fall through */
  }
  if (DISPLAY_NAMES[host]) return DISPLAY_NAMES[host];
  const parts = host.split(".");
  if (parts.length >= 3) {
    const parent = parts.slice(-2).join(".");
    if (DISPLAY_NAMES[parent]) return DISPLAY_NAMES[parent];
  }
  return titleCaseHost(host);
}

export function titlesMatchAuto(title, url) {
  const auto = siteDisplayName(url);
  return String(title || "").trim().toLocaleLowerCase() === auto.toLocaleLowerCase();
}

function rgbToHex(r, g, b) {
  const h = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return { h: h * 360, s, l };
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return {
    r: (r + m) * 255,
    g: (g + m) * 255,
    b: (b + m) * 255,
  };
}

/** Dark tile background that complements a brand RGB. */
export function tileColorFromRgb(r, g, b) {
  const { h, s } = rgbToHsl(r, g, b);
  const sat = Math.min(0.52, Math.max(0.28, s * 0.85 + 0.12));
  const lit = 0.16 + Math.min(0.08, s * 0.08);
  const out = hslToRgb(h, sat, lit);
  return rgbToHex(out.r, out.g, out.b);
}

/** Stable fallback when favicon can't be sampled. */
export function tileColorFromHost(url) {
  const host = hostFromUrl(url) || "link";
  let hash = 0;
  for (let i = 0; i < host.length; i += 1) {
    hash = (hash * 31 + host.charCodeAt(i)) >>> 0;
  }
  const h = hash % 360;
  const out = hslToRgb(h, 0.38, 0.18);
  return rgbToHex(out.r, out.g, out.b);
}

function sampleCanvasColor(ctx, w, h) {
  const { data } = ctx.getImageData(0, 0, w, h);
  let best = null;
  let bestScore = -1;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 140) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    // Skip near-white / near-black chrome in icons
    if (max > 245 && min > 230) continue;
    if (max < 28) continue;
    const { s, l } = rgbToHsl(r, g, b);
    const score = s * 1.4 + (1 - Math.abs(l - 0.45)) * 0.6;
    if (score > bestScore) {
      bestScore = score;
      best = { r, g, b };
    }
    sumR += r;
    sumG += g;
    sumB += b;
    count += 1;
  }

  if (best && bestScore > 0.35) return best;
  if (count > 0) {
    return { r: sumR / count, g: sumG / count, b: sumB / count };
  }
  return null;
}

/**
 * Sample favicon pixels → dark complementary tile background.
 * Uses extension fetch (host perms) so canvas isn't CORS-tainted.
 */
export async function suggestTileColor(url) {
  const href = normalizeHref(url);
  if (!href) return tileColorFromHost(url);

  for (const src of faviconCandidates(href)) {
    try {
      const res = await fetch(src, { credentials: "omit" });
      if (!res.ok) continue;
      const blob = await res.blob();
      if (!blob.size || !(blob.type.startsWith("image/") || blob.type === "application/octet-stream" || !blob.type)) {
        // ico often comes as octet-stream
      }
      const bitmap = await createImageBitmap(blob);
      const size = 48;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) continue;
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(bitmap, 0, 0, size, size);
      bitmap.close?.();
      const sample = sampleCanvasColor(ctx, size, size);
      if (sample) return tileColorFromRgb(sample.r, sample.g, sample.b);
    } catch {
      /* try next candidate */
    }
  }
  return tileColorFromHost(href);
}
