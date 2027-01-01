'use client';

import { useState, type FormEvent } from 'react';

export function AdminLogin() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-GZ-Admin': '1',
        },
        body: JSON.stringify({ password }),
        cache: 'no-store',
      });
      const out = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(out.error || 'Gagal masuk ke admin.');
      }
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Periksa koneksi lalu coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header>
        <div className="wrap top">
          <div className="identity">
            <strong>GZ</strong>
            <span>Ghafarel Zidane</span>
          </div>
          <a href="/">Lihat portofolio</a>
        </div>
      </header>
      <main className="login-wrap">
        <section className="login-card" aria-labelledby="login-title">
          <p className="kicker">Admin portofolio</p>
          <h1 id="login-title">Masuk admin</h1>
          <p>Masukkan password admin untuk mengelola proyek Karya Pilihan dan Rekam Jejak.</p>
          <form className="login-form" onSubmit={handleSubmit}>
            <label>
              Password admin
              <input
                type="password"
                name="password"
                required
                autoFocus
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
              />
            </label>
            <div className="actions">
              <p role="alert" hidden={!error}>
                {error}
              </p>
              <div>
                <a href="/">Kembali</a>
                <button className="solid" type="submit" disabled={busy}>
                  {busy ? 'Memeriksa…' : 'Masuk'}
                </button>
              </div>
            </div>
          </form>
        </section>
      </main>
    </>
  );
}
