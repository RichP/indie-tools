import type { Metadata } from 'next';
import Client from './Client';

export const metadata: Metadata = {
  title: 'App Icon & Splash Resizer',
  description: 'Generate app icons and splash images for multiple platforms, then export everything as a ZIP.',
  alternates: { canonical: '/tools/app-icon-resizer' },
};

export default function Page(){ return <Client/>; }
