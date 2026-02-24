import type { Metadata } from 'next';
export const metadata: Metadata = {
	title: 'Pixel Art Resizer',
	description: 'Resize pixel art cleanly without blurring using nearest-neighbor scaling.',
	alternates: { canonical: '/tools/pixel-art-resizer' },
	openGraph: {
		title: 'Pixel Art Resizer — Indie Game Dev Tools',
		description: 'Resize pixel art cleanly without blurring using nearest-neighbor scaling.',
		type: 'article',
		url: '/tools/pixel-art-resizer',
	},
	twitter: { card: 'summary', title: 'Pixel Art Resizer', description: 'Resize pixel art cleanly without blurring using nearest-neighbor scaling.' },
};
import Client from './Client';
export default function Page(){ return <Client />; }
