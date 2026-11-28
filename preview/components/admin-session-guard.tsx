"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/button";

export function AdminSessionGuard({ onExpired }: { onExpired: () => void }) {
  const [idleSeconds, setIdleSeconds] = useState(0); const [warning, setWarning] = useState(false); const [busy, setBusy] = useState(false); const lastActivity = useRef(Date.now());
  useEffect(() => {
    const markActivity = () => { lastActivity.current = Date.now(); setWarning(false); setIdleSeconds(0); };
    const events = ["pointerdown", "keydown", "touchstart", "scroll"];
    events.forEach((event) => window.addEventListener(event, markActivity, { passive: true }));
    const timer = window.setInterval(() => { const idle = Math.floor((Date.now() - lastActivity.current) / 1000); setIdleSeconds(idle); setWarning(idle >= 540 && idle < 600); if (idle >= 600) { window.clearInterval(timer); void logout(); } }, 1000);
    async function logout() { if (busy) return; setBusy(true); await fetch("/api/admin/auth/logout", { method: "POST" }).catch(() => undefined); onExpired(); }
    return () => { window.clearInterval(timer); events.forEach((event) => window.removeEventListener(event, markActivity)); };
  }, [busy, onExpired]);
  async function continueSession() { setBusy(true); const response = await fetch("/api/admin/auth/continue", { method: "POST" }).catch(() => null); setBusy(false); if (!response?.ok) { onExpired(); return; } lastActivity.current = Date.now(); setIdleSeconds(0); setWarning(false); }
  if (!warning) return null;
  const remaining = Math.max(0, 600 - idleSeconds);
  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-navy-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="session-warning-title"><div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl"><p className="text-xs font-black uppercase tracking-[0.16em] text-brand-primary">Atlas Consultant Security</p><h2 id="session-warning-title" className="mt-2 text-2xl font-black text-navy-950">Your session is about to expire</h2><p className="mt-2 text-sm leading-6 text-navy-700">For your security, you will be logged out after inactivity.</p><p className="mt-5 text-center font-mono text-4xl font-black tabular-nums text-navy-950">00:{String(remaining).padStart(2, "0")}</p><div className="mt-5 flex flex-wrap gap-3"><Button onClick={continueSession} disabled={busy} className="flex-1">{busy ? "Checking..." : "Continue Session"}</Button><Button variant="ghost" onClick={async () => { await fetch("/api/admin/auth/logout", { method: "POST" }).catch(() => undefined); onExpired(); }} disabled={busy} className="flex-1">Logout Now</Button></div></div></div>;
}
