import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { JetBrains_Mono } from "next/font/google";
import "./globals.css";

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AlignEd | Interactive Quantitative Study Studio",
  description:
    "Turn dense readings, syllabi, and papers into source-cited study guides, interactive 60fps quantitative labs, Lead-and-Reveal problem sets, FSRS-5 mastery decks, and an MCP workspace for your AI.",
  metadataBase: new URL("https://www.alnd.ai"),
  openGraph: {
    title: "AlignEd | Interactive Quantitative Study Studio",
    description:
      "Explore interactive microeconomics, game theory, and ML labs with zero login, or turn your own readings into grounded study systems.",
    url: "https://www.alnd.ai",
    siteName: "AlignEd",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
