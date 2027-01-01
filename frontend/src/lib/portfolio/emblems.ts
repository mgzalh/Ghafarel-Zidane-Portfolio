export type BookEmblemId =
  | 'kartu'
  | 'balai'
  | 'pendopo'
  | 'masjid'
  | 'toko'
  | 'buku'
  | 'kopi'
  | 'kamera'
  | 'musik'
  | 'grafik'
  | 'globe'
  | 'roket'
  | 'perisai'
  | 'daun'
  | 'kode';

export interface EmblemStroke {
  d: string;
  w?: number;
}

export interface EmblemCircle {
  cx: number;
  cy: number;
  r: number;
  kind?: 'dot' | 'ring' | 'cutout' | 'medallion';
  w?: number;
}

export interface BookEmblemDef {
  id: BookEmblemId;
  label: string;
  hint: string;
  keywords: string[];
  sky?: 'sun' | 'crescent';
  silhouettes: string[];
  strokes: EmblemStroke[];
  circles?: EmblemCircle[];
}

export const BOOK_EMBLEMS: BookEmblemDef[] = [
  {
    id: 'kartu',
    label: 'Kartu / Game',
    hint: 'Permainan kartu, deep talk, kuis & papan',
    keywords: [
      'kartu',
      'card',
      'cards',
      'deck',
      'deep talk',
      'permainan',
      'game',
      'quiz',
      'kuis',
      'us',
      'kocok',
      'remy',
      'uno',
    ],
    sky: 'sun',
    silhouettes: [
      'M56 172L78 76L134 90L112 186Z',
      'M244 172L222 76L166 90L188 186Z',
      'M104 62H196V204H104Z',
    ],
    strokes: [
      { d: 'M98 186L56 172L78 76L134 90', w: 6 },
      { d: 'M202 186L244 172L222 76L166 90', w: 6 },
      { d: 'M106 62H194Q202 62 202 70V196Q202 204 194 204H106Q98 204 98 196V70Q98 62 106 62Z', w: 7 },
      { d: 'M111 76H189V190H111Z', w: 3 },
      { d: 'M150 151C134 139 124 128 124 117A13 13 0 0 1 150 113A13 13 0 0 1 176 117C176 128 166 139 150 151Z', w: 5.5 },
      { d: 'M74 222H226M56 232H244', w: 6 },
      { d: 'M126 169H174', w: 4 },
    ],
    circles: [
      { cx: 121, cy: 88, r: 4.5, kind: 'dot' },
      { cx: 179, cy: 178, r: 4.5, kind: 'dot' },
    ],
  },
  {
    id: 'balai',
    label: 'Gedung / Balai',
    hint: 'Balai warga, pemerintahan, lembaga & kampus',
    keywords: ['sandira', 'balai', 'gedung', 'warga', 'desa', 'pemerintah', 'musyawarah', 'kampus', 'sekolah', 'instansi'],
    sky: 'sun',
    silhouettes: ['M36 133L150 72L265 133L241 141V224H54V141Z'],
    strokes: [
      { d: 'M31 133L150 71L269 133ZM53 144H247M47 219H253M36 232H264M150 70V31L183 41L150 49', w: 7 },
      ...[0, 1, 2, 3, 4, 5].map((j) => {
        const x = 66 + 33.5 * j;
        return { d: `M${x - 8} 151h16m-8 7v46m-8 7h16`, w: 7 };
      }),
    ],
    circles: [{ cx: 150, cy: 108, r: 13, kind: 'ring', w: 6 }],
  },
  {
    id: 'pendopo',
    label: 'Pendopo / Saung',
    hint: 'Saung, restoran, arsitektur & komunitas daerah',
    keywords: ['saung', 'ngariung', 'pendopo', 'joglo', 'gazebo', 'pavilion', 'restoran', 'kuliner', 'warung', 'tradisional'],
    sky: 'sun',
    silhouettes: ['M29 161L91 98L145 75L214 100L276 161L235 154V221H66V154Z'],
    strokes: [
      {
        d: 'M14 160Q118 123 149 62Q190 127 287 160Q143 142 14 160ZM50 166H250M67 165V230M237 165V230M80 219V173M224 219V173M43 221H260M35 233H268M147 48V86M107 224V184H194V224',
        w: 7,
      },
      ...Array.from({ length: 18 }, (_, j) => ({ d: `M149 78L${50 + j * 12} 151`, w: 2.6 })),
      { d: 'M54 198H107M194 198H249M119 204H181M119 211H181M149 186V223', w: 4 },
    ],
  },
  {
    id: 'masjid',
    label: 'Masjid / Kubah',
    hint: 'Masjid, komunitas islami & keagamaan',
    keywords: ['masjid', 'annur', 'an-nur', 'mushola', 'muslim', 'islam', 'jamaah', 'doa', 'quran', 'dakwah'],
    sky: 'crescent',
    silhouettes: ['M81 224V147Q81 117 150 72Q219 117 219 147V224Z M38 224V107H61V224 M239 224V107H262V224'],
    strokes: [
      { d: 'M81 152Q77 117 150 72Q223 117 219 152M150 72V47M70 154H230M72 166H228M69 223H231M73 232H227', w: 7 },
      ...[49, 251].map((x) => ({
        d: `M${x - 12} 231V106H${x + 12}V231M${x - 17} 106V99L${x} 66L${x + 17} 99V106ZM${x - 19} 130H${x + 19}M${x - 19} 137H${x + 19}M${x} 66V49`,
        w: 5,
      })),
      ...[-3, -2, -1, 0, 1, 2, 3].map((i) => ({
        d: `M150 74Q${150 + i * 20} 106 ${150 + i * 20} 150`,
        w: 2.8,
      })),
      ...[0, 1, 2, 3, 4].map((i) => {
        const ax = 94 + 28 * i;
        return { d: `M${ax - 11} 222V192Q${ax - 11} 183 ${ax} 177Q${ax + 11} 183 ${ax + 11} 192V222`, w: 4 };
      }),
    ],
  },
  {
    id: 'toko',
    label: 'Toko / Niaga',
    hint: 'E-commerce, UMKM, toko online & katalog',
    keywords: ['toko', 'shop', 'store', 'market', 'ecommerce', 'e-commerce', 'jualan', 'belanja', 'kasir', 'umkm', 'produk'],
    sky: 'sun',
    silhouettes: ['M44 102H256L272 138V224H28V138Z'],
    strokes: [
      { d: 'M42 98H258L270 136H30ZM44 136V224H256V136M32 232H268', w: 7 },
      { d: 'M30 136Q50 156 70 136Q90 156 110 136Q130 156 150 136Q170 156 190 136Q210 156 230 136Q250 156 270 136', w: 5.5 },
      ...[76, 113, 150, 187, 224].map((x) => ({ d: `M${x} 99L${x + (x - 150) * 0.08} 135`, w: 3.2 })),
      { d: 'M122 224V164H178V224M64 166H104V202H64ZM196 166H236V202H196Z', w: 5 },
      { d: 'M98 76H202', w: 5 },
    ],
    circles: [{ cx: 168, cy: 194, r: 3.5, kind: 'dot' }],
  },
  {
    id: 'buku',
    label: 'Buku / Edukasi',
    hint: 'Perpustakaan, dokumentasi, blog & kursus',
    keywords: ['buku', 'book', 'library', 'perpustakaan', 'baca', 'artikel', 'blog', 'catatan', 'notes', 'edukasi', 'belajar', 'lms', 'kursus'],
    sky: 'sun',
    silhouettes: ['M36 96Q94 76 150 98Q206 76 264 96V214Q206 194 150 216Q94 194 36 214Z'],
    strokes: [
      { d: 'M36 96Q94 76 150 98Q206 76 264 96V214Q206 194 150 216Q94 194 36 214ZM150 98V216', w: 7 },
      { d: 'M26 106V222Q90 202 150 225Q210 202 274 222V106', w: 5 },
      ...[122, 142, 162, 182].map((y) => ({ d: `M56 ${y}Q98 ${y - 9} 134 ${y}`, w: 3.2 })),
      ...[122, 142, 162, 182].map((y) => ({ d: `M166 ${y}Q202 ${y - 9} 244 ${y}`, w: 3.2 })),
    ],
  },
  {
    id: 'kopi',
    label: 'Kopi / Kafe',
    hint: 'Kafe, kedai minuman, kuliner & F&B',
    keywords: ['kopi', 'coffee', 'cafe', 'kafe', 'teh', 'minum', 'bakery', 'kedai', 'roastery'],
    sky: 'sun',
    silhouettes: ['M70 116H214V168Q214 214 142 214Q70 214 70 168Z'],
    strokes: [
      { d: 'M68 116H216V166Q216 214 142 214Q68 214 68 166ZM216 128H240Q256 128 256 152Q256 176 234 176H212', w: 7 },
      { d: 'M48 223H238M64 233H222', w: 6.5 },
      { d: 'M106 96Q94 78 108 62Q120 48 106 34M142 94Q130 74 144 56Q156 42 142 26M178 96Q166 78 180 62Q192 48 178 34', w: 4.5 },
    ],
  },
  {
    id: 'kamera',
    label: 'Kamera / Visual',
    hint: 'Galeri foto, desain, portofolio & studio',
    keywords: ['foto', 'photo', 'kamera', 'camera', 'galeri', 'gallery', 'desain', 'design', 'studio', 'visual', 'media'],
    sky: 'sun',
    silhouettes: ['M38 100H94L112 74H188L206 100H262V222H38Z'],
    strokes: [
      { d: 'M38 100H94L112 74H188L206 100H262V222H38ZM54 84H78M50 232H250', w: 7 },
    ],
    circles: [
      { cx: 150, cy: 161, r: 42, kind: 'ring', w: 6.5 },
      { cx: 150, cy: 161, r: 22, kind: 'ring', w: 4.5 },
      { cx: 228, cy: 124, r: 6, kind: 'dot' },
    ],
  },
  {
    id: 'musik',
    label: 'Musik / Audio',
    hint: 'Pemutar musik, podcast, radio & audio',
    keywords: ['musik', 'music', 'audio', 'lagu', 'song', 'podcast', 'radio', 'suara', 'sound'],
    sky: 'crescent',
    silhouettes: [],
    strokes: [
      { d: 'M122 184V82L224 62V164M122 104L224 84', w: 7.5 },
      { d: 'M52 228H248', w: 6 },
    ],
    circles: [
      { cx: 150, cy: 136, r: 92, kind: 'medallion' },
      { cx: 150, cy: 136, r: 92, kind: 'ring', w: 6 },
      { cx: 100, cy: 188, r: 20, kind: 'dot' },
      { cx: 202, cy: 168, r: 20, kind: 'dot' },
    ],
  },
  {
    id: 'grafik',
    label: 'Analitik / Data',
    hint: 'Dashboard, keuangan, statistik & sistem',
    keywords: ['analitik', 'analytics', 'data', 'dashboard', 'keuangan', 'finance', 'laporan', 'statistik', 'grafik', 'sistem', 'uml'],
    sky: 'sun',
    silhouettes: ['M54 176H90V220H54ZM108 142H144V220H108ZM162 118H198V220H162ZM216 84H252V220H216Z'],
    strokes: [
      { d: 'M36 66V224H266M30 233H270', w: 7 },
      { d: 'M54 176H90V220H54ZM108 142H144V220H108ZM162 118H198V220H162ZM216 84H252V220H216Z', w: 5 },
      { d: 'M64 136L122 102L174 88L234 52', w: 5.5 },
    ],
    circles: [
      { cx: 64, cy: 136, r: 6.5, kind: 'dot' },
      { cx: 122, cy: 102, r: 6.5, kind: 'dot' },
      { cx: 174, cy: 88, r: 6.5, kind: 'dot' },
      { cx: 234, cy: 52, r: 6.5, kind: 'dot' },
    ],
  },
  {
    id: 'globe',
    label: 'Dunia / Web',
    hint: 'Portal web, peta, wisata & jaringan global',
    keywords: ['web', 'portal', 'dunia', 'world', 'global', 'wisata', 'travel', 'peta', 'map', 'jelajah'],
    sky: 'sun',
    silhouettes: [],
    strokes: [
      { d: 'M62 146H238M76 106H224M76 186H224M150 58V234', w: 4.5 },
      { d: 'M150 58C110 86 110 206 150 234M150 58C190 86 190 206 150 234', w: 5 },
      { d: 'M42 234H258', w: 6 },
    ],
    circles: [
      { cx: 150, cy: 146, r: 88, kind: 'medallion' },
      { cx: 150, cy: 146, r: 88, kind: 'ring', w: 6.5 },
    ],
  },
  {
    id: 'roket',
    label: 'Roket / Peluncuran',
    hint: 'Startup, SaaS, AI, bot & aplikasi cepat',
    keywords: ['roket', 'rocket', 'startup', 'saas', 'ai', 'bot', 'otomasi', 'launch', 'cepat', 'app', 'otomotif'],
    sky: 'crescent',
    silhouettes: ['M150 44C186 84 192 146 176 192H124C108 146 114 84 150 44Z'],
    strokes: [
      { d: 'M150 44C186 84 192 146 176 192H124C108 146 114 84 150 44Z', w: 7 },
      { d: 'M120 156L84 196L122 192M180 156L216 196L178 192', w: 6 },
      { d: 'M132 196V228M150 196V238M168 196V228', w: 5.5 },
    ],
    circles: [
      { cx: 150, cy: 118, r: 19, kind: 'cutout' },
      { cx: 150, cy: 118, r: 19, kind: 'ring', w: 5.5 },
    ],
  },
  {
    id: 'perisai',
    label: 'Perisai / Aman',
    hint: 'Keamanan, autentikasi, privasi & proteksi',
    keywords: ['aman', 'keamanan', 'security', 'auth', 'vault', 'shield', 'perisai', 'privasi', 'proteksi'],
    sky: 'sun',
    silhouettes: ['M150 54L236 86V146C236 198 196 226 150 242C104 226 64 198 64 146V86Z'],
    strokes: [
      { d: 'M150 54L236 86V146C236 198 196 226 150 242C104 226 64 198 64 146V86Z', w: 7.5 },
      { d: 'M150 72L218 98V145C218 186 186 210 150 223C114 210 82 186 82 145V98Z', w: 3.5 },
      { d: 'M118 148L142 172L186 122', w: 8 },
    ],
  },
  {
    id: 'daun',
    label: 'Alam / Daun',
    hint: 'Lingkungan, pertanian, kebun & kesehatan',
    keywords: ['alam', 'daun', 'kebun', 'tani', 'tanaman', 'hijau', 'lingkungan', 'sehat', 'kesehatan', 'eco'],
    sky: 'sun',
    silhouettes: ['M76 206C72 118 140 62 232 64C236 154 176 218 76 206Z'],
    strokes: [
      { d: 'M76 206C72 118 140 62 232 64C236 154 176 218 76 206Z', w: 7 },
      { d: 'M62 224Q138 148 214 84', w: 6 },
      { d: 'M122 164L114 118M156 134L150 96M136 154L184 156M168 124L204 126M42 234H258', w: 4.5 },
    ],
  },
  {
    id: 'kode',
    label: 'Kode </>',
    hint: 'Alat developer, API, CLI & proyek teknis',
    keywords: ['kode', 'code', 'api', 'cli', 'dev', 'developer', 'framework', 'sdk', 'script'],
    silhouettes: [],
    strokes: [
      { d: 'M109 98L52 150L109 202M191 98L248 150L191 202M169 81L132 221', w: 12 },
    ],
    circles: [{ cx: 150, cy: 150, r: 102, kind: 'medallion' }],
  },
];

const EMBLEM_MAP = new Map<BookEmblemId, BookEmblemDef>(BOOK_EMBLEMS.map((e) => [e.id, e]));

export interface EmblemDetectInput {
  id?: string;
  ikon?: string;
  nama?: string;
  judul?: string;
  kategori?: string;
  deskripsi?: string;
  url?: string;
  teknologi?: string[];
}

export function getBookEmblem(id: BookEmblemId): BookEmblemDef {
  return EMBLEM_MAP.get(id) || EMBLEM_MAP.get('kode')!;
}

export function resolveEmblemId(project: EmblemDetectInput): BookEmblemId {
  const explicit = (project.ikon || '').trim().toLowerCase() as BookEmblemId | 'auto' | '';
  if (explicit && explicit !== 'auto' && EMBLEM_MAP.has(explicit)) {
    return explicit;
  }

  if (project.id === 'web-1') return 'balai';
  if (project.id === 'web-2') return 'pendopo';
  if (project.id === 'web-3') return 'masjid';

  const haystack = [
    project.nama,
    project.judul,
    project.kategori,
    project.deskripsi,
    project.url,
    ...(project.teknologi || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase('id-ID');

  const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const emblem of BOOK_EMBLEMS) {
    if (emblem.id === 'kode') continue;
    const matched = emblem.keywords.some((kw) => new RegExp(`(?:^|[^a-z0-9])${escapeRe(kw)}(?=$|[^a-z0-9])`).test(haystack));
    if (matched) return emblem.id;
  }

  return 'kode';
}
