import type { Metadata } from "next";
import { Suspense } from "react";
import localFont from "next/font/local";
import "./globals.css";
import Providers from "./providers";
import LayoutShell from "@/components/LayoutShell";
import OptionalTracking from "@/components/analytics/OptionalTracking";
import {
  OFFICIAL_SOCIALS,
  serializeJsonLd,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "@/lib/site";
import { THEME_BOOTSTRAP } from "@/lib/theme";
import { ADMIN_BOOTSTRAP } from '@/lib/admin-path';
import Script from "next/script";

const quicksand = localFont({
  src: "./fonts/quicksand-latin.woff2",
  variable: "--font-quicksand",
  display: "swap",
  weight: "400 700",
});

const nunito = localFont({
  src: "./fonts/nunito-latin.woff2",
  variable: "--font-nunito",
  display: "swap",
  weight: "400 900",
});

export const metadata: Metadata = {
  title: {
    default: "AmPawn: Rescue Pet Adoption & Care Community",
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "pet adoption India",
    "adopt a dog India",
    "adopt a cat India",
    "adopt pet near me",
    "rescue dogs for adoption",
    "rescue cats for adoption",
    "indie dog adoption",
    "Indian pariah dog adoption",
    "stray dog adoption India",
    "free pet adoption India",
    "ampawn",
    "puppy adoption near me",
    "adopt dog Mumbai",
    "adopt dog Delhi",
    "adopt cat Kolkata",
    "adopt dog Bangalore",
    "adopt cat Pune",
    "adopt dog Hyderabad",
    "adopt cat Chennai",
    "animal shelter near me India",
    "pet adoption Kolkata",
    "pet adoption Mumbai",
  ],
  metadataBase: new URL(SITE_URL),
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: "AmPawn: Adopt Dogs & Cats in India — Free Pet Adoption",
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/og-image.webp",
        width: 1200,
        height: 630,
        alt: "AmPawn - Rescue Pet Adoption & Care Community",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AmPawn: Adopt Dogs & Cats in India — Free Pet Adoption",
    description: SITE_DESCRIPTION,
    images: ["/og-image.webp"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
};

// Schema.org Organization structured data
const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/android-chrome-512x512.png`,
  description: SITE_DESCRIPTION,
  sameAs: OFFICIAL_SOCIALS.map((social) => social.url),
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer support",
    url: `${SITE_URL}/contact`,
    availableLanguage: ["English", "Hindi", "Bengali"],
  },
};

// The community is a website, not a physical shelter or local business.
const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: SITE_URL,
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${SITE_URL}/browse?search={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en-IN"
      className={`${quicksand.variable} ${nunito.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link
          rel="alternate"
          type="application/rss+xml"
          title="AmPawn Community"
          href="/feed.xml"
        />
        {process.env.NEXT_PUBLIC_SUPABASE_URL && (
          <link
            rel="preconnect"
            href={process.env.NEXT_PUBLIC_SUPABASE_URL}
            crossOrigin="anonymous"
          />
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(organizationSchema),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteSchema) }}
        />
      </head>
      <body suppressHydrationWarning>
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP + ADMIN_BOOTSTRAP }}
        />
        <Providers>
          <Suspense fallback={null}>
            <OptionalTracking />
          </Suspense>
          <LayoutShell>{children}</LayoutShell>
        </Providers>
      </body>
    </html>
  );
}
