import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { isTenderActive, readStore, requireAdmin, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ requestId: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const { requestId } = await context.params; const body = await request.json().catch(() => ({})); const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 240) : "";
  if (!reason) return NextResponse.json({ error: "A recovery reason is required." }, { status: 400 });
  const store = await readStore(); const item = store.downloadRequests.find((entry) => entry.id === requestId); const tender = item ? store.tenders.find((entry) => entry.id === item.tenderId) : null;
  if (!item || !tender) return NextResponse.json({ error: "Download request not found." }, { status: 404 });
  if (!isTenderActive(tender)) return NextResponse.json({ error: "The tender is expired or unavailable." }, { status: 409 });
  if (item.status !== "consumed" && item.status !== "expired") return NextResponse.json({ error: "Only a failed or expired authorization can be reset." }, { status: 409 });
  item.status = "approved"; item.approvedBy = "admin-recovery"; item.approvedAt = new Date().toISOString(); item.expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString(); item.retryUntil = item.expiresAt; store.auditLog.push({ id: randomUUID(), action: "reset_failed_download_authorization: " + reason, tenderId: item.tenderId, tenderTitle: tender.title || tender.societyName, admin: "admin", affectedPayments: 0, affectedContractors: 1, createdAt: new Date().toISOString() }); await writeStore(store); return NextResponse.json({ ok: true, authorizationId: item.id });
}
