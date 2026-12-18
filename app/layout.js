import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata = {
  metadataBase: new URL("https://www.damiendagory.fr"),
  title: "Dagory Damien | Création de sites vitrines, e-commerce & SEO",
  description: "Développeur web freelance expert en création de sites vitrines, e-commerce et plateformes SaaS. Optimisation SEO et performance web pour les entreprises et indépendants. Disponible en Val-d’Oise (Franconville, Sannois, Argenteuil) et en Vendée (Les Herbiers, Cholet, Les Epesses, Chemillé, Angers).",
  keywords: "Création site vitrine, création site e-commerce, développement SaaS, optimisation SEO, refonte site web, développeur web Val-d’Oise, développeur web Vendée, Franconville, Sannois, Argenteuil, Les Herbiers, Cholet, Next.js, WordPress, PHP",
  authors: [{ name: "Dagory Damien" }],
  robots: { index: true, follow: true },
  icons: { icon: [{ url: "/favicon.ico", sizes: "any" }] },
  other: {
    "geo.region": ["FR-IDF", "FR-85"],
    "geo.placename": "Île-de-France, Vendée",
  },
  openGraph: {
    title: "Dagory Damien | Création de sites vitrines, e-commerce & SEO",
    description: "Développeur web expert en sites vitrines, e-commerce et solutions SaaS. Optimisation SEO et performance web pour les entreprises et indépendants en Val-d’Oise (Franconville, Sannois, Argenteuil) et en Vendée (Les Herbiers, Cholet, Les Epesses, Chemillé, Angers).",
    url: "https://www.damiendagory.fr",
    siteName: "Dagory Damien Portfolio",
    images: [
      {
        url: "/images/preview.png",
        width: 1200,
        height: 630,
        alt: "Portfolio de Dagory Damien",
      },
    ],
    locale: "fr_FR",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body className={inter.className}>{children}</body>
    </html>
  )
}
