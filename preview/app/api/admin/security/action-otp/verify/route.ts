import { NextResponse } from "next/server";
import { addSecurityEvent, adminOtpHash, readStore, requireAdmin, requestIp, requestUserAgent, writeStore } from "@/lib/tenders-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const body = await request.json().catch(() => ({})); const challengeId = typeof body.challengeId === "string" ? body.challengeId : ""; const otp = typeof body.otp === "string" ? body.otp.replace(/\D/g, "").slice(0, 6) : ""; const store = await readStore(); const challenge = store.adminActionChallenges.find((item) => item.id === challengeId); const now = Date.now();
  if (!challenge || new Date(challenge.expiresAt).getTime() <= now) return NextResponse.json({ error: "The security verification code is invalid or expired." }, { status: 401 });
  if (challenge.attempts >= 5) return NextResponse.json({ error: "Too many verification attempts. Request a new security code." }, { status: 429 });
  if (adminOtpHash(otp) !== challenge.otpHash) { challenge.attempts += 1; addSecurityEvent(store, { type: "admin_action_otp_failed", ip: requestIp(request), userAgent: requestUserAgent(request), success: false, reference: challenge.id, details: challenge.action }); if (challenge.attempts >= 5) store.adminActionChallenges = store.adminActionChallenges.filter((item) => item.id !== challenge.id); await writeStore(store); return NextResponse.json({ error: "The security verification code is invalid or expired." }, { status: 401 }); }
  store.adminActionChallenges = store.adminActionChallenges.filter((item) => item.id !== challenge.id); const action = challenge.action; const nowIso = new Date(now).toISOString();
  if (action === "revoke_sessions") store.adminSessions = store.adminSessions.map((session) => ({ ...session, revokedAt: session.revokedAt || nowIso }));
  if (action === "suspend_purchases") store.securityControls.purchasesSuspended = true;
  if (action === "resume_purchases") store.securityControls.purchasesSuspended = false;
  if (action === "suspend_downloads") store.securityControls.downloadsSuspended = true;
  if (action === "resume_downloads") store.securityControls.downloadsSuspended = false;
  store.securityControls.updatedAt = nowIso; addSecurityEvent(store, { type: "admin_security_action", ip: requestIp(request), userAgent: requestUserAgent(request), success: true, reference: challenge.id, details: action }); await writeStore(store);
  return NextResponse.json({ ok: true, action });
}
