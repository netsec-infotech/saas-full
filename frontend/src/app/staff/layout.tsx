import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { ToastProvider } from './_ui/ui';
import './staff.css';

export const metadata: Metadata = {
  title: 'Evegah Staff',
  description: 'Evegah employee operations app',
  manifest: '/staff-assets/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Evegah Staff', statusBarStyle: 'black-translucent' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#1E124A',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <div className="stf">
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Source+Code+Pro:wght@500;600;700&family=Wix+Madefor+Display:wght@600;700&display=swap" precedence="default" />
      <ToastProvider>{children}</ToastProvider>
    </div>
  );
}
