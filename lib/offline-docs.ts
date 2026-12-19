"use client";

const CACHE_NAME = "sitetrack-pinned-docs-v1";
const cacheKey = (docId: string) => `/__offline_doc__/${encodeURIComponent(docId)}`;

/** Downloads a private signed URL and caches its blob locally for offline viewing. */
export async function cacheDocumentOffline(docId: string, signedUrl: string): Promise<boolean> {
  if (typeof window === "undefined" || !("caches" in window)) return false;
  try {
    const res = await fetch(signedUrl);
    if (!res.ok) return false;
    const cache = await caches.open(CACHE_NAME);
    await cache.put(cacheKey(docId), res.clone());
    return true;
  } catch {
    return false;
  }
}

/** Removes a previously pinned document from offline Cache Storage. */
export async function removeOfflineDocument(docId: string): Promise<void> {
  if (typeof window === "undefined" || !("caches" in window)) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.delete(cacheKey(docId));
  } catch {
    // ignore
  }
}

/** Reads a cached offline document as a local blob URL (returns null if not cached). */
export async function getOfflineDocumentUrl(docId: string): Promise<string | null> {
  if (typeof window === "undefined" || !("caches" in window)) return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const match = await cache.match(cacheKey(docId));
    if (!match) return null;
    const blob = await match.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}
