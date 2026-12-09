/** Lightweight IndexedDB for left-panel wallpaper (image/video blobs). */

const DB_NAME = "darkmosaic.media";
const STORE = "blobs";
const KEY = "leftArt";

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("idb"));
  });
}

export async function saveLeftArtBlob(blob, meta = {}) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(
      {
        blob,
        mime: blob.type || meta.mime || "",
        kind: meta.kind || (String(blob.type || "").startsWith("video/") ? "video" : "image"),
        name: String(meta.name || "").slice(0, 120),
        updatedAt: Date.now(),
      },
      KEY
    );
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error("idb put"));
  });
}

export async function loadLeftArtBlob() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(KEY);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error("idb get"));
  });
}

export async function clearLeftArtBlob() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(KEY);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error("idb del"));
  });
}
