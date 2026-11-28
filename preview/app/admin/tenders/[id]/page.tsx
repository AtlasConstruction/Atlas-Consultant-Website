import type { Metadata } from "next";
import { AdminTenderDetail } from "@/components/admin-tender-detail";

export const metadata: Metadata = { title: "Tender Management | Atlas Consultant", robots: { index: false, follow: false } };
export default async function AdminTenderDetailRoute({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <AdminTenderDetail id={id} />; }
