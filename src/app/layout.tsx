import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/ui/Providers';
import { Cursor } from '@/components/ui/Cursor';
import { Header } from '@/components/ui/Header';
import { BottomNav } from '@/components/ui/BottomNav';
import { Footer } from '@/components/ui/Footer';
import { SITE_URL } from '@/lib/format';
import { defaultBranches } from '@/data/delivery';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Sushi Banito — Sushi çatdırılması Bakı | Sushi sifarişi',
    template: '%s | Sushi Banito Bakı',
  },
  description:
    'Sushi Banito — 2019-dan bəri Bakıda sushi çatdırılması. Philadelphia, California, isti rollar və sushi setləri. Öz sushi qutunu 3D-də qur və bir neçə kliklə sifariş et.',
  keywords: ['Sushi Baku', 'Sushi Bakı', 'Sushi çatdırılması', 'Sushi sifarişi', 'Sushi Banito', 'sushi set Bakı', 'Həzi Aslanov sushi', 'Yasamal sushi'],
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'az_AZ',
    url: SITE_URL,
    siteName: 'Sushi Banito',
    title: 'Sushi Banito — Your Sushi. Your Moment.',
    description: 'Bakıda premium sushi çatdırılması. Öz sushi qutunu 3D-də qur və sifariş et.',
  },
  twitter: { card: 'summary_large_image', title: 'Sushi Banito Bakı', description: 'Premium sushi çatdırılması — Bakı.' },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#900000',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Restaurant',
  name: 'Sushi Banito',
  servesCuisine: ['Japanese', 'Sushi'],
  url: SITE_URL,
  telephone: '+994519759038',
  priceRange: '₼₼',
  areaServed: 'Baku, Azerbaijan',
  acceptsReservations: false,
  hasMenu: `${SITE_URL}/menu`,
  foundingDate: '2019',
  logo: `${SITE_URL}/brand/logo-square.jpg`,
  department: defaultBranches.map((b) => ({
    '@type': 'Restaurant',
    name: b.name,
    telephone: b.phone,
    address: { '@type': 'PostalAddress', streetAddress: b.address, addressLocality: 'Bakı', addressCountry: 'AZ' },
  })),
  potentialAction: { '@type': 'OrderAction', target: `${SITE_URL}/menu`, deliveryMethod: 'http://purl.org/goodrelations/v1#DeliveryModeOwnFleet' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="az">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Montserrat:ital,wght@0,500;0,600;0,700;0,800;0,900;1,700;1,800&family=Noto+Serif+JP:wght@400;600&display=swap"
        />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </head>
      <body className="font-sans">
        <Providers>
          <Header />
          <main className="min-h-screen pb-24 md:pb-0">{children}</main>
          <Footer />
          <BottomNav />
          <Cursor />
        </Providers>
      </body>
    </html>
  );
}
