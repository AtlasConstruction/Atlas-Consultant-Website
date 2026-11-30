import type { Metadata } from "next";
import { AdminCreateTenderPage } from "@/components/admin-create-tender-page";

export const metadata: Metadata = { title: "Create Tender Draft | Atlas Consultant", robots: { index: false, follow: false } };

export default function CreateTenderRoute() { return <AdminCreateTenderPage />; }
