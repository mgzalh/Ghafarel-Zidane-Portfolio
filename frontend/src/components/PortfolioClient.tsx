'use client';

import { useEffect } from 'react';
import type { KaryaRecord, SiteSettings } from '@/lib/types';

export function PortfolioClient({
  karya,
  settings,
}: {
  karya: KaryaRecord[];
  settings: SiteSettings;
}) {
  useEffect(() => {
    let cancelled = false;
    const load = () => {
      import('@/lib/portfolio/boot').then(({ bootPortfolio }) => {
        if (!cancelled) bootPortfolio(karya, settings);
      });
    };
    const t = setTimeout(load, 40);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [karya, settings]);

  return null;
}
