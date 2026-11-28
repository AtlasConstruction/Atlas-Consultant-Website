import { Button } from "@/components/button";
import Link from "next/link";
import { company, services } from "@/lib/site-data";

export function LeadForm({ title = "Request Free Site Inspection" }: { title?: string }) {
  return (
    <form className="glass rounded-lg p-5" action={`https://formsubmit.co/${company.email}`} method="POST">
      <input type="hidden" name="_subject" value={`Atlas Consultant enquiry: ${title}`} />
      <input type="hidden" name="_next" value="https://www.atlasconsultant.in/thank-you" />
      <input type="hidden" name="_template" value="table" />
      <p className="text-lg font-black text-navy-950">{title}</p>
      <p className="mt-1 text-sm text-navy-600">For audits, repair PMC, leakage diagnosis and society consultations.</p>
      <div className="mt-4 grid gap-3">
        <input required name="name" aria-label="Name" autoComplete="name" placeholder="Name" className="min-h-11 rounded-md border border-navy-100 bg-white px-3 text-sm outline-none focus:border-gold-500" />
        <input required name="phone" aria-label="Mobile number" type="tel" autoComplete="tel" placeholder="Mobile number" className="min-h-11 rounded-md border border-navy-100 bg-white px-3 text-sm outline-none focus:border-gold-500" />
        <input name="society" aria-label="Society or building name" autoComplete="organization" placeholder="Society / building name" className="min-h-11 rounded-md border border-navy-100 bg-white px-3 text-sm outline-none focus:border-gold-500" />
        <select name="service" aria-label="Service required" className="min-h-11 rounded-md border border-navy-100 bg-white px-3 text-sm outline-none focus:border-gold-500">
          {services.map((service) => (
            <option key={service.slug}>{service.title}</option>
          ))}
        </select>
        <textarea name="message" aria-label="Project requirement" placeholder="Tell us about cracks, leakage, repair or redevelopment requirement" className="min-h-24 rounded-md border border-navy-100 bg-white px-3 py-3 text-sm outline-none focus:border-gold-500" />
        <Button type="submit">Submit Enquiry</Button>
      </div>
      <p className="mt-3 text-xs leading-5 text-navy-600">
        Atlas Consultant will use these details only to respond to your society enquiry. Read our{" "}
        <Link href="/privacy-policy" className="font-semibold underline hover:text-navy-950">
          Privacy Policy
        </Link>
        .
      </p>
    </form>
  );
}
