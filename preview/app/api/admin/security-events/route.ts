import { NextResponse } from "next/server";
import { readStore, requireAdmin } from "@/lib/tenders-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: "Administrator authentication required." }, { status: 401 });
  const query = new URL(request.url).searchParams; const search = (query.get("search") || "").toLowerCase(); const type = query.get("type") || ""; const page = Math.max(1, Number(query.get("page") || 1)); const pageSize = Math.min(100, Math.max(10, Number(query.get("pageSize") || 25))); const store = await readStore(); const filtered = store.securityEvents.filter((event) => (!type || event.type === type) && (!search || `${event.type} ${event.reference || ""} ${event.details || ""} ${event.ip || ""} ${event.userAgent || ""}`.toLowerCase().includes(search))); const events = filtered.slice((page - 1) * pageSize, page * pageSize);
  return NextResponse.json({ events, page, pageSize, total: filtered.length, pages: Math.ceil(filtered.length / pageSize) }, { headers: { "Cache-Control": "no-store" } });
}
