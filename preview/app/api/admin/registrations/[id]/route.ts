import { NextResponse } from "next/server";
import { requireAdmin, readStore, safeId, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const { id } = await context.params; const body = await request.json().catch(() => ({})); const action = body.action;
  if (!safeId(id) || !["approved", "rejected", "suspended"].includes(action)) return NextResponse.json({ error: "Invalid registration action." }, { status: 400 });
  const store = await readStore(); const user = store.users.find((item) => item.id === id); if (!user) return NextResponse.json({ error: "Registration not found." }, { status: 404 });
  user.status = action; user.reviewedAt = new Date().toISOString(); if (action === "approved") user.approvedAt = user.approvedAt || user.reviewedAt; await writeStore(store); return NextResponse.json({ ok: true });
}
