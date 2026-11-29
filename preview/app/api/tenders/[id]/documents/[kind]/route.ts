import { readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentVersion, documentPath, getSessionUser, isDownloadsSuspended, isTenderViewable, publishedDocumentMatches, readStore, safeId, validManualPurchase, writeStore } from "@/lib/tenders-server";
import { isBlobStorageConfigured, readPrivateBlob } from "@/lib/tender-storage";
import { personalizePdf } from "@/lib/personalize-pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

async function loadFile(storedPath: string, fallback: string) {
  if (isBlobStorageConfigured && storedPath.startsWith("tenders/")) {
    const blob = await readPrivateBlob(storedPath);
    if (!blob) return null;
    return Buffer.from(await new Response(blob.stream).arrayBuffer());
  }
  try { return await readFile(storedPath.startsWith("private/") ? path.join(process.cwd(), storedPath) : fallback); } catch { return null; }
}

function filename(value: string) { return value.trim().replace(/[^a-z0-9]+/gi, "_").replace(/^_+|_+$/g, "").slice(0, 70) || "Tender"; }

export async function GET(request: Request, context: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await context.params;
  const user = await getSessionUser(request);
  if (!user || user.status !== "approved" || !safeId(id)) return NextResponse.json({ error: "Approved contractor access is required." }, { status: 401 });
  if (!["commercial", "undertaking"].includes(kind)) return NextResponse.json({ error: "The complete tender is available only in the secure viewer." }, { status: 403 });
  const store = await readStore();
  if (isDownloadsSuspended(store)) return NextResponse.json({ error: "Tender document access is temporarily suspended by the administrator." }, { status: 503 });
  const tender = store.tenders.find((item) => item.id === id);
  const purchase = validManualPurchase(store, user.id, id);
  if (!tender || tender.documentMode !== "digital-three-document" || !isTenderViewable(tender) || !purchase) return NextResponse.json({ error: "Approved payment is required for this tender document." }, { status: 403 });
  const version = currentVersion(tender);
  const storedPath = kind === "commercial" ? version.commercialBidPath : version.undertakingBidPath || tender.undertakingBidPath || "";
  if (!storedPath) return NextResponse.json({ error: "This document is not available." }, { status: 404 });
  if (!(await publishedDocumentMatches(tender, kind as "commercial" | "undertaking", storedPath))) return NextResponse.json({ error: "The published document integrity check failed." }, { status: 409 });
  const source = await loadFile(storedPath, documentPath(id, kind as "commercial" | "undertaking"));
  if (!source) return NextResponse.json({ error: "This document is temporarily unavailable." }, { status: 503 });
  const viewedAt = new Date().toISOString();
  try {
    const personalized = await personalizePdf(source, user.companyName, viewedAt, { societyName: tender.societyName, tenderReference: tender.tenderNumber || tender.documentId || id });
    const isDownload = new URL(request.url).searchParams.get("download") === "1";
    if (isDownload) {
      store.downloadHistory.push({ id: "ATLAS-DL-" + Date.now() + "-" + randomUUID().slice(0, 8), userId: user.id, companyName: user.companyName, tenderId: id, purchaseId: purchase.id, downloadRequestId: "digital-" + randomUUID(), documentVersion: version.label, documentId: tender.documentId || id, documentType: kind as "commercial" | "undertaking", downloadedAt: viewedAt });
      await writeStore(store);
    } else {
      store.documentViewHistory.unshift({ id: randomUUID(), userId: user.id, companyName: user.companyName, tenderId: id, documentType: kind as "commercial" | "undertaking", viewedAt: viewedAt });
      store.documentViewHistory = store.documentViewHistory.slice(0, 5000);
      await writeStore(store);
    }
    const name = kind === "commercial" ? `${filename(tender.societyName)}_BOQ_${filename(user.companyName)}.pdf` : `${filename(tender.societyName)}_Undertaking_${filename(user.companyName)}.pdf`;
    return new NextResponse(personalized, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${name}"`, "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" } });
  } catch { return NextResponse.json({ error: "This document could not be prepared. Please retry." }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
