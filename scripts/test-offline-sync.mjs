import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && !specifier.endsWith(".ts") && !specifier.endsWith(".mjs")) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const modUrl = new URL("../lib/offline/sync-queue.ts", import.meta.url);
const {
  createMemorySyncStorage,
  enqueueOfflineRecord,
  flushOfflineQueue,
  detectTextConflict,
} = await import(modUrl.href);

async function runTests() {
  // TEST 1: Create offline (DPR + photo), then sync once online with unique IDs
  const store = createMemorySyncStorage();
  const dprItem = await enqueueOfflineRecord(store, {
    dedupeKey: "dpr:proj-1:2026-12-25",
    type: "dpr_save",
    endpoint: "/api/dprs/today",
    payload: { id: "dpr-uuid-1", reportNo: "DPR-045", status: "draft", checkinTime: "2026-12-25T08:42:00Z" },
  });
  await enqueueOfflineRecord(store, {
    dedupeKey: "photo:p-1",
    type: "dpr_photo",
    endpoint: "/api/dprs/photos",
    payload: { dprId: "dpr-uuid-1", caption: "Column C5 rebar" },
  });

  // TEST 2: Updating same DPR offline deduplicates in place (keeps same clientId, no duplicate)
  const dprUpdated = await enqueueOfflineRecord(store, {
    dedupeKey: "dpr:proj-1:2026-12-25",
    type: "dpr_save",
    endpoint: "/api/dprs/today",
    payload: { id: "dpr-uuid-1", reportNo: "DPR-045", status: "submitted", checkinTime: "2026-12-25T08:42:00Z" },
  });
  assert.equal(dprUpdated.clientId, dprItem.clientId, "Dedupe should preserve unique clientId");
  assert.equal((await store.getAll()).length, 2, "Queue should have 2 items (1 DPR + 1 photo), no duplicates");

  const sentIds = [];
  const res1 = await flushOfflineQueue(store, async (item) => {
    sentIds.push(item.clientId);
    return { ok: true };
  });
  assert.equal(res1.synced, 2);
  assert.equal(res1.failed, 0);
  assert.equal(res1.remaining, 0);
  assert.equal(new Set(sentIds).size, 2, "Every synced item had a unique ID");
  console.log("PASS 1 & 2: Create offline, deduplicate edits, and sync once online with unique IDs");

  // TEST 3: Failed sync stays queued and succeeds on retry
  const retryStore = createMemorySyncStorage();
  await enqueueOfflineRecord(retryStore, {
    dedupeKey: "dpr:proj-1:2026-12-26",
    type: "dpr_save",
    endpoint: "/api/dprs/today",
    payload: { reportNo: "DPR-046", status: "submitted" },
  });

  let callCount = 0;
  const failRun = await flushOfflineQueue(retryStore, async () => {
    callCount += 1;
    return { ok: false, error: "503 Service Unavailable" };
  });
  assert.equal(failRun.synced, 0);
  assert.equal(failRun.failed, 1);
  assert.equal(failRun.remaining, 1);
  const queuedAfterFail = await retryStore.getAll();
  assert.equal(queuedAfterFail[0].attempts, 1);
  assert.equal(queuedAfterFail[0].lastError, "503 Service Unavailable");

  const retryRun = await flushOfflineQueue(retryStore, async () => {
    callCount += 1;
    return { ok: true };
  });
  assert.equal(retryRun.synced, 1);
  assert.equal(retryRun.failed, 0);
  assert.equal(retryRun.remaining, 0);
  assert.equal(callCount, 2);
  console.log("PASS 3: Failed sync keeps item with error/attempt count and succeeds on retry");

  // TEST 4: Text conflict preserves both versions when edited both offline and on server
  const conflict = detectTextConflict({
    baseText: "Pour Column C5",
    localText: "Pour Column C5 and inspect C6",
    serverText: "Pour Column C5 after cube test",
  });
  assert.equal(conflict.hasConflict, true);
  assert.equal(conflict.localText, "Pour Column C5 and inspect C6");
  assert.equal(conflict.serverText, "Pour Column C5 after cube test");

  const noConflict = detectTextConflict({
    baseText: "Pour Column C5",
    localText: "Pour Column C5 and inspect C6",
    serverText: "Pour Column C5",
  });
  assert.equal(noConflict.hasConflict, false);
  console.log("PASS 4: Text conflict resolver detects concurrent edits and preserves both versions");

  console.log("ALL 4 OFFLINE SYNC TESTS PASSED");
}

runTests().catch((err) => {
  console.error("OFFLINE SYNC TEST FAILED:", err);
  process.exit(1);
});
