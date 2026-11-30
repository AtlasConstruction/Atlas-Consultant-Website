import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { hasTenderPurchase, readStore, verifyWebhookSignature, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const raw = await request.text(); if (!verifyWebhookSignature(raw, request.headers.get("x-razorpay-signature") || "")) return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  const event = JSON.parse(raw); if (event.event !== "payment.captured" && event.event !== "order.paid") return NextResponse.json({ received: true });
  const payment = event.payload?.payment?.entity; const orderId = payment?.order_id || event.payload?.order?.entity?.id; const paymentId = payment?.id || "";
  const store = await readStore(); const order = store.orders.find((item) => item.razorpayOrderId === orderId); if (!order) return NextResponse.json({ received: true });
  if (store.purchases.some((item) => item.paymentId === paymentId) || hasTenderPurchase(store, order.userId, order.tenderId)) return NextResponse.json({ received: true });
  if (payment && (payment.status !== "captured" || payment.amount !== order.amountPaise || payment.currency !== "INR")) return NextResponse.json({ received: true });
  const now = new Date().toISOString(); order.status = "paid"; order.updatedAt = now; store.purchases.push({ id: randomUUID(), userId: order.userId, tenderId: order.tenderId, orderId, paymentId, amountPaise: order.amountPaise, currency: "INR", paymentStatus: "paid", purchasedAt: now }); await writeStore(store); return NextResponse.json({ received: true });
}
