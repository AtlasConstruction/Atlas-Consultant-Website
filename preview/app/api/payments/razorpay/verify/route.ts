import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { hasTenderPurchase, readStore, requireApprovedUser, verifyRazorpaySignature, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const user = await requireApprovedUser(request); if (!user) return NextResponse.json({ error: "Approved account required." }, { status: 401 });
  const body = await request.json().catch(() => ({})); const orderId = typeof body.orderId === "string" ? body.orderId : ""; const paymentId = typeof body.paymentId === "string" ? body.paymentId : ""; const signature = typeof body.signature === "string" ? body.signature : "";
  if (!orderId || !paymentId || !verifyRazorpaySignature(orderId, paymentId, signature)) return NextResponse.json({ error: "Payment verification failed." }, { status: 400 });
  const store = await readStore(); const order = store.orders.find((item) => item.razorpayOrderId === orderId && item.userId === user.id); if (!order) return NextResponse.json({ error: "Payment order not found." }, { status: 404 });
  const existingPayment = store.purchases.find((item) => item.paymentId === paymentId);
  if (existingPayment || hasTenderPurchase(store, user.id, order.tenderId)) return NextResponse.json({ ok: true, tenderId: order.tenderId, paymentId: existingPayment?.paymentId, downloadUrl: "/api/tenders/" + order.tenderId + "/download/technical" });
  const paymentResponse = await fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(paymentId), { headers: { Authorization: "Basic " + Buffer.from(String(process.env.RAZORPAY_KEY_ID) + ":" + String(process.env.RAZORPAY_KEY_SECRET)).toString("base64") } });
  if (!paymentResponse.ok) return NextResponse.json({ error: "Payment is still being verified. Please check My Purchased Tenders shortly." }, { status: 202 });
  const payment = await paymentResponse.json(); if (payment.status !== "captured" || payment.order_id !== orderId || payment.amount !== order.amountPaise || payment.currency !== "INR") return NextResponse.json({ error: "Payment could not be confirmed." }, { status: 400 });
  const now = new Date().toISOString(); order.status = "paid"; order.updatedAt = now; store.purchases.push({ id: randomUUID(), userId: user.id, tenderId: order.tenderId, orderId, paymentId, amountPaise: order.amountPaise, currency: "INR", paymentStatus: "paid", purchasedAt: now }); await writeStore(store);
  return NextResponse.json({ ok: true, tenderId: order.tenderId, paymentId, orderId, downloadUrl: "/api/tenders/" + order.tenderId + "/download/technical" });
}
