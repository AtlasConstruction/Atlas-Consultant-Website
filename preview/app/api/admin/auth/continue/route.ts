import { NextResponse } from "next/server";
import { adminTokenHash, createAdminSessionToken, readStore, requestCookie, verifyAdminSessionToken, writeStore } from "@/lib/tenders-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const token = requestCookie(request, "atlas_admin_session"); const claims = verifyAdminSessionToken(token); const store = await readStore(); const session = claims ? store.adminSessions.find((item) => item.id === claims.sessionId && !item.revokedAt) : null; const now = Date.now();
  if (!session || new Date(session.expiresAt).getTime() <= now || now - new Date(session.lastActivityAt).getTime() > 10 * 60 * 1000) return NextResponse.json({ error: "Your session has expired for security reasons. Please log in again." }, { status: 401 });
  const refreshed = createAdminSessionToken(session.id, new Date(session.createdAt).getTime(), new Date(session.expiresAt).getTime(), now); session.lastActivityAt = new Date(now).toISOString(); session.tokenHash = adminTokenHash(refreshed); await writeStore(store); const response = NextResponse.json({ ok: true, expiresAt: session.expiresAt, inactivitySeconds: 600 }); response.cookies.set("atlas_admin_session", refreshed, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 }); return response;
}
