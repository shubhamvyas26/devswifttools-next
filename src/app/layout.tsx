import type { Metadata } from "next";
import { Inter, Audiowide } from "next/font/google";
import "./globals.css";
import "./site.css";
import { Providers } from "./providers";
import { Navbar } from "@/components/common/Navbar";
import { getArticleIndex } from "@/lib/blog-utils";
import { StructuredData } from "@/components/seo/StructuredData";
import { ToastContainer } from "@/components/common/ToastContainer";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next"
// Load fonts with Next.js optimization (better performance than link tags)
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const audiowide = Audiowide({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-audiowide",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://devswifttools.com"),
  title: {
    default:
      "DevSwiftTools - Free Online Developer Tools | JSON Formatter, XML, YAML, Converters & Generators",
    template: "%s | DevSwiftTools",
  },
  description:
    "Free online developer tools including JSON formatter, XML formatter, YAML formatter, Base64 encoder/decoder, diff checker, mock data generator, JSON to SQL converter, UUID generator, and password generator. 100% client-side processing. Privacy-first, lightning-fast, and SEO-optimized.",
  applicationName: "DevSwiftTools",
  referrer: "origin-when-cross-origin",
  category: "Developer Tools",
  icons: {
    icon: [
      { url: "/images/dst-mark.svg", type: "image/svg+xml" },
      { url: "/images/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/images/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/images/favicon.ico", sizes: "any" },
    ],
    apple: "/images/apple-touch-icon.png",
  },
  keywords: [
    // Primary keywords
    "developer tools",
    "online developer tools",
    "free developer tools",
    // Formatters
    "json formatter",
    "json beautifier",
    "json validator",
    "xml formatter",
    "xml beautifier",
    "yaml formatter",
    "yaml validator",
    "sql formatter",
    "html formatter",
    "json5 formatter",
    // Converters
    "json to sql",
    "json to csv",
    "json to xml",
    "xml to json",
    "yaml to json",
    "json to yaml",
    "base64 encoder",
    "base64 decoder",
    "base64 to image",
    "markdown to html",
    // Generators
    "uuid generator",
    "guid generator",
    "password generator",
    "mock data generator",
    "fake data generator",
    "test data generator",
    "hash generator",
    "sha256 generator",
    "random data generator",
    // Other tools
    "diff checker",
    "text diff",
    "json diff",
    "code diff",
    "schema generator",
    "unit converter",
    // Modifiers
    "online formatter",
    "web based tools",
    "browser tools",
    "privacy first",
    "client side processing",
    "no server upload",
    "seo optimized",
  ],
  authors: [{ name: "DevSwiftTools" }],
  creator: "DevSwiftTools",
  publisher: "DevSwiftTools",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://devswifttools.com",
    title:
      "DevSwiftTools - Free Online Developer Tools | JSON Formatter, XML, YAML, Converters & Generators",
    description:
      "Free online developer tools including JSON formatter, XML formatter, YAML formatter, Base64 encoder/decoder, diff checker, mock data generator, and more. 100% client-side processing. Privacy-first and lightning-fast.",
    siteName: "DevSwiftTools",
    images: [
      {
        url: "https://devswifttools.com/og-image.png",
        width: 1200,
        height: 630,
        alt: "DevSwiftTools - Free Developer Tools",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "DevSwiftTools - Free Online Developer Tools",
    description:
      "Free online developer tools including JSON formatter, XML formatter, YAML formatter, Base64 encoder/decoder, diff checker, mock data generator, and more. Privacy-first, client-side processing.",
    creator: "@devswifttools",
    site: "@devswifttools",
    images: ["https://devswifttools.com/twitter-image.png"],
  },
  alternates: {
    canonical: "https://devswifttools.com",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "rWKR1fNXGIpBZPHzOMdAdCMWIXBk9gCL5WW_IX2J19c",
    // yandex: 'your-yandex-verification-code',
    // bing: 'your-bing-verification-code',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="scroll-smooth">
      <head>
        {/* Structured Data for SEO - Organization */}
        <StructuredData type="organization" />

        {/* Structured Data for SEO - Website with Sitelinks */}
        <StructuredData type="website" />

        {/* Structured Data for SEO - Software Application */}
        <StructuredData type="softwareApplication" />

        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                // Apply theme
                const theme = localStorage.getItem('devswifttools-theme') || 'system';
                const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                const resolvedTheme = theme === 'system' ? systemTheme : theme;
                if (resolvedTheme === 'dark') {
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                }

                // Apply font size immediately
                const storage = localStorage.getItem('devswifttools-storage');
                let fontSize = 'small'; // default
                if (storage) {
                  try {
                    const parsed = JSON.parse(storage);
                    fontSize = parsed?.state?.settings?.fontSize || 'small';
                  } catch (e) {}
                }
                // Remove all font size classes first
                document.documentElement.classList.remove('font-size-small', 'font-size-medium', 'font-size-large');
                // Add the current font size class
                document.documentElement.classList.add('font-size-' + fontSize);
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body
        className={`${inter.variable} ${audiowide.variable} antialiased selection:bg-indigo-500/40 bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 transition-all duration-500`}
      >
        <Providers>
          <Navbar articles={getArticleIndex()} />
          <main>{children}</main>
          <Analytics />
          <SpeedInsights />
          <ToastContainer />
        </Providers>
      </body>
    </html>
  );
}
