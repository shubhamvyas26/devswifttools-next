import type { Metadata } from "next";
import { Audiowide } from "next/font/google";
import "./globals.css";
import "./site.css";
import { Providers } from "./providers";
import { Navbar } from "@/components/common/Navbar";
import { siteIndex } from "@/lib/learn/load";
import { ToastContainer } from "@/components/common/ToastContainer";
import { ToolShell } from "@/components/tools/ToolSidebar";
import { SettingsDialog } from "@/components/settings/SettingsDialog";
import { ScrollJump } from "@/components/common/ScrollJump";
// Load fonts with Next.js optimization (better performance than link tags)
const audiowide = Audiowide({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-audiowide",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.devswifttools.com"),
  // a file in public/ is a free static asset; app/manifest.ts was a billed Worker request on every page load
  manifest: "/manifest.webmanifest",
  title: {
    default:
      "DevSwiftTools - Free Online Developer Tools | JSON Formatter, XML, YAML, Converters & Generators",
    template: "%s | DevSwiftTools",
  },
  description:
    "Free online developer tools including JSON formatter, XML formatter, YAML formatter, Base64 encoder/decoder, diff checker, mock data generator, JSON to SQL converter, UUID generator, and password generator. 100% client-side processing. Privacy-first and fast.",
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
    url: "https://www.devswifttools.com",
    title:
      "DevSwiftTools - Free Online Developer Tools | JSON Formatter, XML, YAML, Converters & Generators",
    description:
      "Free online developer tools including JSON formatter, XML formatter, YAML formatter, Base64 encoder/decoder, diff checker, mock data generator, and more. 100% client-side processing. Privacy-first and lightning-fast.",
    siteName: "DevSwiftTools",
    images: [
      {
        url: "https://www.devswifttools.com/og-image.png",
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
    images: ["https://www.devswifttools.com/twitter-image.png"],
  },
  // No canonical here: a layout's canonical is inherited by every page that sets none (it sent 337 learn pages to "/").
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
    other: { "msvalidate.01": "112FCD0140BFAD8A2EA18323B096FDE3" }, // Bing Webmaster Tools; keep after verifying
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

        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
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
        className={`${audiowide.variable} antialiased`}
      >
        <Providers>
          <Navbar articles={siteIndex()} />
          <ToolShell><main>{children}</main></ToolShell>
          <SettingsDialog />
          <ToastContainer />
          <ScrollJump />
        </Providers>
      </body>
    </html>
  );
}
