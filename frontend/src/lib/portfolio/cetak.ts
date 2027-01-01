import type { KaryaRecord } from '@/lib/types';
import { getBookEmblem, resolveEmblemId } from './emblems';
import type { PortfolioLang } from './i18n';

export interface BookSlot {
  project: KaryaRecord;
  color: string;
  idx: number;
  spine: HTMLCanvasElement;
  cover: HTMLCanvasElement;
}

const stock = '#efe6d1';
const gold = '#f6d497';

function toMonochromeHex(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16) || 0;
  const g = parseInt(hex.slice(3, 5), 16) || 0;
  const b = parseInt(hex.slice(5, 7), 16) || 0;
  const l = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  const c = l.toString(16).padStart(2, '0');
  return `#${c}${c}${c}`;
}

export function createBookPrinter() {
  const faces = new Map<string, HTMLCanvasElement>();
  const pictures = new Map<string, HTMLImageElement>();
  let magicMode = false;
  let currentLang: PortfolioLang = 'id';

  const roman = (i: number): string =>
    i >= 40
      ? String(i)
      : 'X'.repeat(Math.floor(i / 10)) + ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][i % 10];

  function createCanvas(w: number, h: number, ratio: number): CanvasRenderingContext2D {
    const surface = document.createElement('canvas');
    surface.width = Math.round(w * ratio);
    surface.height = Math.round(h * ratio);
    const c = surface.getContext('2d', { willReadFrequently: true })!;
    c.scale(ratio, ratio);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    return c;
  }

  function rng(seed: number): () => number {
    return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  }

  function plate(c: CanvasRenderingContext2D, project: KaryaRecord, color: string, icon = false): void {
    const small = icon;
    const P = small ? color : stock;
    const I = small ? '' : color;
    const seed = rng(557);
    const emblem = getBookEmblem(resolveEmblemId(project));
    const line = (path: string, w = 1, f = P) => {
      c.strokeStyle = f;
      c.lineWidth = w;
      c.stroke(new Path2D(path));
    };
    const fill = (path: string, f = P) => {
      c.fillStyle = f;
      c.fill(new Path2D(path));
    };
    const dot = (x: number, y: number, r: number, f = P) => {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = f;
      c.fill();
    };
    const ring = (x: number, y: number, r: number, w = 6, f = P) => {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.strokeStyle = f;
      c.lineWidth = w;
      c.stroke();
    };

    c.save();
    c.beginPath();
    c.rect(0, 0, 300, 300);
    c.clip();

    if (!small) {
      c.fillStyle = I;
      c.fillRect(0, 0, 300, 300);
      for (let j = 0; j < 75; j++) {
        const x = seed() * 300;
        const y = seed() * 155;
        dot(x, y, 0.3 + seed() * 0.92);
        if (j % 7 === 0) line(`M${x - 4} ${y}h8M${x} ${y - 5}v10`, 1.05);
      }
      if (emblem.sky === 'sun') {
        dot(219, 84, 42);
        for (let a = 0; a < 65; a++) {
          const x = Math.sin(a * 0.097);
          const y = Math.cos(a * 0.097);
          line(`M${219 + 46 * x} ${84 + 46 * y}l${x * (7 + (a % 3) * 3)} ${y * (7 + (a % 3) * 3)}`, 0.95);
        }
      } else if (emblem.sky === 'crescent') {
        dot(209, 53, 26);
        dot(218, 44, 23, I);
      }
      for (let y = 0; y < 43; y++) {
        c.beginPath();
        c.moveTo(-2, 160 + y * 3.65);
        for (let x = -2; x <= 302; x += 3) {
          const u = x - 75;
          c.lineTo(
            x,
            151 +
              3.7 * y +
              Math.sin(x * 0.04 + y * 0.32) * 5 +
              Math.cos(x * 0.017 - y * 0.12) * 14 -
              Math.max(0, 74 - y * 2.25) * Math.exp((-u * u) / 1870) +
              seed() * 1.8
          );
        }
        c.strokeStyle = P;
        c.lineWidth = y % 5 === 0 ? 2.85 : 1.3;
        c.stroke();
      }
    }

    c.save();
    if (small) c.translate(0, -14);
    if (!small) {
      for (const item of emblem.circles || []) {
        if (item.kind === 'medallion') dot(item.cx, item.cy, item.r, I);
      }
      for (const path of emblem.silhouettes) {
        fill(path, I);
      }
      for (const item of emblem.circles || []) {
        if (item.kind === 'cutout') dot(item.cx, item.cy, item.r, I);
      }
    }
    for (const s of emblem.strokes) {
      line(s.d, s.w ?? 7);
    }
    for (const item of emblem.circles || []) {
      if (item.kind === 'ring') {
        ring(item.cx, item.cy, item.r, item.w ?? 6);
      } else if (item.kind === 'dot' || !item.kind) {
        dot(item.cx, item.cy, item.r);
      }
    }
    c.restore();

    if (!small) {
      for (let i = 0; i < 100; i++) {
        const x = seed() * 310 - 10;
        const y = 241 + seed() * 65;
        line(`M${x} ${y}l${seed() * 35 + 4} ${seed() * 3 - 1.5}`, seed() * 2 + 0.3);
      }
      c.strokeStyle = P;
      c.lineWidth = 1.8;
      c.strokeRect(5, 5, 290, 290);
    }
    c.restore();
  }

  function texture(c: CanvasRenderingContext2D, spine: boolean, index: number): void {
    const w = c.canvas.width;
    const h = c.canvas.height;
    const f = w / (spine ? 80 : 380);
    let seed = (index + 3192) >>> 0;
    const data = c.getImageData(0, 0, w, h);
    const d = data.data;
    const relief = new Float32Array(w);
    const isClothX = new Uint8Array(w);
    const edgeX = new Float32Array(w);
    const threadStep = Math.max(1, Math.round(1.12 * f));

    for (let x = 0; x < w; x++) {
      const v = x / w;
      relief[x] = spine
        ? 0.7 +
          0.42 * Math.sin(Math.PI * v ** 0.82) +
          0.1 * Math.exp(-(((v - 0.27) / 0.1) ** 2)) -
          0.22 * (Math.max(0, v - 0.75) / 0.25) ** 2
        : 1.035 -
          0.038 * v -
          0.15 * Math.exp(-(((x / f - 29) / 2.1) ** 2)) +
          0.06 * Math.exp(-(((x / f - 31) / 2.8) ** 2));
      isClothX[x] = spine || x < 24 * f ? 1 : 0;
      edgeX[x] = Math.min(x, w - x) / f;
    }

    const rowStride = w * 4;
    for (let y = 0; y < h; y++) {
      const cloud = Math.sin(y * 0.063) * 0.013 + Math.cos(y * 0.56) * 0.014;
      const cap = spine
        ? 1 - 0.1 * Math.exp(-(((y / f - 5) / 1.35) ** 2)) - 0.33 * Math.max(0, 1 - (h - y) / (14 * f))
        : 1 - (0.03 * y) / h;
      const edgeY = Math.min(y, h - y) / f;
      const yThread = Math.floor(y / threadStep);
      const yOff = y * rowStride;
      const notBottomEdge = y < h - 2;

      for (let x = 0; x < w; x++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const n = seed / 4294967296 - 0.5;
        const i = yOff + x * 4;
        const cloth = isClothX[x];
        const edge = edgeX[x] < edgeY ? edgeX[x] : edgeY;
        const thread = (Math.floor(x / threadStep) + yThread) & 1;
        let m = cap * relief[x] + (cloth ? cloud + 0.185 * n + (thread - 0.5) * 0.14 : 0.079 * n + cloud * 0.42);
        if (cloth && x < w - 2 && notBottomEdge && d[i + rowStride + 4] > d[i] + 80) {
          m *= 0.7;
        }
        const edgeLimit = cloth ? 3.5 : 7;
        const wear =
          (edge < edgeLimit ? (1 - edge / edgeLimit) * (0.23 + 0.42 * (n + 0.5)) : 0) +
          (cloth && n > 0.476 ? 0.2 : !cloth && n > 0.489 ? 0.24 : 0);
        const keep = m * (1 - wear);
        d[i] = d[i] * keep + 208 * wear;
        d[i + 1] = d[i + 1] * keep + 193 * wear;
        d[i + 2] = d[i + 2] * keep + 178 * wear;
      }
    }
    c.putImageData(data, 0, 0);
  }

  function imprint(b: BookSlot, spine: boolean): HTMLCanvasElement {
    const { project: p, idx } = b;
    const emblemId = resolveEmblemId(p);
    const color = magicMode ? b.color : toMonochromeHex(b.color);
    const kind = `${currentLang}${magicMode ? 'm' : 'g'}${spine ? 's' : 'c'}${p.id}${emblemId}${color}`;
    if (faces.has(kind)) return faces.get(kind)!;

    const c = createCanvas(spine ? 80 : 380, 580, spine ? 1.25 : 1.2);
    const title = Array.from((p.judul || p.nama).toLocaleUpperCase('id-ID'));
    const label = title.length > 36 ? `${title.slice(0, 35).join('')}…` : title.join('');
    const rgb = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16) / 255);
    const [red, green, blue] = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    const lightCloth = 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.17;
    const foil = lightCloth ? '#20140f' : magicMode ? gold : '#e8e2d4';
    const ink = lightCloth ? '#39271d' : color;

    if (spine) {
      c.fillStyle = color;
      c.fillRect(0, 0, 80, 580);
      c.strokeStyle = foil;
      c.lineWidth = 1.4;
      c.save();
      c.translate(7, 20);
      c.scale(0.22, 0.22);
      plate(c, p, foil, true);
      c.restore();
      for (const y of [16, 18, 85, 90, 488, 493, 562]) {
        c.lineWidth = y === 90 || y === 488 ? 2.6 : 0.9;
        c.beginPath();
        c.moveTo(8, y);
        c.lineTo(72, y);
        c.stroke();
      }
      c.fillStyle = foil;
      c.save();
      c.translate(40, 289);
      c.rotate(Math.PI / 2);
      c.font = '700 48px "Cormorant Garamond",serif';
      c.letterSpacing = '1.4px';
      c.fillText(label, 0, 0, 375);
      c.restore();
      c.strokeRect(15, 510, 50, 42);
      c.font = '11px "DM Mono",monospace';
      c.letterSpacing = '1.9px';
      c.fillText('GZ', 40, 522);
      c.font = '700 16px "Cormorant Garamond",serif';
      c.fillText(roman(idx + 1), 40, 539, 44);
    } else {
      c.fillStyle = stock;
      c.fillRect(0, 0, 380, 580);
      c.fillStyle = color;
      c.fillRect(0, 0, 24, 580);
      c.fillStyle = ink;
      c.fillRect(187, 34, 28, 1.5);
      const parts = label.split(' ');
      const last = parts.pop() || '';
      const first = parts.join(' ');
      c.font = '700 59px "Cormorant Garamond",serif';
      c.letterSpacing = '1px';
      if (first) c.fillText(first, 202, 101, 302);
      c.fillText(last, 202, first ? 155 : 129, 302);
      const pic = pictures.get(p.id);
      if (pic && pic.naturalWidth) {
        const scale = Math.max(294 / pic.width, 304 / pic.height);
        c.save();
        c.beginPath();
        c.rect(55, 206, 294, 304);
        c.clip();
        if (!magicMode) c.filter = 'grayscale(1)';
        c.fillStyle = '#fff';
        c.fillRect(55, 206, 294, 304);
        c.drawImage(pic, 202 - (pic.width * scale) / 2, 206, pic.width * scale, pic.height * scale);
        c.restore();
      } else {
        c.save();
        c.translate(55, 206);
        c.scale(0.98, 304 / 300);
        plate(c, p, ink);
        c.restore();
      }
      c.fillStyle = '#605445';
      c.font = '10px "DM Mono",monospace';
      c.letterSpacing = '2px';
      const editionWord = currentLang === 'en' ? 'EDITION' : 'EDISI';
      c.fillText(`GHAFAREL ZIDANE  ·  ${editionWord} ${roman(idx + 1)}`, 202, 551, 285);
    }

    texture(c, spine, idx);
    faces.set(kind, c.canvas);
    return c.canvas;
  }

  function paint(b: BookSlot, spine: boolean): void {
    const dst = spine ? b.spine : b.cover;
    const modeTag = `${currentLang}${magicMode ? 'm' : 'g'}`;
    if (dst.dataset.ink === modeTag) return;
    const src = imprint(b, spine);
    dst.width = src.width;
    dst.height = src.height;
    dst.getContext('2d')!.drawImage(src, 0, 0);
    dst.dataset.ink = modeTag;
  }

  paint.setMagic = (value: boolean) => {
    magicMode = value;
  };
  paint.setLang = (value: PortfolioLang) => {
    currentLang = value;
  };
  paint.roman = roman;
  paint.load = async (projects: KaryaRecord[]) => {
    const fonts = [
      '700 48px "Cormorant Garamond"',
      '400 76px "Cormorant Garamond"',
      'italic 17px "Cormorant Garamond"',
      '11px "DM Mono"',
      '14px Inter',
    ];
    await Promise.allSettled([
      ...fonts.map((f) => document.fonts.load(f)),
      ...projects
        .filter((p) => p.gambar)
        .map((p) => {
          const img = new Image();
          pictures.set(p.id, img);
          img.src = p.gambar;
          return img.decode();
        }),
    ]);
  };

  return paint;
}
