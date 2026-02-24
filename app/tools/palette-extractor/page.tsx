import type { Metadata } from 'next';
export const metadata: Metadata = {
	title: 'Palette Extractor',
	description: 'Extract the most common colors from pixel art or reference images.',
	alternates: { canonical: '/tools/palette-extractor' },
	openGraph: {
		title: 'Palette Extractor — Indie Game Dev Tools',
		description: 'Extract the most common colors from pixel art or reference images.',
		type: 'article',
		url: '/tools/palette-extractor',
	},
	twitter: {
		card: 'summary',
		title: 'Palette Extractor',
		description: 'Extract the most common colors from pixel art or reference images.',
	},
};
import Client from './Client';
export default function Page(){ return <Client />; }
