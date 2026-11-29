import { NextResponse } from "next/server";
import { readStore, requireAdmin, safeId, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string; versionId: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const { id, versionId } = await context.params; if (!safeId(id) || !safeId(versionId)) return NextResponse.json({ error: "Invalid version request." }, { status: 400 });
  const store = await readStore(); const tender = store.tenders.find((item) => item.id === id); const version = tender?.versions?.find((item) => item.id === versionId); if (!tender || !version) return NextResponse.json({ error: "Version not found." }, { status: 404 });
  if (tender.publishedAt || tender.status !== "draft") return NextResponse.json({ error: "Published tender documents are permanently locked. Version changes are not permitted." }, { status: 409 });
  tender.versions = tender.versions?.map((item) => ({ ...item, active: item.id === versionId })); tender.version = version.label; tender.technicalBidPath = version.technicalBidPath; tender.commercialBidPath = version.commercialBidPath; tender.updatedAt = new Date().toISOString(); await writeStore(store); return NextResponse.json({ ok: true });
}
