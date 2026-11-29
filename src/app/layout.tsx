import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import { AppProviders } from "@/ui/AppProviders";
import { AppShell } from "@/ui/components/ui/AppShell";
import "./globals.css";

// Rounded, friendly family-facing typeface; self-hosted by next/font so the
// static export has no runtime font fetch. Falls back to the system rounded
// stack (see --font-sans in globals.css) if the variable is missing.
const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SwitchSteps",
  description: "A calm, family-friendly transition coach: from screen time to what's next.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf5ee" },
    { media: "(prefers-color-scheme: dark)", color: "#12181b" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={nunito.variable}>
      <body>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <AppProviders>
          <AppShell>{children}</AppShell>
        </AppProviders>
      </body>
    </html>
  );
}