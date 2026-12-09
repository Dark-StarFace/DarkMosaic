/**
 * Official / tab-like icons where Google proxies often return the wrong or
 * low-res mark. Keep this list product-neutral (well-known public CDNs only).
 */
const SITE_ICONS = {
  "mail.google.com": "https://ssl.gstatic.com/ui/v1/icons/mail/rfr/gmail.ico",
  "gmail.com": "https://ssl.gstatic.com/ui/v1/icons/mail/rfr/gmail.ico",
  "drive.google.com":
    "https://ssl.gstatic.com/images/branding/product/2x/drive_2020q4_48dp.png",
  "docs.google.com": "https://ssl.gstatic.com/docs/documents/images/kix-favicon7.ico",
  "sheets.google.com": "https://ssl.gstatic.com/docs/spreadsheets/favicon3.ico",
  "slides.google.com": "https://ssl.gstatic.com/docs/presentations/images/favicon5.ico",
  "forms.google.com":
    "https://ssl.gstatic.com/images/branding/product/2x/forms_2020q4_48dp.png",
  "photos.google.com": "https://ssl.gstatic.com/images/branding/product/2x/photos_48dp.png",
  "translate.google.com": "https://ssl.gstatic.com/translate/favicon.ico",
  "classroom.google.com": "https://ssl.gstatic.com/classroom/favicon.ico",
  "calendar.google.com": "https://calendar.google.com/googlecalendar/images/favicons/v1/favicon.ico",
  "maps.google.com": "https://www.google.com/images/branding/product/2x/maps_96dp.png",
  "youtube.com": "https://www.gstatic.com/youtube/img/branding/favicon/favicon_144x144.png",
  "youtu.be": "https://www.gstatic.com/youtube/img/branding/favicon/favicon_144x144.png",
  "m.youtube.com": "https://www.gstatic.com/youtube/img/branding/favicon/favicon_144x144.png",
  "github.com": "https://github.githubassets.com/favicons/favicon.svg",
  "gist.github.com": "https://github.githubassets.com/favicons/favicon.svg",
  "chatgpt.com": "https://openai.com/favicon.ico",
  "chat.openai.com": "https://openai.com/favicon.ico",
  "openai.com": "https://openai.com/favicon.ico",
};

/** Path-specific Google Workspace icons (same host, different product). */
const DOCS_PATH_ICONS = [
  {
    re: /^\/forms(\/|$)/i,
    icon: "https://ssl.gstatic.com/images/branding/product/2x/forms_2020q4_48dp.png",
  },
  {
    re: /^\/spreadsheets(\/|$)/i,
    icon: "https://ssl.gstatic.com/docs/spreadsheets/favicon3.ico",
  },
  {
    re: /^\/presentation(\/|$)/i,
    icon: "https://ssl.gstatic.com/docs/presentations/images/favicon5.ico",
  },
  {
    re: /^\/document(\/|$)/i,
    icon: "https://ssl.gstatic.com/docs/documents/images/kix-favicon7.ico",
  },
];

export function hostFromUrl(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

/** Brand override for host / Workspace path (Forms lives under docs.google.com/forms). */
export function brandIconForUrl(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "docs.google.com" || host === "docs.google") {
      const path = parsed.pathname || "/";
      for (const entry of DOCS_PATH_ICONS) {
        if (entry.re.test(path)) return entry.icon;
      }
    }
    if (host === "forms.google.com") return SITE_ICONS["forms.google.com"];
    // maps.google.com and google.com/maps
    if (host === "google.com" && /^\/maps(\/|$)/i.test(parsed.pathname || "")) {
      return SITE_ICONS["maps.google.com"];
    }
    return SITE_ICONS[host] || "";
  } catch {
    return "";
  }
}

/**
 * Path-aware lookup for favicon proxies.
 * Portal apps under a shared host (e.g. /app/… on an org domain) often need
 * the path prefix — bare origin/ returns the parent site's icon.
 */
function pathAwareLookup(parsed) {
  const parts = String(parsed.pathname || "/")
    .split("/")
    .filter(Boolean);
  if (!parts.length) return `${parsed.origin}/`;
  const depth = Math.min(2, parts.length);
  return `${parsed.origin}/${parts.slice(0, depth).join("/")}/`;
}

function faviconLookupUrl(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "gmail.com" || host === "mail.google.com") {
      return "https://mail.google.com/";
    }
    if (host === "docs.google.com" && parsed.pathname && parsed.pathname !== "/") {
      return `${parsed.origin}${parsed.pathname.split("/").slice(0, 3).join("/")}`;
    }
    return pathAwareLookup(parsed);
  } catch {
    return String(url || "");
  }
}

/**
 * Hosts we may fetch() under host_permissions (pixel sample for tile color).
 * Arbitrary site /favicon.ico is OK for <img>, but fetch() spams CORS errors.
 */
function isFetchSafeFaviconHost(hostname) {
  const h = String(hostname || "").toLowerCase();
  return (
    h === "www.google.com" ||
    h === "t2.gstatic.com" ||
    h === "ssl.gstatic.com" ||
    h.endsWith(".gstatic.com") ||
    h === "calendar.google.com" ||
    h === "github.githubassets.com" ||
    h === "openai.com"
  );
}

export function isFetchSafeFaviconUrl(src) {
  if (!src) return false;
  if (src.startsWith("data:") || src.startsWith("blob:")) return true;
  try {
    return isFetchSafeFaviconHost(new URL(src).hostname);
  } catch {
    return false;
  }
}

/**
 * Ordered favicon candidates for <img> display.
 * Brand → path-aware V2/s2 (prefer page/app icon over parent org) →
 * path /favicon.ico → origin /favicon.ico → larger sizes last.
 */
export function faviconCandidates(url) {
  const out = [];
  const push = (src) => {
    if (src && !out.includes(src)) out.push(src);
  };
  try {
    const host = hostFromUrl(url);
    const lookup = faviconLookupUrl(url);
    const parsed = new URL(url);
    const pathLookup = pathAwareLookup(parsed);
    const parts = String(parsed.pathname || "/")
      .split("/")
      .filter(Boolean);

    push(brandIconForUrl(url));

    // Path-aware proxies first — prefer larger sizes for mosaic clarity
    push(
      `https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${encodeURIComponent(lookup)}&size=256`
    );
    push(
      `https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${encodeURIComponent(lookup)}&size=128`
    );
    push(
      `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(lookup)}&sz=256`
    );
    push(
      `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(lookup)}&sz=128`
    );
    push(
      `https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${encodeURIComponent(lookup)}&size=64`
    );
    push(
      `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(lookup)}&sz=64`
    );

    if (parts.length) {
      const base = pathLookup.endsWith("/") ? pathLookup : `${pathLookup}/`;
      push(`${base}favicon.ico`);
    }
    // Origin favicon last among ico probes — often the parent org mark
    push(`${parsed.origin}/favicon.ico`);

    push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`);
    push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`);
  } catch {
    /* ignore */
  }
  return out;
}

/** Candidates safe to fetch() for tile-color sampling (no CORS noise). */
export function faviconSampleCandidates(url) {
  return faviconCandidates(url).filter(isFetchSafeFaviconUrl);
}

export function faviconUrl(url) {
  return faviconCandidates(url)[0] || "";
}

/**
 * Resolve icon for a link.
 * iconMode: auto | letter | custom (iconCustom = http(s) or data URL)
 */
export function resolveLinkIcon(link) {
  const mode = link?.iconMode || "auto";
  const custom = String(link?.iconCustom || "").trim();
  if (mode === "letter") return { mode: "letter", src: "" };
  if (mode === "custom" && custom) return { mode: "custom", src: custom };
  return { mode: "auto", src: faviconUrl(link?.href || "") };
}

/** Attach favicon / custom icon with letter fallback. */
export function bindFavicon(img, letterEl, urlOrLink) {
  const link =
    typeof urlOrLink === "string" ? { href: urlOrLink, iconMode: "auto" } : urlOrLink || {};
  const resolved = resolveLinkIcon(link);

  const showLetter = () => {
    if (letterEl) letterEl.hidden = false;
    img.hidden = true;
    img.removeAttribute("src");
  };

  const showImg = (src) => {
    img.hidden = false;
    if (letterEl) letterEl.hidden = true;
    img.src = src;
  };

  if (resolved.mode === "letter") {
    showLetter();
    return;
  }

  if (resolved.mode === "custom") {
    img.onload = () => {
      if (letterEl) letterEl.hidden = true;
      img.hidden = false;
    };
    img.onerror = showLetter;
    showImg(resolved.src);
    return;
  }

  const candidates = faviconCandidates(link.href || "");
  let i = 0;
  const tryNext = () => {
    if (i >= candidates.length) {
      showLetter();
      return;
    }
    showImg(candidates[i]);
    i += 1;
  };
  img.onload = () => {
    if (letterEl) letterEl.hidden = true;
    img.hidden = false;
  };
  img.onerror = tryNext;
  tryNext();
}
