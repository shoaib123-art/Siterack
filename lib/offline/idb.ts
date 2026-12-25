"use client";

import {
  enqueueOfflineRecord,
  flushOfflineQueue,
  type FlushResult,
  type SyncQueueItem,
  type SyncRecordType,
  type SyncStorageAdapter,
} from "./sync-queue";

const DB_NAME = "sitetrack_offline_v1";
const DB_VERSION = 1;
const STORE_QUEUE = "sync_queue";

export const SYNC_EVENT = "sitetrack:sync-updated";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: "clientId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open offline DB"));
  });
}

export const browserSyncStorage: SyncStorageAdapter = {
  async getAll(): Promise<SyncQueueItem[]> {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_QUEUE, "readonly");
        const req = tx.objectStore(STORE_QUEUE).getAll();
        req.onsuccess = () => {
          const rows = (req.result as SyncQueueItem[]) ?? [];
          resolve(rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  },
  async put(item: SyncQueueItem): Promise<void> {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readwrite");
      tx.objectStore(STORE_QUEUE).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },
  async remove(clientId: string): Promise<void> {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readwrite");
      tx.objectStore(STORE_QUEUE).delete(clientId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },
};

function notifySyncChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  }
}

export async function queueOfflineChange<T>(input: {
  clientId?: string;
  dedupeKey: string;
  type: SyncRecordType;
  endpoint: string;
  payload: T;
}): Promise<SyncQueueItem<T>> {
  const item = await enqueueOfflineRecord(browserSyncStorage, input);
  notifySyncChange();
  return item;
}

export async function getPendingSyncCount(): Promise<number> {
  const items = await browserSyncStorage.getAll();
  return items.length;
}

async function sendQueuedItem(item: SyncQueueItem): Promise<{ ok: boolean; error?: string }> {
  if (item.type === "dpr_photo") {
    const p = item.payload as {
      projectId: string;
      dprId: string;
      caption: string;
      activityId?: string;
      lat?: string;
      lng?: string;
      file: Blob;
      fileName: string;
    };
    const fd = new FormData();
    fd.append("projectId", p.projectId);
    fd.append("dprId", p.dprId);
    fd.append("caption", p.caption);
    if (p.activityId) fd.append("activityId", p.activityId);
    if (p.lat) fd.append("lat", p.lat);
    if (p.lng) fd.append("lng", p.lng);
    fd.append("file", p.file, p.fileName || "site-photo.jpg");

    const res = await fetch(item.endpoint, { method: "POST", body: fd });
    if (res.ok) return { ok: true };
    const err = await res.json().catch(() => ({}));
    return { ok: false, error: (err as { error?: string }).error ?? `HTTP ${res.status}` };
  }

  const res = await fetch(item.endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(item.payload),
  });
  if (res.ok) return { ok: true };
  const err = await res.json().catch(() => ({}));
  return { ok: false, error: (err as { error?: string }).error ?? `HTTP ${res.status}` };
}

export async function runBrowserSync(): Promise<FlushResult> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    const remaining = await getPendingSyncCount();
    return { synced: 0, failed: 0, remaining };
  }
  const result = await flushOfflineQueue(browserSyncStorage, sendQueuedItem);
  notifySyncChange();
  return result;
}
