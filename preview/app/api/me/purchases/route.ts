import { NextResponse } from "next/server";
import { readStore, requireApprovedUser } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const user = await requireApprovedUser(request); if (!user) return NextResponse.json({ error: "Approved account required." }, { status: 401 });
  const store = await readStore(); const purchases = store.purchases.filter((purchase) => purchase.userId === user.id).map((purchase) => { const tender = store.tenders.find((item) => item.id === purchase.tenderId); return { ...purchase, tenderTitle: tender?.title || tender?.societyName || "Tender", tenderNumber: tender?.tenderNumber || tender?.documentId || purchase.tenderId, downloadUrl: "/api/tenders/" + purchase.tenderId + "/download/technical" }; });
  return NextResponse.json({ purchases }, { headers: { "Cache-Control": "no-store" } });
}
