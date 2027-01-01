import type { Metadata } from 'next';
import '@/styles/portfolio/fonts.css';
import '@/styles/admin.css';

export const metadata: Metadata = {
  title: 'Admin Karya · Ghafarel Zidane',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
