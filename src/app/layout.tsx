import type { Metadata } from "next";
import { Barlow_Condensed, Geist, Geist_Mono } from "next/font/google";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TableRail } from "@/components/table-rail";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const barlow = Barlow_Condensed({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  title: "Hove Park Tavern Ladder",
  description: "8-ball challenge ladder at Hove Park Tavern",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-GB"
      className={`dark ${geistSans.variable} ${geistMono.variable} ${barlow.variable}`}
    >
      <body className="font-sans antialiased">
        <a
          href="#main"
          className="sr-only z-[60] rounded-md bg-brass px-4 py-2 font-semibold text-felt-dark focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <TableRail />
        <Providers>
          {/* Sticky footer by layout: the column fills the viewport (less the desktop rail inset)
              and main grows, so the footer sits at the bottom of short pages and after the
              content on long ones. The rail stays outside this column. */}
          <div className="flex min-h-dvh flex-col md:[body:has([data-table-rail])_&]:min-h-[calc(100dvh-2*var(--rail))]">
            <SiteHeader />
            <main id="main" tabIndex={-1} className="flex-1 outline-none">
              {children}
            </main>
            <SiteFooter />
          </div>
          <Toaster
            toastOptions={{
              classNames: {
                toast: "!bg-felt-dark !text-cream !border-brass/60",
                actionButton: "!bg-brass !text-felt-dark",
              },
            }}
          />
        </Providers>
      </body>
    </html>
  );
}
