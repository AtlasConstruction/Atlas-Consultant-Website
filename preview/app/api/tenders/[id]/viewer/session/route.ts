import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { createViewerToken, currentVersion, documentPath, getSessionUser, hasApprovedTenderPurchase, isDownloadsSuspended, isTenderViewable, publishedDocumentMatches, readStore, safeId, writeStore } from "@/lib/tenders-server";
import { isBlobStorageConfigured, readPrivateBlob } from "@/lib/tender-storage";
import { getTenderPageCount } from "@/lib/tender-viewer";

export const runtime = "nodejs";
export const maxDuration = 30;

async function loadPdf(storedPath: string, tenderId: string) {
  if (isBlobStorageConfigured && storedPath.startsWith("tenders/")) {
    const blob = await readPrivateBlob(storedPath);
    if (!blob) return null;
    return new Uint8Array(await new Response(blob.stream).arrayBuffer());
  }
  try { return new Uint8Array(await readFile(storedPath.startsWith("private/") ? path.join(process.cwd(), storedPath) : documentPath(tenderId, "technical"))); } catch { return null; }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getSessionUser(request);
  if (!user || user.status !== "approved" || !safeId(id)) return NextResponse.json({ error: "Approved contractor access is required." }, { status: 401 });
  const store = await readStore();
  if (isDownloadsSuspended(store)) return NextResponse.json({ error: "Tender document access is temporarily suspended by the administrator." }, { status: 503 });
  const tender = store.tenders.find((entry) => entry.id === id);
  if (!tender || tender.documentMode !== "digital-three-document" || !isTenderViewable(tender) || !hasApprovedTenderPurchase(store, user.id, id)) return NextResponse.json({ error: "Authorized tender viewing is unavailable for this account or tender." }, { status: 403 });
  const version = currentVersion(tender);
  if (!(await publishedDocumentMatches(tender, "technical", version.technicalBidPath))) return NextResponse.json({ error: "The published tender document integrity check failed." }, { status: 409 });
  const pdf = await loadPdf(version.technicalBidPath, id);
  if (!pdf) return NextResponse.json({ error: "The tender document is temporarily unavailable." }, { status: 503 });
  let pageCount: number;
  try { pageCount = await getTenderPageCount(pdf); } catch { return NextResponse.json({ error: "The tender document could not be prepared for secure viewing." }, { status: 503 }); }
  const startedAt = new Date().toISOString();
  const session = { id: randomUUID(), userId: user.id, tenderId: id, documentVersion: version.label, startedAt, authorized: true };
  store.viewerSessions.unshift(session);
  store.viewerSessions = store.viewerSessions.slice(0, 2000);
  store.documentViewHistory.unshift({ id: randomUUID(), userId: user.id, companyName: user.companyName, tenderId: id, documentType: "technical", viewedAt: startedAt });
  store.documentViewHistory = store.documentViewHistory.slice(0, 5000);
  await writeStore(store);
  const expiresAt = Date.now() + 15 * 60 * 1000;
  const token = createViewerToken(session, expiresAt);
  return NextResponse.json({ sessionToken: token, expiresAt: new Date(expiresAt).toISOString(), pageCount, tenderReference: tender.tenderNumber || tender.documentId || id, companyName: user.companyName, viewedAt: new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(startedAt)), version: version.label }, { headers: { "Cache-Control": "private, no-store" } });
}
