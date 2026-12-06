import type { Metadata } from "next";
import "./globals.css";
import "./workspace-theme.css";

export const metadata: Metadata = {
  title: "Master Tracker",
  description: "MOT register and physical file movements",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
