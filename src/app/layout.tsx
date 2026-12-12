import type { Metadata } from "next";
import { Inter, Inter_Tight } from "next/font/google";
import { ToastProvider } from "@/components/providers/toast-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { PostHogProvider } from "@/components/providers/posthog-provider";
import { absoluteUrl, siteUrl } from "@/lib/seo";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  preload: false
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  display: "swap",
  preload: false
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Martin Mukoya | Business Systems Developer",
  description:
    "A practical business-systems developer helping businesses increase bookings, automate work, and turn visitors into clients.",
  openGraph: {
    siteName: "Martin Mukoya",
    description:
      "Portfolio and lead-generation platform for practical websites, booking systems, ecommerce, and AI automations.",
    url: "/",
    images: [
      {
        url: "/assets/hero-images/webp/hero-image.webp",
        width: 1200,
        height: 630,
        alt: "Martin Mukoya"
      }
    ],
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    title: "Martin Mukoya | Business Systems Developer",
    description: "Practical websites, booking systems, ecommerce, and AI automations for growing businesses.",
    images: ["/assets/hero-images/webp/hero-image.webp"]
  },
  alternates: {
    canonical: "/"
  },
  robots: {
    index: process.env.HOSTINGER_FINANCE_STAGING !== "true",
    follow: process.env.HOSTINGER_FINANCE_STAGING !== "true"
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const stagingDiagnostic = process.env.PREVIEW_DATABASE_ISOLATED === "true";
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${siteUrl}/#person`,
        name: "Martin Mukoya",
        url: siteUrl,
        email: "info@martinmukoya.com",
        telephone: "+264 81 8563 005",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Windhoek",
          addressCountry: "NA"
        },
        jobTitle: "Business Systems Developer",
        image: absoluteUrl("/assets/hero-images/webp/hero-image.webp"),
        sameAs: ["https://github.com/", "https://linkedin.com/", "https://facebook.com/"]
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: "Martin Mukoya",
        url: siteUrl,
        publisher: { "@id": `${siteUrl}/#person` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${siteUrl}/blog?search={search_term_string}`,
          "query-input": "required name=search_term_string"
        }
      }
    ]
  };

  return (
    <html lang="en" className={`${inter.variable} ${interTight.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        {stagingDiagnostic ? (
          <script
            dangerouslySetInnerHTML={{
              __html: `(()=>{const d=document.documentElement;d.dataset.runtimeDiagnostic="armed";const show=(kind)=>{if(d.dataset.runtimeDiagnostic!="armed")return;d.dataset.runtimeDiagnostic=kind;const n=document.createElement("div");n.textContent="Staging compatibility diagnostic: "+kind+". Capture Safari Web Inspector output.";n.style.cssText="position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483647;padding:12px 14px;border:1px solid #f59e0b;border-radius:8px;background:#1a1033;color:#fff;font:600 13px/1.4 system-ui,sans-serif";document.body.appendChild(n)};addEventListener("error",(e)=>{const t=e.target;if(t&&t!==window&&t.tagName)show("resource-error:"+t.tagName.toLowerCase());else show("script-error")},true);addEventListener("unhandledrejection",()=>show("runtime-rejection"),true);addEventListener("load",()=>setTimeout(()=>{if(d.dataset.runtimeHydrated!=="true")show("hydration-timeout")},5000),{once:true})})()`,
            }}
          />
        ) : null}
        <ThemeProvider>
          <QueryProvider>
            <PostHogProvider>
              {children}
            </PostHogProvider>
            <ToastProvider />
          </QueryProvider>
        </ThemeProvider>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      </body>
    </html>
  );
}
