"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, FileText, Maximize2, Minus, Plus, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/button";

type ViewerSession = { sessionToken: string; expiresAt: string; pageCount: number; tenderReference: string; companyName: string; viewedAt: string; version: string };

export function SecureTenderViewer({ tenderId, onBack }: { tenderId: string; onBack: () => void }) {
  const [session, setSession] = useState<ViewerSession | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [fit, setFit] = useState<"width" | "page" | "custom">("width");
  const [loading, setLoading] = useState(true);
  const [pageLoading, setPageLoading] = useState(false);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const viewerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    fetch(`/api/tenders/${tenderId}/viewer/session`, { method: "POST", cache: "no-store" })
      .then(async (response) => { const result = await response.json().catch(() => ({})); if (!response.ok) throw new Error(result.error || "Secure viewer access is unavailable."); return result as ViewerSession; })
      .then((result) => { if (active) { setSession(result); setPage(1); } })
      .catch((reason: Error) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [tenderId]);

  useEffect(() => {
    const blockBrowserActions = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && ["p", "s"].includes(event.key.toLowerCase())) event.preventDefault(); };
    window.addEventListener("keydown", blockBrowserActions);
    return () => window.removeEventListener("keydown", blockBrowserActions);
  }, []);

  const pageUrl = useMemo(() => session ? `/api/tenders/${tenderId}/viewer/page?session=${encodeURIComponent(session.sessionToken)}&page=${page}&retry=${retryKey}` : "", [session, tenderId, page, retryKey]);
  useEffect(() => {
    if (!session || page >= session.pageCount) return;
    const preload = new window.Image();
    preload.src = `/api/tenders/${tenderId}/viewer/page?session=${encodeURIComponent(session.sessionToken)}&page=${page + 1}`;
  }, [session, tenderId, page]);

  function changePage(next: number) { if (!session) return; const target = Math.max(1, Math.min(session.pageCount, next)); if (target !== page) { setPageLoading(true); setError(""); setPage(target); } }
  function changeZoom(next: number) { setFit("custom"); setZoom(Math.max(60, Math.min(180, next))); }
  async function fullscreen() { if (!viewerRef.current) return; if (document.fullscreenElement) await document.exitFullscreen(); else await viewerRef.current.requestFullscreen(); }

  return <div ref={viewerRef} className="fixed inset-0 z-[80] flex flex-col bg-slate-100 text-navy-950" onContextMenu={(event) => event.preventDefault()}>
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 bg-white px-4 py-3 shadow-sm sm:px-6">
      <div className="flex min-w-0 items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-primary text-white"><FileText size={19} /></span><div className="min-w-0"><h1 className="truncate text-base font-black sm:text-lg">Secure Tender Document Viewer</h1><p className="truncate text-xs text-navy-600">{session ? `${session.tenderReference} · Issued to ${session.companyName} · Version ${session.version}` : "Preparing authorized viewing session..."}</p></div></div>
      <Button type="button" variant="ghost" onClick={onBack} className="gap-2"><X size={16} />Back to Tender Details</Button>
    </header>
    <div className="flex flex-wrap items-center justify-center gap-2 border-b border-navy-100 bg-white px-4 py-2 text-xs font-bold sm:gap-3">
      <Button type="button" variant="ghost" onClick={() => changePage(page - 1)} disabled={!session || page <= 1 || pageLoading} className="gap-1 px-2"><ChevronLeft size={16} />Previous</Button>
      <label className="flex items-center gap-2">Page <input aria-label="Page number" type="number" min={1} max={session?.pageCount || 1} value={page} onChange={(event) => changePage(Number(event.target.value))} className="h-9 w-16 rounded-md border border-navy-200 px-2 text-center" /> of {session?.pageCount || "-"}</label>
      <Button type="button" variant="ghost" onClick={() => changePage(page + 1)} disabled={!session || page >= (session?.pageCount || 1) || pageLoading} className="gap-1 px-2">Next<ChevronRight size={16} /></Button>
      <span className="mx-1 hidden h-6 w-px bg-navy-200 sm:block" />
      <Button type="button" variant="ghost" onClick={() => changeZoom(zoom - 10)} disabled={fit !== "custom" || zoom <= 60} aria-label="Zoom out" className="px-2"><Minus size={16} /></Button><span className="min-w-12 text-center">{fit === "width" ? "Width" : fit === "page" ? "Page" : `${zoom}%`}</span><Button type="button" variant="ghost" onClick={() => changeZoom(zoom + 10)} disabled={fit !== "custom" || zoom >= 180} aria-label="Zoom in" className="px-2"><Plus size={16} /></Button>
      <Button type="button" variant="ghost" onClick={() => setFit("width")} className="gap-1 px-2"><Expand size={15} />Fit width</Button><Button type="button" variant="ghost" onClick={() => setFit("page")} className="gap-1 px-2"><Maximize2 size={15} />Fit page</Button><Button type="button" variant="ghost" onClick={fullscreen} aria-label="Full screen" className="px-2"><Maximize2 size={16} /></Button>
    </div>
    <main className="min-h-0 flex-1 overflow-auto p-3 sm:p-6" aria-busy={loading || pageLoading}>
      <div className="mx-auto flex min-h-full max-w-6xl items-start justify-center">
        {loading ? <div className="flex min-h-[50vh] items-center gap-3 text-sm font-bold text-navy-700"><RefreshCw size={18} className="animate-spin" />Preparing secure viewer...</div> : error ? <div className="mt-16 max-w-md rounded-lg border border-red-200 bg-red-50 p-6 text-center text-sm text-red-800"><p className="font-black">{error}</p><Button type="button" onClick={() => { setError(""); setRetryKey((value) => value + 1); }} className="mt-4 gap-2"><RefreshCw size={16} />Retry</Button></div> : session ? <div className={`relative rounded-md bg-white shadow-md ${fit === "page" ? "max-h-[calc(100vh-220px)]" : "w-full"}`}><img src={pageUrl} alt={`Tender document page ${page} of ${session.pageCount}`} onLoad={() => setPageLoading(false)} onError={() => { setPageLoading(false); setError("This page could not be loaded. Please retry."); }} className={`${fit === "page" ? "max-h-[calc(100vh-220px)] w-auto max-w-full" : fit === "width" ? "h-auto w-full" : "h-auto"} select-none`} style={fit === "custom" ? { width: `${zoom}%`, maxWidth: "none" } : undefined} draggable={false} />{pageLoading ? <div className="absolute inset-0 flex items-center justify-center bg-white/70"><RefreshCw size={24} className="animate-spin text-brand-primary" /></div> : null}</div> : null}
      </div>
    </main>
    <footer className="border-t border-navy-100 bg-white px-4 py-2 text-center text-[11px] text-navy-600">Authorized viewing only · This viewer does not provide the original PDF, download or print controls.</footer>
  </div>;
}
