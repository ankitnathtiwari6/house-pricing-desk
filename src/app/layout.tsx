import type { Metadata, Viewport } from "next";
import { Archivo, Inter, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], weight: ["700", "800"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
// Local names are written in Hindi script, e.g. Coarse sand (मौरंग).
const hindi = Noto_Sans_Devanagari({ variable: "--font-hindi", subsets: ["devanagari"], weight: ["400", "600", "700"] });

export const metadata: Metadata = {
  title: "House Pricing Desk",
  description: "Price house construction roof to roof, and share rate cards.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${archivo.variable} ${inter.variable} ${hindi.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
