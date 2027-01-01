import { fetchAdminSession, fetchPublicKarya, fetchPublicSettings } from '@/lib/api';
import { mapRekamJejak, PORTFOLIO_CONFIG, splitJLines } from '@/lib/portfolio/config';
import { PORTFOLIO_I18N } from '@/lib/portfolio/i18n';
import { PortfolioClient } from '@/components/PortfolioClient';

export const dynamic = 'force-dynamic';

const openingScript = `
(function(){
  var el = document.getElementById("landing");
  if (!el) return;
  if (location.search.includes("capture=1") || (location.hash && location.hash !== "#beranda") || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.classList.add("is-done");
    return;
  }
  function hide() { el.classList.add("is-done"); }
  el.addEventListener("animationend", function(e) { if (e.target === el) hide(); }, { once: true });
  setTimeout(hide, 3850);
  ["pointerdown", "wheel", "keydown", "touchstart"].forEach(function(ev) {
    window.addEventListener(ev, hide, { once: true, passive: true, capture: true });
  });
})();
`;

function JHeading({ id, spec, className }: { id?: string; spec: string; className: string }) {
  const lines = splitJLines(spec);
  return (
    <h2 id={id} className={className}>
      {lines.map((words, li) => (
        <span key={li} className="l">
          {words.map((w, wi) => (
            <span key={wi} className={w.accent ? 'c' : undefined}>
              {w.text}
              {wi < words.length - 1 ? ' ' : null}
            </span>
          ))}
        </span>
      ))}
    </h2>
  );
}

export default async function HomePage() {
  const [karya, settings, isAdmin] = await Promise.all([
    fetchPublicKarya(),
    fetchPublicSettings(),
    fetchAdminSession(),
  ]);
  const rekamList = mapRekamJejak(karya);
  const year = new Date().getFullYear();
  const idCopy = PORTFOLIO_I18N.id;

  const namaChars = [...PORTFOLIO_CONFIG.nama];
  const orbitDots = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const a0 = i * (360 / 7);
    const a1 = a0 + 480;
    const rad = (a1 * Math.PI) / 180;
    const radius = -0.68;
    const ox = (-Math.sin(rad) * radius).toFixed(3);
    const oy = (Math.cos(rad) * radius).toFixed(3);
    const x = ((i - 3) * 0.94).toFixed(3);
    const y = (i % 2 === 0 ? -0.18 : 0.16).toFixed(3);
    return { a0: `${a0.toFixed(1)}deg`, a1: `${a1.toFixed(1)}deg`, ox: `${ox}em`, oy: `${oy}em`, x: `${x}em`, y: `${y}em` };
  });

  return (
    <>
      <div id="landing" aria-hidden="true">
        <div className="signature">
          <div className="signature-name">
            {namaChars.map((ch, i) => (
              <span key={i} className="g" style={{ '--k': i } as React.CSSProperties}>
                {ch === ' ' ? '\u00A0' : ch}
              </span>
            ))}
          </div>
          <small>Web Developer</small>
        </div>
        <div className="orbit">
          {orbitDots.map((dot, i) => (
            <i
              key={i}
              style={
                {
                  '--a0': dot.a0,
                  '--a1': dot.a1,
                  '--ox': dot.ox,
                  '--oy': dot.oy,
                  '--x': dot.x,
                  '--y': dot.y,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: openingScript }} />

      <header className="site-header">
        <nav className="site-nav" aria-label="Navigasi utama">
          <a className="logo" href="#beranda" aria-label={idCopy.aria.logo}>
            GZ
          </a>

          <div className="nav-track" id="navTrack">
            <span className="nav-bubble" id="navBubble" aria-hidden="true" />
            <a className="nav-link is-active" href="#beranda" data-section="beranda">
              Beranda
            </a>
            <a className="nav-link" href="#intro" data-section="intro">
              Tentang
            </a>
            <a className="nav-link" href="#layanan" data-section="layanan">
              Layanan
            </a>
            <a className="nav-link" href="#portofolio" data-section="portofolio">
              Karya
            </a>
            <a className="nav-link" href="#rekam-jejak" data-section="rekam-jejak">
              Rekam Jejak
            </a>
            <a className="nav-link" href="#kontak" data-section="kontak">
              Kontak
            </a>
          </div>

          <div className="nav-right">
            <div className="nav-lang" id="langSwitch" role="group" aria-label={idCopy.aria.langSwitch}>
              <button type="button" className="lang-btn is-active" data-lang="id" aria-pressed="true">
                ID
              </button>
              <button type="button" className="lang-btn" data-lang="en" aria-pressed="false">
                EN
              </button>
            </div>

            <button
              className="nav-burger"
              id="navBurger"
              type="button"
              aria-label={idCopy.aria.burgerOpen}
              aria-expanded="false"
            >
              <span />
              <span />
            </button>
          </div>
        </nav>

        <div className="mobile-drawer" id="mobileDrawer" aria-hidden="true">
          <div className="mobile-links">
            <a className="mobile-link is-active" href="#beranda" data-section="beranda">
              {idCopy.nav.beranda}
            </a>
            <a className="mobile-link" href="#intro" data-section="intro">
              {idCopy.nav.intro}
            </a>
            <a className="mobile-link" href="#layanan" data-section="layanan">
              {idCopy.nav.layanan}
            </a>
            <a className="mobile-link" href="#portofolio" data-section="portofolio">
              {idCopy.nav.portofolio}
            </a>
            <a className="mobile-link" href="#rekam-jejak" data-section="rekam-jejak">
              {idCopy.nav['rekam-jejak']}
            </a>
            <a className="mobile-link" href="#kontak" data-section="kontak">
              {idCopy.nav.kontak}
            </a>
          </div>
          <div className="mobile-lang" role="group" aria-label={idCopy.aria.langSwitch}>
            <button type="button" className="lang-btn is-active" data-lang="id" aria-pressed="true">
              Indonesia
            </button>
            <button type="button" className="lang-btn" data-lang="en" aria-pressed="false">
              English
            </button>
          </div>
        </div>
      </header>

      <main>
        <section id="beranda" data-v="1,2,3,4,5,6,7,8,9,10,11" data-h="590" data-x="1,590;9,132">
          <div id="frTopLeft" className="a fr t lf" data-j={idCopy.hero.frTopLeft}>
            <div>
              <span className="w">
                <span>seorang</span>
              </span>
            </div>
            <div>
              <span className="w">
                <span>Web</span>
              </span>{' '}
              <span className="w">
                <span>Developer</span>
              </span>
            </div>
          </div>
          <div id="frBottomLeft" className="a fr b lf" data-j={idCopy.hero.frBottomLeft}>
            <div>
              <span className="w">
                <span>senang</span>
              </span>{' '}
              <span className="w">
                <span>berbagi</span>
              </span>
            </div>
            <div>
              <span className="w">
                <span>ilmu</span>
              </span>{' '}
              <span className="w">
                <span>dan</span>
              </span>{' '}
              <span className="w">
                <span>cerita</span>
              </span>
            </div>
          </div>
          <div id="frBottomRight" className="a fr b rt" data-j={idCopy.hero.frBottomRight}>
            <div>
              <span className="w">
                <span>dan</span>
              </span>{' '}
              <span className="w">
                <span>berkolaborasi</span>
              </span>
            </div>
            <div>
              <span className="w">
                <span>lintas</span>
              </span>{' '}
              <span className="w">
                <span>disiplin</span>
              </span>
            </div>
          </div>
          <h1 id="heroTitle" className="j hero" aria-label="Saya Ghafarel. Saya mengubah ide jadi produk.">
            <span className="l">
              <span className="w">
                <span>Saya</span>
              </span>{' '}
              <span className="w rr">
                <span>Ghafarel.</span>
              </span>
            </span>
            <span className="l">
              <span className="w">
                <span>Saya</span>
              </span>{' '}
              <span className="w">
                <span>mengubah</span>
              </span>{' '}
              <span className="w rr">
                <span>ide</span>
              </span>
            </span>
            <span className="l">
              <span className="w">
                <span>jadi</span>
              </span>{' '}
              <span className="w rr">
                <span>produk.</span>
              </span>
            </span>
          </h1>
          <div className="por" id="por">
            <img
              className="por-shadow"
              src="/assets/img/bayangan.webp"
              alt=""
              aria-hidden="true"
              width={1000}
              height={790}
              decoding="async"
            />
            <img
              src="/assets/img/potret.webp"
              alt="Potret Ghafarel Zidane"
              width={1000}
              height={790}
              fetchPriority="high"
              decoding="async"
            />
          </div>
        </section>

        <section id="intro" data-v="2,6,10" data-h="252" data-x="2,252;10,252">
          <div className="face">
            <img
              data-src="portrait"
              src="/assets/img/wajah.webp"
              alt="Potret Ghafarel Zidane"
              loading="lazy"
              decoding="async"
            />
          </div>
          <video
            id="desert"
            poster="/assets/gurun.jpg"
            autoPlay
            playsInline
            muted
            loop
            disablePictureInPicture
            preload="none"
            aria-hidden="true"
            data-film="/assets/gurun.mp4"
          />
          <div className="shade" />
          <div className="grain" />
          <div className="a ini" aria-hidden="true">
            GZ
          </div>
          <div className="intro-content">
            <span id="introKicker" className="sec-kicker kicker-dark">
              {idCopy.intro.kicker}
            </span>
            <JHeading id="introTitle" spec={idCopy.intro.title} className="j intro-title" />
            <p id="introCopy" className="r intro-copy">
              {idCopy.intro.copy}
            </p>
          </div>
        </section>

        <div className="statement">
          <p id="manifesto">
            Sebelum menulis satu baris{' '}
            <span className="coin" aria-hidden="true">
              <svg
                viewBox="0 0 32 32"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m10 11-5 5 5 5M22 11l5 5-5 5M18 8l-4 16" />
              </svg>
            </span>
            kode, saya bertanya, “Bagian mana yang paling merepotkan?” Dari situ, saya merancang cara yang
            lebih sederhana.
          </p>
        </div>

        <section id="layanan" className="sec-pad sec-light">
          <div className="container">
            <div className="sec-head">
              <div>
                <span id="layananKicker" className="sec-kicker">
                  {idCopy.layanan.kicker}
                </span>
                <JHeading id="layananTitle" spec={idCopy.layanan.title} className="j sec-title" />
              </div>
              <p id="layananDesc" className="r sec-desc">
                {idCopy.layanan.desc}
              </p>
            </div>
            <div className="row4" id="svc">
              {idCopy.layanan.items.map((item, i) => (
                <div key={item[0]} className="sv r" style={{ '--d': i } as React.CSSProperties}>
                  <em>0{i + 1}</em>
                  <div>
                    <h3>{item[0]}</h3>
                    <p>{item[1]}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="portofolio" aria-labelledby="libraryTitle">
          <div className="press">
            <h2 id="libraryTitle">
              <span className="sr-only">03 — </span>Karya Pilihan
            </h2>
            <div id="editions" role="group" aria-label="Pilih proyek" />
          </div>
          <div className="ground" />
          <div id="cases" role="region" aria-label="Rak karya">
            {!karya.length ? 'Belum ada karya yang ditampilkan.' : null}
          </div>
          <div id="leaf" />
          <div className="shelfNav">
            <button type="button" id="prevVolume" aria-label="Buku sebelumnya">
              ←
            </button>
            <button type="button" id="volume" aria-live="polite" aria-label={idCopy.aria.activeProject} />
            <button type="button" id="nextVolume" aria-label="Buku berikutnya">
              →
            </button>
          </div>
          <button id="shelfBack" type="button">
            ← Kembali
          </button>
          <article id="story" aria-live="polite" inert>
            <div className="bookMeta" />
            <h3 />
            <div className="excerpt" tabIndex={0}>
              <p />
              <small />
            </div>
            <div className="actions">
              <a id="visit" target="_blank" rel="noopener noreferrer">
                Kunjungi Website ↗
              </a>
              <button type="button" id="more" aria-label="Proyek berikutnya">
                →
              </button>
            </div>
          </article>
        </section>

        <section id="rekam-jejak" className="sec-pad sec-light">
          <div className="container">
            <div className="sec-head">
              <div>
                <span id="rekamKicker" className="sec-kicker">
                  {idCopy.rekam.kicker}
                </span>
                <JHeading id="rekamTitle" spec={idCopy.rekam.title} className="j sec-title" />
              </div>
              <p id="rekamDesc" className="r sec-desc">
                {idCopy.rekam.desc}
              </p>
            </div>
            <div
              className="table-wrap"
              id="tbl"
              role={rekamList.length ? 'table' : undefined}
              aria-label={rekamList.length ? idCopy.rekam.tableLabel : undefined}
            >
              {!rekamList.length ? (
                idCopy.rekam.empty
              ) : (
                <>
                  <div className="tr th" role="row">
                    <span role="columnheader">{idCopy.rekam.headers[0]}</span>
                    <span role="columnheader">{idCopy.rekam.headers[1]}</span>
                    <span role="columnheader">{idCopy.rekam.headers[2]}</span>
                    <span role="columnheader">{idCopy.rekam.headers[3]}</span>
                    <span role="columnheader" className="im">
                      {idCopy.rekam.headers[4]}
                    </span>
                  </div>
                  {rekamList.map((r, idx) => {
                    const hasUrl = Boolean(r.url && r.url !== '#');
                    return (
                      <div key={`${r.proyek}-${idx}`} className="tr" role="row" data-rekam-idx={idx}>
                        <span className="nm" role="cell">
                          {hasUrl ? (
                            <a href={r.url} target="_blank" rel="noopener">
                              {r.proyek}
                            </a>
                          ) : (
                            r.proyek
                          )}
                        </span>
                        <span className="muted tr-year" role="cell">
                          {r.tahun}
                        </span>
                        <span className="tr-role" role="cell">
                          {r.peran}
                        </span>
                        <span className="muted tr-contrib" role="cell">
                          {r.kontribusi}
                        </span>
                        <div className="im" role="cell">
                          <strong>{r.hasil}</strong>
                          <small>{r.keterangan}</small>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </section>

        <section id="kontak" className="sec-pad sec-dark">
          <div className="container">
            <span id="kontakKicker" className="sec-kicker kicker-dark">
              {idCopy.kontak.kicker}
            </span>
            <div className="kontak-grid">
              <div className="kontak-info">
                <JHeading id="kontakTitle" spec={idCopy.kontak.title} className="j kontak-title" />
                <p id="kontakSub" className="r kontak-sub">
                  {idCopy.kontak.sub}
                </p>
                <div className="kontak-direct">
                  <span id="emailLabel" className="kontak-label">
                    {idCopy.kontak.emailLabel}
                  </span>
                  <a className="kontak-email" id="ml" href={`mailto:${settings.email}`}>
                    {settings.email}
                  </a>
                </div>
              </div>

              <form className="kontak-form" id="contactForm">
                <label id="msgLabel" htmlFor="msg">
                  {idCopy.kontak.msgLabel}
                </label>
                <textarea id="msg" required placeholder={idCopy.kontak.msgPlaceholder} />
                <div className="form-actions">
                  <button id="contactSubmit" type="submit">
                    {idCopy.kontak.submit}
                  </button>
                  <span id="contactNote" className="form-note">
                    {idCopy.kontak.note}
                  </span>
                </div>
              </form>
            </div>

            <div className="mark" id="mark" aria-hidden="true">
              <span>{PORTFOLIO_CONFIG.nama}</span>
            </div>
            <footer className="foot" id="foot">
              <a
                id="footerInstagram"
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Instagram
              </a>
              <span id="footerCopyright">
                © {year} {PORTFOLIO_CONFIG.nama}
              </span>
            </footer>
            <div className="owner-link">{isAdmin ? <a href="/admin">Admin</a> : null}</div>
          </div>
        </section>
      </main>

      <button id="magic" type="button" aria-pressed="false">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M9.5 3.5C10.8 10.5 11.4 11.6 18 13c-6.6 1.4-7.2 2.5-8.5 9.5C8.3 15.5 7.6 14.4 1 13c6.6-1.4 7.3-2.5 8.5-9.5ZM19 1c.65 3.45.95 4.08 4.5 5C20 6.9 19.65 7.55 19 11c-.7-3.45-1-4.1-4.5-5 3.5-.92 3.8-1.55 4.5-5Z" />
        </svg>
        <span>Do The Magic?</span>
      </button>

      <div id="spell" role="dialog" aria-modal="true" aria-label="Do The Magic?" hidden>
        <canvas aria-hidden="true" />
        <p>
          <span>What&apos;comes next doesn't</span>
          <span>exist yet.</span>
          <span>That's why I build it.</span>
        </p>
        <strong>code with ghafarel</strong>
        <button id="skip" type="button">
          Lewati ↗
        </button>
      </div>

      <PortfolioClient karya={karya} settings={settings} />
    </>
  );
}
