import type { Metadata } from 'next';
export const metadata: Metadata = {
	title: '8-Bit Sound Generator',
	description: 'Generate quick chiptune-style sound effects for retro games.',
	alternates: { canonical: '/tools/8-bit-sound-generator' },
	openGraph: {
		title: '8-Bit Sound Generator — Indie Game Dev Tools',
		description: 'Generate quick chiptune-style sound effects for retro games.',
		type: 'article',
		url: '/tools/8-bit-sound-generator',
	},
	twitter: { card: 'summary', title: '8-Bit Sound Generator', description: 'Generate quick chiptune-style sound effects for retro games.' },
};
import Client from './Client';
export default function Page(){ return <Client />; }
