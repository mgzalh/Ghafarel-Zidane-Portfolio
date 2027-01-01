let snapping = false;

const HAND_SVG = `
  <svg viewBox="0 0 180 220" aria-hidden="true">
    <defs>
      <linearGradient id="gz-skin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f7f3eb"/>
        <stop offset="58%" stop-color="#e5dfd3"/>
        <stop offset="100%" stop-color="#b9b0a1"/>
      </linearGradient>
      <linearGradient id="gz-shade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#cfc7b9"/>
        <stop offset="100%" stop-color="#9e9587"/>
      </linearGradient>
      <linearGradient id="gz-cuff" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1d1d1f"/>
        <stop offset="100%" stop-color="#0b0b0c"/>
      </linearGradient>
    </defs>

    <g class="tangan-wrap">
      <!-- Jari telunjuk di belakang -->
      <g class="jari-telunjuk">
        <path d="M81 95 C77 73, 76 49, 77 32 C77.5 23, 89 23, 89.5 32 C90.5 50, 91 73, 92 94 Z"
          fill="url(#gz-shade)" stroke="#141414" stroke-width="2.1" stroke-linejoin="round"/>
        <path d="M80.5 55 Q84 53.5 87.5 55 M80 73 Q84.5 71.5 88.5 73"
          fill="none" stroke="#141414" stroke-width="1.2" stroke-opacity=".35" stroke-linecap="round"/>
      </g>

      <!-- Telapak tangan & jari manis / kelingking terlipat -->
      <g class="telapak">
        <path d="M74 166 L66 132 C61 114, 67 96, 80 89 L106 86 C119 86, 128 95, 128 109 L126 137 C125 149, 118 158, 113 167 Z"
          fill="url(#gz-skin)" stroke="#141414" stroke-width="2.2" stroke-linejoin="round"/>
        <!-- Jari manis terlipat -->
        <path d="M104 91 C113 89, 120 94, 119 103 L116 121 C115 128, 105 128, 103 121 L101 102 Z"
          fill="url(#gz-shade)" stroke="#141414" stroke-width="2" stroke-linejoin="round"/>
        <!-- Jari kelingking terlipat -->
        <path d="M116 99 C124 98, 129 104, 128 112 L125 127 C124 133, 115 133, 114 126 L113 110 Z"
          fill="url(#gz-shade)" stroke="#141414" stroke-width="2" stroke-linejoin="round"/>
        <!-- Garis kontur telapak -->
        <path d="M75 124 Q88 129 98 142" fill="none" stroke="#141414" stroke-width="1.4" stroke-opacity=".28" stroke-linecap="round"/>
      </g>

      <!-- Jari tengah berartikulasi (pangkal -> ruas ujung) -->
      <g class="jari-tengah-pangkal">
        <path d="M92 94 C89 81, 86 71, 84 63 C83 56, 95 54, 97 62 C99 71, 102 82, 104 92 Z"
          fill="url(#gz-skin)" stroke="#141414" stroke-width="2.1" stroke-linejoin="round"/>
        <g class="jari-tengah-ujung">
          <path d="M84 65 C79 58, 74 52, 70 47 C67 42, 75 35, 81 40 C86 46, 92 53, 96 61 Z"
            fill="url(#gz-skin)" stroke="#141414" stroke-width="2.1" stroke-linejoin="round"/>
          <path d="M74 44 Q77 41.5 80 43" fill="none" stroke="#141414" stroke-width="1.15" stroke-opacity=".38" stroke-linecap="round"/>
        </g>
      </g>

      <!-- Ibu jari di depan -->
      <g class="ibu-jari">
        <path d="M68 138 C59 124, 58 103, 62 84 C65 69, 68 55, 70 45 C71.5 38, 82 39, 82 47 C81.5 59, 79 75, 78 90 C84 103, 88 119, 84 137 Z"
          fill="url(#gz-skin)" stroke="#141414" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M66 86 Q72 84.5 76 87 M72 48 Q75.5 46.5 78.5 49"
          fill="none" stroke="#141414" stroke-width="1.2" stroke-opacity=".35" stroke-linecap="round"/>
      </g>

      <!-- Manset / lengan jas -->
      <g class="manset">
        <path d="M69 164 Q91 157 115 164 L120 226 L63 226 Z"
          fill="url(#gz-cuff)" stroke="#f2eee6" stroke-width="1.7" stroke-linejoin="round"/>
        <path d="M74 172 Q91 167 110 172" fill="none" stroke="#f2eee6" stroke-width="1" stroke-opacity=".32" stroke-linecap="round"/>
        <circle cx="105" cy="189" r="2.8" fill="#141414" stroke="#f2eee6" stroke-width="1.2"/>
      </g>

      <!-- Efek ledakan jentikan tepat di titik temu jari (74, 46) -->
      <g class="ledakan" transform="translate(74 46)">
        <circle class="gelombang-utama" cx="0" cy="0" r="8" fill="none" stroke="#fff8ea" stroke-width="2"/>
        <circle class="gelombang-hangat" cx="0" cy="0" r="8" fill="none" stroke="#ffad4a" stroke-width="1.4"/>
        <circle class="kilau-pusat" cx="0" cy="0" r="6" fill="#fff7e2"/>
        <g class="sinar">
          <path d="M0 -11 L0 -26" stroke="#fff8ea" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M-10 -6 L-23 -15" stroke="#ffb049" stroke-width="2" stroke-linecap="round"/>
          <path d="M10 -6 L22 -14" stroke="#fff8ea" stroke-width="1.8" stroke-linecap="round"/>
          <path d="M-11 4 L-24 9" stroke="#fff8ea" stroke-width="1.7" stroke-linecap="round"/>
          <path d="M8 7 L19 15" stroke="#ffb049" stroke-width="1.6" stroke-linecap="round"/>
        </g>
        <g class="percik">
          <circle cx="-17" cy="-21" r="1.7" fill="#ffd89c"/>
          <circle cx="16" cy="-22" r="1.4" fill="#ffffff"/>
          <circle cx="-27" cy="-2" r="1.5" fill="#ff9b32"/>
          <circle cx="23" cy="3" r="1.3" fill="#fff4df"/>
        </g>
      </g>
    </g>
  </svg>
`;

export function snapBack(calm: boolean, restore: () => void): void {
  if (snapping) return;
  if (calm) {
    restore();
    return;
  }
  snapping = true;
  const root = document.documentElement;

  const fx = document.createElement('div');
  fx.id = 'snapfx';
  fx.setAttribute('aria-hidden', 'true');
  fx.innerHTML = `<canvas></canvas>${HAND_SVG}`;
  document.body.append(fx);

  const canvas = fx.querySelector('canvas')!;
  const c = canvas.getContext('2d')!;
  const w = innerWidth;
  const h = innerHeight;
  const lama = 2100;
  const jauh = Math.hypot(w / 2, h) + 40;
  canvas.width = w;
  canvas.height = h;

  const butir = document.createElement('canvas');
  butir.width = butir.height = 150;
  const g = butir.getContext('2d')!;
  for (let y = 0; y < 150; y += 3) {
    for (let x = 0; x < 150; x += 3) {
      if (Math.random() > 0.55) g.fillRect(x, y, 3, 3);
    }
  }
  root.style.setProperty('--grain', `url(${butir.toDataURL()})`);
  root.style.setProperty('--reach', `${jauh}px`);

  const debu: Array<{ x: number; y: number; umur: number; vx: number; vy: number; s: number; warna: string }> = [];

  function tabur(mulai: number): void {
    let lalu = mulai;
    requestAnimationFrame(function gambar(t) {
      const k = (t - mulai) / lama;
      const dt = Math.min(40, Math.max(0, t - lalu)) / 1000;
      lalu = t;
      c.clearRect(0, 0, w, h);
      if (k < 1) {
        const r = -160 + (jauh + 160) * Math.max(0, k) + 75;
        for (let i = 0; i < (w < 821 ? 16 : 38); i++) {
          const a = Math.PI + Math.random() * Math.PI;
          const x = w / 2 + Math.cos(a) * r;
          const y = h + Math.sin(a) * r;
          if (r > 0 && x > 0 && x < w && y > 0) {
            debu.push({
              x,
              y,
              umur: 1,
              vx: 30 + Math.random() * 150,
              vy: -20 - Math.random() * 110,
              s: 1 + Math.random() * 3.5,
              warna: ['#ff9b32', '#a84a18', '#ffd3a8', '#61240d'][i % 4],
            });
          }
        }
      }
      for (let i = debu.length; i--; ) {
        const p = debu[i];
        p.umur -= dt * 1.1;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.umur <= 0) {
          debu.splice(i, 1);
          continue;
        }
        c.globalAlpha = p.umur;
        c.fillStyle = p.warna;
        c.fillRect(p.x, p.y, p.s, p.s);
      }
      if (k < 1 || debu.length) requestAnimationFrame(gambar);
      else {
        fx.remove();
        root.classList.remove('snapping');
        snapping = false;
      }
    });
  }

  setTimeout(() => {
    fx.classList.add('snap');
    root.classList.add('snapping');
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
    if (!doc.startViewTransition) {
      restore();
      tabur(performance.now());
      return;
    }
    const vt = doc.startViewTransition(restore);
    vt.ready.then(
      () => tabur(performance.now()),
      () => tabur(performance.now())
    );
  }, 900);
}
