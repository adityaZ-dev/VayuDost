import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "VayuDost — Your friendly companion for cleaner air",
  description:
    "Friendly, family-centric air quality companion using Indian CPCB NAQI, personalized daily clean-air plans, interactive AQI explorer, indoor toolkit, and Vayu AI guidance.",
  icons: {
    icon: "/icon.svg",
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem('vayudost-theme')||'system';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[var(--vayu-bg)] text-[var(--vayu-text)] antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
