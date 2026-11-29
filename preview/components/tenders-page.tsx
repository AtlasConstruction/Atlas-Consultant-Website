"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/button";
import { SecureTenderViewer } from "@/components/secure-tender-viewer";

type Tender = { id: string; societyName: string; projectAddress?: string; tenderNumber?: string; collectionStartDate: string; collectionEndDate: string; submissionDate: string; submissionStartDate?: string; submissionEndDate?: string; pricePaise: number; status: string; documentMode?: string };
type User = { companyName: string; email: string; status: string };
type PaymentStatus = "none" | "pending" | "paid" | "rejected";
type Preview = { url: string; title: string };
const INITIAL_ACKNOWLEDGEMENT = "I acknowledge that the Tender Documents are issued electronically through the official website of ATLAS CONSULTANT. I understand that the complete Tender Document is available for online viewing only and that the duly completed, signed and stamped BOQ and Tender Acceptance & Bidder's Declaration are mandatory for tender submission.";
const FINAL_TENDER_ACCEPTANCE = "I hereby confirm that I am duly authorized to represent the registered CONTRACTOR / BIDDER and that I have accessed, examined, understood and accepted the applicable Tender Documents identified by the Tender Reference Number. I acknowledge that the duly completed, signed and stamped BOQ and Tender Acceptance & Bidder's Declaration shall form an integral part of my tender submission. In the event of selection and finalization, I acknowledge the mandatory requirement to sign and stamp the complete Tender Document and execute the formal Contract Agreement. Failure to comply shall render my tender liable to rejection and provisional selection liable to cancellation.";

const field = "rounded-md border border-navy-200 px-4 py-3 outline-none focus:border-brand-primary";
const fmt = (value: string) => value ? value.split("T")[0].split("-").reverse().join("/") + (value.includes("T") ? " " + value.split("T")[1].slice(0, 5) : "") : "Not specified";
const money = (paise: number) => paise ? "₹" + (paise / 100).toLocaleString("en-IN") : "Fee not configured";

export function TendersPage({ tenders }: { tenders: Tender[] }) {
  const [user, setUser] = useState<User | null>(null);
  const [selected, setSelected] = useState<Tender | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [documentPreview, setDocumentPreview] = useState<Preview | null>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [referenceId, setReferenceId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [requestId, setRequestId] = useState("");
  const [authorizationId, setAuthorizationId] = useState("");
  const [paymentVerified, setPaymentVerified] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("none");
  const [paymentRequestId, setPaymentRequestId] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [finalAccepted, setFinalAccepted] = useState(false);
  const [acceptanceChecked, setAcceptanceChecked] = useState(false);
  const [acceptanceBusy, setAcceptanceBusy] = useState(false);

  useEffect(() => { fetch("/api/auth/me").then((response) => response.ok ? response.json() : null).then((result) => setUser(result?.user || null)).catch(() => undefined); }, []);

  async function syncApproval(tenderId: string) {
    const response = await fetch(`/api/tenders/${tenderId}/download-requests/status`, { cache: "no-store" });
    if (!response.ok) return;
    const result = await response.json();
    setPaymentVerified(Boolean(result.paymentVerified));
    if (result.status === "approved") { setAuthorizationId(result.authorizationId || ""); setRequestId(""); }
    else if (result.status === "pending" || result.status === "consuming") { setRequestId(result.requestId || ""); setAuthorizationId(""); }
  }

  async function syncDigitalPayment(tenderId: string) {
    const response = await fetch(`/api/tenders/${tenderId}/payment-requests/status`, { cache: "no-store" });
    if (!response.ok) return;
    const result = await response.json();
    setPaymentRequestId(result.purchaseId || "");
    setPaymentStatus(result.status === "paid" ? "paid" : result.status === "pending" ? "pending" : result.status === "rejected" ? "rejected" : "none");
  }

  async function syncAcceptance(tenderId: string) {
    const response = await fetch(`/api/tenders/${tenderId}/acceptance`, { cache: "no-store" });
    if (!response.ok) return;
    const result = await response.json(); setAcknowledged(Boolean(result.acknowledgement)); setFinalAccepted(Boolean(result.finalAcceptance));
  }

  async function submitAcceptance(stage: "acknowledgement" | "final") {
    if (!selected || !acceptanceChecked) return;
    setAcceptanceBusy(true); setError("");
    const response = await fetch(`/api/tenders/${selected.id}/acceptance`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage }) });
    const result = await response.json().catch(() => ({})); setAcceptanceBusy(false);
    if (!response.ok) { setError(result.error || "Unable to record acceptance."); return; }
    setAcceptanceChecked(false); setAcknowledged(Boolean(result.acknowledgement)); setFinalAccepted(Boolean(result.finalAcceptance)); setMessage(stage === "acknowledgement" ? "Acknowledgement recorded. Authorized document access is now available." : "Final tender terms acceptance recorded successfully.");
  }

  async function downloadLegacy(id: string, tenderId: string) {
    setBusy(true); setError("");
    const response = await fetch(`/api/tenders/${tenderId}/download-zip?requestId=${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!response.ok || !response.headers.get("content-type")?.includes("application/zip")) { const result = await response.json().catch(() => ({})); setError(result.error || "The tender ZIP could not be downloaded. Your approval remains available for retry."); setBusy(false); return; }
    const blob = await response.blob(); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = `${selected?.societyName || "Tender"}_Tender.zip`; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url); setBusy(false); setAuthorizationId(""); setDownloaded(true); setMessage("Tender Downloaded Successfully.");
  }

  async function openDigitalDocument(kind: "commercial" | "undertaking", download = false) {
    if (!selected) return;
    setBusy(true); setError("");
    const response = await fetch(`/api/tenders/${selected.id}/documents/${kind}${download ? "?download=1" : ""}`, { cache: "no-store" });
    if (!response.ok) { const result = await response.json().catch(() => ({})); setError(result.error || "The document could not be opened."); setBusy(false); return; }
    const blob = await response.blob(); const url = URL.createObjectURL(blob);
    if (download) { const link = document.createElement("a"); link.href = url; link.download = `${selected.societyName}_${kind === "commercial" ? "BOQ" : "Undertaking"}.pdf`; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url); }
    else setDocumentPreview({ url, title: kind === "commercial" ? "Bill of Quantities (BOQ)" : "Tender Acceptance & Bidder's Declaration" });
    setBusy(false);
  }

  useEffect(() => {
    if (!selected || !user) return;
    setRequestId(""); setAuthorizationId(""); setDownloaded(false); setPaymentVerified(false); setPaymentRequestId(""); setPaymentStatus("none"); setAcknowledged(false); setFinalAccepted(false); setAcceptanceChecked(false);
    if (selected.documentMode === "digital-three-document") {
      syncDigitalPayment(selected.id).catch(() => undefined);
      syncAcceptance(selected.id).catch(() => undefined);
      const timer = window.setInterval(() => syncDigitalPayment(selected.id).catch(() => undefined), 3000);
      return () => window.clearInterval(timer);
    }
    syncApproval(selected.id).catch(() => undefined);
  }, [selected, user]);

  useEffect(() => () => { if (documentPreview) URL.revokeObjectURL(documentPreview.url); }, [documentPreview]);

  useEffect(() => {
    if (!selected || !requestId || !user || selected.documentMode === "digital-three-document") return;
    const timer = window.setInterval(async () => {
      const response = await fetch(`/api/tenders/${selected.id}/download-requests/status?requestId=${requestId}`, { cache: "no-store" });
      if (!response.ok) return;
      const result = await response.json();
      if (result.status === "approved" && result.authorizationId) { clearInterval(timer); setRequestId(""); setAuthorizationId(result.authorizationId); setPaymentVerified(true); setMessage("Payment Verified & Download Approved Successfully."); downloadLegacy(result.authorizationId, selected.id); }
      if (["rejected", "expired"].includes(result.status)) { clearInterval(timer); setRequestId(""); setMessage(result.status === "rejected" ? "Download approval was rejected." : "This authorization has expired."); }
    }, 3000);
    return () => clearInterval(timer);
  }, [selected, requestId, user]);

  async function auth(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); setError(""); const response = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries())) }); const result = await response.json(); setBusy(false); if (!response.ok) { setError(result.error || "Unable to continue."); return; } if (mode === "login") setUser(result.user); else setMessage(result.message); }

  async function submitDigitalPayment() {
    if (!selected) return;
    setBusy(true); setError("");
    const response = await fetch(`/api/tenders/${selected.id}/payment-requests`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ referenceId }) });
    const result = await response.json().catch(() => ({})); setBusy(false);
    if (!response.ok) { setError(result.error || "Unable to submit payment details."); return; }
    setPaymentRequestId(result.purchaseId || result.requestId || ""); setPaymentStatus(result.status === "paid" ? "paid" : "pending"); setReferenceId(""); setMessage(result.alreadyPaid ? "Payment is already approved for this tender." : "Payment submitted. Awaiting administrator verification.");
  }

  async function requestDownload() {
    if (!selected) return;
    setBusy(true); setError(""); const response = await fetch(`/api/tenders/${selected.id}/download-requests`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ referenceId }) }); const result = await response.json(); setBusy(false);
    if (!response.ok) { setError(result.error || "Unable to request download approval."); return; }
    if (result.status === "approved") { setAuthorizationId(result.requestId); setRequestId(""); setPaymentVerified(true); setMessage("Payment Verified & Download Approved Successfully."); downloadLegacy(result.requestId, selected.id); } else { setRequestId(result.requestId); setAuthorizationId(""); setMessage("Your request has been submitted successfully and is awaiting administrator approval."); }
  }

  const openTender = (tender: Tender) => { if (documentPreview) URL.revokeObjectURL(documentPreview.url); setDocumentPreview(null); setSelected(tender); setViewerOpen(false); setReferenceId(""); setError(""); setMessage(""); setRequestId(""); setAuthorizationId(""); setPaymentVerified(false); setDownloaded(false); setPaymentRequestId(""); setPaymentStatus("none"); setAcknowledged(false); setFinalAccepted(false); setAcceptanceChecked(false); };
  const closeTender = () => { if (documentPreview) URL.revokeObjectURL(documentPreview.url); setDocumentPreview(null); setViewerOpen(false); setSelected(null); };
  const digital = selected?.documentMode === "digital-three-document";

  return <section className="section bg-white"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><div className="mb-8 rounded-lg border border-navy-100 bg-navy-50 p-5"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm font-black uppercase tracking-[0.16em] text-brand-primary">Contractor access</p><h2 className="mt-2 text-2xl font-black text-navy-950">{user ? `Welcome, ${user.companyName}` : "Register or sign in to access tenders"}</h2><p className="mt-2 text-sm text-navy-700">One verified payment covers a tender until its submission deadline.</p></div>{user ? <Button variant="ghost" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); setUser(null); }}>Sign out</Button> : null}</div>{!user ? <><div className="mt-4 flex gap-2"><button onClick={() => setMode("login")} className="font-black text-brand-primary">Login</button><button onClick={() => setMode("register")} className="font-black text-navy-700">Register</button></div><form onSubmit={auth} className="mt-4 grid gap-3 md:grid-cols-2">{mode === "register" ? <><input name="companyName" required placeholder="Contractor / Company Name" className={field}/><input name="contactPersonName" required placeholder="Contact Person Name" className={field}/><input name="mobileNumber" required placeholder="Mobile Number" className={field}/></> : null}<input name="email" required type="email" placeholder="Email Address" className={field}/><input name="password" required type="password" minLength={8} placeholder="Password" className={field}/><Button type="submit" disabled={busy} className="md:col-span-2">{busy ? "Please wait..." : mode === "login" ? "Login" : "Register"}</Button></form></> : null}{message ? <p className="mt-4 rounded-md bg-green-50 p-4 text-sm font-bold text-green-800">{message}</p> : null}{error ? <p className="mt-4 rounded-md bg-red-50 p-4 text-sm font-bold text-red-800">{error}</p> : null}</div>
  {!tenders.length ? <div className="rounded-lg bg-navy-50 p-10 text-center font-black">No Active Tenders Available</div> : <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{tenders.map((tender) => <article key={tender.id} className="rounded-lg border border-navy-100 p-5 shadow-sm"><p className="text-xs font-black uppercase text-brand-primary">{tender.tenderNumber}</p><h2 className="mt-2 text-xl font-black text-navy-950">{tender.societyName}</h2><p className="mt-3 text-sm text-navy-700">Opening: {fmt(tender.collectionStartDate)}<br/>Closing: {fmt(tender.collectionEndDate)}<br/>Fee: <b>{money(tender.pricePaise)}</b></p>{tender.documentMode === "digital-three-document" ? <p className="mt-4 rounded-md bg-blue-50 px-3 py-2 text-xs font-black text-brand-primary">Purchase and secure document access available</p> : null}<Button className="mt-5 w-full" onClick={() => openTender(tender)}>View Details</Button></article>)}</div>}
  {selected ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4"><div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg bg-white p-6"><div className="flex justify-between"><h2 className="text-2xl font-black">{selected.societyName}</h2><button onClick={closeTender} aria-label="Close">&times;</button></div><div className="mt-4 grid gap-2 text-sm text-navy-700"><p>Project address: {selected.projectAddress || "Available on request"}</p><p>Opening: {fmt(selected.collectionStartDate)}</p><p>Closing: {fmt(selected.collectionEndDate)}</p><p>Submission: {fmt(selected.submissionDate)} from {selected.submissionStartDate || "10:00"} to {selected.submissionEndDate || "18:00"} IST</p><p className="text-xl font-black text-navy-950">Purchase fee: {money(selected.pricePaise)}</p></div>{digital ? <div className="mt-6 grid gap-3">{!user ? <p className="rounded-md bg-amber-50 p-4 text-sm">Please log in before submitting payment details.</p> : paymentStatus === "paid" ? <><p className="rounded-md bg-green-50 p-4 text-sm font-bold text-green-800">Payment Approved. Authorized document access is available until the tender closing deadline.</p><div className="grid gap-2"><Button onClick={() => setViewerOpen(true)}>View Tender</Button><Button variant="ghost" onClick={() => openDigitalDocument("commercial", true)} disabled={busy}>Download BOQ</Button><Button variant="ghost" onClick={() => openDigitalDocument("undertaking", true)} disabled={busy}>Download Undertaking</Button></div></> : paymentStatus === "pending" ? <div className="rounded-md bg-amber-50 p-4 text-sm text-amber-950"><p className="font-black">Verification Pending</p><p className="mt-1">Your payment details are with the administrator. This panel will update automatically after approval.</p></div> : <><Image src="/gpay-qr.png" alt="Atlas Consultant UPI payment QR code" width={240} height={320} className="mx-auto max-h-52 w-auto rounded-md"/><input value={referenceId} onChange={(event) => setReferenceId(event.target.value)} placeholder="UTR / UPI reference number" className={field}/><Button onClick={submitDigitalPayment} disabled={busy || !referenceId.trim()}>{busy ? "Submitting Payment..." : paymentStatus === "rejected" ? "Submit Payment Again" : "Submit Payment for Verification"}</Button>{paymentStatus === "rejected" ? <p className="text-sm font-bold text-red-700">Payment Rejected. Check the UTR and submit the payment details again.</p> : <p className="text-xs text-navy-600">After admin approval, the Complete Tender will be view-only, while the BOQ and Undertaking can be viewed and downloaded.</p>}</>}</div> : user ? <div className="mt-6 grid gap-3">{requestId ? <><Button disabled>APPROVAL PENDING</Button><p className="text-sm text-navy-700">Your request has been submitted successfully and is awaiting administrator approval.</p></> : authorizationId && !downloaded ? <><Button onClick={() => downloadLegacy(authorizationId, selected.id)} disabled={busy}>{busy ? "Preparing ZIP..." : "DOWNLOAD TENDER"}</Button><p className="text-sm font-bold text-green-700">Payment Verified &amp; Download Approved Successfully.</p></> : downloaded || paymentVerified ? <><Button onClick={requestDownload} disabled={busy}>{busy ? "Submitting Request..." : "REQUEST DOWNLOAD APPROVAL"}</Button><p className="text-xs text-navy-600">Payment is already verified. Request a fresh download approval for the next download.</p></> : <><Image src="/gpay-qr.png" alt="Atlas Consultant UPI payment QR code" width={240} height={320} className="mx-auto max-h-52 w-auto rounded-md"/><input value={referenceId} onChange={(event) => setReferenceId(event.target.value)} placeholder="UTR / UPI reference number" className={field}/><Button onClick={requestDownload} disabled={busy}>{busy ? "Submitting Request..." : "REQUEST DOWNLOAD APPROVAL"}</Button></>}<p className="text-xs text-navy-600">The Tender and BOQ PDFs are packaged together in one ZIP download.</p></div> : <p className="mt-6 rounded-md bg-amber-50 p-4 text-sm">Please log in before requesting download approval.</p>}<button onClick={closeTender} className="mt-5 w-full rounded-md border p-3 font-black">Close</button></div>{viewerOpen ? <SecureTenderViewer tenderId={selected.id} onBack={() => setViewerOpen(false)} /> : null}{documentPreview ? <div className="fixed inset-0 z-[90] flex items-center justify-center bg-navy-950/80 p-4"><div className="flex h-[92vh] w-full max-w-5xl flex-col rounded-lg bg-white"><div className="flex items-center justify-between border-b border-navy-100 p-3"><h3 className="font-black text-navy-950">{documentPreview.title}</h3><Button variant="ghost" onClick={() => { URL.revokeObjectURL(documentPreview.url); setDocumentPreview(null); }}>Close Preview</Button></div><iframe title={documentPreview.title} src={documentPreview.url} className="min-h-0 flex-1 w-full"/></div></div> : null}</div> : null}</div></section>;
}
