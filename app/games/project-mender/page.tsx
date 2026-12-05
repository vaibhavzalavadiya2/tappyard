import type { Metadata } from 'next';
import Playground from '@/components/games/Mender/Playground';

export const metadata: Metadata = {
  title: 'Project Mender: The Last Thread',
  description: 'Practice Milo’s golden-thread crossing in a playable 3D physics playground.',
  alternates: { canonical: '/games/project-mender' },
  robots: { index: false, follow: false },
};

export default function MenderPage() {
  return <Playground />;
}
