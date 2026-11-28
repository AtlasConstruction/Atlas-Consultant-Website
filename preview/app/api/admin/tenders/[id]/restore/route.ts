import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { readStore, requireAdmin, safeId, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const { id } = await context.params; if (!safeId(id)) return NextResponse.json({ error: "Invalid tender." }, { status: 400 }); const store = await readStore(); const tender = store.tenders.find((item) => item.id === id); if (!tender) return NextResponse.json({ error: "Tender not found." }, { status: 404 });
  tender.deletedAt = undefined; tender.status = "draft"; tender.updatedAt = new Date().toISOString(); store.downloadRequests = store.downloadRequests.map((item) => item.tenderId === id && ["pending", "approved", "consuming"].includes(item.status) ? { ...item, status: "expired" as const } : item); store.auditLog.push({ id: randomUUID(), action: "restore_tender", tenderId: id, tenderTitle: tender.title || tender.societyName, admin: "admin", affectedPayments: 0, affectedContractors: 0, createdAt: tender.updatedAt }); await writeStore(store); return NextResponse.json({ ok: true, status: tender.status });
}
