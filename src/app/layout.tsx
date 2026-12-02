import type { Metadata, Viewport } from "next";
import { Onest, Unbounded } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { ServiceWorker } from "@/components/ServiceWorker";
import { THEME_BOOT } from "@/lib/theme";
import "./globals.css";

const onest = Onest({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-onest" });
const unbounded = Unbounded({ subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: ["500", "700", "800", "900"], variable: "--font-unbounded" });

export const metadata: Metadata = {
  title: "FocusAI",
  description: "Узнай, что мешает твоей концентрации, и улучшай её за минуту в день.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F3F6FB" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1626" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * Content Security Policy for the static build: only our own code, styles, images and
 * connections. 'unsafe-inline' is needed for Next's inline bootstrap scripts in a static
 * export (no per-request nonce). Dev mode is left without CSP (it needs eval for HMR).
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${onest.variable} ${unbounded.variable}`} suppressHydrationWarning>
      <head>
        {process.env.NODE_ENV === "production" && <meta httpEquiv="Content-Security-Policy" content={CSP} />}
        {/* Invite links carry a start time: never send page URLs to other sites. */}
        <meta name="referrer" content="no-referrer" />
        {/* Apply the saved light/dark choice before paint. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        {/* GitHub Pages can't send frame-ancestors, so refuse to run inside other sites' frames
            (clickjacking). Telegram web is allowed for the future Mini App. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "if(window.top!==window.self&&!/^https:\\/\\/([a-z0-9-]+\\.)?telegram\\.org\\//.test(document.referrer)){document.documentElement.style.display='none';try{window.top.location.replace(window.location.href)}catch(e){}}",
          }}
        />
      </head>
      <body>
        <AppShell>{children}</AppShell>
        <ServiceWorker />
      </body>
    </html>
  );
}
