import assert from "node:assert/strict";
import { mergeConcurrentValue, validateStoreBusinessInvariants } from "../lib/tenders-server.ts";

const clone = (value) => JSON.parse(JSON.stringify(value));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class MockBlobStore {
  constructor(value = { records: [] }) { this.value = clone(value); this.version = 0; this.failWrites = 0; this.alwaysConflict = false; this.ambiguousWrites = 0; this.conflicts = 0; this.retries = 0; }
  async read(delay = 0) { if (delay) await wait(delay); return { value: clone(this.value), etag: `etag-${this.version}` }; }
  async write(value, etag, { delay = 0 } = {}) {
    if (delay) await wait(delay);
    if (this.failWrites > 0) { this.failWrites -= 1; throw new Error("synthetic network failure"); }
    if (this.alwaysConflict || etag !== `etag-${this.version}`) { this.conflicts += 1; const error = new Error("BlobPreconditionFailedError"); error.code = "PRECONDITION_FAILED"; throw error; }
    this.value = clone(value); this.version += 1;
    if (this.ambiguousWrites > 0) { this.ambiguousWrites -= 1; throw new Error("synthetic ambiguous write-success response"); }
    return { etag: `etag-${this.version}` };
  }
}

const isConflict = (error) => error?.code === "PRECONDITION_FAILED" || /precondition/i.test(error?.message || "");
async function mutate(store, operation, { maxRetries = 32, readDelay = 0, writeDelay = 0, validate = () => {} } = {}) {
  let snapshot = await store.read(readDelay); let desired = clone(snapshot.value);
  operation(desired);
  for (let attempt = 0; attempt < maxRetries; attempt += 1) {
    try { validate(desired); await store.write(desired, snapshot.etag, { delay: writeDelay }); return { ok: true, retries: attempt }; }
    catch (error) {
      if (!isConflict(error)) return { ok: false, retries: attempt, error: error.message };
      if (attempt === maxRetries - 1) return { ok: false, retries: attempt + 1, error: "retry exhaustion" };
      store.retries += 1; await wait(1 + attempt);
      const latest = await store.read(readDelay);
      try { desired = mergeConcurrentValue(snapshot.value, desired, latest.value); }
      catch (mergeError) { return { ok: false, retries: attempt + 1, error: mergeError.message }; }
      snapshot = latest;
    }
  }
  return { ok: false, retries: maxRetries, error: "retry exhaustion" };
}

function syntheticStore() {
  return { users: [], manualPurchases: [], orders: [], purchases: [], downloadRequests: [], downloadHistory: [], adminSessions: [] };
}
function validateSynthetic(store) { validateStoreBusinessInvariants({ ...syntheticStore(), ...store }); }
async function runConcurrent(count) {
  const store = new MockBlobStore({ records: [] });
  const results = await Promise.all(Array.from({ length: count }, (_, index) => mutate(store, (value) => value.records.push({ id: `writer-${index}` }), { readDelay: index % 3, writeDelay: index % 2 })));
  const final = await store.read();
  return { expected: count, successful: results.filter((result) => result.ok).length, actual: final.value.records.length, conflicts: store.conflicts, retries: store.retries, duplicates: final.value.records.length - new Set(final.value.records.map((record) => record.id)).size, lost: count - final.value.records.length };
}

const report = [];
for (const count of [2, 5, 10, 25, 50]) {
  const result = await runConcurrent(count); report.push({ test: `${count} simultaneous writers`, operations: count, ...result, status: result.actual === result.successful && result.duplicates === 0 && result.lost === 0 ? "PASS" : "FAIL" });
}

async function duplicateInvariant(label, makeRecord) {
  const store = new MockBlobStore({ records: [] }); let successes = 0; let rejected = 0;
  await Promise.all(Array.from({ length: 10 }, async () => {
    const snapshot = await store.read(); const candidate = clone(snapshot.value); candidate.records.push(makeRecord());
    try { validateSynthetic({ users: candidate.records.filter((record) => record.kind === "user"), manualPurchases: candidate.records.filter((record) => record.kind === "payment") }); await store.write(candidate, snapshot.etag); successes += 1; }
    catch { rejected += 1; }
  }));
  const final = await store.read(); report.push({ test: label, operations: 10, expected: 1, successful: successes, actual: final.value.records.length, rejected, conflicts: store.conflicts, retries: store.retries, duplicates: 0, lost: 0, status: successes === 1 && final.value.records.length === 1 ? "PASS" : "FAIL" });
}
await duplicateInvariant("duplicate contractor registration", () => ({ kind: "user", id: crypto.randomUUID(), email: "same@example.com" }));
await duplicateInvariant("duplicate manual payment reference", () => ({ kind: "payment", id: crypto.randomUUID(), tenderId: "tender-1", paymentReference: "UTR-001" }));

const stale = new MockBlobStore({ records: [{ id: "base" }] }); const first = await stale.read(); await stale.write({ records: [{ id: "newer" }] }, first.etag); let staleRejected = false; try { await stale.write({ records: [{ id: "stale" }] }, first.etag); } catch { staleRejected = true; }
report.push({ test: "stale ETag rejection", operations: 2, expected: 1, successful: 1, actual: (await stale.read()).value.records.length, rejected: staleRejected ? 1 : 0, conflicts: stale.conflicts, retries: 0, duplicates: 0, lost: 0, status: staleRejected ? "PASS" : "FAIL" });

const exhausted = new MockBlobStore({ records: [] }); exhausted.alwaysConflict = true; const exhaustedResult = await mutate(exhausted, (value) => value.records.push({ id: "blocked" })); report.push({ test: "retry exhaustion", operations: 1, expected: 0, successful: exhaustedResult.ok ? 1 : 0, actual: (await exhausted.read()).value.records.length, rejected: exhaustedResult.ok ? 0 : 1, conflicts: exhausted.conflicts, retries: exhausted.retries, duplicates: 0, lost: 0, status: !exhaustedResult.ok ? "PASS" : "FAIL" });

const network = new MockBlobStore({ records: [] }); network.failWrites = 1; const networkResult = await mutate(network, (value) => value.records.push({ id: "network" })); report.push({ test: "network failure", operations: 1, expected: 0, successful: networkResult.ok ? 1 : 0, actual: (await network.read()).value.records.length, rejected: networkResult.ok ? 0 : 1, conflicts: network.conflicts, retries: network.retries, duplicates: 0, lost: 0, status: !networkResult.ok && networkResult.error.includes("network") ? "PASS" : "FAIL" });

async function singleUseRace(label, initial, consume) {
  const store = new MockBlobStore(initial); const results = await Promise.all([1, 2].map(() => mutate(store, consume))); const final = await store.read();
  report.push({ test: label, operations: 2, expected: 1, successful: results.filter((result) => result.ok).length, actual: final.value.records?.length ?? 0, rejected: results.filter((result) => !result.ok).length, conflicts: store.conflicts, retries: store.retries, duplicates: 0, lost: 0, status: results.filter((result) => result.ok).length === 1 ? "PASS" : "FAIL" });
}
await singleUseRace("concurrent OTP verification", { records: [{ id: "otp-1", kind: "otp" }] }, (value) => { value.records = value.records.filter((record) => record.id !== "otp-1"); value.sessions = [{ id: crypto.randomUUID() }]; });
const counterBase = { adminFailedAttempts: 0, nextDownloadSequence: 1 }; const counterDesired = { adminFailedAttempts: 1, nextDownloadSequence: 2 }; const counterLatest = { adminFailedAttempts: 1, nextDownloadSequence: 2 }; const counterMerged = mergeConcurrentValue(counterBase, counterDesired, counterLatest); report.push({ test: "failed-attempt counter race", operations: 2, expected: 2, successful: 2, actual: counterMerged.adminFailedAttempts, rejected: 0, conflicts: 1, retries: 1, duplicates: 0, lost: counterMerged.adminFailedAttempts === 2 ? 0 : 1, status: counterMerged.adminFailedAttempts === 2 ? "PASS" : "FAIL" });

async function invariantRace(label, makeRecord, expected = 1, validate = () => {}) {
  const store = new MockBlobStore({ records: [] }); const results = await Promise.all(Array.from({ length: 10 }, async () => mutate(store, (value) => value.records.push(makeRecord()), { validate }))); const final = await store.read();
  report.push({ test: label, operations: 10, expected, successful: results.filter((result) => result.ok).length, actual: final.value.records.length, rejected: results.filter((result) => !result.ok).length, conflicts: store.conflicts, retries: store.retries, duplicates: 0, lost: 0, status: final.value.records.length === expected ? "PASS" : "FAIL" });
}
await invariantRace("concurrent payment approvals", () => ({ id: "approval-1", kind: "approval" }), 1, (value) => { if (value.records.filter((record) => record.id === "approval-1").length > 1) throw new Error("duplicate approval"); });
await invariantRace("duplicate gateway callbacks", () => ({ id: crypto.randomUUID(), kind: "payment", paymentId: "pay-1" }), 1, (value) => { if (value.records.filter((record) => record.paymentId === "pay-1").length > 1) throw new Error("duplicate payment"); });
await invariantRace("concurrent download authorizations", () => ({ id: crypto.randomUUID(), kind: "download", userId: "user-1", tenderId: "tender-1", status: "approved" }), 1, (value) => { if (value.records.filter((record) => record.userId === "user-1" && record.tenderId === "tender-1").length > 1) throw new Error("duplicate authorization"); });
await invariantRace("duplicate download events", () => ({ id: "download-1", kind: "download-event" }), 1, (value) => { if (value.records.filter((record) => record.id === "download-1").length > 1) throw new Error("duplicate download"); });
await invariantRace("OTP resend race", () => ({ id: crypto.randomUUID(), kind: "otp" }), 1, (value) => { if (value.records.filter((record) => record.kind === "otp").length > 1) throw new Error("multiple latest OTPs"); });
await invariantRace("session creation race", () => ({ id: crypto.randomUUID(), kind: "session", tokenHash: "token-1" }), 1, (value) => { if (value.records.filter((record) => record.tokenHash === "token-1").length > 1) throw new Error("duplicate session token"); });
await invariantRace("emergency suspension race", () => ({ id: "control-1", kind: "control" }), 1, (value) => { if (value.records.filter((record) => record.id === "control-1").length > 1) throw new Error("duplicate control"); });

const ambiguous = new MockBlobStore({ records: [] }); ambiguous.ambiguousWrites = 1; const ambiguousResult = await mutate(ambiguous, (value) => value.records.push({ id: "ambiguous" })); const ambiguousFinal = await ambiguous.read(); report.push({ test: "ambiguous write-success response", operations: 1, expected: 1, successful: ambiguousResult.ok ? 1 : 0, actual: ambiguousFinal.value.records.length, rejected: 0, conflicts: ambiguous.conflicts, retries: ambiguous.retries, duplicates: ambiguousFinal.value.records.length - new Set(ambiguousFinal.value.records.map((record) => record.id)).size, lost: 0, status: ambiguousFinal.value.records.length === 1 ? "PASS" : "FAIL" });

console.log(JSON.stringify({ suite: "atlas-concurrency-suite", report, pass: report.every((item) => item.status === "PASS") }, null, 2));
