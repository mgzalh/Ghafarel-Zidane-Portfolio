import type { KaryaRecord, SiteSettings } from '@/lib/types';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  email: 'halo@example.com',
  instagramUrl: 'https://instagram.com/',
  whatsappNumber: '089620331039',
};

export function toWhatsappDigits(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '6289620331039';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export const PORTFOLIO_CONFIG = {
  nama: 'Ghafarel Zidane',
  portrait: '/assets/img/potret.webp',
  wajah: '/assets/img/wajah.webp',
  email: DEFAULT_SITE_SETTINGS.email,
  instagramUrl: DEFAULT_SITE_SETTINGS.instagramUrl,
  whatsappNumber: DEFAULT_SITE_SETTINGS.whatsappNumber,
  layanan: [
    ['Analisis Sistem', 'Memetakan kebutuhan dan alur kerja sebelum satu baris kode ditulis.'],
    ['Pemodelan UML', 'Menggambarkan struktur dan perilaku sistem agar mudah disepakati.'],
    ['Pengembangan Web', 'Membangun situs dan aplikasi web yang cepat, responsif, serta mudah dirawat.'],
    ['Desain UI/UX', 'Merancang antarmuka yang jelas, terstruktur, dan nyaman digunakan pengguna.'],
  ] as const,
};

export function mapRekamJejak(karyaList: KaryaRecord[]) {
  return karyaList
    .filter((k) => k.catat)
    .map((k) => ({
      proyek: k.nama,
      tahun: k.periode || k.tahun || '—',
      peran: k.peranLama || k.peran,
      kontribusi: k.kontribusi || k.deskripsi,
      hasil: k.hasil,
      keterangan: k.keterangan,
      url: k.url,
    }));
}

export interface JWord {
  text: string;
  accent: boolean;
  delay: number;
}

export function splitJLines(spec: string): JWord[][] {
  let n = 0;
  return spec.split('/').map((line) =>
    line.split(' ').map((w) => {
      const accent = w.startsWith('*');
      return {
        text: accent ? w.slice(1) : w,
        accent,
        delay: n++,
      };
    })
  );
}
