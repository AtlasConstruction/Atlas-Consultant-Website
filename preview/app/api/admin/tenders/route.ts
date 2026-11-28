import { NextResponse } from "next/server";
import { addSecurityEvent, cleanDateTime, cleanText, getDashboardStats, inspectPdf, newTenderId, readStore, requireAdmin, safeUser, saveUpload, writeStore } from "@/lib/tenders-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const store = await readStore();
  const dashboardStats = getDashboardStats(store);
  // Soft-deleted tenders remain in payment/download/audit history, but must not
  // reappear in the normal administration listing or be reachable from it.
  const deletedTenders = store.tenders.filter((tender) => Boolean(tender.deletedAt));
  return NextResponse.json({ ...store, tenders: store.tenders.filter((tender) => !tender.deletedAt), deletedTenders, users: store.users.map(safeUser), dashboardStats }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const form = await request.formData();
  const societyName = cleanText(form.get("societyName"));
  const projectAddress = cleanText(form.get("projectAddress"), 300);
  const sampleDate = cleanText(form.get("sampleDate"), 16);
  const tenderNumber = cleanText(form.get("tenderNumber"), 80) || "ATLAS-TDR-" + Date.now().toString(36).toUpperCase();
  const priceRaw = Number(form.get("pricePaise") || (Number(form.get("priceRupees")) * 100) || 0);
  const collectionStartDate = cleanDateTime(form.get("collectionStartDate")) || cleanText(form.get("collectionStartDate"), 10);
  const collectionEndDate = cleanDateTime(form.get("collectionEndDate")) || cleanText(form.get("collectionEndDate"), 10);
  const submissionDate = cleanDateTime(form.get("submissionDate")) || cleanText(form.get("submissionDate"), 10);
  const submissionStartDate = cleanText(form.get("submissionStartDate"), 5) || "10:00";
  const submissionEndDate = cleanText(form.get("submissionEndDate"), 5) || "18:00";
  const technical = form.get("technicalBid");
  const commercial = form.get("commercialBid");
  const undertaking = form.get("undertakingBid");
  const technicalPath = cleanText(form.get("technicalPath"), 500);
  const commercialPath = cleanText(form.get("commercialPath"), 500);
  const undertakingPath = cleanText(form.get("undertakingPath"), 500);
  const technicalMeta = parseMeta(form.get("technicalMeta")); const commercialMeta = parseMeta(form.get("commercialMeta")); const undertakingMeta = parseMeta(form.get("undertakingMeta"));
  if (!societyName) return NextResponse.json({ error: "Society / Project Name is required." }, { status: 400 });
  if (collectionStartDate && collectionEndDate && collectionEndDate <= collectionStartDate) return NextResponse.json({ error: "Closing date must be after the opening date." }, { status: 400 });
  if (sampleDate && collectionStartDate && sampleDate < collectionStartDate) return NextResponse.json({ error: "Sample date cannot be before the opening date." }, { status: 400 });
  if (!/^\d{2}:\d{2}$/.test(submissionStartDate) || !/^\d{2}:\d{2}$/.test(submissionEndDate) || submissionEndDate <= submissionStartDate) return NextResponse.json({ error: "Submission end time must be later than the start time." }, { status: 400 });
  if (technical instanceof File && technical.size && (technical.type !== "application/pdf" || !technical.name.toLowerCase().endsWith(".pdf"))) return NextResponse.json({ error: "Select Tender must be a PDF." }, { status: 400 });
  if (commercial instanceof File && commercial.size && (commercial.type !== "application/pdf" || !commercial.name.toLowerCase().endsWith(".pdf"))) return NextResponse.json({ error: "Select BOQ must be a PDF." }, { status: 400 });
  if (undertaking instanceof File && undertaking.size && (undertaking.type !== "application/pdf" || !undertaking.name.toLowerCase().endsWith(".pdf"))) return NextResponse.json({ error: "Select Tender Acceptance & Binding Undertaking must be a PDF." }, { status: 400 });
  let directMeta: Record<string, any> = {};
  try { if (technical instanceof File && technical.size) directMeta.technical = await inspectPdf(technical); if (commercial instanceof File && commercial.size) directMeta.commercial = await inspectPdf(commercial); if (undertaking instanceof File && undertaking.size) directMeta.undertaking = await inspectPdf(undertaking); } catch { return NextResponse.json({ error: "One of the uploaded files is not a readable PDF." }, { status: 400 }); }
  const id = safeDraftId(form.get("draftId")) || newTenderId();
  const technicalBidPath = technicalPath || (technical instanceof File && technical.size ? await saveUpload(id, "technical", technical) : "");
  const commercialBidPath = commercialPath || (commercial instanceof File && commercial.size ? await saveUpload(id, "commercial", commercial) : "");
  const undertakingBidPath = undertakingPath || (undertaking instanceof File && undertaking.size ? await saveUpload(id, "undertaking", undertaking) : "");
  const now = new Date().toISOString();
  const versionId = newTenderId();
  const store = await readStore();
  const existing = store.tenders.find((tender) => tender.id === id);
  const documents = { completeTender: technicalBidPath ? { path: technicalBidPath, ...(technicalMeta || directMeta.technical || {}), uploadedAt: technicalMeta?.uploadedAt || directMeta.technical?.uploadedAt || now } : undefined, boq: commercialBidPath ? { path: commercialBidPath, ...(commercialMeta || directMeta.commercial || {}), uploadedAt: commercialMeta?.uploadedAt || directMeta.commercial?.uploadedAt || now } : undefined, undertaking: undertakingBidPath ? { path: undertakingBidPath, ...(undertakingMeta || directMeta.undertaking || {}), uploadedAt: undertakingMeta?.uploadedAt || directMeta.undertaking?.uploadedAt || now } : undefined };
  if (existing) { existing.societyName = societyName; existing.projectAddress = projectAddress; existing.tenderNumber = tenderNumber; existing.pricePaise = Number.isInteger(priceRaw) && priceRaw >= 0 ? priceRaw : 0; existing.collectionStartDate = collectionStartDate; existing.collectionEndDate = collectionEndDate; existing.submissionDate = submissionDate; existing.submissionStartDate = submissionStartDate; existing.submissionEndDate = submissionEndDate; existing.technicalBidPath = technicalBidPath || existing.technicalBidPath; existing.commercialBidPath = commercialBidPath || existing.commercialBidPath; existing.undertakingBidPath = undertakingBidPath || existing.undertakingBidPath; existing.documents = { ...(existing.documents || {}), ...documents }; existing.updatedAt = now; existing.status = "draft"; addSecurityEvent(store, { type: "admin_tender_updated", ip: "server", userAgent: "admin-panel", success: true, reference: id }); }
  else store.tenders.push({ id, societyName, projectAddress, sampleDate, title: societyName, tenderNumber, description: "", pricePaise: Number.isInteger(priceRaw) && priceRaw >= 0 ? priceRaw : 0, status: "draft", documentMode: "digital-three-document", collectionStartDate, collectionEndDate, submissionDate, submissionStartDate, submissionEndDate, technicalBidPath, commercialBidPath, undertakingBidPath, documents, documentId: "ATLAS-TDR-" + id.slice(0, 6).toUpperCase(), version: "1.0", versions: technicalBidPath && commercialBidPath ? [{ id: versionId, label: "1.0", technicalBidPath, commercialBidPath, undertakingBidPath, uploadedAt: now, revisionDate: now, active: true }] : [], createdAt: now, updatedAt: now });
  await writeStore(store);
  return NextResponse.json({ id }, { status: 201 });
}
function safeDraftId(value: unknown) { return typeof value === "string" && /^[a-f0-9-]{36}$/.test(value) ? value : ""; }
function parseMeta(value: FormDataEntryValue | null) { if (typeof value !== "string") return null; try { const meta = JSON.parse(value); return { filename: cleanText(meta.filename, 180), size: Number(meta.size) || 0, pageCount: Number(meta.pageCount) || 0, uploadedAt: cleanText(meta.uploadedAt, 40) }; } catch { return null; } }
