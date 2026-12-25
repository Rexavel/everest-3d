import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });

export const metadata: Metadata = {
  title: "Everest 3D: Base Camp to the summit",
  description: "Follow the South Col route up Everest in 3D, one camp at a time.",
};

export const viewport: Viewport = { themeColor: "#13263a" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
