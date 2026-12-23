/** IndexedDB library for left-panel wallpapers (multiple image/video blobs). */

const DB_NAME = "darkmosaic.media";
/** v3: ensure `library` store exists even if a prior v2 open skipped creation. */
const DB_VERSION = 3;
const LEGACY_STORE = "blobs";
const LEGACY_KEY = "leftArt";
const LIBRARY_STORE = "library";

export const MEDIA_MAX_COUNT = 16;
/** TablissNG-style: warn, do not reject. Duration is unlimited. */
export const MEDIA_LARGE_WARN_BYTES = 2 * 1024 * 1024;

const THUMB_TIMEOUT_MS = 8000;

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(LEGACY_STORE)) {
        db.createObjectStore(LEGACY_STORE);
      }
      if (!db.objectStoreNames.contains(LIBRARY_STORE)) {
        db.createObjectStore(LIBRARY_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(LIBRARY_STORE)) {
        db.close();
        reject(new Error("Wallpaper library store missing — reload extension"));
        return;
      }
      resolve(db);
    };
    req.onerror = () => reject(req.error || new Error("idb"));
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("idb tx"));
    tx.onabort = () => reject(tx.error || new Error("idb abort"));
  });
}

function withTimeout(promise, ms, label = "timeout") {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label)), ms);
    }),
  ]);
}

async function generateImageThumbnail(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await withTimeout(
      new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      }),
      THUMB_TIMEOUT_MS,
      "thumb"
    );
    const width = 240;
    const ratio = img.height / img.width || 0.56;
    const height = Math.max(1, Math.round(width * ratio));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(img, 0, 0, width, height);
    return await new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.82);
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function generateVideoThumbnail(sourceBlob, seekTo = 1) {
  const url = URL.createObjectURL(sourceBlob);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  try {
    await withTimeout(
      new Promise((resolve, reject) => {
        video.addEventListener("loadeddata", () => resolve(), { once: true });
        video.addEventListener("error", () => reject(new Error("thumb")), { once: true });
      }),
      THUMB_TIMEOUT_MS,
      "thumb"
    );
    const duration = Number.isFinite(video.duration) ? video.duration : 1;
    const target = Math.min(Math.max(seekTo, 0.05), Math.max(duration * 0.12, 0.05));
    video.currentTime = target;
    await withTimeout(
      new Promise((resolve) => {
        video.addEventListener("seeked", () => resolve(), { once: true });
      }),
      THUMB_TIMEOUT_MS,
      "thumb"
    );
    const width = 240;
    const ratio =
      video.videoWidth && video.videoHeight ? video.videoHeight / video.videoWidth : 9 / 16;
    const height = Math.max(1, Math.round(width * ratio));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(video, 0, 0, width, height);
    return await new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.82);
    });
  } finally {
    URL.revokeObjectURL(url);
    video.removeAttribute("src");
    video.load();
  }
}

async function countLibrary(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LIBRARY_STORE, "readonly");
    const req = tx.objectStore(LIBRARY_STORE).count();
    req.onsuccess = () => resolve(Number(req.result) || 0);
    req.onerror = () => reject(req.error || new Error("idb count"));
  });
}

async function readAllLibraryMeta(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LIBRARY_STORE, "readonly");
    const req = tx.objectStore(LIBRARY_STORE).getAll();
    req.onsuccess = () => {
      const items = (req.result || [])
        .map(({ blob, thumbBlob, ...meta }) => ({
          ...meta,
          hasThumb: Boolean(thumbBlob),
        }))
        .sort((a, b) => (a.created || 0) - (b.created || 0));
      resolve(items);
    };
    req.onerror = () => reject(req.error || new Error("idb list"));
  });
}

/** One-time: move old single leftArt blob into the library. */
export async function migrateLegacyLeftArt() {
  const db = await openDb();
  const legacy = await new Promise((resolve, reject) => {
    if (!db.objectStoreNames.contains(LEGACY_STORE)) {
      resolve(null);
      return;
    }
    const tx = db.transaction(LEGACY_STORE, "readonly");
    const req = tx.objectStore(LEGACY_STORE).get(LEGACY_KEY);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error("idb get"));
  });
  if (!legacy?.blob) return null;

  const existingCount = await countLibrary(db);
  if (existingCount > 0) {
    await clearLegacySlot();
    return null;
  }

  const kind =
    legacy.kind === "video" || String(legacy.mime || "").startsWith("video/") ? "video" : "image";
  let thumbBlob = null;
  try {
    thumbBlob =
      kind === "video"
        ? await generateVideoThumbnail(legacy.blob)
        : await generateImageThumbnail(legacy.blob);
  } catch {
    thumbBlob = null;
  }

  const id = crypto.randomUUID();
  const record = {
    id,
    name: String(legacy.name || "Wallpaper").slice(0, 120),
    type: legacy.mime || legacy.blob.type || (kind === "video" ? "video/mp4" : "image/jpeg"),
    kind,
    size: legacy.blob.size || 0,
    created: Number(legacy.updatedAt) || Date.now(),
    blob: legacy.blob,
    thumbBlob,
  };

  const db2 = await openDb();
  const stores = [LIBRARY_STORE];
  if (db2.objectStoreNames.contains(LEGACY_STORE)) stores.push(LEGACY_STORE);
  const tx = db2.transaction(stores, "readwrite");
  tx.objectStore(LIBRARY_STORE).put(record);
  if (stores.includes(LEGACY_STORE)) {
    tx.objectStore(LEGACY_STORE).delete(LEGACY_KEY);
  }
  await txDone(tx);
  return id;
}

async function clearLegacySlot() {
  try {
    const db = await openDb();
    if (!db.objectStoreNames.contains(LEGACY_STORE)) return;
    const tx = db.transaction(LEGACY_STORE, "readwrite");
    tx.objectStore(LEGACY_STORE).delete(LEGACY_KEY);
    await txDone(tx);
  } catch {
    /* ignore */
  }
}

/** Meta only (no blobs) — for library UI. */
export async function listMedia() {
  await migrateLegacyLeftArt().catch(() => null);
  const db = await openDb();
  return readAllLibraryMeta(db);
}

export async function getMediaRecord(id) {
  if (!id) return null;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LIBRARY_STORE, "readonly");
    const req = tx.objectStore(LIBRARY_STORE).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error("idb get"));
  });
}

export async function getMediaThumbUrl(id) {
  const record = await getMediaRecord(id);
  if (!record) return "";
  if (record.thumbBlob) return URL.createObjectURL(record.thumbBlob);
  if (record.blob && record.kind === "image") return URL.createObjectURL(record.blob);
  return "";
}

/** Generate + persist thumb if missing (best-effort; never throws). */
export async function ensureMediaThumbnail(id) {
  const record = await getMediaRecord(id);
  if (!record?.blob) return null;
  if (record.thumbBlob) return record.thumbBlob;
  try {
    const thumbBlob =
      record.kind === "video"
        ? await generateVideoThumbnail(record.blob)
        : await generateImageThumbnail(record.blob);
    if (!(thumbBlob instanceof Blob)) return null;
    const db = await openDb();
    const tx = db.transaction(LIBRARY_STORE, "readwrite");
    tx.objectStore(LIBRARY_STORE).put({ ...record, thumbBlob });
    await txDone(tx);
    return thumbBlob;
  } catch {
    return null;
  }
}

async function maybeResizeImage(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const maxSide = 1600;
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const blob = await new Promise((resolve) => {
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.84);
    });
    if (blob instanceof Blob && blob.size > 0) return blob;
  } catch {
    /* fall through — keep original file */
  }
  return file;
}

export async function addMedia(file) {
  const isVideo =
    String(file.type || "").startsWith("video/") || /\.(mp4|webm|mov|mkv)$/i.test(file.name);
  const isImage =
    String(file.type || "").startsWith("image/") ||
    /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);
  if (!isVideo && !isImage) throw new Error("Pick a video or image file");

  const existing = await listMedia();
  if (existing.length >= MEDIA_MAX_COUNT) {
    throw new Error(`Library full (max ${MEDIA_MAX_COUNT})`);
  }

  const kind = isVideo ? "video" : "image";
  // Persist first — never block save on thumbnail generation
  const blob = isVideo ? file : await maybeResizeImage(file);
  if (!(blob instanceof Blob) || blob.size <= 0) {
    throw new Error("Could not read that file");
  }

  const id = crypto.randomUUID();
  const record = {
    id,
    name: String(file.name || "Wallpaper").slice(0, 120),
    type: blob.type || file.type || (kind === "video" ? "video/mp4" : "image/jpeg"),
    kind,
    size: blob.size || file.size || 0,
    created: Date.now(),
    blob,
    thumbBlob: null,
  };

  try {
    const db = await openDb();
    const tx = db.transaction(LIBRARY_STORE, "readwrite");
    tx.objectStore(LIBRARY_STORE).put(record);
    await txDone(tx);
  } catch (err) {
    const name = err?.name || err?.error?.name || "";
    if (name === "QuotaExceededError" || /quota/i.test(String(err?.message || err))) {
      throw new Error("Not enough browser storage for that file");
    }
    throw err;
  }

  // Best-effort thumb after save (timeout so seek/decode can't hang the UI)
  try {
    const thumbBlob =
      kind === "video"
        ? await generateVideoThumbnail(blob)
        : await generateImageThumbnail(blob);
    if (thumbBlob instanceof Blob) {
      const db2 = await openDb();
      const fresh = await getMediaRecord(id);
      if (fresh?.blob) {
        const tx2 = db2.transaction(LIBRARY_STORE, "readwrite");
        tx2.objectStore(LIBRARY_STORE).put({ ...fresh, thumbBlob });
        await txDone(tx2);
        record.thumbBlob = thumbBlob;
      }
    }
  } catch {
    /* thumb optional */
  }

  const { blob: _b, thumbBlob: _t, ...meta } = record;
  return meta;
}

export async function deleteMedia(id) {
  if (!id) return;
  const db = await openDb();
  const tx = db.transaction(LIBRARY_STORE, "readwrite");
  tx.objectStore(LIBRARY_STORE).delete(id);
  await txDone(tx);
}

export async function putMediaRecord(record) {
  if (!record?.id || !(record.blob instanceof Blob)) {
    throw new Error("Invalid media record");
  }
  const db = await openDb();
  const tx = db.transaction(LIBRARY_STORE, "readwrite");
  tx.objectStore(LIBRARY_STORE).put(record);
  await txDone(tx);
}

export async function clearLibrary() {
  const items = await listMedia();
  await Promise.all(items.map((m) => deleteMedia(m.id)));
  await clearLegacySlot();
}

export function libraryBytes(items = []) {
  return items.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
}

/** @deprecated — single-slot API kept for migration callers */
export async function saveLeftArtBlob(blob, meta = {}) {
  const file = new File([blob], meta.name || "wallpaper", {
    type: blob.type || meta.mime || "application/octet-stream",
  });
  return addMedia(file);
}

export async function loadLeftArtBlob() {
  await migrateLegacyLeftArt().catch(() => null);
  const items = await listMedia();
  if (!items.length) return null;
  const newest = items[items.length - 1];
  return getMediaRecord(newest.id);
}

export async function clearLeftArtBlob() {
  const items = await listMedia();
  await Promise.all(items.map((m) => deleteMedia(m.id)));
  await clearLegacySlot();
}
