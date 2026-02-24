import { Metadata } from 'next';
import Client from './Client';

export const metadata: Metadata = {
  title: 'Leaderboard | Indie Game Dev Tools Hub',
  description: 'Local mock leaderboard showcasing your XP progress among sample indie devs.'
};

export default function Page(){
  return <Client />;
}
