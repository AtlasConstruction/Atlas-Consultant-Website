import { NextResponse } from "next/server";
import { adminTokenHash, readStore, requestCookie } from "@/lib/tenders-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const token = requestCookie(request, "atlas_admin_session"); const store = await readStore(); const session = store.adminSessions.find((item) => item.tokenHash === adminTokenHash(token) && !item.revokedAt); const now = Date.now();
  if (!session || new Date(session.expiresAt).getTime() <= now || now - new Date(session.lastActivityAt).getTime() > 10 * 60 * 1000) return NextResponse.json({ authenticated: false }, { status: 401 });
  return NextResponse.json({ authenticated: true, expiresAt: session.expiresAt, inactivitySeconds: 600 }, { headers: { "Cache-Control": "no-store" } });
}
