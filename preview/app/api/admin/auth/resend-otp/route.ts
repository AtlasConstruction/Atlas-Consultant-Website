import { NextResponse } from "next/server";
import { addSecurityEvent, adminChallengeCookie, adminOtpHash, createAdminChallengeToken, newAdminOtp, readStore, requestCookie, requestIp, requestUserAgent, verifyAdminChallengeToken, writeStore } from "@/lib/tenders-server";

export const runtime = "nodejs";

function failureResponse() {
  const response = NextResponse.json({ error: "The new verification email could not be delivered. Please try again later." }, { status: 502 });
  response.cookies.delete(adminChallengeCookie);
  return response;
}

async function removeChallenge(challengeId: string, request: Request) {
  try {
    const latest = await readStore();
    latest.adminOtpChallenges = latest.adminOtpChallenges.filter((item) => item.id !== challengeId);
    addSecurityEvent(latest, { type: "admin_otp_resend_failed", ip: requestIp(request), userAgent: requestUserAgent(request), success: false, reference: challengeId });
    await writeStore(latest);
  } catch (error) {
    console.error("admin_otp_resend_cleanup_failed", error instanceof Error ? error.message : "unknown error");
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const challengeId = typeof body.challengeId === "string" ? body.challengeId : "";
  let store;
  try {
    store = await readStore();
  } catch (error) {
    console.error("admin_otp_resend_store_read_failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Administrator authentication is temporarily unavailable. Please try again." }, { status: 503 });
  }
  const now = Date.now();
  if (store.adminLockedUntil && new Date(store.adminLockedUntil).getTime() > now) return NextResponse.json({ error: "Administrator login is temporarily restricted. Please try again after the security restriction expires.", lockedUntil: store.adminLockedUntil, remainingSeconds: Math.ceil((new Date(store.adminLockedUntil).getTime() - now) / 1000) }, { status: 429 });
  const cookieChallenge = verifyAdminChallengeToken(requestCookie(request, adminChallengeCookie));
  const current = (cookieChallenge && cookieChallenge.id === challengeId ? cookieChallenge : null) || store.adminOtpChallenges.find((item) => item.id === challengeId);
  if (!current) return NextResponse.json({ error: "This authentication challenge is no longer valid. Please start again." }, { status: 401 });
  if (new Date(current.resendAt).getTime() > now) return NextResponse.json({ error: "Please wait before requesting another verification code.", resendAt: current.resendAt, retryAfter: Math.ceil((new Date(current.resendAt).getTime() - now) / 1000) }, { status: 429 });
  if (!process.env.RESEND_API_KEY || !process.env.ADMIN_EMAIL || !process.env.EMAIL_FROM) return NextResponse.json({ error: "Administrator email delivery is not configured." }, { status: 503 });

  const otp = newAdminOtp();
  const challenge = { ...current, id: crypto.randomUUID(), otpHash: adminOtpHash(otp), createdAt: new Date(now).toISOString(), expiresAt: new Date(now + 5 * 60 * 1000).toISOString(), resendAt: new Date(now + 60 * 1000).toISOString() };
  store.adminOtpChallenges = [challenge];
  addSecurityEvent(store, { type: "admin_otp_resent", ip: requestIp(request), userAgent: requestUserAgent(request), success: true, reference: challenge.id });
  try { await writeStore(store); } catch (error) {
    console.error("admin_otp_resend_challenge_commit_failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Administrator authentication is temporarily unavailable. Please try again." }, { status: 503 });
  }

  let delivery: Response;
  try {
    delivery = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [process.env.ADMIN_EMAIL], subject: "Atlas Consultant – Admin Login Verification Code", html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1e293b"><h2 style="color:#1e3a8a">Atlas Consultant</h2><p>Your new administrator login verification code is:</p><p style="font-size:32px;font-weight:700;letter-spacing:8px;color:#1e3a8a">${otp}</p><p>This code expires in 5 minutes. Your previous code is now invalid.</p><p>Login request time: ${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "long", timeZone: "Asia/Kolkata" }).format(new Date(now))} IST</p><p style="color:#b91c1c">If you did not request this code, secure your administrator account immediately.</p></div>` }) });
  } catch (error) {
    console.error("admin_otp_resend_delivery_request_failed", error instanceof Error ? error.message : "unknown error");
    await removeChallenge(challenge.id, request);
    return failureResponse();
  }
  if (!delivery.ok) { await removeChallenge(challenge.id, request); return failureResponse(); }

  const response = NextResponse.json({ challengeId: challenge.id, expiresAt: challenge.expiresAt, resendAt: challenge.resendAt, message: "A new verification code has been sent to your registered Admin email. Your previous verification code is now invalid." });
  response.cookies.set(adminChallengeCookie, createAdminChallengeToken(challenge), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 5 * 60 });
  return response;
}
