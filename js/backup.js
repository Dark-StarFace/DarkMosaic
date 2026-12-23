import { zipSync, unzipSync, strToU8, strFromU8 } from "./vendor/fflate.mjs";
import { KEY, loadSettings, normalizeSettings } from "./storage.js";
import { listMedia, getMediaRecord, deleteMedia, putMediaRecord, MEDIA_MAX_COUNT } from "./media.js";

async function blobToU8(blob) {
  return new Uint8Array(await blob.arrayBuffer());
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function exportBackupZip() {
  const settings = await loadSettings();
  const items = await listMedia();
  /** @type {Record<string, Uint8Array>} */
  const files = {
    "settings.json": strToU8(JSON.stringify(settings, null, 2)),
    "library.json": strToU8(
      JSON.stringify(
        items.map(({ id, name, type, kind, size, created, hasThumb }) => ({
          id,
          name,
          type,
          kind,
          size,
          created,
          hasThumb,
        })),
        null,
        2
      )
    ),
  };

  for (const item of items) {
    const record = await getMediaRecord(item.id);
    if (!record?.blob) continue;
    files[`blobs/${item.id}`] = await blobToU8(record.blob);
    if (record.thumbBlob) files[`thumbs/${item.id}`] = await blobToU8(record.thumbBlob);
  }

  const zipped = zipSync(files, { level: 0 });
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(new Blob([zipped], { type: "application/zip" }), `DarkMosaic-backup-${stamp}.zip`);
}

export async function importBackupZip(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const unzipped = unzipSync(buf);
  const settingsBytes = unzipped["settings.json"];
  if (!settingsBytes) throw new Error("Backup missing settings.json");

  let raw;
  try {
    raw = JSON.parse(strFromU8(settingsBytes));
  } catch {
    throw new Error("Backup settings.json is invalid");
  }

  let libraryMeta = [];
  let replaceLibrary = false;
  if (unzipped["library.json"]) {
    try {
      libraryMeta = JSON.parse(strFromU8(unzipped["library.json"]));
    } catch {
      throw new Error("Backup library.json is invalid");
    }
    if (!Array.isArray(libraryMeta)) throw new Error("Backup library.json is invalid");
    replaceLibrary = true;
  }

  const restored = [];
  if (replaceLibrary) {
    const existing = await listMedia();
    for (const meta of libraryMeta.slice(0, MEDIA_MAX_COUNT)) {
      const id = String(meta?.id || "");
      const blobBytes = id ? unzipped[`blobs/${id}`] : null;
      if (!id || !blobBytes) continue;
      const kind = meta.kind === "video" ? "video" : "image";
      const type = String(meta.type || (kind === "video" ? "video/mp4" : "image/jpeg"));
      const blob = new Blob([blobBytes], { type });
      const thumbBytes = unzipped[`thumbs/${id}`];
      const thumbBlob = thumbBytes ? new Blob([thumbBytes], { type: "image/jpeg" }) : null;
      await putMediaRecord({
        id,
        name: String(meta.name || "Wallpaper").slice(0, 120),
        type,
        kind,
        size: blob.size,
        created: Number(meta.created) || Date.now(),
        blob,
        thumbBlob,
      });
      restored.push(id);
    }
    const keep = new Set(restored);
    for (const item of existing) {
      if (!keep.has(item.id)) await deleteMedia(item.id);
    }
  }

  const next = normalizeSettings(raw);
  if (replaceLibrary && next.leftArt?.activeId && !restored.includes(next.leftArt.activeId)) {
    next.leftArt.activeId = restored[0] || "";
    next.leftArt.hasMedia = Boolean(restored.length);
    if (!restored.length) next.leftArt.enabled = false;
  }
  await chrome.storage.local.set({ [KEY]: next });
  return loadSettings();
}
