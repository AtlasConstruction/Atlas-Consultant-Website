import Link from "next/link";

export const metadata = {
  title: "Terms | Atlas Consultant",
  description: "Website terms for Atlas Consultant structural audit, building repair, waterproofing, PMC and engineering consultancy information.",
  alternates: { canonical: "/terms" },
  robots: { index: true, follow: true }
};

export default function TermsPage() {
  return (
    <main className="section bg-white">
      <article className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <p className="text-sm font-black uppercase tracking-[0.18em] text-gold-700">Terms</p>
        <h1 className="mt-3 text-4xl font-black text-navy-950 md:text-6xl">Website Terms</h1>
        <div className="mt-8 space-y-6 text-base leading-8 text-navy-700">
          <p>
            This website provides general information about Atlas Consultant services, including structural audit, building repair consultancy, waterproofing diagnosis, project management consultancy, redevelopment advisory and structural engineering.
          </p>
          <h2 className="text-2xl font-black text-navy-950">Engineering information</h2>
          <p>
            Website content is educational and should not be treated as a site-specific engineering report, structural stability certificate, design advice or repair specification. Building decisions should be based on inspection, documentation and professional assessment of the actual property.
          </p>
          <h2 className="text-2xl font-black text-navy-950">Enquiries</h2>
          <p>
            Submitting an enquiry does not create a consultancy engagement until scope, fees, deliverables and terms are mutually confirmed.
          </p>
          <h2 className="text-2xl font-black text-navy-950">External links</h2>
          <p>
            The website may reference third-party resources for convenience. Atlas Consultant is not responsible for the content or availability of external websites.
          </p>
          <h2 className="text-2xl font-black text-navy-950">Contact</h2>
          <p>
            For questions about these terms, contact <a href="mailto:atlasconsultant.pmc@outlook.com" className="font-bold text-gold-700 underline">atlasconsultant.pmc@outlook.com</a>.
          </p>
          <p>
            Return to <Link href="/" className="font-bold text-gold-700 underline">Atlas Consultant homepage</Link>.
          </p>
        </div>
      </article>
    </main>
  );
}
