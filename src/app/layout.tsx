import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { ServiceWorker } from "@/components/ServiceWorker";
import { THEME_BOOT } from "@/lib/theme";
import "./globals.css";

const manrope = Manrope({ subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: ["500", "600", "700", "800"], variable: "--font-manrope" });

export const metadata: Metadata = {
  title: "FocusAI",
  description: "Узнай, что мешает твоей концентрации, и улучшай её за минуту в день.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ECE6FF" },
    { media: "(prefers-color-scheme: dark)", color: "#1A1530" },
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
/** The AI proxy (ai-proxy/) is the only other origin the app may call; empty = no-AI mode. */
const AI_ORIGIN = (() => {
  try {
    return process.env.NEXT_PUBLIC_AI_PROXY_URL ? new URL(process.env.NEXT_PUBLIC_AI_PROXY_URL).origin : "";
  } catch {
    return "";
  }
})();

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${AI_ORIGIN ? ` ${AI_ORIGIN}` : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={manrope.variable} suppressHydrationWarning>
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
