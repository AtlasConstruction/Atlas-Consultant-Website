import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { FINAL_TENDER_ACCEPTANCE, INITIAL_ACKNOWLEDGEMENT, readStore, requireAdmin, safeId } from "@/lib/tenders-server";

export const runtime = "nodejs";

const ist = (value?: string) => value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(value)) + " IST" : "Not recorded";
function wrap(text: string, width = 92) { const words = text.split(/\s+/); const lines: string[] = []; let line = ""; for (const word of words) { if ((line + " " + word).trim().length > width) { if (line) lines.push(line); line = word; } else line = (line + " " + word).trim(); } if (line) lines.push(line); return lines; }

export async function GET(request: Request, context: { params: Promise<{ id: string; recordId: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const { id, recordId } = await context.params; if (!safeId(id) || !safeId(recordId)) return NextResponse.json({ error: "Invalid acceptance record." }, { status: 400 });
  const store = await readStore(); const tender = store.tenders.find((item) => item.id === id); const record = store.acceptanceRecords.find((item) => item.id === recordId && item.tenderId === id); if (!tender || !record) return NextResponse.json({ error: "Acceptance record not found." }, { status: 404 });
  const pdf = await PDFDocument.create(); const page = pdf.addPage([595, 842]); const regular = await pdf.embedFont(StandardFonts.Helvetica); const bold = await pdf.embedFont(StandardFonts.HelveticaBold); let y = 790;
  const text = (value: string, size = 10, font = regular, color = rgb(0.12, 0.18, 0.26)) => { for (const line of wrap(value)) { if (y < 48) { y = 790; pdf.addPage([595, 842]); } const current = pdf.getPages()[pdf.getPageCount() - 1]; current.drawText(line, { x: 42, y, size, font, color, maxWidth: 510 }); y -= size + 5; } };
  const heading = (value: string) => { text(value, 14, bold, rgb(0.06, 0.23, 0.54)); y -= 6; };
  text("ATLAS CONSULTANT", 20, bold, rgb(0.06, 0.23, 0.54)); text("System-Generated Electronic Acceptance Record", 10, bold); y -= 12;
  heading("Tender Details"); text(`Society / Project: ${record.societyName}`); text(`Tender Reference: ${record.tenderNumber}`); text(`Contractor / Firm: ${record.companyName}`); text(`Registered Email: ${record.email}`); text(`Acceptance Record ID: ${record.id}`); text(`Payment Approval Reference: ${record.paymentReference}`); text(`Report Generated: ${ist(new Date().toISOString())}`); y -= 8;
  heading("Document Integrity"); text(`Complete Tender SHA-256: ${record.documentHashes.completeTender || "Not recorded"}`); text(`BOQ SHA-256: ${record.documentHashes.boq || "Not recorded"}`); text(`Bidder's Declaration SHA-256: ${record.documentHashes.undertaking || "Not recorded"}`); y -= 8;
  heading("Initial Digital Acknowledgement"); text(record.acknowledgement?.declaration || INITIAL_ACKNOWLEDGEMENT); text(`Accepted: ${ist(record.acknowledgement?.acceptedAt)}`); y -= 8;
  heading("Final Digital Tender Acceptance"); text(record.finalAcceptance?.declaration || FINAL_TENDER_ACCEPTANCE); text(`Accepted: ${ist(record.finalAcceptance?.acceptedAt)}`); y -= 10;
  text("This report is a system-generated electronic acceptance record and is not a certified digital signature.", 9, bold, rgb(0.35, 0.35, 0.35));
  const bytes = await pdf.save(); return new NextResponse(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="Atlas-Acceptance-${record.tenderNumber.replace(/[^a-z0-9]+/gi, "-")}-${record.companyName.replace(/[^a-z0-9]+/gi, "-")}.pdf"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
