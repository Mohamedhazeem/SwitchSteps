import type { Metadata } from "next";
import { AppProviders } from "@/ui/AppProviders";
import "./globals.css";

export const metadata: Metadata = {
  title: "SwitchSteps",
  description: "A calm, family-friendly transition coach: from screen time to what's next.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <AppProviders>
          <div id="main-content">{children}</div>
        </AppProviders>
      </body>
    </html>
  );
}
