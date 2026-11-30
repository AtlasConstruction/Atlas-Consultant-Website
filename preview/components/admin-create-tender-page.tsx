"use client";

import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { AdminSessionGuard } from "@/components/admin-session-guard";
import { AdminThreeDocumentDraft } from "@/components/admin-three-document-draft";

export function AdminCreateTenderPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/tenders", { cache: "no-store" }).then((response) => {
      if (!response.ok) setError("Your Admin session has ended. Please return to Tender Administration and authenticate again.");
      else setReady(true);
    }).catch(() => setError("Unable to verify the Admin session."));
  }, []);

  return <main className="section bg-slate-50"><AdminSessionGuard onExpired={() => router.push("/admin/tenders")} /><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
    <button type="button" onClick={() => router.push("/admin/tenders")} className="inline-flex items-center gap-2 text-sm font-black text-brand-primary"><ArrowLeft size={16}/>Back to Dashboard</button>
    {error ? <section className="mt-5 rounded-md border border-red-200 bg-red-50 p-5 text-sm font-bold text-red-800">{error}</section> : ready ? <AdminThreeDocumentDraft onSaved={() => router.push("/admin/tenders?draft=saved")} onCancel={() => router.push("/admin/tenders")} /> : <section className="mt-5 rounded-md bg-white p-8 text-sm text-navy-700 shadow-sm">Checking Admin session...</section>}
  </div></main>;
}
