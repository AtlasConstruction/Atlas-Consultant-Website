import { NextResponse } from "next/server";
import { addSecurityEvent, adminTokenHash, readStore, requestCookie, writeStore } from "@/lib/tenders-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const token = requestCookie(request, "atlas_admin_session"); const store = await readStore(); const session = store.adminSessions.find((item) => item.tokenHash === adminTokenHash(token) && !item.revokedAt); if (session) { session.revokedAt = new Date().toISOString(); addSecurityEvent(store, { type: "admin_logout", ip: session.ip, userAgent: session.userAgent, success: true, reference: session.id }); await writeStore(store); }
  const response = NextResponse.json({ ok: true }); response.cookies.set("atlas_admin_session", "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 }); return response;
}
