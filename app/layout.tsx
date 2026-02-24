import '../styles/globals.css';
import React from 'react';
import Layout from '@/components/Layout';
import type { Metadata } from 'next';
import { retroDisplay, mono } from '@/components/fonts';

export const metadata: Metadata = {
  title: 'Indie Game Dev Tools Hub',
  description: 'Level Up Your Game Dev Journey — Free Tools for Indie Creators',
  metadataBase: typeof process !== 'undefined' && process.env.NEXT_PUBLIC_SITE_URL
    ? new URL(process.env.NEXT_PUBLIC_SITE_URL)
    : undefined,
  openGraph: {
    title: 'Indie Game Dev Tools Hub',
    description: 'Level Up Your Game Dev Journey — Free Tools for Indie Creators',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${retroDisplay.variable} ${mono.variable}`}>
      <body>
        <Layout>{children}</Layout>
      </body>
    </html>
  );
}
