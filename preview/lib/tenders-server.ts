import { createHmac, createHash, randomBytes, randomInt, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { BlobPreconditionFailedError } from "@vercel/blob";
import { deletePrivateBlob, isBlobStorageConfigured, readPrivateBlob, writePrivateBlob } from "@/lib/tender-storage";

export type RegistrationStatus = "pending" | "approved" | "rejected" | "suspended";
export type DocumentAsset = { path: string; filename: string; size: number; pageCount: number; uploadedAt: string };
export type DocumentVersion = { id: string; label: string; technicalBidPath: string; commercialBidPath: string; undertakingBidPath?: string; uploadedAt: string; revisionDate: string; active: boolean };
export type TenderStatus = "draft" | "pending_approval" | "approved" | "published" | "closed" | "archived";
export type TenderRecord = { id: string; societyName: string; projectAddress?: string; sampleDate?: string; title?: string; tenderNumber?: string; description?: string; detailedInformation?: string; issueDate?: string; closingDate?: string; pricePaise?: number; status?: TenderStatus; publishedAt?: string; publishedBy?: string; publishedDocumentHashes?: { completeTender?: string; boq?: string; undertaking?: string }; publishedDocumentIds?: { completeTender?: string; boq?: string; undertaking?: string }; publishedDocumentsLockedAt?: string; collectionStartDate: string; collectionEndDate: string; submissionDate: string; submissionStartDate?: string; submissionEndDate?: string; technicalBidPath: string; commercialBidPath: string; undertakingBidPath?: string; documentMode?: "legacy-two-document" | "digital-three-document"; documents?: { completeTender?: DocumentAsset; boq?: DocumentAsset; undertaking?: DocumentAsset }; documentId?: string; version?: string; versions?: DocumentVersion[]; createdAt: string; updatedAt: string; deletedAt?: string };
export type PaymentRequest = { id: string; tenderId: string; referenceId: string; requesterName: string; status: "pending" | "approved" | "rejected"; createdAt: string; reviewedAt?: string };
export type ContractorUser = { id: string; companyName: string; contactPersonName: string; mobileNumber: string; email: string; address?: string; passwordHash: string; status: RegistrationStatus; createdAt: string; approvedAt?: string; reviewedAt?: string };
export type DownloadRecord = { id: string; userId: string; companyName: string; tenderId: string; purchaseId: string; downloadRequestId: string; documentVersion: string; documentId: string; documentType?: "zip" | "commercial" | "undertaking"; downloadedAt: string };
export type DocumentViewRecord = { id: string; userId: string; companyName: string; tenderId: string; documentType: "technical" | "commercial" | "undertaking"; viewedAt: string; page?: number };
export type AcceptanceRecord = { id: string; userId: string; companyName: string; email: string; tenderId: string; tenderNumber: string; societyName: string; purchaseId: string; paymentReference: string; documentHashes: { completeTender?: string; boq?: string; undertaking?: string }; documentIds: { completeTender?: string; boq?: string; undertaking?: string }; acknowledgement?: { declaration: string; acceptedAt: string; ip: string; userAgent: string }; finalAcceptance?: { declaration: string; acceptedAt: string; ip: string; userAgent: string }; createdAt: string };
export type OrderRecord = { id: string; userId: string; tenderId: string; razorpayOrderId: string; amountPaise: number; currency: "INR"; status: "created" | "paid" | "failed" | "cancelled" | "pending"; createdAt: string; updatedAt: string };
export type PurchaseRecord = { id: string; userId: string; tenderId: string; orderId: string; paymentId: string; amountPaise: number; currency: "INR"; paymentStatus: "paid"; purchasedAt: string };
export type ManualPurchase = { id: string; userId: string; tenderId: string; amountPaise: number; paymentReference: string; status: "pending" | "paid" | "rejected"; purchasedAt: string; verifiedAt?: string; expiresAt: string; reviewedBy?: string };
export type DownloadRequest = { id: string; userId: string; companyName: string; tenderId: string; purchaseId: string; requestedAt: string; status: "pending" | "approved" | "rejected" | "consuming" | "consumed" | "expired"; approvedBy?: string; approvedAt?: string; rejectedAt?: string; expiresAt: string; consumedAt?: string; retryUntil?: string; downloadTimestamp?: string; lastDownloadedAt?: string };
export type TenderAudit = { id: string; action: string; tenderId: string; tenderTitle: string; admin: string; affectedPayments: number; affectedContractors: number; createdAt: string };
export type AdminOtpChallenge = { id: string; otpHash: string; createdAt: string; expiresAt: string; resendAt: string; attempts: number; ip: string };
export type AdminSession = { id: string; tokenHash: string; createdAt: string; lastActivityAt: string; expiresAt: string; ip: string; userAgent: string; revokedAt?: string };
export type SecurityEvent = { id: string; type: string; createdAt: string; ip?: string; userAgent?: string; success: boolean; reference?: string; details?: string };
export type AdminActionChallenge = { id: string; action: string; otpHash: string; createdAt: string; expiresAt: string; attempts: number };
export type SecurityControls = { purchasesSuspended: boolean; downloadsSuspended: boolean; updatedAt?: string };
export type ViewerSession = { id: string; userId: string; tenderId: string; documentVersion: string; startedAt: string; authorized: boolean; lastPageAt?: string };
export type Store = { tenders: TenderRecord[]; paymentRequests: PaymentRequest[]; users: ContractorUser[]; downloadHistory: DownloadRecord[]; documentViewHistory: DocumentViewRecord[]; acceptanceRecords: AcceptanceRecord[]; orders: OrderRecord[]; purchases: PurchaseRecord[]; manualPurchases: ManualPurchase[]; downloadRequests: DownloadRequest[]; auditLog: TenderAudit[]; nextDownloadSequence: number; viewerSessions: ViewerSession[]; adminOtpChallenges: AdminOtpChallenge[]; adminActionChallenges: AdminActionChallenge[]; adminSessions: AdminSession[]; securityEvents: SecurityEvent[]; adminFailedAttempts: number; adminLockedUntil?: string; securityControls: SecurityControls };

const storeMeta = Symbol("atlas-store-meta");
type StoreMeta = { original: Store; etag?: string };
type StoreWithMeta = Store & { [storeMeta]?: StoreMeta };
const cloneStore = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const root = path.join(process.cwd(), "private", "tenders");
const storePath = path.join(root, "store.json");
const emptyStore = (): Store => ({ tenders: [], paymentRequests: [], users: [], downloadHistory: [], documentViewHistory: [], acceptanceRecords: [], orders: [], purchases: [], manualPurchases: [], downloadRequests: [], auditLog: [], nextDownloadSequence: 1, viewerSessions: [], adminOtpChallenges: [], adminActionChallenges: [], adminSessions: [], securityEvents: [], adminFailedAttempts: 0, securityControls: { purchasesSuspended: false, downloadsSuspended: false } });

function normalizeStore(value: Partial<Store>): Store {
  const store = { ...emptyStore(), ...value } as Store;
  store.users ||= []; store.downloadHistory ||= []; store.documentViewHistory ||= []; store.acceptanceRecords ||= []; store.orders ||= []; store.purchases ||= []; store.manualPurchases ||= []; store.downloadRequests ||= []; store.auditLog ||= []; store.nextDownloadSequence ||= store.downloadHistory.length + 1; store.viewerSessions ||= []; store.adminOtpChallenges ||= []; store.adminActionChallenges ||= []; store.adminSessions ||= []; store.securityEvents ||= []; store.adminFailedAttempts ||= 0; store.securityControls = Object.assign({ purchasesSuspended: false, downloadsSuspended: false }, store.securityControls || {});
  store.tenders = (store.tenders || []).map((tender) => {
    if (tender.versions?.length) return tender;
    const now = tender.updatedAt || tender.createdAt || new Date().toISOString();
    return { ...tender, documentId: tender.documentId || `ATLAS-TDR-${tender.id.slice(0, 6).toUpperCase()}`, version: tender.version || "1.0", status: tender.status || "published", pricePaise: tender.pricePaise || 0, versions: [{ id: `${tender.id}-v1`, label: tender.version || "1.0", technicalBidPath: tender.technicalBidPath, commercialBidPath: tender.commercialBidPath, uploadedAt: tender.createdAt || now, revisionDate: now, active: true }] };
  });
  return store;
}
async function ensureStore() { await mkdir(path.join(root, "documents"), { recursive: true }); try { await readFile(storePath, "utf8"); } catch { await writeFile(storePath, JSON.stringify(emptyStore(), null, 2), "utf8"); } }
export function mergeConcurrentValue(original: unknown, desired: unknown, latest: unknown, path = "store"): unknown {
  if ((path === "store.adminFailedAttempts" || path === "store.nextDownloadSequence") && typeof original === "number" && typeof desired === "number" && typeof latest === "number" && desired >= original && latest >= original) return latest + (desired - original);
  if (JSON.stringify(desired) === JSON.stringify(original)) return latest;
  if (JSON.stringify(latest) === JSON.stringify(original)) return desired;
  if (desired === null || latest === null || typeof desired !== "object" || typeof latest !== "object" || typeof original !== "object") {
    if (JSON.stringify(desired) === JSON.stringify(latest)) return desired;
    throw new Error(`Concurrent store conflict at ${path}`);
  }
  if (Array.isArray(desired) && Array.isArray(latest) && Array.isArray(original)) {
    const keyed = [...original, ...desired, ...latest].every((item) => item && typeof item === "object" && typeof (item as { id?: unknown }).id === "string");
    if (!keyed) {
      if (JSON.stringify(desired) === JSON.stringify(latest)) return desired;
      throw new Error(`Concurrent store conflict at ${path}`);
    }
    const originalById = new Map(original.map((item) => [(item as { id: string }).id, item]));
    const desiredById = new Map(desired.map((item) => [(item as { id: string }).id, item]));
    const latestById = new Map(latest.map((item) => [(item as { id: string }).id, item]));
    const ids = new Set([...originalById.keys(), ...desiredById.keys(), ...latestById.keys()]);
    const merged = new Map<string, unknown>();
    for (const id of ids) {
      const before = originalById.get(id); const next = desiredById.get(id); const current = latestById.get(id);
      if (next === undefined) {
        if (before !== undefined && current === undefined) throw new Error(`Concurrent consume/delete conflict at ${path}.${id}`);
        if (before !== undefined && JSON.stringify(current) !== JSON.stringify(before)) throw new Error(`Concurrent store conflict at ${path}.${id}`);
        continue;
      }
      if (before === undefined) {
        if (current !== undefined && JSON.stringify(current) !== JSON.stringify(next)) throw new Error(`Concurrent store conflict at ${path}.${id}`);
        merged.set(id, next);
      } else if (current === undefined) {
        if (JSON.stringify(next) !== JSON.stringify(before)) throw new Error(`Concurrent store conflict at ${path}.${id}`);
      } else {
        merged.set(id, mergeConcurrentValue(before, next, current, `${path}.${id}`));
      }
    }
    for (const item of latest) if (!merged.has((item as { id: string }).id) && !originalById.has((item as { id: string }).id)) merged.set((item as { id: string }).id, item);
    return [...merged.values()];
  }
  if (Array.isArray(desired) || Array.isArray(latest) || Array.isArray(original)) throw new Error(`Concurrent store conflict at ${path}`);
  const merged: Record<string, unknown> = { ...(latest as Record<string, unknown>) };
  const keys = new Set([...Object.keys(original as Record<string, unknown>), ...Object.keys(desired as Record<string, unknown>)])
  for (const key of keys) merged[key] = mergeConcurrentValue((original as Record<string, unknown>)[key], (desired as Record<string, unknown>)[key], (latest as Record<string, unknown>)[key], `${path}.${key}`);
  return merged;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const STORE_WRITE_DEADLINE_MS = 10_000;
const isPreconditionFailure = (error: unknown) => error instanceof BlobPreconditionFailedError || (error instanceof Error && /precondition|etag/i.test(error.message));
function assertUnique(values: string[], label: string) {
  const seen = new Set<string>();
  for (const value of values.filter(Boolean)) { if (seen.has(value)) throw new Error(`Duplicate ${label} rejected by storage invariant.`); seen.add(value); }
}
export function validateStoreBusinessInvariants(store: Store) {
  assertUnique(store.users.map((user) => user.email.toLowerCase()), "contractor email");
  assertUnique(store.manualPurchases.map((purchase) => `${purchase.tenderId}:${purchase.paymentReference.toLowerCase()}`), "manual payment reference");
  assertUnique(store.orders.map((order) => order.razorpayOrderId), "payment order");
  assertUnique(store.purchases.map((purchase) => purchase.paymentId), "payment");
  assertUnique(store.downloadHistory.map((download) => download.id), "download event");
  assertUnique(store.downloadRequests.filter((request) => ["pending", "approved", "consuming"].includes(request.status)).map((request) => `${request.userId}:${request.tenderId}`), "active download authorization");
  assertUnique(store.adminSessions.map((session) => session.tokenHash), "admin session token");
}

export async function readStore(): Promise<Store> {
  if (isBlobStorageConfigured) {
    const blob = await readPrivateBlob("tenders/store.json");
    const store = blob ? normalizeStore(JSON.parse(await new Response(blob.stream).text())) : emptyStore();
    Object.defineProperty(store, storeMeta, { value: { original: cloneStore(store), etag: blob?.etag }, enumerable: false });
    return store;
  }
  await ensureStore();
  const store = normalizeStore(JSON.parse(await readFile(storePath, "utf8")));
  Object.defineProperty(store, storeMeta, { value: { original: cloneStore(store) }, enumerable: false });
  return store;
}

export async function writeStore(store: Store) {
  const normalized = normalizeStore(store) as StoreWithMeta;
  validateStoreBusinessInvariants(normalized);
  if (!isBlobStorageConfigured) { await ensureStore(); await writeFile(storePath, JSON.stringify(normalized, null, 2), "utf8"); return; }
  const meta = (store as StoreWithMeta)[storeMeta];
  if (!meta?.etag) throw new Error("Concurrent store write refused because no authoritative ETag was available.");
  let candidate = normalized;
  let etag = meta.etag;
  const deadline = Date.now() + STORE_WRITE_DEADLINE_MS;
  for (let attempt = 0; attempt < 32; attempt += 1) {
    if (Date.now() >= deadline) throw new Error("Concurrent store write deadline exceeded.");
    try { await writePrivateBlob("tenders/store.json", JSON.stringify(candidate, null, 2), "application/json", { ifMatch: etag }); return; }
    catch (error) {
      if (!isPreconditionFailure(error) || attempt === 31) throw error;
      const backoff = Math.min(250, 25 * 2 ** attempt) + Math.floor(Math.random() * 40);
      if (Date.now() + backoff >= deadline) throw new Error("Concurrent store write deadline exceeded.");
      await sleep(backoff);
      const latest = await readStore() as StoreWithMeta;
      if (Date.now() >= deadline) throw new Error("Concurrent store write deadline exceeded.");
      candidate = normalizeStore(mergeConcurrentValue(meta.original, normalized, latest, "store") as Store);
      const latestMeta = latest[storeMeta];
      if (!latestMeta?.etag) throw new Error("Concurrent store retry refused because the latest store has no authoritative ETag.");
      etag = latestMeta.etag;
    }
  }
}
function endOfDayIndia(date: string) { return new Date(`${date}T23:59:59+05:30`).getTime(); }
function indiaBoundary(value: string, endOfDay = false) { if (!value) return Number.NaN; if (!value.includes("T")) return new Date(value + (endOfDay ? "T23:59:59+05:30" : "T00:00:00+05:30")).getTime(); return new Date(value.length === 16 ? value + ":00+05:30" : value.length === 19 ? value + "+05:30" : value).getTime(); }
export function isTenderVisible(tender: TenderRecord, now = Date.now()) { return !tender.deletedAt && ["approved", "published"].includes(tender.status || "published") && now >= indiaBoundary(tender.collectionStartDate) && now <= indiaBoundary(tender.collectionEndDate, true); }
export function isTenderActive(tender: TenderRecord, now = Date.now()) { return isTenderVisible(tender, now) && tender.documentMode !== "digital-three-document"; }
export function isTenderExpired(tender: TenderRecord, now = Date.now()) { return !tender.deletedAt && ["approved", "published"].includes(tender.status || "published") && now > indiaBoundary(tender.collectionEndDate, true); }
export function currentVersion(tender: TenderRecord) { return tender.versions?.find((version) => version.active) || tender.versions?.[tender.versions.length - 1] || { id: "legacy", label: tender.version || "1.0", technicalBidPath: tender.technicalBidPath, commercialBidPath: tender.commercialBidPath, undertakingBidPath: tender.undertakingBidPath, uploadedAt: tender.updatedAt, revisionDate: tender.updatedAt, active: true }; }
export function toPublicTender(tender: TenderRecord) { const version = currentVersion(tender); return { id: tender.id, societyName: tender.societyName, projectAddress: tender.projectAddress || "", tenderNumber: tender.tenderNumber || tender.documentId, collectionStartDate: tender.collectionStartDate, sampleDate: tender.sampleDate || "", collectionEndDate: tender.collectionEndDate, submissionDate: tender.submissionDate, submissionStartDate: tender.submissionStartDate || "10:00", submissionEndDate: tender.submissionEndDate || "18:00", pricePaise: tender.pricePaise || 0, status: tender.status || "published", documentId: tender.documentId || `ATLAS-TDR-${tender.id.slice(0, 6).toUpperCase()}`, version: version.label, documentMode: tender.documentMode || "legacy-two-document" }; }
export async function getActiveTenders() { const store = await readStore(); return store.tenders.filter((tender) => isTenderVisible(tender)).map(toPublicTender); }
export function getDashboardEligibleTenderIds(store: Store, now = Date.now()) {
  return new Set(store.tenders.filter((tender) => {
    if (tender.deletedAt || tender.status === "draft" || tender.status === "pending_approval" || tender.status === "archived") return false;
    return tender.status === "approved" || tender.status === "published" || tender.status === "closed" || isTenderExpired(tender, now);
  }).map((tender) => tender.id));
}
export function getVerifiedRevenue(store: Store, now = Date.now()) {
  const eligible = getDashboardEligibleTenderIds(store, now);
  const seen = new Set<string>();
  const byTender: Record<string, number> = {};
  const add = (tenderId: string, amountPaise: unknown, key: string) => {
    const amount = Number(amountPaise);
    if (!eligible.has(tenderId) || !Number.isFinite(amount) || amount <= 0 || seen.has(key)) return;
    seen.add(key); byTender[tenderId] = (byTender[tenderId] || 0) + amount;
  };
  for (const payment of store.manualPurchases) {
    if (payment.status === "paid") add(payment.tenderId, payment.amountPaise, `${payment.tenderId}:manual:${payment.paymentReference || payment.id}`);
  }
  for (const purchase of store.purchases) {
    if (purchase.paymentStatus === "paid") add(purchase.tenderId, purchase.amountPaise, `${purchase.tenderId}:gateway:${purchase.paymentId || purchase.orderId || purchase.id}`);
  }
  return { totalPaise: Object.values(byTender).reduce((sum, amount) => sum + amount, 0), byTender };
}
export function getDashboardStats(store: Store, now = Date.now()) {
  const eligible = getDashboardEligibleTenderIds(store, now);
  const revenue = getVerifiedRevenue(store, now);
  const downloads = store.downloadHistory.filter((download) => eligible.has(download.tenderId));
  const paidContractorIds = new Set<string>();
  for (const payment of store.manualPurchases) if (payment.status === "paid" && eligible.has(payment.tenderId)) paidContractorIds.add(payment.userId);
  for (const purchase of store.purchases) if (purchase.paymentStatus === "paid" && eligible.has(purchase.tenderId)) paidContractorIds.add(purchase.userId);
  return {
    verifiedRevenuePaise: revenue.totalPaise,
    verifiedRevenueByTender: revenue.byTender,
    totalDownloads: downloads.length,
    uniqueDownloaders: new Set(downloads.map((download) => download.userId)).size,
    paidContractors: paidContractorIds.size,
    pendingApprovals: store.downloadRequests.filter((request) => request.status === "pending" && eligible.has(request.tenderId)).length + store.manualPurchases.filter((purchase) => purchase.status === "pending" && eligible.has(purchase.tenderId) && store.tenders.find((tender) => tender.id === purchase.tenderId)?.documentMode === "digital-three-document").length
  };
}
export function getAdminSecret() { return process.env.TENDERS_ADMIN_SECRET?.trim() || ""; }
function adminSessionSecret() { return process.env.ADMIN_SESSION_SECRET?.trim() || getAdminSecret(); }
export function adminTokenHash(token: string) { return createHash("sha256").update(token).digest("hex"); }
export function adminOtpHash(otp: string) { return createHmac("sha256", adminSessionSecret()).update(otp).digest("hex"); }
export const adminChallengeCookie = "atlas_admin_challenge";
export function createAdminChallengeToken(challenge: AdminOtpChallenge) { const payload = Buffer.from(JSON.stringify(challenge)).toString("base64url"); const signature = createHmac("sha256", adminSessionSecret()).update(payload).digest("base64url"); return `${payload}.${signature}`; }
export function verifyAdminChallengeToken(token: string): AdminOtpChallenge | null { try { const [payload, signature] = token.split("."); if (!payload || !signature) return null; const expected = createHmac("sha256", adminSessionSecret()).update(payload).digest("base64url"); const a = Buffer.from(expected), b = Buffer.from(signature); if (a.length !== b.length || !timingSafeEqual(a, b)) return null; const challenge = JSON.parse(Buffer.from(payload, "base64url").toString()) as AdminOtpChallenge; return challenge && typeof challenge.id === "string" && typeof challenge.otpHash === "string" && typeof challenge.expiresAt === "string" ? challenge : null; } catch { return null; } }
export function newAdminToken() { return randomBytes(32).toString("base64url"); }
export function createAdminSessionToken(sessionId: string, createdAt: number, expiresAt: number, lastActivityAt = createdAt) { const payload = `${sessionId}.${createdAt}.${expiresAt}.${lastActivityAt}`; const signature = createHmac("sha256", adminSessionSecret()).update(payload).digest("base64url"); return Buffer.from(`${payload}.${signature}`).toString("base64url"); }
export function verifyAdminSessionToken(token: string) { try { const parts = Buffer.from(token, "base64url").toString().split("."); if (parts.length !== 5) return null; const [sessionId, createdAt, expiresAt, lastActivityAt, signature] = parts; const payload = parts.slice(0, 4).join("."); const expected = createHmac("sha256", adminSessionSecret()).update(payload).digest("base64url"); const a = Buffer.from(expected), b = Buffer.from(signature); if (a.length !== b.length || !timingSafeEqual(a, b)) return null; return { sessionId, createdAt: Number(createdAt), expiresAt: Number(expiresAt), lastActivityAt: Number(lastActivityAt) }; } catch { return null; } }
export function newAdminOtp() { return String(randomInt(100000, 1000000)); }
export function requestIp(request: Request) { return (request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown").split(",")[0].trim().slice(0, 80); }
export function requestUserAgent(request: Request) { return (request.headers.get("user-agent") || "unknown").slice(0, 240); }
export function requestCookie(request: Request, name: string) { return request.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))?.[1] || ""; }
export function addSecurityEvent(store: Store, event: Omit<SecurityEvent, "id" | "createdAt">) { store.securityEvents.unshift({ id: randomUUID(), createdAt: new Date().toISOString(), ...event }); store.securityEvents = store.securityEvents.slice(0, 2000); }
export function isPurchasesSuspended(store: Store) { return Boolean(store.securityControls?.purchasesSuspended); }
export function isDownloadsSuspended(store: Store) { return Boolean(store.securityControls?.downloadsSuspended); }
export async function requireAdmin(request: Request) {
  if (request.method !== "GET") {
    const expectedOrigin = new URL(request.url).origin;
    const origin = request.headers.get("origin");
    const referer = request.headers.get("referer");
    let sameOrigin = origin === expectedOrigin;
    if (!origin && referer) {
      try { sameOrigin = new URL(referer).origin === expectedOrigin; } catch { sameOrigin = false; }
    }
    if (!sameOrigin) return false;
  }
  const token = requestCookie(request, "atlas_admin_session");
  if (!token) return false;
  const claims = verifyAdminSessionToken(token); const now = Date.now(); if (!claims || claims.expiresAt <= now) return false;
  for (let attempt = 0; attempt < 3; attempt += 1) { const store = await readStore(); const session = store.adminSessions.find((item) => item.id === claims.sessionId); if (session) return !session.revokedAt && session.tokenHash === adminTokenHash(token) && now - new Date(session.lastActivityAt).getTime() <= 10 * 60 * 1000; if (attempt === 2) return false; await new Promise((resolve) => setTimeout(resolve, 250)); }
  return false;
}
export function cleanText(value: unknown, max = 120) { if (typeof value !== "string") return ""; return value.replace(/[\u0000-\u001F\u007F]/g, "").trim().replace(/\s+/g, " ").slice(0, max); }
export function cleanDate(value: unknown) { const date = cleanText(value, 10); return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ""; }
export function cleanDateTime(value: unknown) { const date = cleanText(value, 16); return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(date) ? date : ""; }
export function safeId(value: string) { return /^[a-f0-9-]{36}$/.test(value); }
export function documentPath(tenderId: string, kind: "technical" | "commercial" | "undertaking") { if (!safeId(tenderId)) throw new Error("Invalid tender id"); return path.join(root, "documents", tenderId, kind === "technical" ? "technical.pdf" : kind === "commercial" ? "commercial.pdf" : "undertaking.pdf"); }
export async function inspectPdf(file: File) {
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length > 25 * 1024 * 1024) throw new Error("PDF must be 25 MB or smaller.");
  if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf") || bytes.subarray(0, 5).toString() !== "%PDF-") throw new Error("Only valid PDF files are accepted.");
  const document = await PDFDocument.load(bytes, { ignoreEncryption: false });
  return { filename: file.name.slice(0, 180), size: file.size, pageCount: document.getPageCount() };
}
export async function saveUpload(tenderId: string, kind: "technical" | "commercial" | "undertaking", file: File, versionId?: string) {
  const suffix = versionId ? `/${versionId}` : "";
  if (isBlobStorageConfigured) { const pathname = `tenders/${tenderId}${suffix}/${kind === "technical" ? "technical.pdf" : kind === "commercial" ? "commercial.pdf" : "undertaking.pdf"}`; await writePrivateBlob(pathname, file, "application/pdf"); return pathname; }
  const target = versionId ? path.join(root, "documents", tenderId, versionId, kind === "technical" ? "technical.pdf" : kind === "commercial" ? "commercial.pdf" : "undertaking.pdf") : documentPath(tenderId, kind);
  await mkdir(path.dirname(target), { recursive: true }); await writeFile(target, Buffer.from(await file.arrayBuffer())); return target;
}
export async function deleteTenderFiles(tender: TenderRecord) {
  const paths = new Set<string>([tender.technicalBidPath, tender.commercialBidPath, tender.undertakingBidPath, tender.documents?.completeTender?.path, tender.documents?.boq?.path, tender.documents?.undertaking?.path, ...(tender.versions || []).flatMap((version) => [version.technicalBidPath, version.commercialBidPath, version.undertakingBidPath])].filter((value): value is string => Boolean(value)));
  for (const storedPath of paths) {
    if (!storedPath) continue;
    if (isBlobStorageConfigured && storedPath.startsWith("tenders/")) { await deletePrivateBlob(storedPath).catch(() => undefined); }
    else if (storedPath.startsWith("private/")) { await rm(path.join(process.cwd(), storedPath), { force: true }).catch(() => undefined); }
  }
  if (!isBlobStorageConfigured) await rm(path.join(root, "documents", tender.id), { recursive: true, force: true }).catch(() => undefined);
}
export async function storedDocumentAvailable(storedPath: string) {
  if (!storedPath) return false;
  if (isBlobStorageConfigured && storedPath.startsWith("tenders/")) { try { return Boolean(await readPrivateBlob(storedPath)); } catch { return false; } }
  try { await readFile(storedPath.startsWith("private/") ? path.join(process.cwd(), storedPath) : storedPath); return true; } catch { return false; }
}
export async function readStoredDocument(storedPath: string) {
  if (!storedPath) return null;
  try {
    if (isBlobStorageConfigured && storedPath.startsWith("tenders/")) { const blob = await readPrivateBlob(storedPath); return blob ? Buffer.from(await new Response(blob.stream).arrayBuffer()) : null; }
    return await readFile(storedPath.startsWith("private/") ? path.join(process.cwd(), storedPath) : storedPath);
  } catch { return null; }
}
export async function sha256StoredDocument(storedPath: string) { const bytes = await readStoredDocument(storedPath); return bytes ? createHash("sha256").update(bytes).digest("hex") : ""; }
export function hashPassword(password: string) { const salt = randomBytes(16).toString("hex"); return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`; }
export function verifyPassword(password: string, encoded: string) { try { const [salt, hash] = encoded.split(":"); const actual = scryptSync(password, salt, 64); const expected = Buffer.from(hash, "hex"); return actual.length === expected.length && timingSafeEqual(actual, expected); } catch { return false; } }
function sessionSecret() { return getAdminSecret() || "preview-session-secret"; }
export function createUserSession(userId: string) { const expires = Date.now() + 7 * 24 * 60 * 60 * 1000; const payload = `${userId}.${expires}`; return `${payload}.${createHmac("sha256", sessionSecret()).update(payload).digest("base64url")}`; }
export function verifyUserSession(token: string) { const [userId, expires, signature] = token.split("."); if (!userId || !expires || !signature || Number(expires) < Date.now()) return ""; const payload = `${userId}.${expires}`; const expected = createHmac("sha256", sessionSecret()).update(payload).digest("base64url"); return expected === signature ? userId : ""; }
export async function getSessionUser(request: Request) { const id = verifyUserSession(request.headers.get("cookie")?.match(/(?:^|;\s*)atlas_user_session=([^;]+)/)?.[1] || ""); if (!id) return null; const store = await readStore(); return store.users.find((user) => user.id === id) || null; }
export function safeUser(user: ContractorUser) { const { passwordHash: _passwordHash, ...safe } = user; return safe; }
export async function requireApprovedUser(request: Request) { const user = await getSessionUser(request); return user?.status === "approved" ? user : null; }
export function razorpayConfigured() { return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET); }
export function razorpayAuth() { return "Basic " + Buffer.from(String(process.env.RAZORPAY_KEY_ID) + ":" + String(process.env.RAZORPAY_KEY_SECRET)).toString("base64"); }
export function hasTenderPurchase(store: Store, userId: string, tenderId: string) { return store.purchases.some((purchase) => purchase.userId === userId && purchase.tenderId === tenderId && purchase.paymentStatus === "paid"); }
export function tenderExpiry(tender: TenderRecord) { const date = tender.submissionDate || tender.closingDate || tender.collectionEndDate; const time = tender.submissionEndDate || "23:59"; if (date.includes("T")) return date.length === 16 ? date + ":00+05:30" : date.includes("+") ? date : date + "+05:30"; return `${date}T${time}:00+05:30`; }
export function isTenderDownloadable(tender: TenderRecord, now = Date.now()) { return !tender.deletedAt && ["approved", "published"].includes(tender.status || "published") && now <= new Date(tenderExpiry(tender)).getTime(); }
export function isTenderViewable(tender: TenderRecord, now = Date.now()) { return !tender.deletedAt && ["approved", "published"].includes(tender.status || "published") && now >= indiaBoundary(tender.collectionStartDate) && now <= indiaBoundary(tender.collectionEndDate, true) && now <= new Date(tenderExpiry(tender)).getTime(); }
export function validManualPurchase(store: Store, userId: string, tenderId: string, now = Date.now()) { return store.manualPurchases.find((purchase) => purchase.userId === userId && purchase.tenderId === tenderId && purchase.status === "paid" && (Number.isNaN(new Date(purchase.expiresAt).getTime()) ? true : new Date(purchase.expiresAt).getTime() >= now)); }
export function hasApprovedTenderPurchase(store: Store, userId: string, tenderId: string, now = Date.now()) { return Boolean(validManualPurchase(store, userId, tenderId, now) || store.purchases.some((purchase) => purchase.userId === userId && purchase.tenderId === tenderId && purchase.paymentStatus === "paid")); }
export function hasTenderAcknowledgement(store: Store, userId: string, tenderId: string) { return Boolean(store.acceptanceRecords.find((record) => record.userId === userId && record.tenderId === tenderId)?.acknowledgement); }
export async function publishedDocumentMatches(tender: TenderRecord, kind: "technical" | "commercial" | "undertaking", storedPath: string) { const expected = kind === "technical" ? tender.publishedDocumentHashes?.completeTender : kind === "commercial" ? tender.publishedDocumentHashes?.boq : tender.publishedDocumentHashes?.undertaking; return !tender.publishedAt || !expected || (await sha256StoredDocument(storedPath)) === expected; }
function viewerSessionSecret() { return process.env.VIEWER_SESSION_SECRET?.trim() || process.env.ADMIN_SESSION_SECRET?.trim() || getAdminSecret(); }
export function createViewerToken(session: ViewerSession, expiresAt: number) { const payload = `${session.id}.${session.userId}.${session.tenderId}.${session.documentVersion}.${expiresAt}`; const signature = createHmac("sha256", viewerSessionSecret()).update(payload).digest("base64url"); return Buffer.from(`${payload}.${signature}`).toString("base64url"); }
export function verifyViewerToken(token: string) { try { const parts = Buffer.from(token, "base64url").toString().split("."); if (parts.length !== 6) return null; const [sessionId, userId, tenderId, documentVersion, expiresAt, signature] = parts; const payload = parts.slice(0, 5).join("."); const expected = createHmac("sha256", viewerSessionSecret()).update(payload).digest("base64url"); const a = Buffer.from(expected), b = Buffer.from(signature); if (a.length !== b.length || !timingSafeEqual(a, b) || Number(expiresAt) <= Date.now()) return null; return { sessionId, userId, tenderId, documentVersion, expiresAt: Number(expiresAt) }; } catch { return null; } }
export function crc32(data: Uint8Array) { let crc = 0xffffffff; for (const byte of data) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); } return (crc ^ 0xffffffff) >>> 0; }
function u16(value: number) { const b = Buffer.alloc(2); b.writeUInt16LE(value); return b; }
function u32(value: number) { const b = Buffer.alloc(4); b.writeUInt32LE(value >>> 0); return b; }
export function createZip(files: Array<{ name: string; data: Uint8Array }>) {
  const locals: Buffer[] = [], central: Buffer[] = []; let offset = 0;
  for (const file of files) { const name = Buffer.from(file.name); const data = Buffer.from(file.data); const crc = crc32(data); const local = Buffer.concat([u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), name, data]); locals.push(local); central.push(Buffer.concat([u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), name])); offset += local.length; }
  const directory = Buffer.concat(central); return Buffer.concat([...locals, directory, u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(directory.length), u32(offset), u16(0)]);
}
export function verifyRazorpaySignature(orderId: string, paymentId: string, signature: string) { if (!process.env.RAZORPAY_KEY_SECRET || !signature) return false; const expected = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET).update(orderId + "|" + paymentId).digest("hex"); const a = Buffer.from(expected), b = Buffer.from(signature); return a.length === b.length && timingSafeEqual(a, b); }
export function verifyWebhookSignature(body: string, signature: string) { if (!process.env.RAZORPAY_WEBHOOK_SECRET || !signature) return false; const expected = createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET).update(body).digest("hex"); const a = Buffer.from(expected), b = Buffer.from(signature); return a.length === b.length && timingSafeEqual(a, b); }
export function nextDownloadId(store: Store) { const year = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", year: "numeric" }).format(new Date()); const id = `ATLAS-DL-${year}-${String(store.nextDownloadSequence).padStart(6, "0")}`; store.nextDownloadSequence += 1; return id; }
export function createAccessToken(tenderId: string, requestId: string) { const payload = tenderId + "." + requestId + "." + (Date.now() + 86400000); return Buffer.from(payload + "." + createHmac("sha256", sessionSecret()).update(payload).digest("base64url")).toString("base64url"); }
export function verifyAccessToken(token: string, tenderId: string) { try { const parts = Buffer.from(token, "base64url").toString().split("."); if (parts.length !== 4 || parts[0] !== tenderId || Number(parts[2]) < Date.now()) return false; const payload = parts.slice(0, 3).join("."); return createHmac("sha256", sessionSecret()).update(payload).digest("base64url") === parts[3]; } catch { return false; } }
export function newTenderId() { return randomUUID(); }

export const INITIAL_ACKNOWLEDGEMENT = "I acknowledge that the Tender Documents are issued electronically through the official website of ATLAS CONSULTANT. I understand that the complete Tender Document is available for online viewing only and that the duly completed, signed and stamped BOQ and Tender Acceptance & Bidder's Declaration are mandatory for tender submission.";
export const FINAL_TENDER_ACCEPTANCE = "I hereby confirm that I am duly authorized to represent the registered CONTRACTOR / BIDDER and that I have accessed, examined, understood and accepted the applicable Tender Documents identified by the Tender Reference Number. I acknowledge that the duly completed, signed and stamped BOQ and Tender Acceptance & Bidder's Declaration shall form an integral part of my tender submission. In the event of selection and finalization, I acknowledge the mandatory requirement to sign and stamp the complete Tender Document and execute the formal Contract Agreement. Failure to comply shall render my tender liable to rejection and provisional selection liable to cancellation.";
