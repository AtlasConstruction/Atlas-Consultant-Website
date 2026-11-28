import { NextResponse } from "next/server";
import { requireAdmin, readStore, safeUser } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function GET(request: Request) { if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 }); const store = await readStore(); return NextResponse.json({ users: store.users.map(safeUser) }, { headers: { "Cache-Control": "no-store" } }); }
