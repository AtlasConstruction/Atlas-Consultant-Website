import { NextResponse } from "next/server";
import { getSessionUser, readStore, safeId } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params; const user = await getSessionUser(request); const requestId = new URL(request.url).searchParams.get("requestId") || "";
  if (!user || !safeId(id)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const store = await readStore(); const purchase = store.manualPurchases.find((item) => item.id === requestId && item.tenderId === id && item.userId === user.id); if (!purchase) return NextResponse.json({ error: "Payment request not found." }, { status: 404 });
  const authorization = store.downloadRequests.find((item) => item.purchaseId === purchase.id && item.userId === user.id && ["approved", "consuming"].includes(item.status));
  return NextResponse.json({ status: purchase.status, purchaseId: purchase.id, authorizationId: authorization?.id }, { headers: { "Cache-Control": "no-store" } });
}
