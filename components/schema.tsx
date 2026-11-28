import { company } from "@/lib/site-data";
import { absoluteUrl } from "@/lib/utils";

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

export function OrganizationSchema() {
  const organizationId = absoluteUrl("/#organization");

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": ["Organization", "LocalBusiness", "ProfessionalService"],
          "@id": organizationId,
          name: company.name,
          slogan: company.tagline,
          url: absoluteUrl(),
          logo: absoluteUrl("/atlas-logo.png"),
          image: absoluteUrl("/atlas-logo-full.png"),
          telephone: company.phone,
          email: company.email,
          priceRange: "$$",
          address: {
            "@type": "PostalAddress",
            addressRegion: "Maharashtra",
            addressCountry: "IN"
          },
          areaServed: [
            "Mumbai",
            "Thane",
            "Navi Mumbai",
            "Mira Bhayandar",
            "Vasai Virar",
            "Kalyan",
            "Dombivli",
            "Panvel",
            "Mumbai Metropolitan Region"
          ],
          contactPoint: {
            "@type": "ContactPoint",
            telephone: company.phone,
            email: company.email,
            contactType: "customer service",
            areaServed: "IN",
            availableLanguage: ["English", "Hindi", "Marathi"]
          },
          knowsAbout: [
            "Structural Audit",
            "Structural Stability Certificate",
            "Building Repair",
            "Building Rehabilitation",
            "Waterproofing",
            "Leak Detection",
            "Project Management Consultancy",
            "Redevelopment Consultancy",
            "NDT Testing",
            "Structural Engineering"
          ],
          makesOffer: [
            "Structural Audit Consultancy",
            "Building Repair Consultancy",
            "Waterproofing Consultancy",
            "Project Management Consultancy",
            "Redevelopment Technical Advisory"
          ].map((name) => ({
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name
            }
          }))
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          "@id": absoluteUrl("/#website"),
          name: "Atlas Consultant",
          url: absoluteUrl(),
          publisher: { "@id": organizationId },
          inLanguage: "en-IN"
        }}
      />
    </>
  );
}

export function FaqSchema({ faqs }: { faqs: { question: string; answer: string }[] }) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer
          }
        }))
      }}
    />
  );
}

export function BreadcrumbSchema({ items }: { items: { name: string; url: string }[] }) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.name,
          item: absoluteUrl(item.url)
        }))
      }}
    />
  );
}
