"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock } from "lucide-react";

const ist = (value?: string | null) => value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(value)) : "Not set";
const toTime = (value?: string, end = false) => !value ? NaN : value.includes("T") ? new Date(value.length === 16 ? `${value}:00+05:30` : value).getTime() : new Date(`${value}T${end ? "23:59:59" : "00:00:00"}+05:30`).getTime();

type Props = { tenders?: any[] };

export function AdminUpcomingDeadlines({ tenders: suppliedTenders }: Props) {
  const [loadedTenders, setLoadedTenders] = useState<any[]>([]);
  useEffect(() => { if (!suppliedTenders) void fetch("/api/admin/tenders", { cache: "no-store" }).then((response) => response.ok ? response.json() : null).then((result) => setLoadedTenders(result?.tenders || [])).catch(() => undefined); }, [suppliedTenders]);
  const tenders = suppliedTenders || loadedTenders;
  const now = Date.now();
  const week = now + 7 * 24 * 60 * 60 * 1000;
  const deadlines = tenders.flatMap((tender) => {
    if (tender.deletedAt || tender.status === "draft" || tender.status === "archived") return [];
    const submissionDate = tender.submissionDate || tender.submissionEndDate;
    const values = [
      ["Opening", toTime(tender.collectionStartDate), tender.collectionStartDate],
      ["Purchase closing", toTime(tender.collectionEndDate, true), tender.collectionEndDate],
      ["Submission", submissionDate && tender.submissionEndDate?.includes("T") ? toTime(tender.submissionEndDate, true) : submissionDate ? toTime(submissionDate, true) : NaN, submissionDate],
    ] as const;
    return values.filter(([, timestamp]) => Number.isFinite(timestamp) && timestamp >= now && timestamp <= week).map(([type, timestamp, source]) => ({ tender, type, timestamp: timestamp as number, source }));
  }).sort((a, b) => a.timestamp - b.timestamp).slice(0, 5);
  return <section className="rounded-md border border-navy-100 bg-white p-5 shadow-sm"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-md bg-navy-900 text-white"><CalendarClock size={18}/></span><div><h2 className="text-lg font-black text-navy-950">Upcoming Deadlines</h2><p className="text-sm text-navy-700">Next seven days · IST</p></div></div><div className="mt-4 grid gap-2">{deadlines.map((item) => { const days = Math.ceil((item.timestamp - now) / 86400000); const tone = days <= 1 ? days === 0 ? "border-red-200 bg-red-50" : "border-amber-200 bg-amber-50" : "border-navy-100 bg-slate-50"; return <div key={`${item.tender.id}-${item.type}`} className={`rounded-md border p-3 ${tone}`}><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs font-black uppercase tracking-wide text-navy-600">{item.type}</p><p className="mt-1 font-bold text-navy-950">{item.tender.societyName}</p><p className="text-xs text-navy-700">{ist(item.source)}</p></div><Link href={`/admin/tenders/${item.tender.id}`} className="text-xs font-black text-brand-primary">Open Tender</Link></div><p className="mt-2 text-xs font-bold text-navy-700">{days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`}</p></div>; })}{!deadlines.length ? <p className="rounded-md bg-slate-50 p-4 text-sm text-navy-700">No deadlines in the next seven days.</p> : null}</div></section>;
}
