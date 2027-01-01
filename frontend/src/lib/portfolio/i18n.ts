import type { KaryaRecord } from '@/lib/types';
import { PORTFOLIO_CONFIG } from './config';

export type PortfolioLang = 'id' | 'en';

export const LANG_STORAGE_KEY = 'gz_lang';

const EXACT_PROJECT_EN: Record<string, string> = {
  'Partisipasi warga': 'Civic participation',
  Komunitas: 'Community',
  Website: 'Website',
  Rilis: 'Released',
  'Versi pertama': 'First release',
  'Web Developer': 'Web Developer',
  'Desainer UI/UX': 'UI/UX Designer',
  'Di Sandira, warga bisa mengusulkan ide untuk desa, memberi suara, lalu mengikuti perkembangan usulan mereka.':
    'On Sandira, residents can propose ideas for their village, cast votes, and track how each proposal progresses.',
  'Membangun situs untuk usulan dan pemungutan suara warga.':
    'Built a web platform for citizen proposals and community voting.',
  'Saya membuat situs Saung Ngariung. Buka situsnya untuk melihat tampilan dan mencoba navigasinya secara langsung.':
    'I built the Saung Ngariung website. Visit the site to explore its layout and try its navigation live.',
  'Merancang dan membangun website Saung Ngariung.':
    'Designed and built the Saung Ngariung website.',
  'Situs Masjid An-Nur Tanjung Anom ini saya buat agar jamaah bisa mengakses informasi masjid dari mana saja.':
    'I built the Masjid An-Nur Tanjung Anom website so congregation members can access mosque information from anywhere.',
  'Membangun website Masjid An-Nur Tanjung Anom.':
    'Built the Masjid An-Nur Tanjung Anom website.',
};

const dynamicProjectEn = new Map<string, string>();
const inFlightTranslations = new Set<string>();
let activeBatchPromise: Promise<boolean> | null = null;

export function translateProjectText(value: string, lang: PortfolioLang): string {
  if (lang === 'id' || !value) return value;
  const trimmed = value.trim();
  if (EXACT_PROJECT_EN[trimmed]) return EXACT_PROJECT_EN[trimmed];
  const cached = dynamicProjectEn.get(trimmed);
  if (cached) return cached;
  return value;
}

/** Muat terjemahan otomatis untuk teks proyek dinamis dari backend (sekali per teks). */
export async function ensureProjectTranslations(
  karyaList: KaryaRecord[],
  lang: PortfolioLang
): Promise<boolean> {
  if (lang === 'id' || !karyaList.length) return false;

  const missing: string[] = [];
  const seen = new Set<string>();
  for (const item of karyaList) {
    const candidates = [
      item.kategori,
      item.deskripsi,
      item.peran,
      item.peranLama || '',
      item.kontribusi,
      item.hasil,
      item.keterangan,
    ];
    for (const raw of candidates) {
      const trimmed = (raw || '').trim();
      if (
        !trimmed ||
        seen.has(trimmed) ||
        EXACT_PROJECT_EN[trimmed] ||
        dynamicProjectEn.has(trimmed) ||
        inFlightTranslations.has(trimmed) ||
        !/[a-zA-Z\u00C0-\u024F]/.test(trimmed)
      ) {
        continue;
      }
      seen.add(trimmed);
      missing.push(trimmed);
    }
  }

  if (!missing.length) {
    return activeBatchPromise ? activeBatchPromise : false;
  }

  for (const text of missing) inFlightTranslations.add(text);

  const run = (async () => {
    try {
      const res = await fetch('/api/public/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang, texts: missing }),
        cache: 'no-store',
      });
      if (!res.ok) return false;
      const data = (await res.json().catch(() => null)) as {
        translations?: Record<string, string>;
      } | null;
      const translations = data?.translations;
      if (!translations) return false;
      let changed = false;
      for (const [src, dst] of Object.entries(translations)) {
        if (typeof dst === 'string' && dst.trim() && dynamicProjectEn.get(src) !== dst) {
          dynamicProjectEn.set(src, dst);
          changed = true;
        }
      }
      return changed;
    } catch {
      return false;
    } finally {
      for (const text of missing) inFlightTranslations.delete(text);
    }
  })();

  activeBatchPromise = run.finally(() => {
    if (activeBatchPromise === run) activeBatchPromise = null;
  });
  return activeBatchPromise;
}

export const PORTFOLIO_I18N = {
  id: {
    docTitle: 'Ghafarel Zidane, Web Developer',
    nav: {
      beranda: 'Beranda',
      intro: 'Tentang',
      layanan: 'Layanan',
      portofolio: 'Karya',
      'rekam-jejak': 'Rekam Jejak',
      kontak: 'Kontak',
    },
    aria: {
      mainNav: 'Navigasi utama',
      logo: 'GZ — Beranda Ghafarel Zidane',
      burgerOpen: 'Buka menu navigasi',
      burgerClose: 'Tutup menu navigasi',
      langSwitch: 'Pilih bahasa',
      portraitAlt: 'Potret Ghafarel Zidane',
      selectProject: 'Pilih proyek',
      projectShelf: 'Rak karya',
      activeProject: 'Buka proyek terpilih',
      prevBook: 'Buku sebelumnya',
      nextBook: 'Buku berikutnya',
      nextProject: 'Proyek berikutnya',
    },
    hero: {
      frTopLeft: 'seorang/Web Developer',
      frBottomLeft: 'senang berbagi/ilmu dan cerita',
      frBottomRight: 'dan berkolaborasi/lintas disiplin',
      headline: 'Saya Ghafarel./Saya mengubah ide/jadi produk.',
    },
    intro: {
      kicker: '(01 — TENTANG SAYA)',
      title: 'Kreativitas *di Persimpangan/Teknologi *dan Desain',
      copy: 'Saya Ghafarel Zidane, seorang Web Developer. Saya merancang dan membangun produk digital yang tidak hanya terlihat bagus, tetapi juga bekerja dengan baik dan mudah dipahami pengguna.',
    },
    manifesto: {
      before: 'Sebelum menulis satu baris ',
      after:
        'kode, saya bertanya, “Bagian mana yang paling merepotkan?” Dari situ, saya merancang cara yang lebih sederhana.',
    },
    layanan: {
      kicker: '(02 — LAYANAN)',
      title: '*Apa yang Bisa/Saya Kerjakan',
      desc: 'Saya mulai dari memahami masalahnya, lalu bekerja bertahap bersama Anda sampai hasilnya siap dipakai.',
      items: PORTFOLIO_CONFIG.layanan,
    },
    portofolio: {
      title: 'Karya Pilihan',
      empty: 'Belum ada karya yang ditampilkan.',
      back: '← Kembali',
      visit: 'Kunjungi Website ↗',
      edition: 'Edisi ',
      openBook: 'Buka ',
    },
    rekam: {
      kicker: '(04 — REKAM JEJAK)',
      title: 'Rekam Jejak/*& Capaian Proyek',
      desc: 'Ringkasan daftar proyek website yang pernah saya kerjakan beserta tahun, peran, kontribusi utama, dan hasil akhirnya.',
      empty: 'Belum ada proyek di rekam jejak.',
      tableLabel: 'Rekam jejak proyek',
      headers: ['Proyek', 'Tahun', 'Peran', 'Kontribusi', 'Hasil'] as const,
    },
    kontak: {
      kicker: '(05 — KONTAK)',
      title: 'Siap Membuat Sesuatu/*yang Luar Biasa *?',
      sub: 'Punya ide website, proyek kolaborasi, atau kebutuhan pengembangan web? Kirim pesan langsung ke WhatsApp atau hubungi melalui email dan Instagram di bawah ini.',
      emailLabel: 'Email Langsung',
      msgLabel: 'Pesan Anda',
      msgPlaceholder: 'Ceritakan singkat tentang website atau proyek yang ingin Anda buat...',
      submit: 'Ayo Bicara',
      note: 'Pesan akan langsung diteruskan ke chat WhatsApp.',
    },
    magic: {
      default: 'Do The Magic?',
      back: 'Kembali ke monokrom',
      skip: 'Lewati ↗',
    },
  },
  en: {
    docTitle: 'Ghafarel Zidane, Web Developer',
    nav: {
      beranda: 'Home',
      intro: 'About',
      layanan: 'Services',
      portofolio: 'Work',
      'rekam-jejak': 'Track Record',
      kontak: 'Contact',
    },
    aria: {
      mainNav: 'Main navigation',
      logo: 'GZ — Ghafarel Zidane Home',
      burgerOpen: 'Open navigation menu',
      burgerClose: 'Close navigation menu',
      langSwitch: 'Select language',
      portraitAlt: 'Portrait of Ghafarel Zidane',
      selectProject: 'Select project',
      projectShelf: 'Project shelf',
      activeProject: 'Open selected project',
      prevBook: 'Previous book',
      nextBook: 'Next book',
      nextProject: 'Next project',
    },
    hero: {
      frTopLeft: 'a passionate/Web Developer',
      frBottomLeft: 'love sharing/knowledge and stories',
      frBottomRight: 'and collaborating/across disciplines',
      headline: "I'm Ghafarel./I turn ideas/into products.",
    },
    intro: {
      kicker: '(01 — ABOUT ME)',
      title: 'Creativity *at the Crossroads/of Technology *and Design',
      copy: 'I am Ghafarel Zidane, a Web Developer. I design and build digital products that not only look great, but also work reliably and feel intuitive to use.',
    },
    manifesto: {
      before: 'Before writing a single line of ',
      after:
        'code, I ask, “Which part feels most tedious?” From there, I design a simpler way.',
    },
    layanan: {
      kicker: '(02 — SERVICES)',
      title: '*What I Can/Build for You',
      desc: 'I start by understanding the problem, then work step by step with you until the solution is ready to launch.',
      items: [
        ['System Analysis', 'Mapping requirements and workflows before a single line of code is written.'],
        ['UML Modeling', 'Visualizing system structure and behavior so everyone stays aligned.'],
        ['Web Development', 'Building websites and web applications that are fast, responsive, and easy to maintain.'],
        ['UI/UX Design', 'Designing interfaces that are clear, structured, and comfortable to use.'],
      ] as const,
    },
    portofolio: {
      title: 'Selected Work',
      empty: 'No projects are displayed yet.',
      back: '← Back',
      visit: 'Visit Website ↗',
      edition: 'Edition ',
      openBook: 'Open ',
    },
    rekam: {
      kicker: '(04 — TRACK RECORD)',
      title: 'Track Record/*& Project Milestones',
      desc: 'A summary of web projects I have built, covering the year, role, main contribution, and final outcome.',
      empty: 'No projects in track record yet.',
      tableLabel: 'Project track record',
      headers: ['Project', 'Year', 'Role', 'Contribution', 'Outcome'] as const,
    },
    kontak: {
      kicker: '(05 — CONTACT)',
      title: 'Ready to Build Something/*Extraordinary *?',
      sub: 'Have a website idea, collaboration project, or web development need? Send a message straight to WhatsApp or reach out via email and Instagram below.',
      emailLabel: 'Direct Email',
      msgLabel: 'Your Message',
      msgPlaceholder: 'Briefly tell me about the website or project you want to build...',
      submit: 'Let’s Talk',
      note: 'Your message will open directly in WhatsApp chat.',
    },
    magic: {
      default: 'Do The Magic?',
      back: 'Back to monochrome',
      skip: 'Skip ↗',
    },
  },
} as const;
