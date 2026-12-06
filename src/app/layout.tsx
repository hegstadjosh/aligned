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
  title: "AlignEd: Turn Anything You're Reading Into Active Study Tools",
  description:
    "Drop a PDF, paste lecture notes, or link an article. Get cited study guides, visual concept maps, two-host audio seminars, Teach-It-Back coaching, practice exams, and flashcards in one workspace.",
  metadataBase: new URL("https://www.alnd.ai"),
  openGraph: {
    title: "AlignEd: Turn Anything You're Reading Into Active Study Tools",
    description:
      "Upload PDFs, notes, or readings from any subject. Build cited study guides, concept maps, audio seminars, Teach-It-Back coaching, and flashcards.",
    url: "https://www.alnd.ai",
    siteName: "AlignEd",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "AlignEd: Turn Anything You're Reading Into Active Study Tools",
    description:
      "Upload PDFs, notes, or readings from any subject. Build cited study guides, concept maps, audio seminars, Teach-It-Back coaching, and flashcards.",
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
