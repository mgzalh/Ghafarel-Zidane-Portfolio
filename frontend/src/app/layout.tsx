import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Ghafarel Zidane, Web Developer',
  description: 'Portofolio Ghafarel Zidane, Web Developer.',
  icons: {
    icon: '/assets/favicon.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
