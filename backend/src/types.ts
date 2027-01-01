export interface KaryaData {
  nama: string;
  warna: string;
  judul: string;
  deskripsi: string;
  teknologi: string[];
  kategori: string;
  tahun: string;
  peran: string;
  ikon?: string;
  catat: boolean;
  hasil: string;
  kontribusi: string;
  keterangan: string;
  url: string;
  contoh: boolean;
  periode?: string;
  peranLama?: string;
}

export interface KaryaRecord extends KaryaData {
  id: string;
  revision: number;
  visible: boolean;
  gambar: string;
}

export interface SiteSettings {
  email: string;
  instagramUrl: string;
  whatsappNumber: string;
}
