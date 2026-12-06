import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AlignEd: Turn Course Readings Into Live Math Labs & Spaced Recall",
  description:
    "Drop a textbook PDF or paste lecture notes. AlignEd builds cited study guides, 60fps interactive models you can drag, step-by-step worked problems, and FSRS-5 review decks synced to your AI.",
  metadataBase: new URL("https://www.alnd.ai"),
  openGraph: {
    title: "AlignEd: Turn Course Readings Into Live Math Labs & Spaced Recall",
    description:
      "Drag live economics, game theory, and ML optimization models with zero login, or turn your own readings into cited study systems.",
    url: "https://www.alnd.ai",
    siteName: "AlignEd",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "AlignEd: Turn Course Readings Into Live Math Labs & Spaced Recall",
    description:
      "Drag live economics, game theory, and ML optimization models with zero login, or turn your own readings into cited study systems.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
