import type { Metadata } from 'next';
export const metadata: Metadata = {
	title: 'XP Curve Visualiser',
	description: 'Design and experiment with player XP growth curves for progression.',
	alternates: { canonical: '/tools/xp-curve-visualiser' },
	openGraph: { title: 'XP Curve Visualiser — Indie Game Dev Tools', description: 'Design and experiment with player XP growth curves for progression.', type: 'article', url: '/tools/xp-curve-visualiser' },
	twitter: { card: 'summary', title: 'XP Curve Visualiser', description: 'Design and experiment with player XP growth curves for progression.' },
};
import Client from './Client';
export default function Page(){ return <Client />; }
