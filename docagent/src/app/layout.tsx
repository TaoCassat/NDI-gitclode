import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocAgent · Atelier Éditorial du Musée des réussites de l'Humanité",
  description:
    "Système multi-agents d'analyse, de vérification, d'amélioration et de structuration de documents pour le Musée des réussites de l'Humanité (Nuit de l'Info 2026).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
