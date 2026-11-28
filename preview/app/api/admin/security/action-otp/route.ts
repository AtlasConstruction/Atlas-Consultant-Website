import { NextResponse } from "next/server";
import { addSecurityEvent, adminOtpHash, newAdminOtp, readStore, requireAdmin, requestIp, requestUserAgent, writeStore } from "@/lib/tenders-server";

export const runtime = "nodejs";
const allowed = new Set(["revoke_sessions", "suspend_purchases", "resume_purchases", "suspend_downloads", "resume_downloads"]);

export async function POST(request: Request) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const body = await request.json().catch(() => ({})); const action = typeof body.action === "string" ? body.action : "";
  if (!allowed.has(action)) return NextResponse.json({ error: "Unsupported security action." }, { status: 400 });
  if (!process.env.RESEND_API_KEY || !process.env.ADMIN_EMAIL || !process.env.EMAIL_FROM) return NextResponse.json({ error: "Administrator email delivery is not configured." }, { status: 503 });
  const store = await readStore(); const now = Date.now(); const otp = newAdminOtp(); const challenge = { id: crypto.randomUUID(), action, otpHash: adminOtpHash(otp), createdAt: new Date(now).toISOString(), expiresAt: new Date(now + 5 * 60 * 1000).toISOString(), attempts: 0 };
  const delivery = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [process.env.ADMIN_EMAIL], subject: "Atlas Consultant – Sensitive security action verification", html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1e293b"><h2 style="color:#1e3a8a">Atlas Consultant</h2><p>A sensitive administrator action requires verification.</p><p style="font-size:32px;font-weight:700;letter-spacing:8px;color:#1e3a8a">${otp}</p><p>This code expires in 5 minutes and is valid only for the requested security action.</p></div>` }) });
  if (!delivery.ok) { addSecurityEvent(store, { type: "admin_action_otp_delivery_failed", ip: requestIp(request), userAgent: requestUserAgent(request), success: false, details: action }); await writeStore(store); return NextResponse.json({ error: "The security verification email could not be delivered." }, { status: 502 }); }
  store.adminActionChallenges = [challenge]; addSecurityEvent(store, { type: "admin_action_otp_sent", ip: requestIp(request), userAgent: requestUserAgent(request), success: true, reference: challenge.id, details: action }); await writeStore(store);
  return NextResponse.json({ challengeId: challenge.id, expiresAt: challenge.expiresAt });
}
