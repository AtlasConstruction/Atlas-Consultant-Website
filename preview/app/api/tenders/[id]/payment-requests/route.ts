import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser, isPurchasesSuspended, isTenderActive, readStore, safeId, tenderExpiry, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params; if (!safeId(id)) return NextResponse.json({ error: "Invalid tender." }, { status: 400 });
  const user = await getSessionUser(request); if (!user || ["suspended", "rejected"].includes(user.status)) return NextResponse.json({ error: "Please register or log in before submitting payment details." }, { status: 401 });
  const body = await request.json().catch(() => ({})); const paymentReference = typeof body.referenceId === "string" ? body.referenceId.trim().slice(0, 100) : "";
  if (!paymentReference) return NextResponse.json({ error: "UPI payment reference is required." }, { status: 400 });
  const store = await readStore(); if (isPurchasesSuspended(store)) return NextResponse.json({ error: "Tender purchases are temporarily suspended by the administrator." }, { status: 503 }); const tender = store.tenders.find((item) => item.id === id); if (!tender || !isTenderActive(tender)) return NextResponse.json({ error: "Tender is currently unavailable." }, { status: 404 });
  if (!tender.pricePaise) return NextResponse.json({ error: "This tender has no configured purchase fee." }, { status: 409 });
  const paid = store.manualPurchases.find((purchase) => purchase.userId === user.id && purchase.tenderId === id && purchase.status === "paid"); if (paid) return NextResponse.json({ alreadyPaid: true, purchaseId: paid.id });
  const existing = store.manualPurchases.find((purchase) => purchase.userId === user.id && purchase.tenderId === id && purchase.status === "pending"); if (existing) return NextResponse.json({ requestId: existing.id, status: existing.status });
  const purchase = { id: randomUUID(), userId: user.id, tenderId: id, amountPaise: tender.pricePaise, paymentReference, status: "pending" as const, purchasedAt: new Date().toISOString(), expiresAt: tenderExpiry(tender) };
  store.manualPurchases.push(purchase); await writeStore(store); return NextResponse.json({ requestId: purchase.id, status: purchase.status }, { status: 201 });
}
