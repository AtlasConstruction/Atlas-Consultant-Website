import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LeadForm } from "@/components/lead-form";
import { BreadcrumbSchema, FaqSchema, JsonLd } from "@/components/schema";
import { landingPages, services } from "@/lib/site-data";
import { absoluteUrl } from "@/lib/utils";

type Props = {
  params: Promise<{ slug: string }>;
};

type LocalPageContent = {
  title: string;
  description: string;
  h1: string;
  heroCopy: string;
  sectionTitle: string;
  paragraphs: string[];
  faqs: { question: string; answer: string }[];
};

const priorityLocalPages: Record<string, LocalPageContent> = {
  "structural-audit-mumbai": {
    title: "Structural Auditor in Mumbai | Housing Society Structural Audit | Atlas Consultant",
    description:
      "Structural auditor in Mumbai for housing societies, residential and commercial buildings. Structural assessment, NDT, defect mapping, repair recommendations and technical consultancy by Atlas Consultant.",
    h1: "Structural Auditor in Mumbai for Housing Societies",
    heroCopy:
      "Independent structural assessment for Mumbai housing societies, residential and commercial buildings—covering building condition, visible distress, targeted investigation and practical next steps.",
    sectionTitle: "Structural audit guidance for Mumbai buildings",
    paragraphs: [
      "Mumbai societies often need an independent structural auditor before they commit to major repair work, respond to visible distress or plan a long-term maintenance budget. Atlas Consultant helps committees understand the condition of the building through inspection, documented observations and engineering-led recommendations.",
      "The review considers accessible common areas, terraces, external walls, staircases, parking levels and structural members. Where the engineering question calls for it, Atlas can coordinate targeted tests such as rebound hammer, UPV, cover meter, carbonation, half-cell potential or core testing rather than recommending tests by default.",
      "Mumbai's dense occupancy, monsoon exposure, coastal conditions and ageing RCC stock can make issues such as leakage, corrosion, spalling and facade distress difficult for committees to interpret. The objective is to separate observed symptoms from likely causes and set out a proportionate path forward.",
      "An audit can lead to repair planning, further investigation, stability-related documentation, tender inputs or ongoing project management support. Detailed repair systems are covered on the building repair consultancy page so this page stays focused on the inspection and assessment decision."
    ],
    faqs: [
      {
        question: "What does a structural auditor assess for a Mumbai housing society?",
        answer:
          "The assessment reviews accessible building areas, visible distress, maintenance history and the engineering questions raised by the society. It may recommend targeted investigation where observations need further evidence."
      },
      {
        question: "Is NDT required for every structural audit?",
        answer:
          "No. Testing should follow the condition of the building and the engineering question. Atlas recommends appropriate targeted tests when visual observations or available records justify them."
      },
      {
        question: "What happens after a structural audit?",
        answer:
          "The next step may be monitoring, repair planning, a detailed repair scope, tender documentation, further testing or project management support, depending on the findings."
      }
    ]
  },
  "building-repair-mumbai": {
    title: "Building Repair Consultant in Mumbai | Housing Society Repairs | Atlas Consultant",
    description:
      "Building repair consultant in Mumbai for housing societies. RCC repair planning, rehabilitation, BOQ, tendering, contractor evaluation and PMC consultancy by Atlas Consultant.",
    h1: "Building Repair Consultant in Mumbai for Housing Societies",
    heroCopy:
      "Independent building repair consultancy for Mumbai housing societies—from diagnosis and repair planning to BOQ, tender support and controlled execution oversight.",
    sectionTitle: "Independent repair planning for Mumbai societies",
    paragraphs: [
      "A building repair consultant helps a Mumbai housing society make a technical plan before appointing a contractor. Atlas Consultant starts with the building condition and the causes behind the symptoms, so repair decisions are based on a defined scope rather than isolated site opinions.",
      "For ageing RCC buildings, monsoon leakage, corrosion, facade distress and past patch repairs can overlap. The consultancy process helps distinguish urgent safety or serviceability concerns from the work that needs further investigation, specification or phased budgeting.",
      "Atlas prepares repair scopes, BOQs and tender-ready documentation that let committees compare quotations on a clearer basis. This supports more transparent contractor evaluation, quantity control, material decisions and communication with members.",
      "The technical service page explains rehabilitation systems and repair methods in detail. Once a scope is agreed, Atlas can also provide project management consultancy for quality checks, progress monitoring and bill verification during execution."
    ],
    faqs: [
      {
        question: "Why appoint a building repair consultant before selecting a contractor?",
        answer:
          "An independent consultant defines the repair problem, scope and tender inputs before quotations are compared, helping the society assess proposals on a common technical basis."
      },
      {
        question: "Does Atlas Consultant execute repair work as a contractor?",
        answer:
          "No. Atlas Consultant provides independent engineering, repair planning, tender and project-management consultancy rather than contractor-led execution."
      },
      {
        question: "Can a building repair consultant help with BOQ and tendering?",
        answer:
          "Yes. Atlas can prepare repair scopes, BOQs, specifications and contractor-comparison inputs for committee review."
      }
    ]
  },
  "project-management-consultant-mumbai": {
    title: "Project Management Consultant Mumbai | Building Repair PMC | Atlas Consultant",
    description:
      "Project Management Consultant in Mumbai for housing society repairs, waterproofing and rehabilitation. BOQ, tendering, QA/QC, contractor monitoring, billing and project completion support.",
    h1: "Project Management Consultant in Mumbai for Housing Society Repairs",
    heroCopy:
      "Independent PMC for Mumbai housing society repair, waterproofing and rehabilitation projects—helping committees control scope, quality, cost, contractor coordination and progress.",
    sectionTitle: "Building repair PMC for Mumbai housing societies",
    paragraphs: [
      "A project management consultant helps a housing society move from an approved repair scope to a controlled execution process. Atlas Consultant represents the society's technical and documentation interests while contractors remain accountable for their work.",
      "For Mumbai building repair, waterproofing, painting and rehabilitation projects, PMC support can include tender coordination, contractor comparison, site-stage review, quality checkpoints, progress reporting, measurement records and bill verification.",
      "Independent oversight is especially useful when a committee needs clear records of what was specified, what was completed and what remains to be corrected. It creates a more structured basis for material approval, timing, cost control and communication with members.",
      "Atlas's technical PMC service explains the detailed workflow for BOQ, tendering, QA/QC and completion documentation. This Mumbai page focuses on the local commercial decision: appointing independent project management support for a society repair project."
    ],
    faqs: [
      {
        question: "What does a PMC do for a housing society repair project?",
        answer:
          "A PMC helps define and monitor the work through tender support, contractor comparison, quality checkpoints, progress review, documentation and bill verification."
      },
      {
        question: "Can Atlas prepare a BOQ and tender for building repairs?",
        answer:
          "Yes. Atlas can prepare technical tender documentation, BOQs and specifications, then support the committee's contractor evaluation process."
      },
      {
        question: "Does PMC support apply to waterproofing and painting projects?",
        answer:
          "Yes. Independent project management support can be applied to repair, waterproofing, painting and rehabilitation scopes where monitoring and documentation are needed."
      }
    ]
  }
};

function getLanding(slug: string) {
  const row = landingPages.find(([pageSlug]) => pageSlug === slug);
  if (!row) return null;
  const [pageSlug, title, location, serviceSlug] = row;
  const service = services.find((item) => item.slug === serviceSlug);
  return service ? { slug: pageSlug, title, location, service } : null;
}

export function generateStaticParams() {
  return landingPages.map(([slug]) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const landing = getLanding(slug);
  if (!landing) return {};
  const priorityContent = priorityLocalPages[landing.slug];
  const title = priorityContent?.title ?? `${landing.title} | Atlas Consultant`;
  const description = priorityContent?.description ?? `${landing.title} for housing societies and property owners with independent inspection, diagnosis, technical reporting, tender support and PMC guidance across ${landing.location}.`;
  return {
    title,
    description,
    alternates: { canonical: `/${landing.slug}` },
    keywords: [landing.title, ...landing.service.keywords],
    openGraph: {
      title,
      description,
      url: `/${landing.slug}`,
      type: "website",
      images: [{ url: "/best-structural-audit-consultants-mumbai.png", width: 1366, height: 768, alt: landing.title }]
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

const locationContext: Record<string, string> = {
  Mumbai: "Mumbai buildings often deal with coastal exposure, dense occupancy, ageing RCC members, facade distress and strict expectations from managing committees before major repair spending.",
  Thane: "Thane societies frequently need practical audit and repair planning for older towers, podium areas, leakage-prone terraces and buildings exposed to intense monsoon cycles.",
  "Navi Mumbai": "Navi Mumbai properties need coordinated assessment for residential towers, commercial premises, podium waterproofing, external wall leakage and planned society maintenance.",
  "Mira Road": "Mira Road and Mira Bhayandar societies often require clear technical guidance before appointing contractors for repair, leakage, facade and waterproofing works."
};

const serviceMethodology: Record<string, string[]> = {
  "structural-audit": [
    "The work starts with document review, visible distress mapping and inspection of common areas, terraces, external walls, staircases, parking levels and structural members where access is available.",
    "Where visual observations indicate risk, Atlas Consultant recommends targeted NDT coordination such as rebound hammer, UPV, cover meter, carbonation, half-cell potential or core testing based on the engineering question.",
    "The final recommendation connects observations, likely causes, risk priority and next steps such as repair planning, stability documentation, further testing or PMC support."
  ],
  "building-repair-rehabilitation": [
    "The repair consultancy begins by separating symptoms from causes: corrosion, leakage, poor past repairs, inadequate cover, facade distress, cracks, spalling, honeycombing or joint failure.",
    "Atlas Consultant prepares a consultant-led repair scope so the committee can compare contractor quotations on a clear technical basis instead of relying only on verbal site opinions.",
    "Repair methodology may include RCC repair, polymer modified mortar, micro concrete jacketing, corrosion treatment, grouting, strengthening, facade rehabilitation and quality-control checkpoints."
  ],
  "waterproofing-consultancy": [
    "Leakage consultancy starts with leakage history, dampness pattern, terrace and wall inspection, plumbing interface checks and moisture or thermal observations where useful.",
    "The aim is to identify the probable source before selecting a system such as polymer cementitious coating, membrane waterproofing, crystalline treatment, PU injection or joint treatment.",
    "A clear waterproofing specification helps societies avoid repeated patchwork, unclear warranties and treatments that do not match the actual source of seepage."
  ],
  "project-management-consultancy": [
    "PMC begins after the technical scope is defined, with BOQ preparation, tender documentation, contractor comparison and agreement support for the managing committee.",
    "During execution, site monitoring focuses on material approval, surface preparation, stage-wise inspection, measurement records, safety, progress review and billing verification.",
    "The purpose is to protect the society's quality and budget interests while keeping contractor responsibilities measurable and documented."
  ],
  "redevelopment-consultancy": [
    "Redevelopment advisory starts with existing building condition, member requirements, technical feasibility, risk review and documentation needed for informed committee discussion.",
    "Atlas Consultant supports developer evaluation and technical due diligence so societies can compare proposals with better understanding of construction, planning and deliverability issues.",
    "The goal is to provide engineering clarity before major legal, financial or redevelopment commitments are finalized."
  ]
};

function localParagraphs(landing: NonNullable<ReturnType<typeof getLanding>>) {
  const context = locationContext[landing.location] || `${landing.location} properties need reliable technical assessment, transparent documentation and committee-friendly repair planning before major building decisions.`;
  const methodology = serviceMethodology[landing.service.slug] || [
    "The consultancy begins with inspection, document review and a clear discussion of the society's technical concern.",
    "Recommendations are prepared with practical repair, tendering, quality control and documentation requirements in mind.",
    "The objective is to help committees make engineering-led decisions before committing to contractor quotations or major expenditure."
  ];

  return [
    `${landing.title} is intended for housing societies, apartment associations and property owners that need independent engineering guidance before starting repair, audit, waterproofing, PMC or redevelopment decisions. ${context}`,
    `Atlas Consultant approaches ${landing.service.title.toLowerCase()} as a consultancy assignment, not a contractor-driven sales process. The focus is to understand the building condition, document the concern, explain the technical options and create a practical next-step plan for the committee.`,
    ...methodology,
    `For societies in ${landing.location}, this creates a more transparent path from inspection to decision-making. Committee members can use the findings for member communication, budget planning, tender comparison, contractor evaluation and quality monitoring.`,
    `Related services include structural audit, building repair consultancy, waterproofing diagnosis, NDT coordination, tendering support and project management consultancy wherever the building condition requires a combined technical approach.`
  ];
}

export default async function LandingPage({ params }: Props) {
  const { slug } = await params;
  const landing = getLanding(slug);
  if (!landing) notFound();
  const priorityContent = priorityLocalPages[landing.slug];
  const paragraphs = priorityContent?.paragraphs ?? localParagraphs(landing);
  const relatedServicePages = landingPages
    .filter(([, , location]) => location === landing.location)
    .filter(([pageSlug]) => pageSlug !== landing.slug);
  const faqs = priorityContent?.faqs ?? [
    {
      question: `Why choose Atlas Consultant for ${landing.title}?`,
      answer: "Atlas Consultant combines society-focused diagnosis, detailed documentation, tender support and PMC controls for durable, transparent outcomes."
    },
    {
      question: `Do you serve housing societies in ${landing.location}?`,
      answer: `Yes. Atlas Consultant serves cooperative housing societies, apartment associations and managing committees across ${landing.location} and nearby MMR locations.`
    }
  ];

  return (
    <main>
      <FaqSchema faqs={faqs} />
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "/" },
          { name: landing.title, url: `/${landing.slug}` }
        ]}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          "@id": absoluteUrl(`/${landing.slug}#service`),
          name: landing.title,
          areaServed: landing.location,
          provider: { "@id": absoluteUrl("/#organization") },
          url: absoluteUrl(`/${landing.slug}`),
          description: `${landing.title} with independent inspection, reporting and technical consultancy for housing societies in ${landing.location}.`,
          serviceType: landing.service.includes.slice(0, 8)
        }}
      />
      <section className="blueprint bg-brand-primary py-20 text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_0.82fr] lg:px-8">
          <div>
            <p className="text-sm font-black uppercase tracking-[0.18em] text-gold-300">Local expertise in {landing.location}</p>
            <h1 className="mt-3 text-4xl font-black md:text-6xl">{priorityContent?.h1 ?? landing.title}</h1>
            <p className="mt-6 text-lg leading-8 text-white/76">
              {priorityContent?.heroCopy ?? `Atlas Consultant supports housing societies in ${landing.location} with ${landing.service.title.toLowerCase()}, technical reporting, repair planning, contractor-ready tender scope and committee-friendly guidance.`}
            </p>
          </div>
          <LeadForm title={`Request ${landing.title}`} />
        </div>
      </section>
      <section className="section bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_0.7fr] lg:px-8">
          <article className="text-navy-800">
            <h2 className="text-3xl font-black text-navy-950">{priorityContent?.sectionTitle ?? `Specialist society consultancy in ${landing.location}`}</h2>
            <div className="mt-5 space-y-5 text-base leading-8">
              {paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            <div className="mt-8 rounded-lg border border-navy-100 bg-slate-50 p-5">
              <h3 className="text-xl font-black text-navy-950">Related services in {landing.location}</h3>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href={`/services/${landing.service.slug}`} className="rounded-full bg-white px-4 py-2 text-sm font-bold text-navy-900">
                  {landing.service.title}
                </Link>
                {relatedServicePages.map(([pageSlug, title]) => (
                  <Link key={pageSlug} href={`/${pageSlug}`} className="rounded-full bg-white px-4 py-2 text-sm font-bold text-navy-900">
                    {title}
                  </Link>
                ))}
              </div>
            </div>
          </article>
          <aside className="rounded-lg bg-navy-50 p-6">
            <h3 className="text-xl font-black text-navy-950">What societies receive</h3>
            <ul className="mt-5 grid gap-3">
              {landing.service.includes.map((item) => (
                <li key={item} className="rounded-md bg-white p-3 text-sm font-semibold text-navy-800">{item}</li>
              ))}
            </ul>
          </aside>
        </div>
      </section>
      <section className="section bg-navy-50">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-black text-navy-950">FAQs for {landing.location} societies</h2>
          <div className="mt-6 grid gap-4">
            {faqs.map((faq) => (
              <details key={faq.question} className="rounded-lg bg-white p-5">
                <summary className="cursor-pointer font-black">{faq.question}</summary>
                <p className="mt-3 leading-7 text-navy-700">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
