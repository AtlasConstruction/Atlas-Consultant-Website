import Link from "next/link";

export const metadata = {
  title: "Privacy Policy | Atlas Consultant",
  description: "Privacy policy for Atlas Consultant enquiry forms, calls, WhatsApp requests and engineering consultancy communications.",
  alternates: { canonical: "/privacy-policy" },
  robots: { index: true, follow: true }
};

export default function PrivacyPolicyPage() {
  return (
    <main className="section bg-white">
      <article className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <p className="text-sm font-black uppercase tracking-[0.18em] text-gold-700">Privacy</p>
        <h1 className="mt-3 text-4xl font-black text-navy-950 md:text-6xl">Privacy Policy</h1>
        <div className="mt-8 space-y-6 text-base leading-8 text-navy-700">
          <p>
            Atlas Consultant collects enquiry details only to respond to structural audit, building repair, waterproofing, PMC, redevelopment and engineering consultancy requests.
          </p>
          <h2 className="text-2xl font-black text-navy-950">Information we collect</h2>
          <p>
            We may collect name, phone number, email address, society or building name, service requirement and message details submitted through website forms, calls, email or WhatsApp.
          </p>
          <h2 className="text-2xl font-black text-navy-950">How we use information</h2>
          <p>
            Information is used to understand the enquiry, respond to the requester, schedule inspections, prepare consultancy communication and maintain enquiry records.
          </p>
          <h2 className="text-2xl font-black text-navy-950">Sharing</h2>
          <p>
            Atlas Consultant does not sell enquiry information. Website-form enquiries are processed by FormSubmit to deliver the submission to Atlas Consultant. Details may otherwise be shared only when required to respond to the enquiry, coordinate requested consultancy work, comply with law or protect legitimate business interests.
          </p>
          <h2 className="text-2xl font-black text-navy-950">Contact</h2>
          <p>
            For privacy questions, contact <a href="mailto:atlasconsultant.pmc@outlook.com" className="font-bold text-gold-700 underline">atlasconsultant.pmc@outlook.com</a>.
          </p>
          <p>
            Return to <Link href="/" className="font-bold text-gold-700 underline">Atlas Consultant homepage</Link>.
          </p>
        </div>
      </article>
    </main>
  );
}
