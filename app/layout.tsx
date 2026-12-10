import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'The Detailing Monsters — Luxury Automotive Detailing Studio | Rajkot',
  description:
    'Premium automotive detailing, ceramic coating, and paint protection film studio in Rajkot, Gujarat, India.',
  openGraph: {
    title: 'The Detailing Monsters — Luxury Automotive Detailing Studio',
    description:
      'Premium automotive detailing, ceramic coating, and paint protection film studio in Rajkot, Gujarat, India.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'The Detailing Monsters — Luxury Automotive Detailing Studio',
    description:
      'Premium automotive detailing, ceramic coating, and paint protection film studio in Rajkot, Gujarat, India.',
  },
};

export const viewport: Viewport = {
  themeColor: '#080808',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${barlowCondensed.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable} bg-[#080808] text-[#F5F5F5] antialiased selection:bg-[#F5F5F5] selection:text-[#080808]`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#080808] font-sans text-[#F5F5F5] overflow-x-clip"
      >
        {children}
      </body>
    </html>
  );
}
