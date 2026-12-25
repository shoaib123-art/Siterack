// Pure, testable offline sync queue & conflict resolver (SPEC S7)

export type SyncRecordType = "dpr_save" | "dpr_photo" | "progress_qty";

export interface SyncQueueItem<T = Record<string, unknown>> {
  clientId: string; // unique ID per record so nothing is duplicated
  dedupeKey: string; // e.g. "dpr:<projectId>:<date>" or "photo:<clientId>"
  type: SyncRecordType;
  endpoint: string;
  payload: T;
  createdAt: string;
  updatedAt: string;
  attempts: number;
  lastError: string | null;
}

export interface SyncStorageAdapter {
  getAll(): Promise<SyncQueueItem[]>;
  put(item: SyncQueueItem): Promise<void>;
  remove(clientId: string): Promise<void>;
}

export interface FlushResult {
  synced: number;
  failed: number;
  remaining: number;
}

export interface TextConflict {
  hasConflict: boolean;
  localText: string;
  serverText: string;
}

/** In-memory adapter used in unit tests or environments without IndexedDB. */
export function createMemorySyncStorage(): SyncStorageAdapter {
  const map = new Map<string, SyncQueueItem>();
  return {
    async getAll() {
      return [...map.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    async put(item) {
      map.set(item.clientId, item);
    },
    async remove(clientId) {
      map.delete(clientId);
    },
  };
}

/**
 * Enqueue a record offline. If an item with the same dedupeKey already exists,
 * update its payload in place while keeping the same unique clientId so nothing duplicates.
 */
export async function enqueueOfflineRecord<T>(
  storage: SyncStorageAdapter,
  input: {
    clientId?: string;
    dedupeKey: string;
    type: SyncRecordType;
    endpoint: string;
    payload: T;
  },
): Promise<SyncQueueItem<T>> {
  const existingAll = await storage.getAll();
  const existing = existingAll.find((it) => it.dedupeKey === input.dedupeKey);
  const now = new Date().toISOString();

  const item: SyncQueueItem<T> = {
    clientId: existing?.clientId ?? input.clientId ?? crypto.randomUUID(),
    dedupeKey: input.dedupeKey,
    type: input.type,
    endpoint: input.endpoint,
    payload: input.payload,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    attempts: existing?.attempts ?? 0,
    lastError: null,
  };

  await storage.put(item as SyncQueueItem);
  return item;
}

/**
 * Flush all pending offline items in FIFO order.
 * If an item fails (network error or non-2xx), increment attempts, keep it in the queue for retry.
 */
export async function flushOfflineQueue(
  storage: SyncStorageAdapter,
  sender: (item: SyncQueueItem) => Promise<{ ok: boolean; error?: string }>,
): Promise<FlushResult> {
  const items = await storage.getAll();
  let synced = 0;
  let failed = 0;

  for (const item of items) {
    try {
      const res = await sender(item);
      if (res.ok) {
        await storage.remove(item.clientId);
        synced += 1;
      } else {
        await storage.put({
          ...item,
          attempts: item.attempts + 1,
          lastError: res.error ?? "Sync failed — will retry",
          updatedAt: new Date().toISOString(),
        });
        failed += 1;
      }
    } catch (err) {
      await storage.put({
        ...item,
        attempts: item.attempts + 1,
        lastError: err instanceof Error ? err.message : "Network error — will retry",
        updatedAt: new Date().toISOString(),
      });
      failed += 1;
    }
  }

  const remaining = (await storage.getAll()).length;
  return { synced, failed, remaining };
}

/**
 * SPEC S7: If the same text field was edited both offline and on the server,
 * keep both versions so the user can choose which to keep.
 */
export function detectTextConflict(input: {
  baseText: string;
  localText: string;
  serverText: string;
}): TextConflict {
  const base = input.baseText.trim();
  const local = input.localText.trim();
  const server = input.serverText.trim();

  if (local !== base && server !== base && local !== server) {
    return { hasConflict: true, localText: input.localText, serverText: input.serverText };
  }
  return { hasConflict: false, localText: input.localText, serverText: input.serverText };
}
