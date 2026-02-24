import type { Metadata } from 'next';
export const metadata: Metadata = {
	title: 'Loot Drop Probability Calculator',
	description: 'Balance loot tables with weighted drop rate calculations.',
	alternates: { canonical: '/tools/loot-drop-probability-calculator' },
	openGraph: { title: 'Loot Drop Probability Calculator — Indie Game Dev Tools', description: 'Balance loot tables with weighted drop rate calculations.', type: 'article', url: '/tools/loot-drop-probability-calculator' },
	twitter: { card: 'summary', title: 'Loot Drop Probability Calculator', description: 'Balance loot tables with weighted drop rate calculations.' },
};
import Client from './Client';
export default function Page(){ return <Client />; }
