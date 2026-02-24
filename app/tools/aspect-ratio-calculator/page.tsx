import type { Metadata } from 'next';
export const metadata: Metadata = {
	title: 'Aspect Ratio Calculator',
	description: 'Compute, lock, and simplify display or viewport aspect ratios.',
	alternates: { canonical: '/tools/aspect-ratio-calculator' },
	openGraph: { title: 'Aspect Ratio Calculator — Indie Game Dev Tools', description: 'Compute, lock, and simplify display or viewport aspect ratios.', type: 'article', url: '/tools/aspect-ratio-calculator' },
	twitter: { card: 'summary', title: 'Aspect Ratio Calculator', description: 'Compute, lock, and simplify display or viewport aspect ratios.' },
};
import Client from './Client';
export default function Page(){ return <Client />; }
