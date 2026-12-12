import type { Metadata } from "next";
import "./globals.css";

// Fonts are system stacks (no network fetch): the editorial look comes from
// typography, not webfonts.
export const metadata: Metadata = {
  title: "GridProof — electricity-complaint workbench",
  description: "GridProof turns an electricity problem into a case file: an intake, an evidence ledger and a formal complaint draft. Sample data only.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="gp-body">{children}</body>
    </html>
  );
}
