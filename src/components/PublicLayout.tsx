'use client';

import { usePathname } from 'next/navigation';
import SeventhSection from './SeventhSection';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isStandalone = pathname?.startsWith('/admin') || pathname?.startsWith('/mission-register');

  // Admin and standalone pages (like /mission-register) handle their own full-screen layout
  // Just pass children through — no content-wrapper, no seventh-section
  if (isStandalone) {
    return <>{children}</>;
  }

  // Public pages: wrap in content-wrapper (6/7 width, float left)
  // and render SeventhSection as a sibling (position: fixed, 1/7 width, right edge)
  return (
    <>
      <div className="content-wrapper">
        {children}
      </div>
      <SeventhSection />
    </>
  );
}
