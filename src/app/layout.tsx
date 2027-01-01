import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { VoiceProvider } from "@/components/VoiceProvider";
import { PwaRegister } from "@/components/PwaRegister";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TemanNetra - Asisten Visual Suara",
  description:
    "Asisten visual berbasis suara dan kamera untuk membantu penyandang tunanetra dan low-vision memahami kondisi sekitar.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon-192.svg",
    apple: "/icon-192.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#1A1A1A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={plusJakarta.variable}>
      <body className="antialiased bg-[#F8F9FA] text-[#1A1A1A]">
        <PwaRegister />
        <VoiceProvider>
          <div className="mx-auto min-h-dvh w-full max-w-[460px] bg-[#FFFFFF] shadow-[0_0_0_1px_rgba(26,26,26,0.06)]">
            {children}
          </div>
        </VoiceProvider>
      </body>
    </html>
  );
}
