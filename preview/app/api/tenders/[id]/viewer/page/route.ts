import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { currentVersion, documentPath, getSessionUser, hasApprovedTenderPurchase, isDownloadsSuspended, isTenderViewable, readStore, safeId, verifyViewerToken } from "@/lib/tenders-server";
import { isBlobStorageConfigured, readPrivateBlob } from "@/lib/tender-storage";
import { renderTenderPage } from "@/lib/tender-viewer";

export const runtime = "nodejs";
export const maxDuration = 30;

const buckets = new Map<string, { startedAt: number; count: number }>();
function allowedRequest(key: string) {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || now - current.startedAt >= 60_000) { buckets.set(key, { startedAt: now, count: 1 }); return true; }
  if (current.count >= 120) return false;
  current.count += 1;
  return true;
}
async function loadPdf(storedPath: string, tenderId: string) {
  if (isBlobStorageConfigured && storedPath.startsWith("tenders/")) {
    const blob = await readPrivateBlob(storedPath);
    if (!blob) return null;
    return new Uint8Array(await new Response(blob.stream).arrayBuffer());
  }
  try { return new Uint8Array(await readFile(storedPath.startsWith("private/") ? path.join(process.cwd(), storedPath) : documentPath(tenderId, "technical"))); } catch { return null; }
}
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const query = new URL(request.url).searchParams;
  const token = query.get("session") || "";
  const pageNumber = Number(query.get("page") || "1");
  if (!safeId(id) || !token || !Number.isInteger(pageNumber) || pageNumber < 1) return NextResponse.json({ error: "Invalid viewer request." }, { status: 400 });
  const claims = verifyViewerToken(token);
  const user = await getSessionUser(request);
  if (!claims || !user || user.status !== "approved" || claims.userId !== user.id || claims.tenderId !== id || !allowedRequest(`${user.id}:${id}`)) return NextResponse.json({ error: "Secure viewer authorization failed." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const store = await readStore();
  if (isDownloadsSuspended(store)) return NextResponse.json({ error: "Tender document access is temporarily suspended by the administrator." }, { status: 503 });
  const session = store.viewerSessions.find((entry) => entry.id === claims.sessionId && entry.userId === user.id && entry.tenderId === id && entry.authorized);
  const tender = store.tenders.find((entry) => entry.id === id);
  if (!session || !tender || tender.documentMode !== "digital-three-document" || !isTenderViewable(tender) || !hasApprovedTenderPurchase(store, user.id, id)) return NextResponse.json({ error: "This document viewing session is no longer authorized." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const version = currentVersion(tender);
  if (version.label !== claims.documentVersion) return NextResponse.json({ error: "This document version is no longer current." }, { status: 409, headers: { "Cache-Control": "no-store" } });
  const pdf = await loadPdf(version.technicalBidPath, id);
  if (!pdf) return NextResponse.json({ error: "The tender document is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  try {
    const rendered = await renderTenderPage(pdf, { pageNumber, companyName: user.companyName, tenderReference: tender.tenderNumber || tender.documentId || id, documentVersion: version.label, viewedAt: new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(session.startedAt)) });
    const body = rendered.png.buffer.slice(rendered.png.byteOffset, rendered.png.byteOffset + rendered.png.byteLength) as ArrayBuffer;
    return new NextResponse(body, { headers: { "Content-Type": "image/png", "Content-Disposition": `inline; filename="tender-page-${pageNumber}.png"`, "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'" } });
  } catch {
    return NextResponse.json({ error: "This page could not be rendered. Please retry." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
