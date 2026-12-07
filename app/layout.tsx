import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ScanSure — Legal Metrology Label Screening",
  description:
    "OCR-based preliminary screening assistant for Indian pre-packaged food labels under Legal Metrology Rules 2011.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#F7F6FB] text-[#1E1B2E]">
        {children}
      </body>
    </html>
  );
}
