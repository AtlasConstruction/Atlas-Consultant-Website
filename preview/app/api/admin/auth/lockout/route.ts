import { NextResponse } from "next/server";
import { readStore, writeStore } from "@/lib/tenders-server";

export const runtime = "nodejs";

export async function GET() {
  const store = await readStore(); const now = Date.now();
  if (store.adminLockedUntil && new Date(store.adminLockedUntil).getTime() <= now) { store.adminLockedUntil = undefined; store.adminFailedAttempts = 0; await writeStore(store); return NextResponse.json({ locked: false, remainingSeconds: 0 }, { headers: { "Cache-Control": "no-store" } }); }
  const remainingSeconds = store.adminLockedUntil ? Math.max(0, Math.ceil((new Date(store.adminLockedUntil).getTime() - now) / 1000)) : 0;
  return NextResponse.json({ locked: remainingSeconds > 0, lockedUntil: store.adminLockedUntil || null, remainingSeconds }, { headers: { "Cache-Control": "no-store" } });
}
