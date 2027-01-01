let snapping = false;

export function snapBack(calm: boolean, restore: () => void): void {
  if (snapping) return;
  if (calm) {
    restore();
    return;
  }
  snapping = true;
  const root = document.documentElement;
  const siap =
    '<g fill="none"><path fill="#d67d00" d="M10.89 2.063c1.87-.935 3.71 1.333 4.086 2.413l-3.478 5.282s.172-.602-.825-2.76c-.47-1.018-2.683-3.485.217-4.935"/><path fill="#ffc83d" d="M15.506 3.19L6.923 15.77A9.46 9.46 0 0 0 5 21.5a9.5 9.5 0 0 0 17.76 4.696l4.163-5.943a2.687 2.687 0 0 0-1.883-4.211a2.68 2.68 0 0 0-3.74-3.615a2.681 2.681 0 0 0-3.462-3.257l2.068-2.92a2.68 2.68 0 1 0-4.4-3.06"/><path fill="#d67d00" d="M17.885 9.154L15.6 12.2a.5.5 0 0 0 .8.6l2.802-3.736a2.7 2.7 0 0 0-1.318.09m3.452 3.251l-2.226 2.783a.5.5 0 1 0 .78.624l3.028-3.784a2.7 2.7 0 0 0-1.582.377M23.1 18.7l1.989-2.652c.341.047.678.16.992.345L23.9 19.3a.5.5 0 0 1-.8-.6"/></g>';
  const lepas =
    '<g fill="none"><path fill="#ffc83d" d="M11.438 24.313c-1.727-4.216-5.704-5.84-6.579-6.745c-.875-.907-.973-2.595 0-3.63c1.258-1.34 2.57-.995 4.094-.094c.516.304 2.219 1.437 2.219 1.437V5.031c0-2.11 1.262-3.041 2.422-3.041s2.562 1.166 2.562 3.041V9s.611-1.313 2.408-1.313s2.311 1.625 2.311 1.625s.383-.851 2.055-.851c1.578 0 2.242 1.648 2.242 1.648s.57-.601 1.976-.601c1.079 0 2.977 1.523 2.977 3.164c0 7.09-.702 17.318-10.095 17.318c-2.49.01-6.866-1.462-8.593-5.677"/><path fill="#d67d00" d="M12.156 5.984c0-2.261.5-3.517.924-3.933c-.99.239-1.908 1.181-1.908 2.98v8.875c.01.58.015 1.095.015 1.492c0 .797.97.86.97 0zm4 3.016l-.008 3.516a.5.5 0 1 0 1 0V8.024c-.718.389-.992.976-.992.976m4.719.313s.21-.468 1-.71v2.928a.5.5 0 0 1-1 0zm4.297.797l-.008-.02v3.41a.5.5 0 1 0 1 0V9.621c-.695.175-.992.488-.992.488"/></g>';

  const fx = document.createElement('div');
  fx.id = 'snapfx';
  fx.setAttribute('aria-hidden', 'true');
  fx.innerHTML = `<canvas></canvas><svg viewBox="0 0 32 50">
    <path d="M10 30q6-3 13 0l1 24H9z" fill="#111" stroke="#fff" stroke-width=".5"/>
    <g class="siap">${siap}</g>
    <g class="jentik">${lepas}
      <circle class="gelombang" cx="6" cy="12" r="5" fill="none" stroke="#fff" stroke-width=".7"/>
      <path class="kilat" d="M3 13l-4-2M5 9L3 4M9 7V1" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/></g></svg>`;
  document.body.append(fx);

  const canvas = fx.querySelector('canvas')!;
  const c = canvas.getContext('2d')!;
  const w = innerWidth;
  const h = innerHeight;
  const lama = 2200;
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
  }, 1000);
}
