"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, X, XCircle } from "lucide-react";

export function AdminToast({ message, tone, onDismiss }: { message: string; tone: "success" | "error"; onDismiss: () => void }) {
  const [visible, setVisible] = useState(false);
  const dismissRef = useRef(onDismiss);

  useEffect(() => { dismissRef.current = onDismiss; }, [onDismiss]);
  useEffect(() => {
    if (!message) { setVisible(false); return; }
    setVisible(false);
    const frame = window.requestAnimationFrame(() => setVisible(true));
    if (tone !== "success") return () => window.cancelAnimationFrame(frame);
    const timer = window.setTimeout(() => {
      setVisible(false);
      window.setTimeout(() => dismissRef.current(), 180);
    }, 3000);
    return () => { window.cancelAnimationFrame(frame); window.clearTimeout(timer); };
  }, [message, tone]);

  if (!message) return null;
  const success = tone === "success";
  return <div role={success ? "status" : "alert"} aria-live="polite" className={`fixed right-4 top-4 z-[70] flex max-w-sm items-start gap-3 rounded-md border px-4 py-3 text-sm font-bold shadow-lg transition-all duration-200 ${visible ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"} ${success ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-800"}`}>
    {success ? <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> : <XCircle size={18} className="mt-0.5 shrink-0" />}
    <span className="flex-1 leading-5">{message}</span>
    <button type="button" onClick={() => { setVisible(false); window.setTimeout(() => dismissRef.current(), 180); }} aria-label="Dismiss notification" className="rounded p-0.5 opacity-70 transition hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-brand-primary/30"><X size={16} /></button>
  </div>;
}
