import { unzipSync } from "./vendor/fflate.mjs";

const GITHUB_REPO = "Dark-StarFace/DarkMosaic";
const RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
const VERSION_RAW = `https://raw.githubusercontent.com/${GITHUB_REPO}/main/VERSION`;
const RELEASES_PAGE = `https://github.com/${GITHUB_REPO}/releases`;
const ZIP_MAIN = `https://github.com/${GITHUB_REPO}/archive/refs/heads/main.zip`;
const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
const CHECK_INTERVAL_INSTALL_MS = 6 * 60 * 60 * 1000;
const HANDLE_DB = "darkmosaic-fs";
const HANDLE_STORE = "handles";
const HANDLE_KEY = "installDir";

export function isStoreInstall() {
  try {
    return Boolean(chrome.runtime.getManifest().update_url);
  } catch {
    return false;
  }
}

export function localVersion() {
  try {
    return chrome.runtime.getManifest().version || "0.0.0";
  } catch {
    return "0.0.0";
  }
}

export function versionTuple(v) {
  const parts = [];
  for (const chunk of String(v || "").replace(/^v/i, "").split(".")) {
    const num = Number.parseInt(chunk.replace(/[^\d].*$/, ""), 10);
    parts.push(Number.isFinite(num) ? num : 0);
  }
  return parts.length ? parts : [0];
}

export function isNewer(remote, local) {
  const a = versionTuple(remote);
  const b = versionTuple(local);
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i += 1) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
    },
  });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return (await res.text()).trim();
}

function pickReleaseZipAsset(assets) {
  const prefer = [];
  const fallback = [];
  for (const asset of assets || []) {
    const name = String(asset.name || "").toLowerCase();
    const url = String(asset.browser_download_url || "");
    const digest = String(asset.digest || "");
    if (!url) continue;
    if (name.startsWith("darkmosaic-") && name.endsWith(".zip")) {
      prefer.push({ url, digest });
    } else if (name.endsWith(".zip") && !name.includes("source")) {
      fallback.push({ url, digest });
    }
  }
  return prefer[0] || fallback[0] || { url: "", digest: "" };
}

export function isPackagedReleaseZip(url) {
  const value = String(url || "");
  if (!value) return false;
  if (/\/releases\/download\/[^/]+\/[Dd]ark[Mm]osaic-.*\.zip$/i.test(value)) return true;
  if (/[Dd]ark[Mm]osaic-\d+\.\d+\.\d+\.zip/i.test(value)) return true;
  return false;
}

export function parseSha256Digest(digest) {
  const m = String(digest || "").trim().match(/^sha256:([a-f0-9]{64})$/i);
  return m ? m[1].toLowerCase() : "";
}

async function sha256Hex(bytes) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * @returns {Promise<{
 *   local: string,
 *   remote: string,
 *   newer: boolean,
 *   htmlUrl: string,
 *   zipUrl: string,
 *   zipDigest: string,
 *   source: "release"|"branch",
 * }>}
 */
export async function checkForUpdates() {
  const local = localVersion();

  try {
    const data = await fetchJson(RELEASES_API);
    const remote = String(data.tag_name || "").replace(/^v/i, "");
    const htmlUrl = data.html_url || RELEASES_PAGE;
    const asset = pickReleaseZipAsset(data.assets);
    let zipUrl = asset.url;
    let zipDigest = asset.digest || "";
    if (!zipUrl && remote) {
      zipUrl = `https://github.com/${GITHUB_REPO}/archive/refs/tags/v${remote}.zip`;
      zipDigest = "";
    }
    if (!zipUrl) {
      zipUrl = ZIP_MAIN;
      zipDigest = "";
    }
    return {
      local,
      remote,
      newer: isNewer(remote, local),
      htmlUrl,
      zipUrl,
      zipDigest,
      source: "release",
    };
  } catch (error) {
    if (error?.status && error.status !== 404) throw error;
  }

  const remote = (await fetchText(VERSION_RAW)).replace(/^v/i, "");
  return {
    local,
    remote,
    newer: isNewer(remote, local),
    htmlUrl: RELEASES_PAGE,
    zipUrl: ZIP_MAIN,
    zipDigest: "",
    source: "branch",
  };
}

export function shouldSilentCheck(lastCheckAt, autoUpdate = "check") {
  const mode = autoUpdate || "check";
  if (mode === "off") return false;
  const last = Number(lastCheckAt) || 0;
  const interval = mode === "install" ? CHECK_INTERVAL_INSTALL_MS : CHECK_INTERVAL_MS;
  return Date.now() - last >= interval;
}

/** Saved folder with write already granted — no picker / no permission prompt. */
export async function tryGetGrantedInstallDir() {
  try {
    const saved = await loadInstallDirHandle();
    if (!saved) return null;
    const state = await saved.queryPermission({ mode: "readwrite" });
    if (state !== "granted") return null;
    await saved.getFileHandle("manifest.json");
    return saved;
  } catch {
    return null;
  }
}

function openHandleDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(HANDLE_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HANDLE_STORE)) {
        db.createObjectStore(HANDLE_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveInstallDirHandle(handle) {
  const db = await openHandleDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(HANDLE_STORE, "readwrite");
    tx.objectStore(HANDLE_STORE).put(handle, HANDLE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function loadInstallDirHandle() {
  const db = await openHandleDb();
  const handle = await new Promise((resolve, reject) => {
    const tx = db.transaction(HANDLE_STORE, "readonly");
    const req = tx.objectStore(HANDLE_STORE).get(HANDLE_KEY);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return handle;
}

async function ensureReadWrite(handle, { allowPrompt = true } = {}) {
  const opts = { mode: "readwrite" };
  let state = await handle.queryPermission(opts);
  if (state === "granted") return true;
  if (!allowPrompt) return false;
  state = await handle.requestPermission(opts);
  return state === "granted";
}

async function pickInstallDir() {
  if (!window.showDirectoryPicker) {
    throw new Error("This Chrome build cannot pick folders for in-app update");
  }
  const handle = await window.showDirectoryPicker({
    id: "darkmosaic-install",
    mode: "readwrite",
  });
  try {
    await handle.getFileHandle("manifest.json");
  } catch {
    throw new Error("Pick the DarkMosaic folder that contains manifest.json (same folder you Load unpacked)");
  }
  if (!(await ensureReadWrite(handle))) {
    throw new Error("Write permission denied for that folder — click Allow when Chrome asks");
  }
  await saveInstallDirHandle(handle);
  return handle;
}

async function getInstallDir({ forcePick = false, allowPick = true } = {}) {
  if (!forcePick) {
    try {
      const saved = await loadInstallDirHandle();
      if (saved) {
        if (!(await ensureReadWrite(saved, { allowPrompt: allowPick }))) {
          if (!allowPick) {
            throw new Error("Install folder permission not granted yet — use Update now once");
          }
          throw new Error("Write permission denied — click Allow, or pick the folder again");
        }
        await saved.getFileHandle("manifest.json");
        return saved;
      }
    } catch (error) {
      if (!allowPick) throw error;
      if (error?.message?.includes("permission")) throw error;
    }
  }
  if (!allowPick) {
    throw new Error("No install folder saved yet — use Update now once to choose it");
  }
  return pickInstallDir();
}

export function isSafeZipPath(relPath) {
  const n = String(relPath || "").replace(/\\/g, "/");
  if (!n || n.endsWith("/")) return false;
  if (n.startsWith("/") || /^[a-zA-Z]:/.test(n)) return false;
  const parts = n.split("/");
  if (parts.some((p) => !p || p === "." || p === "..")) return false;
  return true;
}

function normalizeZipEntries(files) {
  const names = Object.keys(files).filter((n) => n && !n.endsWith("/"));
  let mapped;
  if (names.includes("manifest.json")) {
    mapped = Object.fromEntries(names.map((n) => [n, files[n]]));
  } else {
    const top = new Set(names.map((n) => n.replace(/\\/g, "/").split("/")[0]).filter(Boolean));
    if (top.size !== 1) {
      throw new Error("ZIP layout not recognized (no root manifest.json). Use DarkMosaic-x.y.z.zip, not Source code.");
    }
    const prefix = `${[...top][0]}/`;
    mapped = {};
    for (const name of names) {
      const norm = name.replace(/\\/g, "/");
      if (!norm.startsWith(prefix)) continue;
      const rel = norm.slice(prefix.length);
      if (!rel || rel.endsWith("/")) continue;
      mapped[rel] = files[name];
    }
  }

  const out = {};
  for (const [rel, data] of Object.entries(mapped)) {
    const path = rel.replace(/\\/g, "/");
    if (!isSafeZipPath(path)) {
      throw new Error(`ZIP contains unsafe path: ${path}`);
    }
    out[path] = data;
  }
  if (!out["manifest.json"]) {
    throw new Error("ZIP missing manifest.json after normalize");
  }
  return out;
}

async function writeEntry(dirHandle, relPath, data) {
  if (!isSafeZipPath(relPath)) {
    throw new Error(`Refusing unsafe path: ${relPath}`);
  }
  const parts = relPath.split("/").filter(Boolean);
  let current = dirHandle;
  for (let i = 0; i < parts.length - 1; i += 1) {
    current = await current.getDirectoryHandle(parts[i], { create: true });
  }
  const fileHandle = await current.getFileHandle(parts[parts.length - 1], { create: true });
  const writable = await fileHandle.createWritable();
  try {
    await writable.write(data);
  } finally {
    await writable.close();
  }
}

async function readTextFile(dirHandle, relPath) {
  const parts = relPath.split("/").filter(Boolean);
  let current = dirHandle;
  for (let i = 0; i < parts.length - 1; i += 1) {
    current = await current.getDirectoryHandle(parts[i]);
  }
  const fileHandle = await current.getFileHandle(parts[parts.length - 1]);
  const file = await fileHandle.getFile();
  return (await file.text()).trim();
}

/**
 * Download release ZIP, write into the unpacked install folder, reload extension.
 * Manual Update now: picks folder first (user gesture).
 * Auto-install: allowPick=false — only uses a previously granted folder handle.
 * When expectedDigest is set, SHA-256 must match (required for auto-install).
 */
export async function applyUpdateFromZip(
  zipUrl,
  {
    onStatus,
    expectedVersion,
    expectedDigest = "",
    allowPick = true,
    requireDigest = false,
  } = {}
) {
  if (!zipUrl) throw new Error("No download URL");
  if (!isPackagedReleaseZip(zipUrl)) {
    throw new Error("No packaged DarkMosaic-*.zip on this release — use Download ZIP / extract manually");
  }

  const wantHash = parseSha256Digest(expectedDigest);
  if (requireDigest && !wantHash) {
    throw new Error("Auto-install requires a GitHub SHA-256 digest — use Update now");
  }

  if (allowPick) {
    onStatus?.("Choose the DarkMosaic folder (the one with manifest.json)…");
  } else {
    onStatus?.("Using saved install folder…");
  }
  const dir = await getInstallDir({ allowPick });

  onStatus?.("Downloading update…");
  const res = await fetch(zipUrl, { cache: "no-store", redirect: "follow" });
  if (!res.ok) throw new Error(`Download failed (HTTP ${res.status})`);
  const contentType = String(res.headers.get("content-type") || "");
  const buffer = new Uint8Array(await res.arrayBuffer());
  if (buffer.byteLength < 64) throw new Error("Download empty — try Download ZIP fallback");
  if (contentType.includes("text/html")) {
    throw new Error("Download returned a web page, not a ZIP — check GitHub permissions / URL");
  }

  if (wantHash) {
    onStatus?.("Verifying SHA-256…");
    const got = await sha256Hex(buffer);
    if (got !== wantHash) {
      throw new Error("ZIP integrity check failed (SHA-256 mismatch)");
    }
  } else if (!allowPick) {
    throw new Error("Missing release digest — auto-install blocked");
  } else {
    onStatus?.("No digest on release — skipping integrity check");
  }

  // Confirm this folder is the one Chrome actually loaded (avoids writing to IDM extract / copies).
  const running = localVersion();
  try {
    const folderManifest = JSON.parse(await readTextFile(dir, "manifest.json"));
    const folderVer = String(folderManifest.version || "").replace(/^v/i, "");
    if (folderVer && folderVer !== running) {
      throw new Error(
        `Wrong folder: disk is v${folderVer} but running extension is v${running}. Pick the exact Load unpacked folder.`
      );
    }
  } catch (error) {
    if (String(error?.message || "").startsWith("Wrong folder")) throw error;
    throw new Error("Selected folder has no readable manifest.json");
  }

  onStatus?.("Unpacking…");
  let raw;
  try {
    raw = unzipSync(buffer);
  } catch {
    throw new Error("Could not unzip download — file may be corrupt");
  }
  const files = normalizeZipEntries(raw);

  // Writing manifest.json / newtab.html mid-loop can make Chrome reload the extension
  // (new tab opens) and abort the rest of the write — leave those for last.
  const DEFER = new Set([
    "manifest.json",
    "VERSION",
    "newtab.html",
    "js/newtab.js",
    "js/updater.js",
  ]);
  const early = [];
  const late = [];
  for (const [path, data] of Object.entries(files)) {
    if (DEFER.has(path)) late.push([path, data]);
    else early.push([path, data]);
  }
  late.sort(([a], [b]) => {
    const rank = (p) => {
      if (p === "js/updater.js") return 0;
      if (p === "js/newtab.js") return 1;
      if (p === "newtab.html") return 2;
      if (p === "VERSION") return 3;
      if (p === "manifest.json") return 4;
      return 5;
    };
    return rank(a) - rank(b);
  });

  const total = early.length + late.length;
  onStatus?.(`Writing files… 0/${total} (keep this tab open)`);

  let done = 0;
  for (const [path, data] of early) {
    await writeEntry(dir, path, data);
    done += 1;
  }
  onStatus?.(`Writing files… ${done}/${total}`);

  for (const [path, data] of late) {
    await writeEntry(dir, path, data);
    done += 1;
  }

  let writtenVersion = "";
  try {
    writtenVersion = (await readTextFile(dir, "VERSION")).replace(/^v/i, "");
  } catch {
    try {
      const manifestText = await readTextFile(dir, "manifest.json");
      writtenVersion = String(JSON.parse(manifestText).version || "");
    } catch {
      writtenVersion = "";
    }
  }

  const wantVer = String(expectedVersion || "").replace(/^v/i, "");
  if (wantVer && writtenVersion && writtenVersion !== wantVer) {
    throw new Error(`Wrote unexpected version ${writtenVersion} (wanted ${wantVer})`);
  }

  const label = writtenVersion || wantVer || "?";
  onStatus?.(`Installed v${label}. Reloading…`);

  // Persist marker so the next boot can confirm success or explain a wrong-folder miss.
  try {
    const KEY = "darkmosaic.settings";
    const data = await chrome.storage.local.get(KEY);
    const cur = data[KEY] || {};
    await chrome.storage.local.set({
      [KEY]: {
        ...cur,
        lastUpdateApplyAt: Date.now(),
        lastUpdateApplyTarget: label,
      },
    });
  } catch {
    // non-fatal
  }

  // Reload immediately — no long sleep (keeps the page alive until reload is queued).
  try {
    chrome.runtime.reload();
  } catch (error) {
    throw new Error(
      `Files written (v${label}). Open chrome://extensions and click Reload. (${error?.message || "reload error"})`
    );
  }
}

export { RELEASES_PAGE, ZIP_MAIN, GITHUB_REPO };
