import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { createZip, currentVersion, documentPath, getSessionUser, isDownloadsSuspended, isTenderDownloadable, readStore, safeId, tenderExpiry, validManualPurchase, writeStore } from "@/lib/tenders-server";
import { isBlobStorageConfigured, readPrivateBlob } from "@/lib/tender-storage";
import { personalizePdf } from "@/lib/personalize-pdf";
export const runtime = "nodejs";
export const maxDuration = 60;
async function loadFile(storedPath: string, fallback: string) { if (isBlobStorageConfigured && storedPath.startsWith("tenders/")) { const blob = await readPrivateBlob(storedPath); if (!blob) throw new Error("Missing file"); return Buffer.from(await new Response(blob.stream).arrayBuffer()); } return readFile(storedPath.startsWith("private/") ? path.join(process.cwd(), storedPath) : fallback); }
function filePart(value: string) { return value.trim().replace(/[^a-z0-9]+/gi, "_").replace(/^_+|_+$/g, "").slice(0, 80) || "Tender"; }
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params; const user = await getSessionUser(request); const requestId = new URL(request.url).searchParams.get("requestId") || ""; if (!user || !safeId(id)) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const store = await readStore(); if (isDownloadsSuspended(store)) return NextResponse.json({ error: "Contractor tender downloads are temporarily suspended by the administrator." }, { status: 503 }); const tender = store.tenders.find((item) => item.id === id); if (tender?.documentMode === "digital-three-document") return NextResponse.json({ error: "New three-document tenders use independent authorized document access." }, { status: 410 }); const authorization = store.downloadRequests.find((item) => item.id === requestId && item.tenderId === id && item.userId === user.id);
  const purchase = validManualPurchase(store, user.id, id);
  if (!tender || !authorization || !purchase || authorization.purchaseId !== purchase.id) return NextResponse.json({ error: "Download authorization not found or payment entitlement is not active." }, { status: 404 });
  if (!isTenderDownloadable(tender) || new Date(tenderExpiry(tender)).getTime() < Date.now()) { authorization.status = "expired"; await writeStore(store); return NextResponse.json({ error: "This tender has expired or is unavailable." }, { status: 410 }); }
  authorization.expiresAt = tenderExpiry(tender);
  if (authorization.status !== "approved") return NextResponse.json({ error: authorization.status === "consumed" ? "This authorization has already been used." : "Download approval is pending." }, { status: 403 });
  const sessionTimestamp = authorization.downloadTimestamp || new Date().toISOString(); authorization.status = "consuming"; authorization.consumedAt = new Date().toISOString(); authorization.downloadTimestamp = sessionTimestamp; await writeStore(store);
  try {
    const version = currentVersion(tender); const technicalPath = version.technicalBidPath; const commercialPath = version.commercialBidPath; const technical = await loadFile(technicalPath, documentPath(id, "technical")); const commercial = await loadFile(commercialPath, documentPath(id, "commercial")); const personalizedTechnical = await personalizePdf(technical, user.companyName, sessionTimestamp); const personalizedCommercial = await personalizePdf(commercial, user.companyName, sessionTimestamp); const societyPart = filePart(tender.societyName); const contractorPart = filePart(user.companyName); const zip = createZip([{ name: `${societyPart}_Tender_${contractorPart}.pdf`, data: personalizedTechnical }, { name: `${societyPart}_BOQ_${contractorPart}.pdf`, data: personalizedCommercial }]);
    authorization.status = "approved"; authorization.lastDownloadedAt = sessionTimestamp; store.downloadHistory.push({ id: "ATLAS-DL-" + Date.now(), userId: user.id, companyName: user.companyName, tenderId: id, purchaseId: authorization.purchaseId, downloadRequestId: authorization.id, documentVersion: version.label, documentId: tender.documentId || id, documentType: "zip", downloadedAt: sessionTimestamp }); await writeStore(store);
    return new NextResponse(zip, { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${societyPart}_${contractorPart}.zip"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    authorization.status = "approved"; authorization.retryUntil = new Date(Date.now() + 5 * 60 * 1000).toISOString(); await writeStore(store); return NextResponse.json({ error: "The download could not be prepared. Your authorization remains available for a controlled retry." }, { status: 503 });
  }
}
