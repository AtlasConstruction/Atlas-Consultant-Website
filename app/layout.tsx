import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { FloatingActions } from "@/components/floating-actions";
import { OrganizationSchema } from "@/components/schema";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans"
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.atlasconsultant.in"),
  title: {
    default: "Structural Auditor, Building Repair & PMC Consultant Mumbai | Atlas Consultant",
    template: "%s | Atlas Consultant"
  },
  description:
    "Atlas Consultant is a specialist structural audit, building repair, waterproofing, redevelopment and PMC consultancy for housing societies across Mumbai Metropolitan Region.",
  applicationName: "Atlas Consultant",
  authors: [{ name: "Atlas Consultant" }],
  creator: "Atlas Consultant",
  publisher: "Atlas Consultant",
  category: "Structural Engineering Consultancy",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1
    }
  },
  openGraph: {
    title: "Structural Auditor, Building Repair & PMC Consultant Mumbai | Atlas Consultant",
    description:
      "Independent structural audit, building repair and project management consultancy for housing societies across Mumbai and MMR.",
    url: "https://www.atlasconsultant.in",
    siteName: "Atlas Consultant",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: "/atlas-logo-full.png",
        width: 2048,
        height: 721,
        alt: "Atlas Consultant"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "Atlas Consultant",
    description: "Structural audit and society building repair consultants across MMR.",
    images: ["/atlas-logo-full.png"]
  },
  formatDetection: {
    telephone: true,
    email: true,
    address: false
  },
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/atlas-logo.png"
  },
  alternates: {
    canonical: "/"
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN">
      <body className={`${geist.variable} font-sans antialiased`}>
        <OrganizationSchema />
        <Header />
        {children}
        <Footer />
        <FloatingActions />
      </body>
    </html>
  );
}
