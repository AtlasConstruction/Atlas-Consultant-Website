import { NextResponse } from "next/server";
import { readStore, requireAdmin } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function GET(request: Request) { if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 }); const store = await readStore(); return NextResponse.json({ requests: store.downloadRequests, purchases: store.manualPurchases, downloads: store.downloadHistory }, { headers: { "Cache-Control": "no-store" } }); }
