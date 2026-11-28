import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2, Phone } from "lucide-react";
import { Button } from "@/components/button";
import { BreadcrumbSchema, FaqSchema, JsonLd } from "@/components/schema";
import { LeadForm } from "@/components/lead-form";
import { SectionHeading } from "@/components/section-heading";
import { company, landingPages, projects, services } from "@/lib/site-data";
import { absoluteUrl } from "@/lib/utils";

type Props = {
  params: Promise<{ slug: string }>;
};

function getService(slug: string) {
  return services.find((service) => service.slug === slug);
}

export function generateStaticParams() {
  return services.map((service) => ({ slug: service.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const service = getService(slug);
  if (!service) return {};
  const title = service.slug === "project-management-consultancy"
    ? "Project Management Consultancy for Building Repairs | Atlas Consultant"
    : `${service.title} | Atlas Consultant MMR`;
  const description = service.summary;
  const url = `/services/${service.slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    keywords: service.keywords,
    openGraph: {
      title,
      description,
      url,
      type: "website",
      images: [{ url: "/best-structural-audit-consultants-mumbai.png", width: 1366, height: 768, alt: service.title }]
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/best-structural-audit-consultants-mumbai.png"]
    },
    robots: { index: true, follow: true }
  };
}

const relatedServiceSlugs: Record<string, string[]> = {
  "structural-audit": ["ndt-testing-coordination", "building-repair-rehabilitation", "project-management-consultancy"],
  "structural-engineering": ["structural-audit", "building-repair-rehabilitation", "redevelopment-consultancy"],
  "building-repair-rehabilitation": ["structural-audit", "project-management-consultancy", "waterproofing-consultancy"],
  "waterproofing-consultancy": ["building-repair-rehabilitation", "project-management-consultancy", "plumbing-utility-consultancy"],
  "ndt-testing-coordination": ["structural-audit", "structural-engineering", "building-repair-rehabilitation"],
  "project-management-consultancy": ["building-repair-rehabilitation", "tendering", "waterproofing-consultancy"],
  "redevelopment-consultancy": ["structural-audit", "structural-engineering", "society-engineering-advisory"],
  "plumbing-utility-consultancy": ["waterproofing-consultancy", "building-repair-rehabilitation", "society-engineering-advisory"],
  "painting-protective-coating-consultancy": ["building-repair-rehabilitation", "waterproofing-consultancy", "project-management-consultancy"],
  "beautification-horticulture-consultancy": ["waterproofing-consultancy", "plumbing-utility-consultancy", "society-engineering-advisory"],
  "society-engineering-advisory": ["structural-audit", "project-management-consultancy", "building-repair-rehabilitation"],
  "municipal-technical-coordination": ["structural-audit", "redevelopment-consultancy", "society-engineering-advisory"]
};

function getRelatedServices(serviceSlug: string) {
  const slugs = relatedServiceSlugs[serviceSlug] || [];
  return slugs
    .map((item) => services.find((service) => service.slug === item))
    .filter((service): service is (typeof services)[number] => Boolean(service));
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const service = getService(slug);
  if (!service) notFound();
  const Icon = service.icon;
  const faqItems = service.faqs.map(([question, answer]) => ({ question, answer }));
  const relatedServices = getRelatedServices(service.slug);
  const localServicePages = landingPages.filter(([, , , serviceSlug]) => serviceSlug === service.slug).slice(0, 4);
  const relatedProjects = projects.slice(0, 3);

  return (
    <main>
      <FaqSchema faqs={faqItems} />
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "/" },
          { name: "Services", url: "/services" },
          { name: service.title, url: `/services/${service.slug}` }
        ]}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          "@id": absoluteUrl(`/services/${service.slug}#service`),
          name: service.title,
          provider: { "@id": absoluteUrl("/#organization") },
          areaServed: ["Mumbai", "Thane", "Navi Mumbai", "Mira Bhayandar", "Vasai Virar", "Mumbai Metropolitan Region"],
          url: absoluteUrl(`/services/${service.slug}`),
          description: service.summary,
          serviceType: service.includes.slice(0, 8),
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: `${service.title} scope`,
            itemListElement: service.includes.slice(0, 12).map((item) => ({
              "@type": "Offer",
              itemOffered: { "@type": "Service", name: item }
            }))
          }
        }}
      />
      <section className="blueprint bg-brand-primary py-20 text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_0.8fr] lg:px-8">
          <div>
            <nav className="mb-8 flex flex-wrap gap-2 text-sm font-semibold text-white/62" aria-label="Breadcrumb">
              <Link href="/" className="hover:text-white">Home</Link>
              <span>/</span>
              <Link href="/services" className="hover:text-white">Services</Link>
              <span>/</span>
              <span className="text-gold-300">{service.title}</span>
            </nav>
            <Icon className="h-12 w-12 text-gold-300" />
            <p className="mt-5 text-sm font-black uppercase tracking-[0.18em] text-gold-300">{service.eyebrow}</p>
            <h1 className="mt-3 text-4xl font-black md:text-6xl">{service.title}</h1>
            <p className="mt-6 text-lg leading-8 text-white/76">{service.summary}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button href="/contact">Request Consultation</Button>
              <Button href={`tel:${company.phone}`} variant="secondary">
                <Phone className="mr-2 h-4 w-4" /> Call Now
              </Button>
            </div>
          </div>
          <LeadForm title={`Request ${service.title} Consultation`} />
        </div>
      </section>
      <section className="section bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <h2 className="text-3xl font-black text-navy-950">Scope of work</h2>
            <div className="mt-6 grid gap-3">
              {service.includes.map((item) => (
                <div key={item} className="flex gap-3 rounded-lg border border-navy-100 p-4">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-gold-700" />
                  <span className="font-semibold text-navy-800">{item}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h2 className="text-3xl font-black text-navy-950">Benefits</h2>
            <div className="mt-6 grid gap-3">
              {service.benefits.map((item) => (
                <div key={item} className="rounded-lg bg-navy-50 p-4">
                  <span className="font-bold text-navy-900">{item}</span>
                </div>
              ))}
            </div>
            <h2 className="mt-10 text-3xl font-black text-navy-950">Consultancy process</h2>
            <div className="mt-6 grid gap-3">
              {service.process.map((item, index) => (
                <div key={item} className="rounded-lg bg-navy-50 p-4">
                  <span className="text-sm font-black text-gold-700">Step {index + 1}</span>
                  <p className="mt-1 font-bold text-navy-900">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="section bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Related projects" title="Project photographs from Atlas Consultant portfolio" />
          <div className="grid gap-5 md:grid-cols-3">
            {relatedProjects.map((project) => (
              <Link key={project.slug} href={`/projects/${project.slug}`} className="overflow-hidden rounded-lg border border-navy-100 bg-white shadow-sm transition hover:shadow-premium">
                <Image src={project.image} alt={project.imageAlt} width={900} height={600} className="aspect-[4/3] w-full object-cover" />
                <div className="p-5">
                  <p className="text-xs font-black uppercase tracking-[0.14em] text-gold-700">Project portfolio</p>
                  <h3 className="mt-2 text-lg font-black text-navy-950">{project.name}</h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section className="section bg-navy-50">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="FAQs" title={`${service.title} FAQs`} />
          <div className="grid gap-4">
            {faqItems.map((faq) => (
              <details key={faq.question} className="rounded-lg bg-white p-5 shadow-sm">
                <summary className="cursor-pointer font-black text-navy-950">{faq.question}</summary>
                <p className="mt-3 leading-7 text-navy-700">{faq.answer}</p>
              </details>
            ))}
          </div>
          <div className="mt-12 rounded-lg bg-white p-6 shadow-sm">
            <h2 className="text-2xl font-black text-navy-950">Related engineering services</h2>
            <div className="mt-5 grid gap-3 md:grid-cols-3">
              {relatedServices.map((item) => (
                <Link key={item.slug} href={`/services/${item.slug}`} className="group rounded-lg border border-navy-100 p-4 text-sm font-bold text-navy-900 transition hover:border-gold-500">
                  {item.title}
                  <ArrowRight className="mt-3 h-4 w-4 transition group-hover:translate-x-1" />
                </Link>
              ))}
            </div>
            {localServicePages.length > 0 ? (
              <>
                <h3 className="mt-8 text-lg font-black text-navy-950">Local consultancy pages</h3>
                <div className="mt-4 flex flex-wrap gap-3">
                  {localServicePages.map(([pageSlug, title]) => (
                    <Link key={pageSlug} href={`/${pageSlug}`} className="rounded-full border border-navy-100 px-4 py-2 text-sm font-bold text-navy-800 transition hover:border-gold-500">
                      {title}
                    </Link>
                  ))}
                </div>
              </>
            ) : null}
          </div>
          <div className="mt-10 text-center">
            <Link href="/contact" className="font-black text-gold-700">Request a technical review for your society or property</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
