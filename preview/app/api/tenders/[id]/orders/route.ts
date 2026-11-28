import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { isPurchasesSuspended, isTenderActive, razorpayAuth, razorpayConfigured, readStore, requireApprovedUser, safeId, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!safeId(id)) return NextResponse.json({ error: "Invalid tender." }, { status: 400 });
  const user = await requireApprovedUser(request); if (!user) return NextResponse.json({ error: "An approved account is required before purchasing a tender." }, { status: 401 });
  if (!razorpayConfigured()) return NextResponse.json({ error: "Online payments are not configured yet. Please contact Atlas Consultant." }, { status: 503 });
  const store = await readStore(); if (isPurchasesSuspended(store)) return NextResponse.json({ error: "Tender purchases are temporarily suspended by the administrator." }, { status: 503 }); const tender = store.tenders.find((item) => item.id === id);
  if (!tender || !isTenderActive(tender)) return NextResponse.json({ error: "This tender is currently unavailable." }, { status: 404 });
  if (!tender.pricePaise || tender.pricePaise < 100) return NextResponse.json({ error: "This tender does not have a valid purchase amount configured." }, { status: 409 });
  if (store.purchases.some((purchase) => purchase.userId === user.id && purchase.tenderId === id)) return NextResponse.json({ alreadyPurchased: true, tenderId: id });
  const receipt = "atlas_" + randomUUID().replaceAll("-", "").slice(0, 24);
  const response = await fetch("https://api.razorpay.com/v1/orders", { method: "POST", headers: { Authorization: razorpayAuth(), "Content-Type": "application/json" }, body: JSON.stringify({ amount: tender.pricePaise, currency: "INR", receipt, notes: { userId: user.id, tenderId: id } }) });
  if (!response.ok) return NextResponse.json({ error: "Unable to create a payment order. Please try again." }, { status: 502 });
  const order = await response.json(); const now = new Date().toISOString();
  store.orders.push({ id: randomUUID(), userId: user.id, tenderId: id, razorpayOrderId: order.id, amountPaise: tender.pricePaise, currency: "INR", status: "created", createdAt: now, updatedAt: now }); await writeStore(store);
  return NextResponse.json({ orderId: order.id, amount: tender.pricePaise, currency: "INR", keyId: process.env.RAZORPAY_KEY_ID, tenderId: id });
}
