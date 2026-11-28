import { NextResponse } from "next/server";
export const runtime = "nodejs";
export async function GET() { return NextResponse.json({ error: "Individual document downloads are disabled. Use an approved tender ZIP authorization." }, { status: 410 }); }
