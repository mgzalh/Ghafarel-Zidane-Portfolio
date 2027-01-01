import type { KaryaRecord, SiteSettings } from '@/lib/types';
import { mapRekamJejak, PORTFOLIO_CONFIG, splitJLines, toWhatsappDigits } from './config';
import {
  ensureProjectTranslations,
  LANG_STORAGE_KEY,
  PORTFOLIO_I18N,
  translateProjectText,
  type PortfolioLang,
} from './i18n';

function createGrainTextureUrl(): string {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return 'none';
  const img = ctx.createImageData(size, size);
  const d = img.data;
  let seed = 42197;
  for (let i = 0; i < d.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const v = ((seed >>> 24) & 255) > 138 ? 225 : 28;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 36;
  }
  ctx.putImageData(img, 0, 0);
  return `url("${c.toDataURL('image/png')}")`;
}

function scheduleIdle(cb: () => void, timeout = 600): void {
  if ('requestIdleCallback' in window) {
    (window as Window & { requestIdleCallback: (fn: () => void, opt?: { timeout: number }) => number }).requestIdleCallback(
      cb,
      { timeout }
    );
  } else {
    setTimeout(cb, 16);
  }
}

export function bootPortfolio(karyaList: KaryaRecord[], settings: SiteSettings): void {
  const root = document.documentElement;
  if (root.dataset.gzBooted === '1') return;
  root.dataset.gzBooted = '1';
  root.classList.add('js');

  const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);
  const $$ = <T extends Element = HTMLElement>(s: string, e: ParentNode = document) => [
    ...e.querySelectorAll<T>(s),
  ];

  const phone = () => innerWidth < 821;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let currentLang: PortfolioLang = 'id';
  let isMagicActive = false;
  let refreshShelfLanguage: (() => void) | undefined;
  let statementRevealed = false;
  let statementInitialized = false;
  let statementObserver: IntersectionObserver | undefined;
  const rekamList = mapRekamJejak(karyaList);
  const coinTemplate = $<HTMLElement>('#manifesto .coin')?.cloneNode(true) as HTMLElement | undefined;

  const contactForm = $<HTMLFormElement>('#contactForm');
  if (contactForm) {
    contactForm.onsubmit = (e) => {
      e.preventDefault();
      const msgInput = $<HTMLTextAreaElement>('#msg');
      const msg = (msgInput?.value || '').trim();
      if (!msg) {
        msgInput?.focus();
        return;
      }
      const waDigits = toWhatsappDigits(settings.whatsappNumber);
      const waUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`;
      const popup = window.open(waUrl, '_blank', 'noopener,noreferrer');
      if (!popup) location.href = waUrl;
    };
  }

  const existingPortrait = $<HTMLImageElement>('#por img:not(.por-shadow)');
  const portraitImage = existingPortrait || new Image();
  if (!existingPortrait) {
    portraitImage.alt = `Potret ${PORTFOLIO_CONFIG.nama}`;
    portraitImage.src = PORTFOLIO_CONFIG.portrait;
    $('#por')?.append(portraitImage);
  }

  // Hydrate [data-j] headings (only those not already pre-rendered on SSR)
  $$('[data-j]').forEach((el) => {
    if (el.children.length) return;
    const hero = el.classList.contains('hero');
    const small = el.closest('.fr');
    if (hero) el.setAttribute('aria-label', (el.dataset.j || '').replaceAll('/', ' '));
    let n = el.closest('.fr') ? $$('.fr .w').length : 0;
    el.innerHTML = (el.dataset.j || '')
      .split('/')
      .map((line, li) => {
        const ws = line.split(' ');
        const h = ws.map((w, wi) => {
          const g = w[0] === '*';
          return `<span class="w${hero && wi && wi === ws.length - 1 ? ' rr' : ''}"><span class="${g ? 'c' : ''}" style="--d:${hero ? li * 80 + wi * 40 : n++}">${g ? w.slice(1) : w}</span></span>`;
        });
        return small ? `<div>${h.join(' ')}</div>` : `<span class="l">${h.join(' ')}</span>`;
      })
      .join('');
  });

  const mk = $('#mark');
  if (mk && !mk.children.length) {
    mk.innerHTML =
      '<span>' +
      [...PORTFOLIO_CONFIG.nama]
        .map((c, i) => `<span class="w"><span style="--d:${i}">${c === ' ' ? '&nbsp;' : c}</span></span>`)
        .join('') +
      '</span>';
    mk.firstElementChild?.setAttribute('aria-hidden', 'true');
    mk.setAttribute('aria-label', PORTFOLIO_CONFIG.nama);
  }

  function grids(): void {
    const p = phone();
    const col = (n: number) => (p ? `calc(var(--u)*${16 + n * 89.5})` : `calc(var(--u)*${40 + n * 113.333})`);
    const map = (n: number) => (p ? Math.round(n / 3) : n);
    $$('section[data-v]').forEach((s) => {
      let g = s.querySelector(':scope>.grid');
      if (!g) {
        g = document.createElement('div');
        g.className = 'grid';
        g.setAttribute('aria-hidden', 'true');
        s.prepend(g);
        if (s.id === 'intro') s.insertBefore(g, s.querySelector('.ini'));
      }
      const list = (a?: string) => (a ? a.split(',').map(Number) : []);
      g.innerHTML =
        list(s.dataset.v)
          .map((n, i) => `<i class="v" style="left:${col(map(n))};--d:${i}"></i>`)
          .join('') +
        list(s.dataset.h)
          .map((y) => `<i class="h" style="top:${p ? '62%' : `calc(var(--u)*${y})`}"></i>`)
          .join('') +
        (s.dataset.x || '')
          .split(';')
          .filter(Boolean)
          .map((c) => {
            const [n, y] = c.split(',');
            return `<b style="left:${col(map(+n))};top:${p ? '62%' : `calc(var(--u)*${y})`}"></b>`;
          })
          .join('');
    });
  }

  function fit(): void {
    const t = mk?.firstElementChild as HTMLElement | null;
    if (!mk || !t) return;
    mk.style.fontSize = '100px';
    const w = t.getBoundingClientRect().width;
    const maxW = mk.clientWidth * 0.99;
    if (w > 0 && maxW > 0) mk.style.fontSize = (100 * maxW) / w + 'px';
  }

  function sizeHero(): void {
    const heading = $('.hero');
    if (!heading) return;
    heading.style.removeProperty('--hero-size');
    if (!phone()) return;
    const size = parseFloat(getComputedStyle(heading).fontSize);
    let scale = 1;
    for (const line of $$('.l', heading)) {
      const words = $$('.w', line);
      const width = words.reduce((w, word) => w + word.offsetWidth, 0) + (words.length - 1) * size * 0.24;
      scale = Math.min(scale, line.clientWidth / width);
    }
    heading.style.setProperty('--hero-size', size * scale + 'px');
  }

  let statementFrame = 0;

  function setupStatement(lang: PortfolioLang = currentLang, forceInk = false) {
    const para = $('#manifesto');
    if (!para) return;
    statementInitialized = true;
    cancelAnimationFrame(statementFrame);
    statementFrame = 0;
    statementObserver?.disconnect();

    const copy = PORTFOLIO_I18N[lang].manifesto;
    const coinNode =
      (coinTemplate?.cloneNode(true) as HTMLElement | undefined) || para.querySelector<HTMLElement>('.coin');

    if (calm || !('IntersectionObserver' in window)) {
      const nodes: Array<string | Node> = [copy.before];
      if (coinNode) nodes.push(coinNode);
      nodes.push(copy.after);
      para.replaceChildren(...nodes);
      return;
    }

    const original = document.createElement('span');
    original.className = 'sr-only';
    original.textContent = `${copy.before}${copy.after}`;
    const display = document.createElement('span');
    display.setAttribute('aria-hidden', 'true');
    display.className = 'statement-text';
    const steps: Element[] = [];
    let word: HTMLSpanElement | null = null;

    const appendText = (text: string) => {
      for (const ch of text) {
        if (/\s/.test(ch)) {
          if (word) display.append(word);
          word = null;
          display.append(' ');
        } else {
          if (!word) word = document.createElement('span');
          const character = document.createElement('b');
          character.textContent = ch;
          word.append(character);
          steps.push(character);
        }
      }
    };

    appendText(copy.before);
    if (coinNode) {
      if (!word) word = document.createElement('span');
      coinNode.classList.remove('ink');
      word.append(coinNode);
      steps.push(coinNode);
    }
    appendText(copy.after);
    if (word) display.append(word);
    para.replaceChildren(original, display);

    let index = 0;
    if (forceInk) {
      for (const step of steps) step.classList.add('ink');
      index = steps.length;
    }

    const reset = () => {
      cancelAnimationFrame(statementFrame);
      statementFrame = 0;
      index = 0;
      statementRevealed = false;
      for (const step of steps) step.classList.remove('ink');
    };
    const play = () => {
      if (statementFrame || index) return;
      statementRevealed = true;
      const startAt = performance.now() + 90;
      function tick(now: number) {
        const stop = Math.min(steps.length, Math.max(0, Math.ceil(((now - startAt) / 2920) * steps.length)));
        while (index < stop) steps[index++].classList.add('ink');
        statementFrame = index < steps.length ? requestAnimationFrame(tick) : 0;
      }
      statementFrame = requestAnimationFrame(tick);
    };
    statementObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.33 || (entry.isIntersecting && entry.intersectionRect.height >= innerHeight * 0.48)) {
          play();
        } else if (!entry.isIntersecting) {
          reset();
        }
      },
      { threshold: [0, 0.12, 0.22, 0.33, 0.45, 0.65, 1] }
    );
    statementObserver.observe(para);
  }

  const tween = (ms: number, f: (v: number, k: number) => void) => {
    let t0: number | undefined;
    requestAnimationFrame(function step(t) {
      t0 ??= t;
      const k = Math.min((t - t0) / ms, 1);
      f(1 - (1 - k) ** 3, k);
      if (k < 1) requestAnimationFrame(step);
    });
  };

  function count(row: Element) {
    const s = row.querySelector('strong');
    const t = s?.textContent;
    const m = t?.match(/^(\+?)(\d+)(%?)$/);
    if (m && (m[1] || m[3]) && !calm && s) {
      tween(1200, (v) => {
        s.textContent = m[1] + Math.round(v * Number(m[2])) + m[3];
      });
    }
  }

  const see = (els: Element[], margin: number, fn: (el: Element) => void) => {
    const o = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            o.unobserve(e.target);
            fn(e.target);
          }
        }),
      { rootMargin: `0px 0px -${margin}% 0px` }
    );
    els.forEach((e) => o.observe(e));
  };

  function start(): void {
    document.body.classList.add('go');
    see($$('h2[data-j],h3[data-j],.r,.tr:not(.th),.grid'), 10, (e) => {
      if (!e.closest('#intro')) e.classList.add('in');
      if (e.matches('.tr')) count(e);
    });
    const intro = $('#intro');
    if (intro) {
      see([intro], 25, (e) => {
        e.classList.add('in');
        $$('.r', e).forEach((p) => {
          p.style.transitionDelay = '.5s';
          p.classList.add('in');
        });
        $$('.w>span', e).forEach((w, i) => {
          w.style.transitionDelay = 200 + i * 40 + 'ms';
        });
      });
      new IntersectionObserver(([e]) => e.target.classList.toggle('live', e.isIntersecting)).observe(intro);
    }
    if (mk) see([mk], 5, (e) => e.classList.add('in'));
  }

  setTimeout(() => {
    start();
    scheduleIdle(() => {
      grids();
      scheduleIdle(() => {
        sizeHero();
        if (!phone()) {
          refreshScrollMetrics();
          setActiveSection('beranda');
        }
      }, 400);
    }, 400);
  }, 2150);

  if (mk && 'IntersectionObserver' in window) {
    const markObs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          markObs.disconnect();
          fit();
        }
      },
      { rootMargin: '400px 0px' }
    );
    markObs.observe(mk);
  } else if (mk) {
    scheduleIdle(fit, 2400);
  }

  scheduleIdle(() => {
    root.style.setProperty('--n', createGrainTextureUrl());
    const manifesto = $('#manifesto');
    if (manifesto && !statementInitialized && 'IntersectionObserver' in window) {
      const mo = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            mo.disconnect();
            if (!statementInitialized) setupStatement(currentLang);
          }
        },
        { rootMargin: '250px 0px' }
      );
      mo.observe(manifesto);
    }
  }, 1600);

  const navTrack = $('#navTrack');
  const navBubble = $('#navBubble');
  const navLinks = navTrack ? $$<HTMLAnchorElement>('.nav-link', navTrack) : [];
  const mobileLinks = $$<HTMLAnchorElement>('.mobile-link');
  const navBurger = $('#navBurger');
  const mobileDrawer = $('#mobileDrawer');
  const trackedSections = ['beranda', 'intro', 'layanan', 'portofolio', 'rekam-jejak', 'kontak']
    .map((id) => document.getElementById(id))
    .filter((el): el is HTMLElement => Boolean(el));

  let activeSection = 'beranda';
  let lockSpyUntil = 0;
  let cachedOffsets: Array<{ id: string; top: number }> = [];
  let cachedMaxBottom = 0;
  let navMetrics: Array<{ left: number; width: number }> = [];

  function refreshScrollMetrics() {
    cachedOffsets = trackedSections.map((sec) => ({ id: sec.id, top: sec.offsetTop }));
    cachedMaxBottom = root.scrollHeight - 40;
    navMetrics = navLinks.map((l) => ({ left: l.offsetLeft, width: l.offsetWidth }));
  }

  function moveBubbleToIndex(idx: number) {
    if (!navBubble || idx < 0 || !navMetrics[idx] || !navMetrics[idx].width) return;
    navBubble.style.setProperty('--bx', `${navMetrics[idx].left}px`);
    navBubble.style.width = `${navMetrics[idx].width}px`;
    navBubble.style.opacity = '1';
  }

  function setActiveSection(id: string, { pulse = false } = {}) {
    activeSection = id;
    let targetIdx = -1;
    navLinks.forEach((link, idx) => {
      const match = link.dataset.section === id;
      link.classList.toggle('is-active', match);
      if (match) targetIdx = idx;
    });
    mobileLinks.forEach((link) => {
      link.classList.toggle('is-active', link.dataset.section === id);
    });
    if (targetIdx >= 0) {
      moveBubbleToIndex(targetIdx);
      if (pulse && !calm && navBubble) {
        navBubble.classList.add('is-clicking');
        setTimeout(() => navBubble.classList.remove('is-clicking'), 220);
      }
    }
  }

  navLinks.forEach((link, idx) => {
    link.addEventListener('pointerenter', () => {
      navLinks.forEach((l) => l.classList.remove('is-hovered'));
      link.classList.add('is-hovered');
      if (!navMetrics.length) refreshScrollMetrics();
      moveBubbleToIndex(idx);
    });
    link.addEventListener('focus', () => {
      if (!navMetrics.length) refreshScrollMetrics();
      moveBubbleToIndex(idx);
    });
    link.addEventListener('click', () => {
      lockSpyUntil = performance.now() + 750;
      setActiveSection(link.dataset.section || 'beranda', { pulse: true });
    });
  });

  if (navTrack) {
    navTrack.addEventListener('pointerleave', () => {
      navLinks.forEach((l) => l.classList.remove('is-hovered'));
      const idx = navLinks.findIndex((l) => l.dataset.section === activeSection);
      if (idx >= 0) moveBubbleToIndex(idx);
    });
  }

  const navLogo = $('.site-nav .logo');
  if (navLogo) {
    navLogo.addEventListener('click', () => {
      lockSpyUntil = performance.now() + 750;
      setActiveSection('beranda', { pulse: true });
    });
  }

  function renderHeadingSpec(el: HTMLElement | null, spec: string): void {
    if (!el) return;
    const lines = splitJLines(spec);
    el.innerHTML = lines
      .map(
        (words) =>
          `<span class="l">${words
            .map((w) => `<span${w.accent ? ' class="c"' : ''}>${w.text}</span>`)
            .join(' ')}</span>`
      )
      .join('');
  }

  function renderHeroHeadline(el: HTMLElement | null, spec: string): void {
    if (!el) return;
    const lines = splitJLines(spec);
    el.setAttribute('aria-label', spec.replaceAll('/', ' '));
    el.innerHTML = lines
      .map(
        (words) =>
          `<span class="l">${words
            .map(
              (w, wi) =>
                `<span class="w${wi && wi === words.length - 1 ? ' rr' : ''}"><span>${w.text}</span></span>`
            )
            .join(' ')}</span>`
      )
      .join('');
  }

  function renderCornerLabel(el: HTMLElement | null, spec: string): void {
    if (!el) return;
    el.dataset.j = spec;
    const html = spec
      .split('/')
      .map(
        (line) =>
          `<div>${line
            .split(' ')
            .map((word) => `<span class="w"><span>${word}</span></span>`)
            .join(' ')}</div>`
      )
      .join('');
    el.innerHTML = html;
  }

  function renderRekamRows(lang: PortfolioLang): void {
    const tbl = $('#tbl');
    if (!tbl) return;
    const t = PORTFOLIO_I18N[lang];
    if (rekamList.length) tbl.setAttribute('aria-label', t.rekam.tableLabel);
    if (!rekamList.length) {
      tbl.textContent = t.rekam.empty;
      return;
    }
    $$('.tr.th span', tbl).forEach((cell, idx) => {
      if (t.rekam.headers[idx]) cell.textContent = t.rekam.headers[idx];
    });
    $$<HTMLElement>('.tr[data-rekam-idx]', tbl).forEach((row) => {
      const item = rekamList[Number(row.dataset.rekamIdx)];
      if (!item) return;
      const role = row.querySelector('.tr-role');
      const contrib = row.querySelector('.tr-contrib');
      const resStrong = row.querySelector('.im strong');
      const resSmall = row.querySelector('.im small');
      if (role) role.textContent = translateProjectText(item.peran, lang);
      if (contrib) contrib.textContent = translateProjectText(item.kontribusi, lang);
      if (resStrong) resStrong.textContent = translateProjectText(item.hasil, lang);
      if (resSmall) resSmall.textContent = translateProjectText(item.keterangan, lang);
    });
  }

  function applyLanguage(lang: PortfolioLang): void {
    currentLang = lang;
    root.lang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {}

    const t = PORTFOLIO_I18N[lang];
    document.title = t.docTitle;

    $$<HTMLButtonElement>('.lang-btn[data-lang]').forEach((btn) => {
      const selected = btn.dataset.lang === lang;
      btn.classList.toggle('is-active', selected);
      btn.setAttribute('aria-pressed', String(selected));
    });

    $('.site-nav')?.setAttribute('aria-label', t.aria.mainNav);
    $('.logo')?.setAttribute('aria-label', t.aria.logo);
    $('#langSwitch')?.setAttribute('aria-label', t.aria.langSwitch);
    $('.mobile-lang')?.setAttribute('aria-label', t.aria.langSwitch);

    navLinks.forEach((link) => {
      const key = link.dataset.section as keyof typeof t.nav | undefined;
      if (key && t.nav[key]) link.textContent = t.nav[key];
    });
    mobileLinks.forEach((link) => {
      const key = link.dataset.section as keyof typeof t.nav | undefined;
      if (key && t.nav[key]) link.textContent = t.nav[key];
    });

    if (navBurger) {
      const isOpen = mobileDrawer?.classList.contains('is-open');
      navBurger.setAttribute('aria-label', isOpen ? t.aria.burgerClose : t.aria.burgerOpen);
    }

    renderCornerLabel($('#frTopLeft'), t.hero.frTopLeft);
    renderCornerLabel($('#frBottomLeft'), t.hero.frBottomLeft);
    renderCornerLabel($('#frBottomRight'), t.hero.frBottomRight);
    renderHeroHeadline($('#heroTitle'), t.hero.headline);
    sizeHero();
    portraitImage.alt = t.aria.portraitAlt;

    const setText = (selector: string, value: string) => {
      const el = $(selector);
      if (el) el.textContent = value;
    };

    setText('#introKicker', t.intro.kicker);
    renderHeadingSpec($('#introTitle'), t.intro.title);
    setText('#introCopy', t.intro.copy);

    setupStatement(lang, statementRevealed || Boolean($('#manifesto .ink')));

    setText('#layananKicker', t.layanan.kicker);
    renderHeadingSpec($('#layananTitle'), t.layanan.title);
    setText('#layananDesc', t.layanan.desc);
    $$('#svc .sv').forEach((card, idx) => {
      const item = t.layanan.items[idx];
      if (!item) return;
      const h3 = card.querySelector('h3');
      const p = card.querySelector('p');
      if (h3) h3.textContent = item[0];
      if (p) p.textContent = item[1];
    });

    const libTitle = $('#libraryTitle');
    if (libTitle) {
      libTitle.innerHTML = `<span class="sr-only">${PORTFOLIO_I18N.id.portofolio.title === t.portofolio.title ? '03 — ' : '03 — '}</span>${t.portofolio.title}`;
    }
    $('#editions')?.setAttribute('aria-label', t.aria.selectProject);
    $('#cases')?.setAttribute('aria-label', t.aria.projectShelf);
    $('#volume')?.setAttribute('aria-label', t.aria.activeProject);
    $('#prevVolume')?.setAttribute('aria-label', t.aria.prevBook);
    $('#nextVolume')?.setAttribute('aria-label', t.aria.nextBook);
    $('#more')?.setAttribute('aria-label', t.aria.nextProject);
    setText('#shelfBack', t.portofolio.back);
    setText('#visit', t.portofolio.visit);
    if (!karyaList.length) setText('#cases', t.portofolio.empty);
    refreshShelfLanguage?.();

    setText('#rekamKicker', t.rekam.kicker);
    renderHeadingSpec($('#rekamTitle'), t.rekam.title);
    setText('#rekamDesc', t.rekam.desc);
    renderRekamRows(lang);

    setText('#kontakKicker', t.kontak.kicker);
    renderHeadingSpec($('#kontakTitle'), t.kontak.title);
    setText('#kontakSub', t.kontak.sub);
    setText('#emailLabel', t.kontak.emailLabel);
    setText('#msgLabel', t.kontak.msgLabel);
    const msgBox = $<HTMLTextAreaElement>('#msg');
    if (msgBox) msgBox.placeholder = t.kontak.msgPlaceholder;
    setText('#contactSubmit', t.kontak.submit);
    setText('#contactNote', t.kontak.note);

    setText('#magic span', isMagicActive ? t.magic.back : t.magic.default);
    setText('#skip', t.magic.skip);

    refreshScrollMetrics();
    const activeIdx = navLinks.findIndex((l) => l.dataset.section === activeSection);
    if (activeIdx >= 0) moveBubbleToIndex(activeIdx);

    if (lang === 'en') {
      void ensureProjectTranslations(karyaList, 'en').then((updated) => {
        if (updated && currentLang === 'en') {
          renderRekamRows('en');
          refreshShelfLanguage?.();
          refreshScrollMetrics();
        }
      });
    }
  }

  $$<HTMLButtonElement>('.lang-btn[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.lang === 'en' ? 'en' : 'id';
      if (next !== currentLang) applyLanguage(next);
      if (mobileDrawer?.classList.contains('is-open')) {
        mobileDrawer.classList.remove('is-open');
        navBurger?.setAttribute('aria-expanded', 'false');
        mobileDrawer.setAttribute('aria-hidden', 'true');
      }
    });
  });

  try {
    if (localStorage.getItem(LANG_STORAGE_KEY) === 'en') {
      applyLanguage('en');
    }
  } catch {}

  if (navBurger && mobileDrawer) {
    navBurger.addEventListener('click', () => {
      const open = !mobileDrawer.classList.contains('is-open');
      mobileDrawer.classList.toggle('is-open', open);
      navBurger.setAttribute('aria-expanded', String(open));
      navBurger.setAttribute(
        'aria-label',
        open ? PORTFOLIO_I18N[currentLang].aria.burgerClose : PORTFOLIO_I18N[currentLang].aria.burgerOpen
      );
      mobileDrawer.setAttribute('aria-hidden', String(!open));
    });
    mobileLinks.forEach((link) => {
      link.addEventListener('click', () => {
        lockSpyUntil = performance.now() + 750;
        setActiveSection(link.dataset.section || 'beranda');
        mobileDrawer.classList.remove('is-open');
        navBurger.setAttribute('aria-expanded', 'false');
        navBurger.setAttribute('aria-label', PORTFOLIO_I18N[currentLang].aria.burgerOpen);
        mobileDrawer.setAttribute('aria-hidden', 'true');
      });
    });
  }

  function updateActiveByScroll() {
    if (performance.now() < lockSpyUntil) return;
    if (!cachedOffsets.length) refreshScrollMetrics();
    if (scrollY + innerHeight >= cachedMaxBottom) {
      if (activeSection !== 'kontak') setActiveSection('kontak');
      return;
    }
    const pivot = scrollY + innerHeight * 0.35;
    let currentId = cachedOffsets[0]?.id || 'beranda';
    for (const sec of cachedOffsets) {
      if (sec.top <= pivot) currentId = sec.id;
    }
    if (currentId !== activeSection) setActiveSection(currentId);
  }

  let scrollSpyRaf = 0;
  addEventListener(
    'scroll',
    () => {
      if (scrollSpyRaf) return;
      scrollSpyRaf = requestAnimationFrame(() => {
        scrollSpyRaf = 0;
        updateActiveByScroll();
      });
    },
    { passive: true }
  );

  let layoutResizeTimer: ReturnType<typeof setTimeout>;
  addEventListener('resize', () => {
    clearTimeout(layoutResizeTimer);
    layoutResizeTimer = setTimeout(() => {
      grids();
      fit();
      sizeHero();
      refreshScrollMetrics();
      const idx = navLinks.findIndex((l) => l.dataset.section === activeSection);
      if (idx >= 0) moveBubbleToIndex(idx);
    }, 120);
  });

  document.fonts.ready.then(() => {
    if (phone()) return;
    scheduleIdle(() => {
      refreshScrollMetrics();
      const idx = navLinks.findIndex((l) => l.dataset.section === activeSection);
      if (idx >= 0) moveBubbleToIndex(idx);
    }, 500);
  });

  const go = (y: number) => {
    window.scrollTo({
      top: Math.max(0, Math.min(root.scrollHeight - innerHeight, y)),
      behavior: calm ? 'auto' : 'smooth',
    });
  };

  $$<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
    a.addEventListener('click', (e) => {
      const t = a.hash ? $(a.hash) : null;
      if (!t) return;
      e.preventDefault();
      const offset = a.hash === '#beranda' ? 0 : a.hash === '#portofolio' ? 76 : 68;
      go(t.getBoundingClientRect().top + scrollY - offset);
      if (window.self === window.top) history.replaceState(null, '', a.hash);
    })
  );

  let partikelLoaded = false;
  const loadPartikel = (immediate = false) => {
    if (partikelLoaded) return;
    partikelLoaded = true;
    import('./partikel').then(({ initPartikel }) => initPartikel(immediate));
  };
  const heroEl = $('#beranda');
  heroEl?.addEventListener('pointermove', () => loadPartikel(true), { once: true, passive: true });
  heroEl?.addEventListener('pointerdown', () => loadPartikel(true), { once: true, passive: true });
  scheduleIdle(() => loadPartikel(false), 1800);

  let onMagicChange: ((value: boolean) => void) | undefined;

  (() => {
    const hero = $('#beranda')!;
    const btn = $<HTMLButtonElement>('#magic')!;
    const screen = $('#spell')!;
    const skip = $<HTMLButtonElement>('#skip')!;
    const canvas = $<HTMLCanvasElement>('#spell canvas')!;
    const ctx = canvas.getContext('2d')!;
    const lines = $$('#spell p span');
    const caption = $('#spell strong')!;
    const film = $<HTMLVideoElement>('#desert')!;
    const warm = '/assets/img/potret-jingga.webp';
    let active = false;
    let running = false;
    let frame = 0;

    function playback() {
      if (!active) film.pause();
      else if (!document.hidden) film.play().catch(() => {});
    }
    document.addEventListener('visibilitychange', playback);

    let driftRaf = 0;
    function drift() {
      if (!active || calm) return;
      const b = $('#intro')!.getBoundingClientRect();
      if (b.bottom < 0 || b.top > innerHeight) return;
      film.style.setProperty('--drift', ((innerHeight - b.top) / (innerHeight + b.height) - 0.5) * 4 + '%');
    }
    addEventListener(
      'scroll',
      () => {
        if (!active || calm || driftRaf) return;
        driftRaf = requestAnimationFrame(() => {
          driftRaf = 0;
          drift();
        });
      },
      { passive: true }
    );

    let pointerRaf = 0;
    let pointerX = 0;
    let pointerY = 0;
    hero.addEventListener(
      'pointermove',
      (e) => {
        if (!active || calm) return;
        pointerX = e.clientX;
        pointerY = e.clientY;
        if (pointerRaf) return;
        pointerRaf = requestAnimationFrame(() => {
          pointerRaf = 0;
          hero.style.setProperty('--mx', 12 + (pointerX / innerWidth) * 40 + '%');
          hero.style.setProperty('--my', 50 + (pointerY / innerHeight) * 40 + '%');
        });
      },
      { passive: true }
    );

    function apply(value: boolean) {
      active = value;
      isMagicActive = value;
      root.classList.toggle('magic', value);
      btn.setAttribute('aria-pressed', String(value));
      btn.querySelector('span')!.textContent = value
        ? PORTFOLIO_I18N[currentLang].magic.back
        : PORTFOLIO_I18N[currentLang].magic.default;
      portraitImage.src = value ? warm : PORTFOLIO_CONFIG.portrait;
      onMagicChange?.(value);
      if (value && !calm && !$('.sparks')) {
        const particles = document.createElement('div');
        particles.className = 'sparks';
        particles.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 65; i++) {
          const dot = document.createElement('i');
          const s = Math.random() * 2.2 + 1;
          Object.assign(dot.style, {
            left: Math.random() * 96 + '%',
            top: Math.random() * 96 + '%',
            width: s + 'px',
            height: s + 'px',
            animationDuration: Math.random() * 6 + 4 + 's',
            animationDelay: -Math.random() * 12 + 's',
          });
          particles.append(dot);
        }
        hero.append(particles);
      }
      if (value) {
        if (!film.hasAttribute('src')) {
          film.muted = true;
          film.src = film.dataset.film || '/assets/gurun.mp4';
        }
        if (window.self === window.top && location.hash) history.replaceState(null, '', '#beranda');
        scrollTo(0, 0);
        drift();
      }
      playback();
    }

    const smooth = (a: number, b: number, t: number) => {
      const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
      return x * x * (3 - 2 * x);
    };

    function sample(w: number, h: number, logo = false) {
      const source = document.createElement('canvas');
      const scale = Math.min(1, 1280 / w, 1080 / h);
      source.width = w * scale;
      source.height = h * scale;
      const c = source.getContext('2d', { willReadFrequently: true })!;
      c.scale(scale, scale);
      c.fillStyle = '#000';
      if (logo) {
        const size = Math.min(w * 0.51, h * 0.48);
        c.textBaseline = 'middle';
        c.textAlign = 'center';
        c.font = `700 ${size}px "Space Grotesk",sans-serif`;
        c.letterSpacing = `${-size * 0.055}px`;
        c.translate(w * 0.49, h * 0.47);
        c.transform(1, 0, -0.18, 1, 0, 0);
        c.fillText('GZ', 0, 0);
      } else {
        for (const el of $$('#beranda .grid i,#magic,.site-nav,#por img,#beranda .w>span')) {
          const b = el.getBoundingClientRect();
          if (b.bottom < 0 || b.top > h || !b.width) continue;
          c.globalAlpha = 1;
          if (el === portraitImage) {
            if (portraitImage.complete && portraitImage.naturalWidth && location.protocol !== 'file:') {
              c.drawImage(portraitImage, b.x, b.y, b.width, b.height);
            }
          } else if (el.tagName === 'SPAN') {
            const s = getComputedStyle(el);
            c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
            c.letterSpacing = s.letterSpacing;
            c.textBaseline = 'middle';
            c.fillText(el.textContent || '', b.x, b.top + b.height * 0.5, b.width);
          } else if (el.tagName === 'I') {
            c.globalAlpha = 0.25;
            c.fillRect(b.x, b.y, Math.max(2, b.width), Math.max(2, b.height));
          } else {
            c.beginPath();
            c.roundRect(b.x, b.y, b.width, b.height, b.height / 2);
            c.fill();
          }
        }
      }
      const pixels = c.getImageData(0, 0, source.width, source.height).data;
      const points: Array<[number, number]> = [];
      const step = Math.max(2, Math.floor((Math.min(w, h) * scale) / (logo ? 220 : 140)));
      for (let y = 1; y < source.height; y += step) {
        for (let x = 1; x < source.width; x += step) {
          const i = (y * source.width + x) * 4;
          if (pixels[i + 3] > Math.random() * 205 && pixels[i] < 248) {
            points.push([(x + Math.random() * step) / scale, (y + Math.random() * step) / scale]);
          }
        }
      }
      return points;
    }

    function finish() {
      if (!running) return;
      cancelAnimationFrame(frame);
      running = false;
      if (!active) apply(true);
      screen.hidden = true;
      root.classList.remove('conjuring', 'revealing');
      $('main')!.inert = $('.site-header')!.inert = false;
      canvas.width = canvas.height = 1;
      btn.focus({ preventScroll: true });
    }
    skip.onclick = finish;
    addEventListener('keydown', (e) => {
      if (running && e.key === 'Escape') finish();
    });

    function transition() {
      const w = innerWidth;
      const h = innerHeight;
      const dpr = Math.min(1.5, devicePixelRatio || 1);
      const src = sample(w, h);
      const dest = sample(w, h, true);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);
      const bg = ctx.createRadialGradient(w * 0.25, h * 0.73, 0, w * 0.34, h * 0.6, Math.max(w, h) * 0.82);
      bg.addColorStop(0, '#924018');
      bg.addColorStop(0.48, '#602509');
      bg.addColorStop(1, '#260e07');
      const randomPoint = (): [number, number] => [Math.random() * w, Math.random() * h];
      const count = Math.min(3400, Math.max(1500, Math.floor((w * h) / 280)));
      const dots = Array.from({ length: count }, (_, i) => {
        const [x, y] = src[Math.floor(Math.random() * src.length)] || randomPoint();
        const [endX, endY] = dest[Math.floor(((i * 0.618033989) % 1) * dest.length)] || randomPoint();
        return {
          x,
          y,
          endX,
          endY,
          midX: Math.random() * w,
          midY: Math.random() * h,
          lag: Math.random() * 0.46,
          r: Math.random() * 1.4 + 0.7,
          phase: Math.random() * 6.28,
          ink: i % 7 === 0 ? '#fff1c9' : i % 5 === 0 ? '#f08a38' : '#ffcb96',
        };
      });
      const start = performance.now();
      function draw(time: number) {
        const t = ((time - start) * 0.001) / 1.55;
        if (!running || t > 6.18) {
          finish();
          return;
        }
        const fade = smooth(5.35, 6.15, t);
        if (fade > 0) root.classList.add('revealing');
        screen.style.opacity = String(1 - fade);
        ctx.clearRect(0, 0, w, h);
        ctx.globalAlpha = smooth(0, 0.72, t);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        if (t > 0.76 && !active) apply(true);
        for (const p of dots) {
          const blast = smooth(p.lag * 0.6, 0.87 + p.lag, t);
          const gather = smooth(3.05 + p.lag * 0.55, 3.95 + p.lag * 0.55, t);
          let x = p.x + (p.midX - p.x + 23 * Math.sin(t * 1.3 + p.phase)) * blast;
          let y = p.y + (p.midY - p.y + 17 * Math.cos(t + p.phase)) * blast;
          const surge = 1 + Math.sin(t * 1.5 + p.phase) * 0.006 + fade * 0.6;
          x += (w * 0.5 + (p.endX - w * 0.5) * surge - x) * gather;
          y += (h * 0.47 + (p.endY - h * 0.47) * surge - y) * gather;
          const r = (p.r + 2.1 * (1 - blast) + gather * 0.7) * Math.min(1.23, 0.65 + w / 3300);
          ctx.globalAlpha = Math.max(
            0,
            Math.min(1, (0.77 - 0.5 * blast + 0.61 * gather) * (0.88 + 0.22 * Math.sin(p.phase + t * 3)))
          );
          ctx.fillStyle = p.ink;
          ctx.fillRect(x - r * 0.6, y - r * 0.6, r * 1.2, r * 1.2);
        }
        lines.forEach((el, i) => {
          const a = smooth(0.7 + i * 0.25, 1.28 + i * 0.25, t);
          const b = smooth(3.08 + i * 0.08, 3.65 + i * 0.08, t);
          el.style.opacity = String(a * (1 - b));
          el.style.transform = `translateY(${(1 - a - b) * 18}px)`;
        });
        caption.style.opacity = String(smooth(3.98, 4.45, t));
        frame = requestAnimationFrame(draw);
      }
      frame = requestAnimationFrame(draw);
    }

    btn.onclick = () => {
      if (running) return;
      if (active) {
        import('./snap').then(({ snapBack }) => snapBack(calm, () => apply(false)));
        return;
      }
      new Image().src = warm;
      if (calm) {
        apply(true);
        return;
      }
      running = true;
      screen.hidden = false;
      screen.style.opacity = '1';
      $('main')!.inert = $('.site-header')!.inert = true;
      root.classList.add('conjuring');
      skip.focus({ preventScroll: true });
      const stamp = (screen.dataset.start = String(performance.now()));
      setTimeout(() => {
        if (running && screen.dataset.start === stamp) finish();
      }, 11500);
      try {
        transition();
      } catch {
        finish();
      }
    };
  })();

  // Bookshelf 3D stage initialized lazily when scrolled near #portofolio
  (() => {
    const stage = $('#portofolio')!;
    const rack = $('#cases')!;
    const papers = $('#leaf')!;
    const index = $('#editions')!;
    const story = $('#story')!;
    const back = $<HTMLButtonElement>('#shelfBack')!;
    const title = $<HTMLButtonElement>('#volume')!;
    const nav = $('.shelfNav')!;
    const ground = $('.ground')!;
    const projects = karyaList;
    const capture = new URL(location.href).searchParams.get('capture') === '1';

    if (!projects.length) {
      stage.classList.add('empty');
      return;
    }

    let shelfBooted = false;
    async function bootShelf() {
      if (shelfBooted) return;
      shelfBooted = true;
      const [{ createBookPrinter }] = await Promise.all([import('./cetak')]);
      const printBook = createBookPrinter();
      printBook.setLang(currentLang);

      const mod = (x: number, n: number) => ((x % n) + n) % n;
      const unit = (x: number) => Math.min(1, Math.max(0, x));
      const smooth = (a: number, b: number, t: number) => {
        const u = unit((t - a) / (b - a));
        return u * u * (3 - 2 * u);
      };
      const mix = (a: number, b: number, t: number) => a + (b - a) * t;
      const px = (x: number) => x.toFixed(2) + 'px';

      const spanTarget = Math.max(stage.clientWidth, 1680) * 1.45 + 420;
      const count = Math.max(36, Math.ceil(spanTarget / Math.max(34, stage.clientHeight * 0.08)));
      const size = projects.length;
      const n = Math.max(size, Math.ceil(count / size) * size);
      const middle = Math.floor(n / 2);

      interface RackBook {
        spine: HTMLCanvasElement;
        cover: HTMLCanvasElement;
        project: KaryaRecord;
        color: string;
        idx: number;
        node: HTMLDivElement;
        box: HTMLDivElement;
        button: HTMLButtonElement;
        cast: HTMLElement;
        contact: HTMLElement;
        i: number;
        v: number;
        d: number;
        T: number;
        h: number;
        D: number;
        span: number;
        off: number;
        slot: number;
        floor: number;
        z: number;
        eye: number;
        dist: number;
        angle: number;
        start: number;
        x: number;
        cx: number;
        cy: number;
      }

      const books: RackBook[] = [];
      const pills: HTMLButtonElement[] = [];
      const mobile = () => stage.clientWidth <= 700;

      let W = 0,
        H = 0,
        u = 0,
        base = 0,
        camera = 0,
        chosen = middle,
        anchor = 0,
        opened = false,
        ready = false,
        rafId = 0,
        last = 0,
        animated = false,
        hand = false;
      const gl = { v: 0, d: 0 };
      const det = { v: 0, d: 0 };
      const spineWidths = [89, 81, 84, 73, 78, 87, 76, 81];
      const heights = [1, 0.944, 0.976, 0.918, 0.889, 0.986, 0.932, 0.97];

      const rackFrag = document.createDocumentFragment();
      for (let i = 0; i < n; i++) {
        const idx = mod(i - middle, size);
        const project = projects[idx];
        const color = project.warna;
        const node = document.createElement('div');
        node.className = 'binding';
        node.setAttribute('aria-hidden', 'true');
        node.style.setProperty('--binding', color);
        node.innerHTML =
          '<i class="cast"></i><i class="contact"></i><div class="solid"><canvas class="spine" width="1" height="1"></canvas><div class="head"></div><div class="edges"></div><canvas width="1" height="1" class="board"></canvas></div><button class="pull" tabindex="-1" type="button"></button>';
        const [cast, contact, box, button] = node.children as unknown as [
          HTMLElement,
          HTMLElement,
          HTMLDivElement,
          HTMLButtonElement,
        ];
        button.addEventListener('mousedown', (e) => e.preventDefault());
        button.setAttribute('aria-label', PORTFOLIO_I18N[currentLang].portofolio.openBook + project.nama);
        const b: RackBook = {
          node,
          box,
          button,
          cast,
          contact,
          spine: box.firstChild as HTMLCanvasElement,
          cover: box.lastChild as HTMLCanvasElement,
          project,
          color,
          idx,
          i,
          v: i === middle ? 1 : 0,
          d: 0,
          T: 0,
          h: 0,
          D: 0,
          span: 0,
          off: 0,
          slot: 0,
          floor: 0,
          z: 0,
          eye: 0,
          dist: 0,
          angle: 0,
          start: 0,
          x: 0,
          cx: 0,
          cy: 0,
        };
        books.push(b);
        rackFrag.append(node);
        button.addEventListener('pointermove', (e) => {
          if (e.pointerType === 'mouse' && !opened && det.v < 0.15 && !hand && chosen !== i && ready) choose(i, b.x);
        });
        button.addEventListener('click', () => {
          if (!ready || opened || hand || det.v > 0.25) return;
          choose(i, b.x);
          openBook();
        });
      }
      rack.append(rackFrag);

      const pillFrag = document.createDocumentFragment();
      projects.forEach((p, idx) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.textContent = p.nama;
        pill.onclick = () => {
          if (!opened && ready) choose(mod(middle + idx, n), W / 2);
        };
        pillFrag.append(pill);
        pills.push(pill);
      });
      index.append(pillFrag);

      function label() {
        const b = books[chosen];
        for (let i = 0; i < size; i++) pills[i].setAttribute('aria-pressed', String(i === b.idx));
        title.textContent = b.project.nama;
        title.setAttribute('aria-label', PORTFOLIO_I18N[currentLang].portofolio.openBook + b.project.nama);
      }

      function setStory() {
        const { idx, project: p } = books[chosen];
        const copy = PORTFOLIO_I18N[currentLang].portofolio;
        $('.bookMeta')!.textContent = [
          copy.edition + printBook.roman(idx + 1),
          translateProjectText(p.kategori, currentLang),
          p.tahun,
        ]
          .filter(Boolean)
          .join(' · ');
        const name = $('#story h3')!;
        name.textContent = p.nama;
        name.classList.toggle('long-name', p.nama.length > 24);
        name.style.fontSize = p.nama.length > 24 ? 'clamp(21px,2.65vw,40px)' : '';
        $('#story p')!.textContent = translateProjectText(p.deskripsi, currentLang);
        $('#story small')!.textContent = p.teknologi.join('  ·  ');
        $('.excerpt')!.scrollTop = 0;
        const visit = $<HTMLAnchorElement>('#visit')!;
        visit.hidden = !p.url || p.url === '#';
        if (!visit.hidden) visit.href = p.url;
        else visit.removeAttribute('href');
        $<HTMLButtonElement>('#more')!.hidden = size < 2;
      }

      refreshShelfLanguage = () => {
        printBook.setLang(currentLang);
        const prefix = PORTFOLIO_I18N[currentLang].portofolio.openBook;
        for (const b of books) b.button.setAttribute('aria-label', prefix + b.project.nama);
        if (ready) {
          draw();
          prewarmCovers();
          label();
          setStory();
        }
      };

      function toggleDetail(value: boolean) {
        opened = value;
        stage.classList.toggle('detail', value);
        rack.inert = nav.inert = index.inert = value;
        story.inert = !value;
      }

      function choose(i: number, x: number) {
        chosen = mod(i, n);
        const b = books[chosen];
        anchor = Math.max(b.D * 0.55 + 8, Math.min(W - b.D * 0.55 - 8, x));
        if (ready) printBook(b, false);
        label();
        wake();
      }

      function openBook() {
        if (!ready) return;
        const y = stage.getBoundingClientRect().top;
        if (Math.abs(y - 76) > 15) go(scrollY + y - 76);
        setStory();
        toggleDetail(true);
        wake();
        back.focus({ preventScroll: true });
      }

      function closeBook() {
        toggleDetail(false);
        wake();
        title.focus({ preventScroll: true });
      }

      function step(dir: number) {
        if (!ready || size < 2) return;
        const i = mod(chosen + dir, n);
        if (opened) {
          books[chosen].v = 0;
          choose(i, W / 2);
          books[i].v = 1;
          books[i].d = 0;
          setStory();
          if (!calm) {
            story.animate([{ opacity: 0.2, translate: '0 15px' }, { opacity: 1, translate: '0 0' }], { duration: 420 });
            books[i].node.animate(
              [{ translate: dir * 36 + 'px 0', opacity: 0.15 }, { translate: '0 0', opacity: 1 }],
              { duration: 460, easing: 'ease-out' }
            );
          }
        } else {
          choose(i, W / 2);
        }
      }

      $<HTMLButtonElement>('#more')!.onclick = $<HTMLButtonElement>('#nextVolume')!.onclick = () => step(1);
      $<HTMLButtonElement>('#prevVolume')!.onclick = () => step(-1);
      $<HTMLButtonElement>('#prevVolume')!.hidden = $<HTMLButtonElement>('#nextVolume')!.hidden = size === 1;
      title.onclick = openBook;
      back.onclick = closeBook;

      stage.addEventListener('keydown', (e) => {
        if (!ready || capture) return;
        if (['ArrowLeft', 'ArrowRight', 'Escape'].includes(e.key)) {
          e.preventDefault();
          if (e.key === 'Escape') {
            if (opened) closeBook();
          } else {
            step(e.key === 'ArrowRight' ? 1 : -1);
          }
        }
        if (e.key === 'Enter' && !opened && pills.includes(e.target as HTMLButtonElement) && pills[books[chosen].idx] === e.target) {
          e.preventDefault();
          openBook();
        }
      });

      let finger: [number, number] | null = null;
      rack.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse') finger = [e.clientX, e.clientY];
      });
      rack.addEventListener('pointerup', (e) => {
        if (!finger) return;
        const dx = e.clientX - finger[0];
        const dy = e.clientY - finger[1];
        finger = null;
        if (Math.abs(dx) > 28 && Math.abs(dy) < Math.abs(dx)) {
          hand = true;
          step(dx < 0 ? 1 : -1);
          setTimeout(() => {
            hand = false;
          }, 330);
        }
      });
      rack.addEventListener('pointercancel', () => {
        finger = null;
      });

      function measure() {
        W = stage.clientWidth;
        H = stage.clientHeight;
        const maxHeight = Math.min(H * 0.645, W * (mobile() ? 0.97 : 0.42));
        u = maxHeight / 580;
        base = Math.round(H * 0.845);
        camera = base - maxHeight - Math.max(90, H * 0.13);
        if (mobile()) {
          base = Math.round((H + maxHeight) * 0.5 + H * 0.047);
          camera = base - maxHeight - 92;
        }
        ground.style.top = base + 'px';
        anchor = W / 2;
        for (const b of books) {
          b.T = Math.round(spineWidths[mod(b.i - middle, 8)] * u);
          b.h = Math.round(heights[mod(b.i - middle, 8)] * maxHeight);
          b.D = Math.round(b.h * 0.665);
          Object.assign(b.node.style, { width: px(b.T), height: px(b.h) });
          b.node.style.setProperty('--depth', px(b.D));
        }
      }

      function project(b: RackBook, glideVal: number, sway: number) {
        const { T, h, D } = b;
        const e = unit(b.v);
        const angle = mix(-107 * e, -99 + sway, glideVal);
        const a = (angle * Math.PI) / 180;
        const cs = Math.cos(a);
        const sn = Math.sin(a);
        const dist = mix(mix(4200, 1850, smooth(0, 0.6, e)), 2300, glideVal) * u;
        const z = (D * 0.5 - 0.45 * T + 28 * u) * smooth(0, 0.7, e);
        const eye = mix(camera - (base - h), -0.3 * h, glideVal);
        let left = Infinity;
        let right = -Infinity;
        let bottom = -1;
        for (const x of [-T * 0.5, T * 0.5]) {
          for (const dz of [-D * 0.5, D * 0.5]) {
            const r = dist / (dist - z + D * 0.5 + x * sn - dz * cs);
            const p = (x * cs + dz * sn) * r;
            left = Math.min(left, p);
            right = Math.max(right, p);
            bottom = Math.max(bottom, eye + (h - eye) * r);
          }
        }
        b.span = right - left;
        b.off = (right + left) / 2;
        b.slot = b.span + 32 * u * e;
        b.floor = bottom - h;
        b.z = z;
        b.eye = eye;
        b.dist = dist;
        b.angle = angle;
      }

      function draw(opt: { zoom?: number; sheet?: number; copy?: number; sway?: number; pivot?: number; paper?: number } = {}) {
        const d = unit(det.v);
        const g = unit(gl.v);
        const focus = books[chosen];
        const isSmall = W <= 700;
        const z = opt.zoom ?? d;
        const spread = 1 + 0.62 * z ** 1.7;
        const fade = 1 - smooth(0.3, 0.8, d);
        const sheet = opt.sheet ?? unit(d * 1.15);
        const text = opt.copy ?? smooth(0.3, 1, d);
        const sway = opt.sway ?? 0;

        let total = 0;
        for (const b of books) {
          project(b, b === focus ? g : 0, sway);
          b.start = total + b.slot * 0.5;
          total += b.slot;
        }
        const pivot = opt.pivot ?? focus.start;
        const goalX = isSmall ? W * 0.5 : W * 0.695;
        const goalY = H * (isSmall ? 0.316 : 0.528);
        let hinge = 0;
        let top = 0;
        let coverHeight = 0;

        for (const b of books) {
          const { T, h, node, box, button } = b;
          const e = unit(b.v);
          const selected = b === focus;
          const wrapped = mod(anchor + b.start - pivot - W * 0.5 + total / 2, total) - total / 2;
          b.x = W * 0.5 + wrapped;
          const delta = b.x - anchor;
          if (!selected && (fade < 0.001 || b.x + b.span < -48 || b.x - b.span > W + 48)) {
            node.style.visibility = 'hidden';
            continue;
          }
          if (e > 0.001 || selected) printBook(b, false);
          printBook(b, true);
          node.style.visibility = 'visible';
          const s = selected ? mix(1, Math.min((H * (isSmall ? 0.386 : 0.7)) / h, ((isSmall ? 0.74 : 0.47) * W) / b.D), g) : spread;
          const x = selected ? mix(b.x, goalX, g) : anchor + delta * spread;
          const y = selected
            ? mix(base - h * 0.5 - b.floor * 0.78 - 11 * u * Math.sin(Math.PI * e) * (1 - 0.4 * e), goalY, g)
            : base - h * spread * 0.5 - b.floor * 0.78 - 11 * u * Math.sin(Math.PI * e);
          const l = x - T / 2 - b.off * s;
          node.style.opacity = String(selected ? 1 : fade);
          node.style.zIndex = String(selected ? 9 : Math.round(e * 5));
          node.style.transform = `translate3d(${px(e === 0 && d === 0 ? Math.round(l * devicePixelRatio) / devicePixelRatio : l)},${px(y - h * 0.5)},0) scale(${s})`;
          node.style.perspective = px(b.dist);
          node.style.perspectiveOrigin = '50% ' + px(b.eye);
          box.style.transform = `translateZ(${px(b.z)}) rotateY(${b.angle}deg)`;
          button.style.width = px(b.span + 1);
          button.style.left = px(T * 0.5 + b.off);
          b.contact.style.width = px(b.span * 1.22);
          b.contact.style.opacity = String(e * (1 - d));
          b.cast.style.width = px(b.span * 0.96);
          b.cast.style.opacity = String(e * mix(0.4, 0.25, d));
          b.cast.style.left = px(T * 0.5 + b.off + mix(20, 30, d) * u);
          b.cast.style.top = px(mix(9, 30, d) * u);
          if (selected) {
            hinge = x - b.span * s * 0.5;
            top = y - h * s * 0.5;
            coverHeight = h * s;
          }
        }

        const grow = smooth(0.22, 1, sheet);
        const swing = -92 * (1 - smooth(0, 0.5, sheet));
        const pageWidth = mix(focus.D, hinge + 60, grow);
        papers.style.width = px(pageWidth);
        papers.style.height = px(mix(coverHeight, H + 80, grow));
        papers.style.transform = `translate(${px(hinge - pageWidth)},${px(mix(top, -40, grow))}) perspective(${px(Math.max(800, W))}) rotateY(${swing}deg)`;
        papers.style.opacity = String((opt.paper ?? 1 - smooth(0.8, 0.99, d)) * smooth(0.0, 0.08, sheet));
        papers.style.filter = `brightness(${1 - 0.13 * (-swing / 92) ** 1.6})`;

        for (const [i, el] of [...story.children].entries() as IterableIterator<[number, HTMLElement]>) {
          const k = smooth([0.1, 0.1, 0.3, 0.48][i], [0.55, 0.55, 0.75, 0.95][i], text);
          el.style.opacity = String(k);
          el.style.transform = `translateY(${px((1 - k) * (16 - 1.5 * i))})`;
        }
        ground.style.opacity = String(fade);
        index.style.opacity = String(1 - smooth(0, 0.34, d));
        nav.style.opacity = String((1 - smooth(0, 0.31, d)) * smooth(0.55, 1, focus.v));
        back.style.opacity = String(smooth(0.26, 0.65, d));
        focus.cx = goalX * g + focus.x * (1 - g);
        focus.cy = base - focus.h * 0.5;
      }

      function spring(obj: { v: number; d: number }, end: number, k: number, c: number, dt: number) {
        for (let j = 0; j < 4; j++) {
          obj.d += ((k * (end - obj.v) - c * obj.d) * dt) / 4;
          obj.v += (obj.d * dt) / 4;
        }
        if (calm || (Math.abs(end - obj.v) < 0.0003 && Math.abs(obj.d) < 0.003)) {
          obj.v = end;
          obj.d = 0;
        } else {
          animated = true;
        }
      }

      function frame(now: number) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        animated = false;
        rafId = 0;
        books.forEach((b) => spring(b, b.i === chosen ? 1 : 0, 150, 19, dt));
        spring(gl, +opened, 95, 17, dt);
        spring(det, +opened, 70, 16.5, dt);
        draw();
        if (animated) rafId = requestAnimationFrame(frame);
      }

      function wake() {
        if (capture || !ready || rafId) return;
        last = performance.now();
        rafId = requestAnimationFrame(frame);
      }

      function prewarmCovers() {
        let i = 0;
        const stepWarm = () => {
          if (i >= size) return;
          const b = books[middle + i];
          if (b) {
            printBook(b, true);
            printBook(b, false);
          }
          i++;
          scheduleIdle(stepWarm, 300);
        };
        setTimeout(stepWarm, 120);
      }

      onMagicChange = (value: boolean) => {
        printBook.setMagic(value);
        if (ready) {
          draw();
          prewarmCovers();
        }
      };

      let resizeTimer: ReturnType<typeof setTimeout>;
      addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          if (ready) {
            measure();
            draw();
          }
        }, 160);
      });

      function record() {
        const nib = document.createElement('div');
        nib.innerHTML =
          '<svg width="40" height="40" viewBox="0 0 40 40"><path d="M5 3.5 L26 16.5 L16.5 18.8 L12.2 27.5 Z" fill="#0B0C0E" stroke="white" stroke-width="2.6"/></svg>';
        nib.id = 'nib';
        stage.append(nib);
        function closed(t: number, w: number, z: number, end: number) {
          if (t <= 0) return 0;
          const r = w * Math.sqrt(1 - z * z);
          const amp = r ? Math.cos(r * t) + ((z * w) / r) * Math.sin(r * t) : 1 + w * t;
          return 1 - Math.exp(-z * w * t) * amp * (1 - smooth(end * 0.55, end, t));
        }
        const a = books[middle];
        const b = books[middle + 1];
        const start = performance.now();
        let manual = false;
        function seek(t: number) {
          a.v = 1 - closed(t - 0.62, 9.5, 0.86, 0.62);
          b.v = closed(t - 0.7, 9, 0.7, 0.78);
          chosen = t < 0.7 ? middle : middle + 1;
          project(a, 0, 0);
          project(b, 0, 0);
          const p = closed(t - 0.7, 8.6, 1, 0.7);
          const pivot =
            books.slice(0, middle).reduce((sum, k) => sum + k.slot, 0) + a.slot / 2 + (a.slot + b.slot) * 0.5 * p;
          gl.v = closed(t - 1.66, 6.2, 0.84, 1);
          det.v = smooth(1.78, 2.5, t);
          toggleDetail(t > 1.76);
          label();
          setStory();
          const q = unit((t - 1.62) / 0.8);
          draw({
            pivot,
            sheet: q < 0.5 ? 4 * q ** 3 : 1 - (-2 * q + 2) ** 3 / 2,
            paper: 1 - smooth(2.42, 2.85, t),
            copy: smooth(2.02, 2.95, t),
            zoom: smooth(1.66, 2.42, t),
            sway: -2.2 * smooth(2.6, 4, t),
          });
          const fill = smooth(3.05, 3.3, t);
          const visit = $<HTMLAnchorElement>('#visit')!;
          visit.style.backgroundColor = `rgba(26,24,22,${fill})`;
          visit.style.color = fill > 0.5 ? '#f4efe4' : '#1a1816';
          const k = smooth(0.42, 0.9, t);
          const j = smooth(1.72, 2.95, t);
          const targetRect = visit.getBoundingClientRect();
          const x = mix(mix(W * 0.5, b.x, k), targetRect.left + targetRect.width * 0.53, j);
          const y = mix(a.cy - 14 * Math.sin(k * Math.PI), targetRect.top + 19, j) + 26 * Math.sin(j * Math.PI);
          nib.style.transform = `translate(${px(x)},${px(y)}) scale(${1 - 0.16 * Math.exp(-0.5 * ((t - 1.56) / 0.045) ** 2)})`;
        }
        (window as unknown as { __seek?: (t: number) => void }).__seek = (t: number) => {
          manual = true;
          seek(t);
        };
        requestAnimationFrame(function loop(t) {
          if (!manual) {
            seek(((t - start) / 1000) % 4.4);
            requestAnimationFrame(loop);
          }
        });
      }

      printBook.load(projects).then(() => {
        measure();
        label();
        draw();
        ready = true;
        prewarmCovers();
        if (capture) record();
      });
    }

    if (capture) {
      root.classList.add('capturing');
      bootShelf();
    } else if (!('IntersectionObserver' in window)) {
      bootShelf();
    } else {
      const shelfObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            shelfObserver.disconnect();
            bootShelf();
          }
        },
        { rootMargin: '500px 0px' }
      );
      shelfObserver.observe(stage);
    }
  })();
}
