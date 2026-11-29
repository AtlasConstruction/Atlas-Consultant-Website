import { NextResponse } from "next/server";
import { cleanText, currentVersion, newTenderId, readStore, requireAdmin, safeId, saveUpload, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const { id } = await context.params; if (!safeId(id)) return NextResponse.json({ error: "Invalid tender id." }, { status: 400 });
  const form = await request.formData(); const label = cleanText(form.get("version"), 20); const technical = form.get("technicalBid"); const commercial = form.get("commercialBid");
  if (!label || !(technical instanceof File) || !(commercial instanceof File)) return NextResponse.json({ error: "Version, Technical Bid PDF and Commercial Bid are required." }, { status: 400 });
  if (!technical.name.toLowerCase().endsWith(".pdf") || !commercial.name.toLowerCase().endsWith(".pdf")) return NextResponse.json({ error: "Both tender documents must be PDFs." }, { status: 400 });
  const store = await readStore(); const tender = store.tenders.find((item) => item.id === id && !item.deletedAt); if (!tender) return NextResponse.json({ error: "Tender not found." }, { status: 404 });
  if (tender.publishedAt || tender.status !== "draft") return NextResponse.json({ error: "Published tender documents are permanently locked. Revision uploads are not permitted." }, { status: 409 });
  const versionId = newTenderId(); const technicalBidPath = await saveUpload(id, "technical", technical, versionId); const commercialBidPath = await saveUpload(id, "commercial", commercial, versionId); const now = new Date().toISOString();
  tender.versions = (tender.versions || [currentVersion(tender)]).map((version) => ({ ...version, active: false })); tender.versions.push({ id: versionId, label, technicalBidPath, commercialBidPath, uploadedAt: now, revisionDate: now, active: true }); tender.version = label; tender.technicalBidPath = technicalBidPath; tender.commercialBidPath = commercialBidPath; tender.updatedAt = now; await writeStore(store);
  return NextResponse.json({ ok: true, versionId });
}
