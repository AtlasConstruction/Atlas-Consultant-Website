import type { Metadata } from "next";
import Link from "next/link";
import { TendersPage } from "@/components/tenders-page";
import { getActiveTenders } from "@/lib/tenders-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Active Tenders | Atlas Consultant",
  description: "View active building repair tenders from Atlas Consultant and request secure access to tender documents after payment verification.",
  alternates: { canonical: "/tenders" },
  openGraph: { title: "Active Tenders | Atlas Consultant", description: "Active building repair tender notices and verified document access from Atlas Consultant.", url: "/tenders", type: "website" }
};

export default async function TendersRoute() {
  const tenders = await getActiveTenders();
  return (
    <main>
      <section className="blueprint bg-brand-primary py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <nav className="mb-8 flex gap-2 text-sm font-semibold text-white/70" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span className="text-gold-300">Tenders</span></nav>
          <p className="text-sm font-black uppercase tracking-[0.18em] text-gold-300">Atlas Consultant</p>
          <h1 className="mt-3 text-4xl font-black md:text-6xl">ACTIVE TENDERS</h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-white/80">Building repair tender notices for contractors, with controlled access to technical and commercial bid documents.</p>
          <Link href="/admin/tenders" className="mt-7 inline-flex rounded-md border border-white/40 px-5 py-3 text-sm font-black text-white transition hover:border-gold-300 hover:bg-white/10">Admin Login</Link>
        </div>
      </section>
      <TendersPage tenders={tenders} />
    </main>
  );
}
