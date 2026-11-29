import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser, isDownloadsSuspended, isTenderDownloadable, readStore, safeId, tenderExpiry, validManualPurchase, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params; const user = await getSessionUser(request); if (!user || ["suspended", "rejected"].includes(user.status)) return NextResponse.json({ error: "Please log in with an active contractor account." }, { status: 401 });
  const body = await request.json().catch(() => ({})); const paymentReference = typeof body.referenceId === "string" ? body.referenceId.trim().slice(0, 100) : "";
  const store = await readStore(); if (isDownloadsSuspended(store)) return NextResponse.json({ error: "Contractor tender downloads are temporarily suspended by the administrator." }, { status: 503 }); const tender = store.tenders.find((item) => item.id === id); let purchase = validManualPurchase(store, user.id, id);
  if (!tender || tender.documentMode === "digital-three-document") return NextResponse.json({ error: "Three-document tenders use payment approval and independent document access." }, { status: 410 });
  if (!isTenderDownloadable(tender)) return NextResponse.json({ error: "Tender download access has expired or is unavailable." }, { status: 403 });
  if (!purchase) {
    if (!paymentReference) return NextResponse.json({ error: "Enter the UTR / UPI reference before requesting download approval." }, { status: 400 });
    const pendingPurchase = store.manualPurchases.find((item) => item.userId === user.id && item.tenderId === id && item.status === "pending");
    purchase = pendingPurchase || { id: randomUUID(), userId: user.id, tenderId: id, amountPaise: tender.pricePaise || 0, paymentReference, status: "pending" as const, purchasedAt: new Date().toISOString(), expiresAt: tenderExpiry(tender) };
    if (!pendingPurchase) store.manualPurchases.push(purchase);
  }
  if (Number.isNaN(new Date(purchase.expiresAt).getTime())) { purchase.expiresAt = tenderExpiry(tender); await writeStore(store); }
  const deadline = tenderExpiry(tender); const current = store.downloadRequests.find((item) => item.userId === user.id && item.tenderId === id && ["pending", "approved", "consuming"].includes(item.status)); if (current && new Date(deadline).getTime() >= Date.now()) { current.expiresAt = deadline; await writeStore(store); return NextResponse.json({ requestId: current.id, status: current.status }); } if (current) { current.status = "expired"; await writeStore(store); }
  const item = { id: randomUUID(), userId: user.id, companyName: user.companyName, tenderId: id, purchaseId: purchase.id, requestedAt: new Date().toISOString(), status: "pending" as const, expiresAt: deadline }; store.downloadRequests.push(item); await writeStore(store); return NextResponse.json({ requestId: item.id, status: item.status, firstPurchase: purchase.status === "pending" }, { status: 201 });
}
