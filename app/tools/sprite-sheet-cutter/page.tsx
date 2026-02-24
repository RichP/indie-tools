import type { Metadata } from 'next';
export const metadata: Metadata = {
	title: 'Sprite Sheet Cutter',
	description: 'Cut sprite sheets into individual frames quickly for your indie game.',
	alternates: { canonical: '/tools/sprite-sheet-cutter' },
	openGraph: { title: 'Sprite Sheet Cutter — Indie Game Dev Tools', description: 'Cut sprite sheets into individual frames quickly for your indie game.', type: 'article', url: '/tools/sprite-sheet-cutter' },
	twitter: { card: 'summary', title: 'Sprite Sheet Cutter', description: 'Cut sprite sheets into individual frames quickly for your indie game.' },
};

import Client from './Client';

export default function Page() { return <Client />; }
