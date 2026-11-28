import type { Metadata } from "next";
import { AdminTenderDashboard } from "@/components/admin-tender-dashboard";

export const metadata: Metadata = { title: "Tender Administration | Atlas Consultant", robots: { index: false, follow: false } };

export default function AdminTendersRoute() { return <AdminTenderDashboard />; }
