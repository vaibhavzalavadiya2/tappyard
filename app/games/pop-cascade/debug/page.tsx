import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import PopCascadeDebug from '@/components/pop-cascade/PopCascadeDebug';

export const metadata: Metadata = {
  title: 'Pop Cascade Debug',
  robots: { index: false, follow: false },
};

export default function PopCascadeDebugPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }
  return <PopCascadeDebug />;
}
