'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { BOOK_EMBLEMS, getBookEmblem, resolveEmblemId, type BookEmblemId } from '@/lib/portfolio/emblems';
import type { KaryaRecord, SiteSettings } from '@/lib/types';

function EmblemPreview({ emblemId }: { emblemId: BookEmblemId }) {
  const def = getBookEmblem(emblemId);
  return (
    <svg viewBox="0 0 300 300" width="32" height="32" aria-hidden="true" fill="none">
      {def.strokes.map((s, idx) => (
        <path
          key={idx}
          d={s.d}
          stroke="currentColor"
          strokeWidth={Math.max(5, (s.w ?? 7) * 1.15)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {(def.circles || []).map((c, idx) => {
        if (c.kind === 'medallion' || c.kind === 'cutout') return null;
        return c.kind === 'ring' ? (
          <circle key={idx} cx={c.cx} cy={c.cy} r={c.r} stroke="currentColor" strokeWidth={c.w ?? 7} />
        ) : (
          <circle key={idx} cx={c.cx} cy={c.cy} r={c.r} fill="currentColor" />
        );
      })}
    </svg>
  );
}

type FilterType = 'all' | 'yes' | 'no';

interface AdminClientProps {
  initialProjects: KaryaRecord[];
  initialSettings: SiteSettings;
}

async function convertToWebp(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Gambar tidak dapat dibaca. Pilih gambar lain.');
  }
  const scale = Math.min(1, 1600 / bitmap.width, 1600 / bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86));
  if (!blob || blob.type !== 'image/webp') {
    throw new Error('Browser ini belum mendukung konversi WebP. Coba Chrome atau Edge.');
  }
  return blob;
}

function buildRecordFormData(record: Record<string, unknown>): FormData {
  const fd = new FormData();
  for (const [key, val] of Object.entries(record)) {
    if (val === true) fd.set(key, '1');
    else if (typeof val === 'string' || typeof val === 'number' || Array.isArray(val)) {
      fd.set(key, String(val));
    }
  }
  return fd;
}

export function AdminClient({ initialProjects, initialSettings }: AdminClientProps) {
  const [data, setData] = useState<KaryaRecord[]>(initialProjects);
  const [filter, setFilter] = useState<FilterType>('all');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const [siteEmail, setSiteEmail] = useState(initialSettings.email);
  const [siteInstagram, setSiteInstagram] = useState(initialSettings.instagramUrl);
  const [siteWhatsapp, setSiteWhatsapp] = useState(initialSettings.whatsappNumber);
  const [settingsStatus, setSettingsStatus] = useState('');
  const [settingsError, setSettingsError] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const [editing, setEditing] = useState<KaryaRecord | null>(null);
  const [removing, setRemoving] = useState<KaryaRecord | null>(null);

  const [nama, setNama] = useState('');
  const [url, setUrl] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [kategori, setKategori] = useState('');
  const [warna, setWarna] = useState('#a74a26');
  const [tahun, setTahun] = useState('');
  const [peran, setPeran] = useState('');
  const [ikon, setIkon] = useState('');
  const [teknologi, setTeknologi] = useState('');
  const [judul, setJudul] = useState('');
  const [visible, setVisible] = useState(true);
  const [catat, setCatat] = useState(false);
  const [kontribusi, setKontribusi] = useState('');
  const [hasil, setHasil] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [contoh, setContoh] = useState(false);

  const [previewUrl, setPreviewUrl] = useState('');
  const [removeCover, setRemoveCover] = useState(false);
  const [formFeedback, setFormFeedback] = useState('');
  const [confirmFeedback, setConfirmFeedback] = useState('');

  const editorRef = useRef<HTMLDialogElement>(null);
  const confirmRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const namaInputRef = useRef<HTMLInputElement>(null);
  const tempObjectUrlRef = useRef('');

  function revokeTempUrl() {
    if (tempObjectUrlRef.current) {
      URL.revokeObjectURL(tempObjectUrlRef.current);
      tempObjectUrlRef.current = '';
    }
  }

  useEffect(() => revokeTempUrl, []);

  function setCoverPreview(nextUrl: string) {
    revokeTempUrl();
    if (nextUrl.startsWith('blob:')) {
      tempObjectUrlRef.current = nextUrl;
    }
    setPreviewUrl(nextUrl);
  }

  async function apiCall<T>(id = '', method = 'GET', body?: FormData): Promise<T> {
    const res = await fetch('/api/karya' + (id ? `/${id}` : ''), {
      method,
      body,
      headers: { 'X-GZ-Admin': '1' },
      cache: 'no-store',
    });
    const out = (await res.json().catch(() => {
      throw new Error('Sesi telah berakhir. Muat ulang halaman.');
    })) as T & { error?: string };
    if (!res.ok) {
      throw new Error(out.error || 'Perubahan belum tersimpan.');
    }
    return out;
  }

  async function reloadList(nextMsg = '') {
    try {
      const list = await apiCall<KaryaRecord[]>();
      setData(list);
      setMessage(nextMsg);
    } catch (err) {
      const text = err instanceof Error ? err.message : 'Kesalahan tidak diketahui.';
      setMessage((nextMsg ? nextMsg + ' ' : '') + 'Gagal memuat daftar. ' + text);
    }
  }

  function openEditor(record: KaryaRecord | null) {
    setEditing(record);
    setRemoveCover(false);
    setFormFeedback('');
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (record) {
      setNama(record.nama);
      setUrl(record.url);
      setDeskripsi(record.deskripsi);
      setKategori(record.kategori);
      setWarna(record.warna || '#a74a26');
      setTahun(record.tahun);
      setPeran(record.peran);
      setIkon(record.ikon || '');
      setTeknologi(record.teknologi.join(', '));
      setJudul(record.judul === record.nama ? '' : record.judul.replaceAll('*', ''));
      setVisible(record.visible);
      setCatat(record.catat);
      setKontribusi(record.kontribusi);
      setHasil(record.hasil);
      setKeterangan(record.keterangan);
      setContoh(record.contoh);
      setCoverPreview(record.gambar || '');
    } else {
      setNama('');
      setUrl('');
      setDeskripsi('');
      setKategori('');
      setWarna('#a74a26');
      setTahun(String(new Date().getFullYear()));
      setPeran('');
      setIkon('');
      setTeknologi('');
      setJudul('');
      setVisible(true);
      setCatat(false);
      setKontribusi('');
      setHasil('');
      setKeterangan('');
      setContoh(false);
      setCoverPreview('');
    }

    const dlg = editorRef.current;
    if (dlg) {
      dlg.showModal();
      dlg.scrollTop = 0;
    }
    requestAnimationFrame(() => namaInputRef.current?.focus());
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setFormFeedback('');
    if (!file) {
      setCoverPreview(removeCover ? '' : editing?.gambar || '');
      return;
    }
    if (file.size > 10 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      event.target.value = '';
      setCoverPreview(removeCover ? '' : editing?.gambar || '');
      setFormFeedback('Pilih gambar PNG, JPEG, atau WebP hingga 10 MB.');
      return;
    }
    setCoverPreview(URL.createObjectURL(file));
    setRemoveCover(false);
  }

  function handleClearCover() {
    if (fileInputRef.current) fileInputRef.current.value = '';
    setRemoveCover(true);
    setCoverPreview('');
  }

  async function handleToggle(record: KaryaRecord) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await apiCall(record.id, 'PUT', buildRecordFormData({ ...record, visible: !record.visible }));
      await reloadList(
        record.visible ? 'Proyek disimpan sebagai draf.' : 'Proyek ditampilkan di portofolio.'
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Periksa koneksi lalu coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFormFeedback('');
    try {
      const fd = new FormData();
      fd.set('nama', nama);
      fd.set('url', url);
      fd.set('deskripsi', deskripsi);
      fd.set('kategori', kategori);
      fd.set('warna', warna);
      fd.set('tahun', tahun);
      fd.set('peran', peran);
      fd.set('ikon', ikon);
      fd.set('teknologi', teknologi);
      fd.set('judul', judul);
      if (visible) fd.set('visible', '1');
      if (catat) fd.set('catat', '1');
      fd.set('kontribusi', kontribusi);
      fd.set('hasil', hasil);
      fd.set('keterangan', keterangan);
      if (contoh) fd.set('contoh', '1');
      if (editing) fd.set('revision', String(editing.revision));
      if (removeCover) fd.set('hapusGambar', '1');

      const file = fileInputRef.current?.files?.[0];
      if (file) {
        fd.set('file', await convertToWebp(file), 'sampul.webp');
      }

      const result = await apiCall<{ id: string; visible: boolean }>(
        editing?.id || '',
        editing ? 'PUT' : 'POST',
        fd
      );
      editorRef.current?.close();
      setFilter('all');
      setSearch('');
      await reloadList(
        result.visible
          ? 'Proyek tersimpan dan tampil di Karya Pilihan.'
          : 'Proyek tersimpan sebagai draf.'
      );
    } catch (err) {
      setFormFeedback(err instanceof Error ? err.message : 'Periksa koneksi lalu coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (busy || !removing) return;
    setBusy(true);
    setConfirmFeedback('');
    try {
      await apiCall(removing.id, 'DELETE', buildRecordFormData({ revision: removing.revision }));
      confirmRef.current?.close();
      setRemoving(null);
      await reloadList('Proyek dihapus.');
    } catch (err) {
      setConfirmFeedback(err instanceof Error ? err.message : 'Periksa koneksi lalu coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingSettings) return;
    setSavingSettings(true);
    setSettingsStatus('');
    setSettingsError('');
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-GZ-Admin': '1',
        },
        cache: 'no-store',
        body: JSON.stringify({
          email: siteEmail,
          instagramUrl: siteInstagram,
          whatsappNumber: siteWhatsapp,
        }),
      });
      const out = (await res.json().catch(() => {
        throw new Error('Sesi telah berakhir. Muat ulang halaman.');
      })) as SiteSettings & { error?: string };
      if (!res.ok) {
        throw new Error(out.error || 'Pengaturan belum tersimpan.');
      }
      setSiteEmail(out.email);
      setSiteInstagram(out.instagramUrl);
      setSiteWhatsapp(out.whatsappNumber);
      setSettingsStatus('Pengaturan kontak dan tautan tersimpan.');
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : 'Periksa koneksi lalu coba lagi.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleLogout() {
    if (busy) return;
    setBusy(true);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'X-GZ-Admin': '1' },
      });
      window.location.reload();
    } finally {
      setBusy(false);
    }
  }

  const query = search.toLocaleLowerCase().trim();
  const shown = data.filter(
    (r) =>
      (filter === 'all' || (filter === 'yes') === r.visible) &&
      [r.nama, r.kategori, r.tahun, r.peran, ...r.teknologi].join(' ').toLocaleLowerCase().includes(query)
  );
  const visibleCount = data.filter((r) => r.visible).length;

  const autoDetectedId = resolveEmblemId({
    id: editing?.id,
    nama,
    judul,
    kategori,
    deskripsi,
    url,
    teknologi: teknologi.split(',').map((s) => s.trim()).filter(Boolean),
  });
  const autoDetectedDef = getBookEmblem(autoDetectedId);

  return (
    <>
      <header>
        <div className="wrap top">
          <div className="identity">
            <strong>GZ</strong>
            <span>Ghafarel Zidane</span>
          </div>
          <div className="top-links">
            <a href="/#portofolio" target="_blank" rel="noopener">
              Lihat portofolio
            </a>
            <button type="button" onClick={handleLogout} disabled={busy}>
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="wrap">
        <div className="heading">
          <div>
            <p className="kicker">Admin portofolio</p>
            <h1>Kelola karya</h1>
          </div>
          <button id="add" className="solid" type="button" onClick={() => openEditor(null)} disabled={busy}>
            <span aria-hidden="true">+</span> Tambah proyek
          </button>
        </div>

        <section className="settings-card" aria-labelledby="settings-title">
          <div className="settings-head">
            <div>
              <p className="kicker">Tautan &amp; kontak situs</p>
              <h2 id="settings-title">Pengaturan kontak</h2>
            </div>
          </div>
          <form className="settings-form" onSubmit={handleSaveSettings}>
            <label>
              Email langsung
              <input
                name="siteEmail"
                type="email"
                required
                maxLength={180}
                placeholder="nama@domain.com"
                value={siteEmail}
                onChange={(e) => setSiteEmail(e.target.value)}
              />
            </label>
            <label>
              Tautan Instagram (Footer)
              <input
                name="siteInstagram"
                type="url"
                required
                maxLength={500}
                placeholder="https://instagram.com/username"
                value={siteInstagram}
                onChange={(e) => setSiteInstagram(e.target.value)}
              />
            </label>
            <label>
              Nomor WhatsApp (Form pesan)
              <input
                name="siteWhatsapp"
                type="tel"
                maxLength={30}
                placeholder="089620331039"
                value={siteWhatsapp}
                onChange={(e) => setSiteWhatsapp(e.target.value)}
              />
            </label>
            <div className="settings-actions">
              <div>
                {settingsError ? (
                  <p role="alert" className="settings-error">
                    {settingsError}
                  </p>
                ) : null}
                {settingsStatus ? (
                  <p role="status" className="settings-status">
                    {settingsStatus}
                  </p>
                ) : null}
              </div>
              <button className="solid" type="submit" disabled={savingSettings}>
                {savingSettings ? 'Menyimpan...' : 'Simpan pengaturan'}
              </button>
            </div>
          </form>
        </section>

        <div className="toolbar">
          <div className="filters" aria-label="Filter proyek" role="group">
            <button
              type="button"
              data-filter="all"
              aria-pressed={filter === 'all'}
              onClick={() => setFilter('all')}
            >
              Semua
            </button>
            <button
              type="button"
              data-filter="yes"
              aria-pressed={filter === 'yes'}
              onClick={() => setFilter('yes')}
            >
              Tampil
            </button>
            <button
              type="button"
              data-filter="no"
              aria-pressed={filter === 'no'}
              onClick={() => setFilter('no')}
            >
              Draf
            </button>
          </div>

          <label className="search">
            <svg aria-hidden="true" height="19" width="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7">
              <circle cx="8" cy="8" r="5.8" />
              <path d="M12.5 12.5 18 18" />
            </svg>
            <input
              type="search"
              placeholder="Cari proyek"
              aria-label="Cari proyek"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>

        <p role="status" id="message">
          {message}
        </p>

        <div id="list">
          {shown.map((r) => {
            const initials = r.nama
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0] || '')
              .join('')
              .toUpperCase();
            const meta = [r.contoh ? 'Contoh' : '', r.kategori, r.tahun].filter(Boolean).join(' · ');
            const autoDetectedId = resolveEmblemId({
    id: editing?.id,
    nama,
    judul,
    kategori,
    deskripsi,
    url,
    teknologi: teknologi.split(',').map((s) => s.trim()).filter(Boolean),
  });
  const autoDetectedDef = getBookEmblem(autoDetectedId);

  return (
              <article key={r.id} className="item">
                <div className="cover" aria-hidden="true">
                  {r.gambar ? <img src={r.gambar} alt="" loading="lazy" /> : initials}
                </div>
                <div>
                  <h3>{r.nama}</h3>
                  <p className="meta">{meta}</p>
                </div>
                <span className="status">{r.visible ? 'Tampil' : 'Draf'}</span>
                <div className="controls">
                  <button type="button" onClick={() => openEditor(r)} disabled={busy}>
                    Edit
                  </button>
                  <button type="button" onClick={() => handleToggle(r)} disabled={busy}>
                    {r.visible ? 'Sembunyikan' : 'Tampilkan'}
                  </button>
                  <button
                    type="button"
                    className="remove"
                    disabled={busy}
                    onClick={() => {
                      setRemoving(r);
                      setConfirmFeedback('');
                      confirmRef.current?.showModal();
                    }}
                  >
                    Hapus
                  </button>
                </div>
              </article>
            );
          })}
          {!shown.length && (
            <p className="empty">
              {data.length
                ? 'Tidak ada proyek yang cocok.'
                : 'Belum ada karya. Pilih Tambah proyek untuk mulai.'}
            </p>
          )}
        </div>

        <footer>
          <span id="summary">
            {visibleCount} tampil · {data.length - visibleCount} draf
          </span>
          <a href="/" target="_blank" rel="noopener">
            Buka Beranda
          </a>
        </footer>
      </main>

      <dialog
        id="editor"
        ref={editorRef}
        aria-labelledby="form-title"
        onClose={() => setCoverPreview('')}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form id="form" onSubmit={handleSubmit}>
          <div className="dialog-top">
            <h2 id="form-title">{editing ? 'Edit proyek' : 'Tambah proyek'}</h2>
            <button
              type="button"
              className="close"
              aria-label="Tutup editor"
              disabled={busy}
              onClick={() => editorRef.current?.close()}
            >
              ×
            </button>
          </div>

          <div className="fields">
            <label className="wide">
              Nama proyek
              <input
                ref={namaInputRef}
                name="nama"
                required
                maxLength={100}
                placeholder="Nama website"
                autoComplete="off"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
              />
            </label>
            <label className="wide">
              Tautan website <small>Opsional</small>
              <input
                name="url"
                type="url"
                maxLength={1500}
                placeholder="https://contoh.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </label>
            <label className="wide">
              Deskripsi
              <textarea
                name="deskripsi"
                rows={3}
                maxLength={1200}
                required
                placeholder="Apa yang bisa dilakukan pengunjung di website ini?"
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
              />
            </label>
            <label>
              Kategori
              <input
                name="kategori"
                maxLength={60}
                placeholder="Website"
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
              />
            </label>
            <label>
              Warna buku
              <input
                type="color"
                name="warna"
                value={warna}
                onChange={(e) => setWarna(e.target.value)}
              />
            </label>
            <label>
              Tahun <small>Opsional</small>
              <input
                name="tahun"
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
                value={tahun}
                onChange={(e) => setTahun(e.target.value)}
              />
            </label>
            <label>
              Peran
              <input
                name="peran"
                maxLength={80}
                placeholder="Web Developer"
                value={peran}
                onChange={(e) => setPeran(e.target.value)}
              />
            </label>
            <label>
              Teknologi
              <input
                name="teknologi"
                maxLength={240}
                placeholder="HTML, CSS, JavaScript"
                value={teknologi}
                onChange={(e) => setTeknologi(e.target.value)}
              />
            </label>
            <label className="wide">
              Judul sampul <small>Opsional, dicetak di atas ilustrasi</small>
              <input
                name="judul"
                maxLength={150}
                placeholder="Judul singkat di sampul buku"
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
              />
            </label>
            <div className="wide">
              <span className="field-label">
                Ikon sampul &amp; punggung buku{' '}
                <small>
                  Ditampilkan di punggung buku, serta di sampul depan jika tidak mengunggah gambar
                </small>
              </span>
              <div className="ikon-picker" role="group" aria-label="Pilih ikon buku">
                <button
                  type="button"
                  className="ikon-opt ikon-auto"
                  aria-pressed={!ikon || ikon === 'auto'}
                  onClick={() => setIkon('')}
                >
                  <EmblemPreview emblemId={autoDetectedId} />
                  <span>
                    <strong>Otomatis</strong>
                    <small>Terdeteksi: {autoDetectedDef.label}</small>
                  </span>
                </button>
                {BOOK_EMBLEMS.map((em) => (
                  <button
                    key={em.id}
                    type="button"
                    className="ikon-opt"
                    title={em.hint}
                    aria-pressed={ikon === em.id}
                    onClick={() => setIkon(em.id)}
                  >
                    <EmblemPreview emblemId={em.id} />
                    <span>{em.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="wide">
              <label>
                Gambar untuk sampul buku <small>Opsional · PNG, JPEG, WebP hingga 10 MB</small>
                <input
                  ref={fileInputRef}
                  type="file"
                  name="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                />
              </label>
              <div className="preview" hidden={!previewUrl}>
                {previewUrl ? <img src={previewUrl} alt="Pratinjau sampul proyek" /> : null}
                <button id="clear" type="button" onClick={handleClearCover}>
                  Lepas gambar
                </button>
              </div>
            </div>
            <label className="check wide">
              <input
                type="checkbox"
                name="visible"
                value="1"
                checked={visible}
                onChange={(e) => setVisible(e.target.checked)}
              />
              Tampilkan di Karya Pilihan
            </label>
            <label className="check wide">
              <input
                type="checkbox"
                name="catat"
                value="1"
                checked={catat}
                onChange={(e) => setCatat(e.target.checked)}
              />
              Sertakan juga di Rekam Jejak
            </label>
            <div className="extra wide" hidden={!catat}>
              <label className="wide">
                Kontribusi
                <textarea
                  name="kontribusi"
                  maxLength={480}
                  rows={2}
                  placeholder="Jika kosong, deskripsi proyek akan dipakai."
                  value={kontribusi}
                  onChange={(e) => setKontribusi(e.target.value)}
                />
              </label>
              <label>
                Hasil
                <input
                  name="hasil"
                  maxLength={80}
                  placeholder="Rilis"
                  value={hasil}
                  onChange={(e) => setHasil(e.target.value)}
                />
              </label>
              <label>
                Keterangan hasil
                <input
                  name="keterangan"
                  maxLength={120}
                  placeholder="Versi pertama"
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                />
              </label>
            </div>
            <label className="check wide" hidden={!editing?.contoh}>
              <input
                type="checkbox"
                name="contoh"
                value="1"
                checked={contoh}
                onChange={(e) => setContoh(e.target.checked)}
              />
              Pertahankan penanda contoh
            </label>
          </div>

          <div className="actions">
            <p id="feedback" role="alert" hidden={!formFeedback}>
              {formFeedback}
            </p>
            <div>
              <button
                type="button"
                className="cancel"
                disabled={busy}
                onClick={() => editorRef.current?.close()}
              >
                Batal
              </button>
              <button className="solid" type="submit" disabled={busy}>
                Simpan proyek
              </button>
            </div>
          </div>
        </form>
      </dialog>

      <dialog
        id="confirm"
        ref={confirmRef}
        aria-labelledby="delete-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <h2 id="delete-title">Hapus proyek?</h2>
        <p>
          {removing
            ? `“${removing.nama}” beserta sampul dan catatan proyek ini akan dihapus.`
            : ''}
        </p>
        <div className="actions">
          <p role="alert" hidden={!confirmFeedback}>
            {confirmFeedback}
          </p>
          <div>
            <button
              type="button"
              className="cancel"
              disabled={busy}
              onClick={() => confirmRef.current?.close()}
            >
              Batal
            </button>
            <button className="solid" id="erase" type="button" disabled={busy} onClick={handleDelete}>
              Hapus permanen
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
