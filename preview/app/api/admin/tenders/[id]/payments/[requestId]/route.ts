import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { addSecurityEvent, readStore, requireAdmin, safeId, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string; requestId: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const { id, requestId } = await context.params; const action = (await request.json().catch(() => ({}))).action;
  if (!safeId(id) || !safeId(requestId) || !["approved", "rejected"].includes(action)) return NextResponse.json({ error: "Invalid payment review." }, { status: 400 });
  const store = await readStore(); const purchase = store.manualPurchases.find((item) => item.id === requestId && item.tenderId === id); if (!purchase) return NextResponse.json({ error: "Payment request not found." }, { status: 404 });
  if (action === "rejected") { purchase.status = "rejected"; purchase.reviewedBy = "admin"; addSecurityEvent(store, { type: "tender_payment_rejected", ip: "server", userAgent: "admin-panel", success: true, reference: `${id}:${requestId}` }); await writeStore(store); return NextResponse.json({ ok: true, status: purchase.status }); }
  purchase.status = "paid"; purchase.verifiedAt = new Date().toISOString(); purchase.reviewedBy = "admin";
  const tender = store.tenders.find((item) => item.id === id);
  if (tender?.documentMode !== "digital-three-document" && !store.downloadRequests.some((item) => item.purchaseId === purchase.id && item.status !== "rejected")) store.downloadRequests.push({ id: randomUUID(), userId: purchase.userId, companyName: store.users.find((item) => item.id === purchase.userId)?.companyName || "Contractor", tenderId: id, purchaseId: purchase.id, requestedAt: new Date().toISOString(), status: "approved", approvedBy: "admin", approvedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString() });
  addSecurityEvent(store, { type: "tender_payment_approved", ip: "server", userAgent: "admin-panel", success: true, reference: `${id}:${requestId}` });
  await writeStore(store); return NextResponse.json({ ok: true, status: purchase.status });
}
