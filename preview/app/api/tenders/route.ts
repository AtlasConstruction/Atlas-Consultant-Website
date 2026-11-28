import { NextResponse } from "next/server";
import { getActiveTenders } from "@/lib/tenders-server";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ tenders: await getActiveTenders() }, { headers: { "Cache-Control": "no-store" } });
}
