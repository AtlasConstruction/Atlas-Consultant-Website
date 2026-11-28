import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { readStore, requestCookie, requireAdmin } from "@/lib/tenders-server";

export const runtime = "nodejs";

function maskEmail(value: string) {
  const [local, domain] = value.split("@");
  if (!local || !domain) return "Configured email";
  return `${local.slice(0, 1)}${"*".repeat(Math.max(2, local.length - 1))}@${domain}`;
}

export async function GET(request: Request) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const store = await readStore(); const token = requestCookie(request, "atlas_admin_session"); const session = store.adminSessions.find((item) => !item.revokedAt && item.tokenHash === (token ? createHash("sha256").update(token).digest("hex") : ""));
  const lastLogin = store.securityEvents.find((event) => event.type === "admin_login_success" && event.success);
  const expiresAt = session?.expiresAt || null;
  return NextResponse.json({
    otpAuthentication: true,
    adminEmail: maskEmail(process.env.ADMIN_EMAIL || ""),
    resendConfigured: Boolean(process.env.RESEND_API_KEY && process.env.ADMIN_EMAIL && process.env.EMAIL_FROM),
    lastSuccessfulLogin: lastLogin?.createdAt || null,
    session: { createdAt: session?.createdAt || null, lastActivityAt: session?.lastActivityAt || null, expiresAt, remainingSeconds: expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000)) : 0 },
    inactivityTimeoutSeconds: 600,
    maxLoginAttempts: 5,
    lockoutSeconds: 300,
    activeSessions: store.adminSessions.filter((item) => !item.revokedAt && new Date(item.expiresAt).getTime() > Date.now()).length,
    securityControls: store.securityControls,
    recentEvents: store.securityEvents.slice(0, 10)
  }, { headers: { "Cache-Control": "no-store" } });
}
