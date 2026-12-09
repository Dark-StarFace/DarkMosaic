import { bindFavicon } from "./favicons.js";

const ASPECT = 1.35;
const PORTRAIT = 190 / 140;
const PAD = 1;

/** Fraction of viewport reserved for left widgets — mosaic stays to the right of this. */
const LEFT_SAFE = 0.46;

const GHOST_COLORS = [
  "#16161c",
  "#1a1820",
  "#14181c",
  "#1c1618",
  "#12161a",
  "#18141c",
  "#101418",
  "#1a1a16",
];

function parseHexColor(hex) {
  const raw = String(hex || "").trim().replace("#", "");
  if (raw.length === 3) {
    const r = parseInt(raw[0] + raw[0], 16);
    const g = parseInt(raw[1] + raw[1], 16);
    const b = parseInt(raw[2] + raw[2], 16);
    if ([r, g, b].some((n) => Number.isNaN(n))) return null;
    return { r, g, b };
  }
  if (raw.length === 6) {
    const r = parseInt(raw.slice(0, 2), 16);
    const g = parseInt(raw.slice(2, 4), 16);
    const b = parseInt(raw.slice(4, 6), 16);
    if ([r, g, b].some((n) => Number.isNaN(n))) return null;
    return { r, g, b };
  }
  return null;
}

function toHex({ r, g, b }) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("")}`;
}

/** Precompute link cells once per paint (ghost ambient is O(ghosts × links)). */
function linkCellsFromMap(linkAt, cols) {
  const cells = [];
  for (const [idx, item] of linkAt) {
    const rgb = parseHexColor(item.color);
    if (!rgb) continue;
    cells.push({
      row: Math.floor(idx / cols),
      col: idx % cols,
      rgb,
    });
  }
  return cells;
}

/**
 * YouTube-style cinematic bleed: sample neighbor tile colors with distance falloff.
 * Farther ghosts stay near-black; adjacent ones pick up a soft tint.
 */
function ambientForGhost(index, cols, linkCells) {
  if (!linkCells.length) {
    return {
      color: GHOST_COLORS[index % GHOST_COLORS.length],
      strength: 0,
      glow: "rgba(255,255,255,0.05)",
    };
  }
  const row = Math.floor(index / cols);
  const col = index % cols;
  let r = 0;
  let g = 0;
  let b = 0;
  let w = 0;
  for (let i = 0; i < linkCells.length; i += 1) {
    const cell = linkCells[i];
    const dr = cell.row - row;
    const dc = cell.col - col;
    const d2 = dr * dr + dc * dc;
    if (d2 < 0.06 || d2 > 7.6) continue; // ~0.25..2.75 in distance
    const weight = 1 / d2;
    r += cell.rgb.r * weight;
    g += cell.rgb.g * weight;
    b += cell.rgb.b * weight;
    w += weight;
  }
  if (w < 0.08) {
    return {
      color: GHOST_COLORS[index % GHOST_COLORS.length],
      strength: 0,
      glow: "rgba(255,255,255,0.05)",
    };
  }
  const color = toHex({ r: r / w, g: g / w, b: b / w });
  const strength = Math.min(1, w / 1.35);
  const rgb = parseHexColor(color) || { r: 20, g: 20, b: 24 };
  const alpha = 0.1 + strength * 0.42;
  return {
    color,
    strength,
    glow: `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha.toFixed(3)})`,
  };
}

/**
 * Split n items into `rows` buckets with sizes differing by at most 1.
 * Larger rows prefer the vertical center (neutral balanced silhouette).
 */
export function rowCounts(n, rows) {
  const r = Math.max(1, Math.min(rows, n));
  const base = Math.floor(n / r);
  const extra = n % r;
  const counts = Array.from({ length: r }, () => base);
  const mid = (r - 1) / 2;
  const order = Array.from({ length: r }, (_, i) => i).sort(
    (a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b
  );
  for (let i = 0; i < extra; i += 1) counts[order[i]] += 1;
  return counts.filter((c) => c > 0);
}

/**
 * Pick a row plan for any n: near-target aspect, row lengths as even as possible.
 * Neutral — no special-cases for particular counts.
 */
export function planGrid(n, targetAspect = ASPECT) {
  const count = Math.max(1, n | 0);
  const idealCols = Math.sqrt(count * targetAspect);
  const idealRows = Math.max(1, Math.round(count / idealCols));

  let best = null;
  for (let rows = 1; rows <= count; rows += 1) {
    const counts = rowCounts(count, rows);
    const cols = Math.max(...counts);
    const aspect = cols / counts.length;
    const aspectCost = Math.abs(aspect - targetAspect);
    const shapeCost = Math.abs(cols - idealCols) * 0.12 + Math.abs(counts.length - idealRows) * 0.08;
    // Prefer plans whose shortest row isn't tiny vs widest (already ≤1 diff by construction)
    const balanceCost = (cols - Math.min(...counts)) * 0.5;
    const cost = aspectCost + shapeCost + balanceCost;

    if (!best || cost < best.cost) {
      best = { rows: counts.length, cols, counts, cost };
    }
  }
  return best;
}

/**
 * Fit real links inside the RIGHT pocket only.
 * Row lengths stay balanced; each row is centered in the grid.
 */
export function layoutWall(linkCount, viewportW, viewportH) {
  const n = Math.max(1, linkCount | 0);
  const plan = planGrid(n, ASPECT);
  const cols = plan.cols;
  const rows = plan.rows;

  const zoneW = Math.max(260, viewportW * (1 - LEFT_SAFE) * 0.92);
  const zoneH = Math.max(280, viewportH * 0.8);

  const fill = Math.min(0.95, 0.7 + (n / 28) * 0.25);
  const fitW = zoneW * fill;
  const fitH = zoneH * Math.min(0.92, 0.75 + (n / 28) * 0.15);

  const sparse = Math.max(0, 1 - n / 18);
  const gap = Math.round(
    Math.max(10, Math.min(36, Math.min(zoneW, zoneH) * (0.014 + sparse * 0.03)))
  );

  let tileW = (fitW - gap * Math.max(0, cols - 1)) / cols;
  let tileH = tileW * PORTRAIT;
  const blockH = rows * tileH + gap * Math.max(0, rows - 1);
  if (blockH > fitH) {
    const s = fitH / blockH;
    tileW *= s;
    tileH *= s;
  }

  const maxW = Math.min(zoneW * 0.42, 240);
  if (tileW > maxW) {
    const s = maxW / tileW;
    tileW *= s;
    tileH *= s;
  }
  const minW = 64;
  if (tileW < minW) {
    const s = minW / tileW;
    tileW *= s;
    tileH *= s;
  }

  tileW = Math.round(tileW);
  tileH = Math.round(tileH);

  const wallCols = cols + PAD * 2;
  const wallRows = rows + PAD * 2;

  return {
    cols: wallCols,
    rows: wallRows,
    linkCols: cols,
    linkRows: rows,
    rowCounts: plan.counts,
    originCol: PAD,
    originRow: PAD,
    gap: Math.round(gap),
    tileW,
    tileH,
    capacity: wallCols * wallRows,
    signature: `${wallCols}x${wallRows}:${tileW}x${tileH}:${n}:${gap}:${plan.counts.join(",")}`,
  };
}

function createGhostTile(index, ambient) {
  const el = document.createElement("div");
  el.className = "tile is-ghost";
  el.setAttribute("aria-hidden", "true");
  const tint = ambient || {
    color: GHOST_COLORS[index % GHOST_COLORS.length],
    strength: 0,
    glow: "rgba(255,255,255,0.05)",
  };
  el.style.setProperty("--tile-bg", tint.color);
  el.style.setProperty("--ghost-strength", String(tint.strength));
  el.style.setProperty("--ghost-glow", tint.glow);
  el.style.setProperty("--ghost-shift", `${(index * 37) % 100}%`);
  return el;
}

function createLinkTile(item, { clickable, onOpen, onContext }) {
  const el = clickable ? document.createElement("a") : document.createElement("div");
  el.className = "tile";
  if (clickable) {
    el.href = item.href;
    // Same tab by default — “Open in new tab” is on the context menu
    el.addEventListener("click", (e) => {
      if (e.defaultPrevented) return;
      if (typeof onOpen === "function") onOpen(item);
    });
  }
  el.title = `${item.title} — right-click for more`;
  el.setAttribute("aria-label", clickable ? `Open ${item.title}` : item.title);
  el.style.setProperty("--tile-bg", item.color || "#1a1a1f");
  const iconScale = Math.max(60, Math.min(180, Number(item.iconScale) || 100)) / 100;
  el.style.setProperty("--tile-icon-scale", String(iconScale));
  if (item.id) el.dataset.linkId = item.id;

  el.addEventListener(
    "contextmenu",
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof onContext === "function") onContext(item, e);
    },
    true
  );

  const logoZone = document.createElement("div");
  logoZone.className = "tile-logo";

  const letter = document.createElement("span");
  letter.className = "tile-letter";
  letter.textContent = (item.title || "?").charAt(0).toUpperCase();

  const img = document.createElement("img");
  img.className = "tile-icon";
  img.alt = "";
  img.decoding = "async";
  img.loading = "lazy";
  img.draggable = false;

  logoZone.append(letter, img);

  const label = document.createElement("span");
  label.className = "label";
  label.textContent = item.title;

  // Visual face lifts on hover; outer .tile stays put so hit-testing doesn't flicker
  const face = document.createElement("div");
  face.className = "tile-face";
  face.append(logoZone, label);
  el.append(face);
  bindFavicon(img, letter, item);
  return el;
}

function playReflow(root, grew) {
  root.classList.remove("is-reflow-out", "is-reflow-in");
  void root.offsetWidth;
  root.classList.add(grew ? "is-reflow-out" : "is-reflow-in");
  const done = () => {
    root.classList.remove("is-reflow-out", "is-reflow-in");
    root.removeEventListener("animationend", done);
  };
  root.addEventListener("animationend", done);
}

export function renderMosaic(root, links, { clickable = true, onOpen, onContext } = {}) {
  if (!root) return;
  const list = Array.isArray(links) && links.length ? links : [];
  const layout = layoutWall(Math.max(list.length, 1), window.innerWidth, window.innerHeight);
  const prevSig = root.dataset.layoutSig || "";
  const prevCount = Number(root.dataset.linkCount || 0);

  root.style.setProperty("--cols", String(layout.cols));
  root.style.setProperty("--tile-w", `${layout.tileW}px`);
  root.style.setProperty("--tile-h", `${layout.tileH}px`);
  root.style.setProperty("--gap", `${layout.gap}px`);
  root.classList.toggle("is-static", !clickable);

  const linkAt = new Map();
  let cursor = 0;
  const counts = layout.rowCounts || [];
  for (let r = 0; r < counts.length && cursor < list.length; r += 1) {
    const count = counts[r];
    const offset = Math.round((layout.linkCols - count) / 2);
    for (let c = 0; c < count; c += 1) {
      const col = layout.originCol + offset + c;
      const row = layout.originRow + r;
      linkAt.set(row * layout.cols + col, list[cursor]);
      cursor += 1;
    }
  }

  const linkCells = linkCellsFromMap(linkAt, layout.cols);
  const frag = document.createDocumentFragment();
  for (let i = 0; i < layout.capacity; i += 1) {
    const item = linkAt.get(i);
    if (item) {
      frag.append(createLinkTile(item, { clickable, onOpen, onContext }));
    } else {
      frag.append(createGhostTile(i, ambientForGhost(i, layout.cols, linkCells)));
    }
  }

  root.replaceChildren(frag);
  root.dataset.layoutSig = layout.signature;
  root.dataset.linkCount = String(list.length);

  if (prevSig && prevSig !== layout.signature) {
    playReflow(root, list.length > prevCount);
  }
}
