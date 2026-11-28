import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { currentVersion, documentPath, readStore, requireAdmin, safeId } from "@/lib/tenders-server";
import { isBlobStorageConfigured, readPrivateBlob } from "@/lib/tender-storage";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string; kind: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const { id, kind } = await context.params;
  if (!safeId(id) || !["technical", "commercial", "undertaking"].includes(kind)) return NextResponse.json({ error: "Invalid document." }, { status: 400 });
  const tender = (await readStore()).tenders.find((item) => item.id === id);
  if (!tender) return NextResponse.json({ error: "Tender not found." }, { status: 404 });
  const version = currentVersion(tender); const storedPath = kind === "technical" ? version.technicalBidPath : kind === "commercial" ? version.commercialBidPath : version.undertakingBidPath || tender.undertakingBidPath || "";
  if (!storedPath) return NextResponse.json({ error: "Document not uploaded." }, { status: 404 });
  try {
    const file = isBlobStorageConfigured && storedPath.startsWith("tenders/") ? await readPrivateBlob(storedPath).then(async (blob) => blob ? Buffer.from(await new Response(blob.stream).arrayBuffer()) : null) : await readFile(storedPath.startsWith("private/") ? path.join(process.cwd(), storedPath) : documentPath(id, kind as "technical" | "commercial" | "undertaking"));
    if (!file) return NextResponse.json({ error: "Document not found." }, { status: 404 });
    const download = new URL(request.url).searchParams.get("download") === "1"; const name = kind === "technical" ? "complete-tender-document.pdf" : kind === "commercial" ? "bill-of-quantities.pdf" : "tender-acceptance-binding-undertaking.pdf";
    return new NextResponse(file, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${name}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch { return NextResponse.json({ error: "Document preview unavailable." }, { status: 404 }); }
}
