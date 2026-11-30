import { NextResponse } from "next/server";
import { addSecurityEvent, adminChallengeCookie, adminOtpHash, createAdminChallengeToken, getAdminSecret, newAdminOtp, readStore, requestIp, requestUserAgent, writeStore } from "@/lib/tenders-server";

export const runtime = "nodejs";

function deliveryErrorResponse() {
  return NextResponse.json({ error: "The verification email could not be delivered. Please try again." }, { status: 502 });
}

async function removeChallenge(challengeId: string, request: Request) {
  try {
    const latest = await readStore();
    latest.adminOtpChallenges = latest.adminOtpChallenges.filter((item) => item.id !== challengeId);
    addSecurityEvent(latest, { type: "admin_otp_delivery_failed", ip: requestIp(request), userAgent: requestUserAgent(request), success: false, reference: challengeId });
    await writeStore(latest);
  } catch (error) {
    console.error("admin_otp_cleanup_failed", error instanceof Error ? error.message : "unknown error");
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const supplied = typeof body.secret === "string" ? body.secret : "";
  let store;
  try {
    store = await readStore();
  } catch (error) {
    console.error("admin_otp_store_read_failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Administrator authentication is temporarily unavailable. Please try again." }, { status: 503 });
  }

  const now = Date.now();
  if (store.adminLockedUntil && new Date(store.adminLockedUntil).getTime() > now) return NextResponse.json({ error: "Administrator login is temporarily restricted. Please try again later.", lockedUntil: store.adminLockedUntil, remainingSeconds: Math.ceil((new Date(store.adminLockedUntil).getTime() - now) / 1000) }, { status: 429 });
  if (store.adminLockedUntil && new Date(store.adminLockedUntil).getTime() <= now) {
    store.adminLockedUntil = undefined;
    store.adminFailedAttempts = 0;
    try { await writeStore(store); } catch (error) {
      console.error("admin_otp_lockout_reset_failed", error instanceof Error ? error.message : "unknown error");
      return NextResponse.json({ error: "Administrator authentication is temporarily unavailable. Please try again." }, { status: 503 });
    }
  }

  const configured = getAdminSecret();
  const valid = Boolean(configured && supplied && supplied.length === configured.length && Buffer.from(supplied).equals(Buffer.from(configured)));
  if (!valid) {
    store.adminFailedAttempts += 1;
    if (store.adminFailedAttempts >= 5) { store.adminLockedUntil = new Date(now + 5 * 60 * 1000).toISOString(); store.adminFailedAttempts = 0; }
    addSecurityEvent(store, { type: "admin_secret_failed", ip: requestIp(request), userAgent: requestUserAgent(request), success: false, details: "Secret verification failed." });
    try { await writeStore(store); } catch (error) {
      console.error("admin_otp_secret_failure_log_failed", error instanceof Error ? error.message : "unknown error");
      return NextResponse.json({ error: "Administrator authentication is temporarily unavailable. Please try again." }, { status: 503 });
    }
    return NextResponse.json({ error: "Unable to authenticate administrator." }, { status: 401 });
  }

  const active = store.adminOtpChallenges.find((item) => new Date(item.expiresAt).getTime() > now);
  if (active && new Date(active.resendAt).getTime() > now) return NextResponse.json({ error: "A verification code was recently sent. Please wait before requesting another code.", challengeId: active.id, expiresAt: active.expiresAt, resendAt: active.resendAt, retryAfter: Math.ceil((new Date(active.resendAt).getTime() - now) / 1000) }, { status: 429 });
  if (!process.env.RESEND_API_KEY || !process.env.ADMIN_EMAIL || !process.env.EMAIL_FROM) return NextResponse.json({ error: "Administrator email delivery is not configured." }, { status: 503 });

  const otp = newAdminOtp();
  const challenge = { id: crypto.randomUUID(), otpHash: adminOtpHash(otp), createdAt: new Date(now).toISOString(), expiresAt: new Date(now + 5 * 60 * 1000).toISOString(), resendAt: new Date(now + 60 * 1000).toISOString(), attempts: 0, ip: requestIp(request) };
  store.adminOtpChallenges = [challenge];
  store.adminFailedAttempts = 0;
  store.adminLockedUntil = undefined;
  addSecurityEvent(store, { type: "admin_otp_issued", ip: requestIp(request), userAgent: requestUserAgent(request), success: true, reference: challenge.id });
  try { await writeStore(store); } catch (error) {
    console.error("admin_otp_challenge_commit_failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Administrator authentication is temporarily unavailable. Please try again." }, { status: 503 });
  }

  let delivery: Response;
  try {
    delivery = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [process.env.ADMIN_EMAIL], subject: "Atlas Consultant – Admin Login Verification Code", html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1e293b"><h2 style="color:#1e3a8a">Atlas Consultant</h2><p>Your administrator login verification code is:</p><p style="font-size:32px;font-weight:700;letter-spacing:8px;color:#1e3a8a">${otp}</p><p>This code expires in 5 minutes and can be used only once.</p><p>Login request time: ${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "long", timeZone: "Asia/Kolkata" }).format(new Date(now))} IST</p><p style="color:#b91c1c">If you did not request this code, secure your administrator account immediately.</p></div>` }) });
  } catch (error) {
    console.error("admin_otp_delivery_request_failed", error instanceof Error ? error.message : "unknown error");
    await removeChallenge(challenge.id, request);
    return deliveryErrorResponse();
  }
  if (!delivery.ok) { await removeChallenge(challenge.id, request); return deliveryErrorResponse(); }

  const response = NextResponse.json({ challengeId: challenge.id, expiresAt: challenge.expiresAt, resendAt: challenge.resendAt, expiresIn: 300, retryAfter: 60 });
  response.cookies.set(adminChallengeCookie, createAdminChallengeToken(challenge), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 5 * 60 });
  return response;
}
