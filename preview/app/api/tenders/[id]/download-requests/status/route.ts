import { NextResponse } from "next/server";
import { getSessionUser, isTenderDownloadable, readStore, safeId, tenderExpiry, writeStore } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params; const user = await getSessionUser(request); const requestId = new URL(request.url).searchParams.get("requestId") || ""; if (!user || !safeId(id)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const store = await readStore(); const tender = store.tenders.find((entry) => entry.id === id); const purchase = store.manualPurchases.find((entry) => entry.userId === user.id && entry.tenderId === id && entry.status === "paid"); const item = requestId ? store.downloadRequests.find((entry) => entry.id === requestId && entry.tenderId === id && entry.userId === user.id) : store.downloadRequests.filter((entry) => entry.tenderId === id && entry.userId === user.id).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))[0]; if (!tender) return NextResponse.json({ error: "Tender not found." }, { status: 404 });
  if (!item) return NextResponse.json({ status: "none", paymentVerified: Boolean(purchase) }, { headers: { "Cache-Control": "no-store" } });
  item.expiresAt = tenderExpiry(tender); if (!isTenderDownloadable(tender) && ["pending", "approved"].includes(item.status)) { item.status = "expired"; await writeStore(store); }
  return NextResponse.json({ status: item.status, authorizationId: item.status === "approved" ? item.id : undefined }, { headers: { "Cache-Control": "no-store" } });
}
