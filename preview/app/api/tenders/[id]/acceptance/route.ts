import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { FINAL_TENDER_ACCEPTANCE, INITIAL_ACKNOWLEDGEMENT, addSecurityEvent, getSessionUser, isDownloadsSuspended, isTenderViewable, readStore, safeId, validManualPurchase, writeStore } from "@/lib/tenders-server";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(request); if (!user || user.status !== "approved") return NextResponse.json({ error: "Approved contractor authentication required." }, { status: 401 });
  const { id } = await context.params; if (!safeId(id)) return NextResponse.json({ error: "Invalid tender." }, { status: 400 });
  const store = await readStore(); const record = store.acceptanceRecords.find((item) => item.tenderId === id && item.userId === user.id);
  return NextResponse.json({ acknowledgement: Boolean(record?.acknowledgement), finalAcceptance: Boolean(record?.finalAcceptance), recordId: record?.id || "" }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(request); if (!user || user.status !== "approved") return NextResponse.json({ error: "Approved contractor authentication required." }, { status: 401 });
  const { id } = await context.params; if (!safeId(id)) return NextResponse.json({ error: "Invalid tender." }, { status: 400 });
  const store = await readStore(); const tender = store.tenders.find((item) => item.id === id && !item.deletedAt); if (!tender || tender.documentMode !== "digital-three-document") return NextResponse.json({ error: "Digital acceptance is unavailable for this tender." }, { status: 404 });
  if (isDownloadsSuspended(store) || !isTenderViewable(tender) || !validManualPurchase(store, user.id, id)) return NextResponse.json({ error: "This tender is no longer available for acknowledgement." }, { status: 403 });
  const body = await request.json().catch(() => ({})); const stage = body.stage === "final" ? "final" : body.stage === "acknowledgement" ? "acknowledgement" : "";
  if (!stage) return NextResponse.json({ error: "Invalid acceptance stage." }, { status: 400 });
  const purchase = validManualPurchase(store, user.id, id); if (!purchase) return NextResponse.json({ error: "Approved payment is required." }, { status: 403 });
  const now = new Date().toISOString(); const ip = (request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown").split(",")[0].trim().slice(0, 80); const userAgent = (request.headers.get("user-agent") || "unknown").slice(0, 240);
  let record = store.acceptanceRecords.find((item) => item.tenderId === id && item.userId === user.id);
  if (!record) { record = { id: randomUUID(), userId: user.id, companyName: user.companyName, email: user.email, tenderId: id, tenderNumber: tender.tenderNumber || tender.documentId || id, societyName: tender.societyName, purchaseId: purchase.id, paymentReference: purchase.paymentReference, documentHashes: tender.publishedDocumentHashes || {}, documentIds: tender.publishedDocumentIds || {}, createdAt: now }; store.acceptanceRecords.push(record); }
  if (stage === "acknowledgement") {
    if (!record.acknowledgement) record.acknowledgement = { declaration: INITIAL_ACKNOWLEDGEMENT, acceptedAt: now, ip, userAgent };
  } else {
    if (!record.acknowledgement) return NextResponse.json({ error: "Initial acknowledgement is required before final acceptance." }, { status: 409 });
    if (!record.finalAcceptance) record.finalAcceptance = { declaration: FINAL_TENDER_ACCEPTANCE, acceptedAt: now, ip, userAgent };
  }
  addSecurityEvent(store, { type: stage === "acknowledgement" ? "tender_acknowledgement_recorded" : "tender_final_acceptance_recorded", ip, userAgent, success: true, reference: record.id, details: `Tender ${id} · contractor ${user.id}` });
  await writeStore(store); return NextResponse.json({ ok: true, recordId: record.id, acknowledgement: Boolean(record.acknowledgement), finalAcceptance: Boolean(record.finalAcceptance) });
}
