import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { cleanDateTime, cleanText, deleteTenderFiles, inspectPdf, isTenderExpired, readStore, requireAdmin, safeId, saveUpload, sha256StoredDocument, storedDocumentAvailable, tenderExpiry, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const { id } = await context.params; if (!safeId(id)) return NextResponse.json({ error: "Invalid tender." }, { status: 400 });
  const store = await readStore(); const tender = store.tenders.find((item) => item.id === id); if (!tender) return NextResponse.json({ error: "Tender not found." }, { status: 404 });
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = await request.json().catch(() => ({})); const status = body.status;
    if (["published", "approved"].includes(status)) {
      const activeVersion = tender.versions?.find((version) => version.active);
      const technicalPath = tender.technicalBidPath || activeVersion?.technicalBidPath || "";
      const commercialPath = tender.commercialBidPath || activeVersion?.commercialBidPath || "";
      const undertakingPath = tender.undertakingBidPath || activeVersion?.undertakingBidPath || "";
      const missing = [!tender.societyName && "Society / Project Name", !tender.collectionStartDate && "opening date", !tender.collectionEndDate && "closing date", !tender.submissionDate && "submission date", !(tender.pricePaise && tender.pricePaise > 0) && "purchase fee", !(await storedDocumentAvailable(technicalPath)) && "Complete Tender Document PDF", !(await storedDocumentAvailable(commercialPath)) && "BOQ PDF"];
      if (tender.documentMode === "digital-three-document" && !(await storedDocumentAvailable(undertakingPath))) missing.push("Tender Acceptance & Binding Undertaking PDF");
      if (missing.filter(Boolean).length) return NextResponse.json({ error: `Before publishing, complete: ${missing.filter(Boolean).join(", ")}.` }, { status: 400 });
      const hashes = { completeTender: await sha256StoredDocument(technicalPath), boq: await sha256StoredDocument(commercialPath), undertaking: tender.documentMode === "digital-three-document" ? await sha256StoredDocument(undertakingPath) : undefined };
      if (!hashes.completeTender || !hashes.boq || (tender.documentMode === "digital-three-document" && !hashes.undertaking)) return NextResponse.json({ error: "The uploaded documents could not be fingerprinted for publication." }, { status: 400 });
      tender.status = "published"; tender.publishedAt = new Date().toISOString(); tender.publishedBy = "admin"; tender.publishedDocumentHashes = hashes; tender.publishedDocumentIds = { completeTender: randomUUID(), boq: randomUUID(), undertaking: tender.documentMode === "digital-three-document" ? randomUUID() : undefined }; tender.publishedDocumentsLockedAt = tender.publishedAt;
    } else if (["draft", "pending_approval", "closed", "archived"].includes(status)) tender.status = status;
    tender.updatedAt = new Date().toISOString(); await writeStore(store); return NextResponse.json({ ok: true, status: tender.status });
  }
  const form = await request.formData(); const societyName = cleanText(form.get("societyName")); const projectAddress = cleanText(form.get("projectAddress"), 300); const issueDate = cleanText(form.get("issueDate"), 10); const collectionStartDate = cleanDateTime(form.get("collectionStartDate")) || cleanText(form.get("collectionStartDate"), 10); const collectionEndDate = cleanDateTime(form.get("collectionEndDate")) || cleanText(form.get("collectionEndDate"), 10); const submissionDate = cleanDateTime(form.get("submissionDate")) || cleanText(form.get("submissionDate"), 10);
  if (societyName) tender.societyName = societyName; if (projectAddress) tender.projectAddress = projectAddress; if (issueDate) tender.issueDate = issueDate; if (collectionStartDate) tender.collectionStartDate = collectionStartDate; if (collectionEndDate) tender.collectionEndDate = collectionEndDate; if (submissionDate) tender.submissionDate = submissionDate;
  const technical = form.get("technicalBid"); const commercial = form.get("commercialBid"); const undertaking = form.get("undertakingBid"); if ((technical instanceof File && technical.size) || (commercial instanceof File && commercial.size) || (undertaking instanceof File && undertaking.size)) { if (tender.status !== "draft" || tender.publishedAt) return NextResponse.json({ error: "Published tender documents are permanently locked and cannot be replaced." }, { status: 409 }); }
  if (technical instanceof File && technical.size) { const meta = await inspectPdf(technical); tender.technicalBidPath = await saveUpload(id, "technical", technical); tender.documents = { ...(tender.documents || {}), completeTender: { path: tender.technicalBidPath, ...meta, uploadedAt: new Date().toISOString() } }; }
  if (commercial instanceof File && commercial.size) { const meta = await inspectPdf(commercial); tender.commercialBidPath = await saveUpload(id, "commercial", commercial); tender.documents = { ...(tender.documents || {}), boq: { path: tender.commercialBidPath, ...meta, uploadedAt: new Date().toISOString() } }; }
  if (undertaking instanceof File && undertaking.size) { const meta = await inspectPdf(undertaking); tender.undertakingBidPath = await saveUpload(id, "undertaking", undertaking); tender.documents = { ...(tender.documents || {}), undertaking: { path: tender.undertakingBidPath, ...meta, uploadedAt: new Date().toISOString() } }; }
  tender.updatedAt = new Date().toISOString(); await writeStore(store); return NextResponse.json({ ok: true });
}
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const { id } = await context.params; if (!safeId(id)) return NextResponse.json({ error: "Invalid tender." }, { status: 400 });
  const store = await readStore(); const index = store.tenders.findIndex((item) => item.id === id); const tender = store.tenders[index]; if (!tender) return NextResponse.json({ error: "Tender not found." }, { status: 404 });
  const submissionExpired = new Date(tenderExpiry(tender)).getTime() < Date.now();
  const deletionStatusEligible = ["published", "approved", "closed"].includes(tender.status || "") && submissionExpired;
  if (tender.status !== "archived" && !deletionStatusEligible) return NextResponse.json({ error: "Only tenders past their submission deadline or archived tenders can be deleted." }, { status: 409 });
  const payments = [...store.manualPurchases.filter((item) => item.tenderId === id), ...store.paymentRequests.filter((item) => item.tenderId === id), ...store.purchases.filter((item) => item.tenderId === id)]; const contractors = new Set(payments.map((item: any) => item.userId).filter(Boolean)); const now = new Date().toISOString();
  if (tender.deletedAt) { await deleteTenderFiles(tender); store.auditLog.push({ id: randomUUID(), action: "purge_soft_deleted_tender", tenderId: id, tenderTitle: tender.title || tender.societyName, admin: "admin", affectedPayments: payments.length, affectedContractors: contractors.size, createdAt: now }); store.tenders.splice(index, 1); await writeStore(store); return NextResponse.json({ ok: true, mode: "purged", affectedPayments: payments.length, affectedContractors: contractors.size }); }
  store.auditLog.push({ id: randomUUID(), action: payments.length ? "soft_delete_tender" : "permanent_delete_tender", tenderId: id, tenderTitle: tender.title || tender.societyName, admin: "admin", affectedPayments: payments.length, affectedContractors: contractors.size, createdAt: now });
  if (!payments.length) { await deleteTenderFiles(tender); store.tenders.splice(index, 1); store.downloadRequests = store.downloadRequests.filter((item) => item.tenderId !== id); store.downloadHistory = store.downloadHistory.filter((item) => item.tenderId !== id); await writeStore(store); return NextResponse.json({ ok: true, mode: "permanent", affectedPayments: 0 }); }
  tender.deletedAt = now; tender.status = "archived"; tender.updatedAt = now; store.downloadRequests = store.downloadRequests.map((item) => item.tenderId === id && ["pending", "approved", "consuming"].includes(item.status) ? { ...item, status: "expired" as const } : item); await writeStore(store); return NextResponse.json({ ok: true, mode: "soft", affectedPayments: payments.length, affectedContractors: contractors.size });
}
