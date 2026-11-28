import { NextResponse } from "next/server";
import { inspectPdf, newTenderId, requireAdmin, safeId, saveUpload } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const form = await request.formData().catch(() => null); if (!form) return NextResponse.json({ error: "A multipart PDF upload is required." }, { status: 400 }); const draftId = typeof form.get("draftId") === "string" ? String(form.get("draftId")) : newTenderId(); const kind = String(form.get("kind")); const file = form.get("file");
  if (!safeId(draftId) || !["technical", "commercial", "undertaking"].includes(kind) || !(file instanceof File) || !file.size) return NextResponse.json({ error: "A valid PDF upload is required." }, { status: 400 });
  if (file.size > 25 * 1024 * 1024) return NextResponse.json({ error: "PDF must be 25 MB or smaller." }, { status: 413 });
  try { const meta = await inspectPdf(file); const storedPath = await saveUpload(draftId, kind as "technical" | "commercial" | "undertaking", file); return NextResponse.json({ ok: true, draftId, kind, storedPath, ...meta, uploadedAt: new Date().toISOString() }); } catch { return NextResponse.json({ error: "The file is not a readable PDF or could not be stored. Please retry." }, { status: 400 }); }
}

export async function DELETE(request: Request) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const body = await request.json().catch(() => ({})); const storedPath = typeof body.storedPath === "string" ? body.storedPath : "";
  const path = await import("node:path"); const localRoot = path.join(process.cwd(), "private", "tenders"); const isLocal = path.resolve(storedPath).startsWith(path.resolve(localRoot) + path.sep);
  if (!storedPath || (!storedPath.startsWith("tenders/") && !isLocal)) return NextResponse.json({ error: "Invalid stored document." }, { status: 400 });
  try { if (storedPath.startsWith("tenders/")) { const { deletePrivateBlob } = await import("@/lib/tender-storage"); await deletePrivateBlob(storedPath); } else { const { rm } = await import("node:fs/promises"); await rm(storedPath, { force: true }); } return NextResponse.json({ ok: true }); } catch { return NextResponse.json({ error: "The document could not be removed." }, { status: 500 }); }
}
