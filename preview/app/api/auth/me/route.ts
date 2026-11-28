import { NextResponse } from "next/server";
import { getSessionUser, safeUser } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function GET(request: Request) { const user = await getSessionUser(request); return user ? NextResponse.json({ user: safeUser(user) }, { headers: { "Cache-Control": "no-store" } }) : NextResponse.json({ user: null }, { status: 401 }); }
