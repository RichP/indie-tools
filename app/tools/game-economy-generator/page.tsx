import Client from './Client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Game Economy Generator',
  description: 'Design, simulate, and balance game economies with configurable sources, sinks, and converters.'
};

export default function Page(){
  return <Client/>;
}
