import { NextResponse } from "next/server";
import { readStore, requireAdmin, tenderExpiry, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ requestId: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const { requestId } = await context.params; const action = (await request.json().catch(() => ({}))).action; if (!["approved", "rejected"].includes(action)) return NextResponse.json({ error: "Invalid download review." }, { status: 400 });
  const store = await readStore(); const item = store.downloadRequests.find((entry) => entry.id === requestId); const tender = item ? store.tenders.find((entry) => entry.id === item.tenderId) : null; if (!item || !tender) return NextResponse.json({ error: "Download request not found." }, { status: 404 });
  if (item.status !== "pending") return NextResponse.json({ error: "This request is no longer pending." }, { status: 409 });
  const purchase = store.manualPurchases.find((entry) => entry.id === item.purchaseId);
  if (action === "approved") { if (purchase?.status === "pending") { purchase.status = "paid"; purchase.verifiedAt = new Date().toISOString(); purchase.reviewedBy = "admin"; } item.status = "approved"; item.approvedBy = "admin"; item.approvedAt = new Date().toISOString(); item.expiresAt = tenderExpiry(tender); } else { if (purchase?.status === "pending") purchase.status = "rejected"; item.status = "rejected"; item.rejectedAt = new Date().toISOString(); }
  await writeStore(store); return NextResponse.json({ ok: true, status: item.status });
}
