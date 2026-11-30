"use client";

import { useState } from "react";
import { CalendarDays, CheckCircle2, Eye, FileText, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/button";
import { AdminToast } from "@/components/admin-toast";

const input = "mt-2 h-12 w-full rounded-md border border-navy-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/10";
type Kind = "technical" | "commercial" | "undertaking";
type Meta = { filename?: string; size?: number; pageCount?: number; uploadedAt?: string };

const labels: Record<Kind, string> = {
  technical: "Complete Tender Document",
  commercial: "Bill of Quantities (BOQ)",
  undertaking: "Tender Acceptance & Binding Undertaking",
};
const permissions: Record<Kind, string> = {
  technical: "View Only",
  commercial: "View & Download",
  undertaking: "View & Download",
};

const localDateTime = (hour: number) => {
  const date = new Date();
  date.setHours(hour, 0, 0, 0);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00`;
};

export function AdminThreeDocumentDraft({ onSaved, onCancel }: { onSaved: () => void; onCancel?: () => void }) {
  const [draftId] = useState(() => crypto.randomUUID());
  const [files, setFiles] = useState<Record<Kind, File | undefined>>({ technical: undefined, commercial: undefined, undertaking: undefined });
  const [paths, setPaths] = useState<Record<Kind, string | undefined>>({ technical: undefined, commercial: undefined, undertaking: undefined });
  const [meta, setMeta] = useState<Record<Kind, Meta | undefined>>({ technical: undefined, commercial: undefined, undertaking: undefined });
  const [progress, setProgress] = useState<Record<Kind, number>>({ technical: 0, commercial: 0, undertaking: 0 });
  const [busy, setBusy] = useState<Record<Kind, boolean>>({ technical: false, commercial: false, undertaking: false });
  const [errors, setErrors] = useState<Record<Kind, string>>({ technical: "", commercial: "", undertaking: "" });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState<"success" | "error">("error");
  const notify = (text: string, tone: "success" | "error" = "error") => { setMessageTone(tone); setMessage(text); };

  function upload(kind: Kind, file?: File) {
    if (!file) return;
    setFiles((value) => ({ ...value, [kind]: file }));
    setBusy((value) => ({ ...value, [kind]: true }));
    setErrors((value) => ({ ...value, [kind]: "" }));
    const form = new FormData();
    form.set("draftId", draftId);
    form.set("kind", kind);
    form.set("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/tenders/uploads");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) setProgress((value) => ({ ...value, [kind]: Math.round((event.loaded / event.total) * 100) }));
    };
    xhr.onload = () => {
      const result = JSON.parse(xhr.responseText || "{}");
      if (xhr.status >= 200 && xhr.status < 300) {
        setPaths((value) => ({ ...value, [kind]: result.storedPath }));
        setMeta((value) => ({ ...value, [kind]: { filename: result.filename, size: result.size, pageCount: result.pageCount, uploadedAt: result.uploadedAt } }));
        setProgress((value) => ({ ...value, [kind]: 100 }));
        notify(`${labels[kind]} uploaded successfully.`, "success");
      } else {
        setErrors((value) => ({ ...value, [kind]: result.error || "Upload failed. Please retry." }));
      }
      setBusy((value) => ({ ...value, [kind]: false }));
    };
    xhr.onerror = () => {
      setErrors((value) => ({ ...value, [kind]: "Upload failed. Please retry." }));
      setBusy((value) => ({ ...value, [kind]: false }));
    };
    xhr.send(form);
  }

  async function remove(kind: Kind) {
    if (paths[kind]) await fetch("/api/admin/tenders/uploads", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ storedPath: paths[kind] }) });
    setFiles((value) => ({ ...value, [kind]: undefined }));
    setPaths((value) => ({ ...value, [kind]: undefined }));
    setMeta((value) => ({ ...value, [kind]: undefined }));
    notify(`${labels[kind]} removed from this draft.`, "success");
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (Object.values(busy).some(Boolean)) {
      notify("Please wait until all PDF uploads finish.");
      return;
    }
    setSaving(true);
    const form = new FormData(event.currentTarget);
    form.set("draftId", draftId);
    (Object.keys(paths) as Kind[]).forEach((kind) => {
      if (paths[kind]) {
        const prefix = kind === "technical" ? "technical" : kind === "commercial" ? "commercial" : "undertaking";
        form.set(`${prefix}Path`, paths[kind] || "");
        form.set(`${prefix}Meta`, JSON.stringify(meta[kind] || {}));
      }
    });
    const response = await fetch("/api/admin/tenders", { method: "POST", body: form });
    const result = await response.json().catch(() => ({}));
    setSaving(false);
    notify(response.ok ? "Tender draft saved successfully." : result.error || "Unable to save draft.", response.ok ? "success" : "error");
    if (response.ok) onSaved();
  }

  const uploadedCount = Object.values(meta).filter(Boolean).length;

  return (
    <section id="create-tender" data-testid="digital-tender-three-document-form" className="mt-8 rounded-lg border border-navy-100 bg-white p-5 shadow-sm sm:p-7">
      <header className="border-b border-navy-100 pb-5">
        <h2 className="text-2xl font-black text-navy-950 sm:text-3xl">Create Tender Draft</h2>
        <p className="mt-2 text-sm text-navy-600">Configure project details, tender schedule and documents.</p>
      </header>

      <form onSubmit={save} className="mt-6 space-y-7">
        <section aria-labelledby="project-information-heading">
          <SectionHeading id="project-information-heading" number="01" title="Project Information" />
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Field label="Society / Project Name" className="md:col-span-2"><input name="societyName" required placeholder="Enter society / project name" className={input} /></Field>
            <Field label="Tender Reference Number"><input name="tenderNumber" placeholder="Enter tender reference number" className={input} /></Field>
            <Field label="Tender Purchase Fee (₹)"><input name="priceRupees" type="number" min="1" placeholder="Enter purchase fee" className={input} /></Field>
            <Field label="Society / Project Address" className="md:col-span-2"><input name="projectAddress" placeholder="Enter complete society / project address" aria-label="Society / Project Address" className={input} /></Field>
          </div>
        </section>

        <section aria-labelledby="tender-schedule-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionHeading id="tender-schedule-heading" number="02" title="Tender Schedule" icon={<CalendarDays size={19} />} />
            <span className="rounded-full bg-navy-50 px-3 py-1 text-xs font-bold text-navy-700">IST (UTC +5:30)</span>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Field label="Opening Date & Time"><input name="collectionStartDate" type="datetime-local" defaultValue={localDateTime(10)} className={input} /></Field>
            <Field label="Closing Date & Time"><input name="collectionEndDate" type="datetime-local" defaultValue={localDateTime(18)} className={input} /></Field>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <Field label="Submission Date"><input name="submissionDate" type="date" className={input} /></Field>
            <Field label="Submission Start Time"><input name="submissionStartDate" type="time" defaultValue="10:00" className={input} /></Field>
            <Field label="Submission End Time"><input name="submissionEndDate" type="time" defaultValue="18:00" className={input} /></Field>
          </div>
        </section>

        <section aria-labelledby="tender-documents-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionHeading id="tender-documents-heading" number="03" title="Tender Documents" icon={<FileText size={19} />} />
            <span className="text-sm font-bold text-navy-700">{uploadedCount} of 3 documents uploaded</span>
          </div>
          <div className="mt-4 grid items-stretch gap-4 lg:grid-cols-3">
            {(["technical", "commercial", "undertaking"] as Kind[]).map((kind) => <UploadBox key={kind} kind={kind} file={files[kind]} meta={meta[kind]} progress={progress[kind]} busy={busy[kind]} error={errors[kind]} onUpload={upload} onRemove={remove} />)}
          </div>
        </section>

        <footer className="flex flex-col gap-4 border-t border-navy-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-6 text-navy-600">All three PDF documents are required before publication. Incomplete drafts can be saved.</p>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            {onCancel ? <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button> : null}
            <Button type="submit" disabled={saving || Object.values(busy).some(Boolean)} className="w-full shrink-0 sm:w-auto">{saving ? "Saving Draft..." : "Save as Draft"}</Button>
          </div>
        </footer>
        {message ? <AdminToast message={message} tone={messageTone} onDismiss={() => setMessage("")} /> : null}
      </form>
    </section>
  );
}

function SectionHeading({ id, number, title, icon }: { id: string; number: string; title: string; icon?: React.ReactNode }) {
  return <div className="flex items-center gap-3"><span className="text-xs font-black tracking-[0.16em] text-brand-primary">{number}</span><span className="text-navy-300">/</span><h3 id={id} className="flex items-center gap-2 text-lg font-black text-navy-950">{icon}{title}</h3></div>;
}

function Field({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return <label className={`block text-sm font-bold text-navy-900 ${className}`}>{label}{children}</label>;
}

function UploadBox({ kind, file, meta, progress, busy, error, onUpload, onRemove }: { kind: Kind; file?: File; meta?: Meta; progress: number; busy: boolean; error: string; onUpload: (kind: Kind, file?: File) => void; onRemove: (kind: Kind) => void }) {
  return <article className="flex h-full min-h-[330px] flex-col rounded-md border border-navy-100 bg-slate-50/60 p-4">
    <div className="flex min-h-[76px] items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-navy-900 text-white"><FileText size={19} /></span><div><h4 className="text-sm font-black leading-5 text-navy-950">{labels[kind]}</h4><p className="mt-1 text-xs font-bold text-brand-primary">Contractor access: {permissions[kind]}</p></div></div>
    <label onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); onUpload(kind, event.dataTransfer.files?.[0]); }} className="mt-4 flex min-h-[132px] flex-1 cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-navy-200 bg-white px-3 py-5 text-center text-xs text-navy-700 transition hover:border-brand-primary hover:bg-navy-50"><UploadCloud size={22} className="mb-2 text-brand-primary" /><span className="font-bold">{file || meta ? "Replace PDF or drag and drop" : "Drag and drop PDF here"}</span><span className="mt-2 inline-flex rounded-md bg-navy-900 px-3 py-2 text-xs font-bold text-white">Choose PDF</span><input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(event) => onUpload(kind, event.target.files?.[0])} /></label>
    {file ? <p className="mt-3 truncate text-xs text-navy-700" title={file.name}>Selected: {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</p> : null}
    {busy ? <div className="mt-3"><p className="text-xs font-bold text-brand-primary">Uploading... {progress}%</p><div className="mt-2 h-2 overflow-hidden rounded-full bg-navy-100"><span className="block h-full bg-brand-primary transition-[width]" style={{ width: `${progress}%` }} /></div></div> : null}
    {meta ? <div className="mt-3 border-t border-navy-100 pt-3"><p className="flex items-center gap-1 text-xs font-bold text-green-700"><CheckCircle2 size={14} /> Upload successful</p><p className="mt-1 truncate text-xs text-navy-700" title={meta.filename}>{meta.filename} · {meta.pageCount} pages · {((meta.size || 0) / 1024 / 1024).toFixed(2)} MB</p><div className="mt-3 flex flex-wrap gap-2"><Button type="button" variant="ghost" onClick={() => file && window.open(URL.createObjectURL(file), "_blank", "noopener,noreferrer")} className="px-3 py-2 text-xs"><Eye size={14} className="mr-1" />Preview</Button><Button type="button" variant="ghost" onClick={() => onRemove(kind)} className="px-3 py-2 text-xs text-red-700"><Trash2 size={14} className="mr-1" />Remove</Button></div></div> : null}
    {error ? <p role="alert" className="mt-3 text-xs font-bold text-red-700">{error}</p> : null}
  </article>;
}
