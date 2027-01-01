export function initPartikel(immediate = false): void {
  const portrait = document.getElementById('por');
  if (!portrait) return;
  const photo = portrait.querySelector<HTMLImageElement>('img:not(.por-shadow)');
  if (!photo) return;

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduceMotion.matches) return;

  const lifetime = 0.8;
  const unit = 530;
  const width = 1000;
  const height = 790;
  const step = 10;
  const cols = width / step + 1;
  const rows = height / step + 1;
  const field = new Float32Array(cols * rows * 4);
  const history: Array<{ x: number; y: number; time: number; speed: number }> = [];
  let coverage: Uint8ClampedArray;
  let frame = 0;
  let renderer: { resize(): void; draw(now: number): void } | undefined;
  let inView = false;

  const smooth = (start: number, end: number, value: number) => {
    const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
    return t * t * (3 - 2 * t);
  };

  function hasCoverageNear(x: number, y: number, radiusPx = 20): boolean {
    if (!coverage) return false;
    const minC = Math.max(0, Math.floor((x - radiusPx) / step));
    const maxC = Math.min(cols - 1, Math.ceil((x + radiusPx) / step));
    const minR = Math.max(0, Math.floor((y - radiusPx) / step));
    const maxR = Math.min(rows - 1, Math.ceil((y + radiusPx) / step));
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (coverage[(r * cols + c) * 4 + 3] > 28) return true;
      }
    }
    return false;
  }

  function record(event: PointerEvent): void {
    if (!renderer || !inView || reduceMotion.matches || !event.isPrimary || document.documentElement.classList.contains('conjuring')) {
      return;
    }
    const rect = portrait!.getBoundingClientRect();
    const x = ((event.clientX - rect.left) * width) / rect.width;
    const y = ((event.clientY - rect.top) * height) / rect.height;
    const time = performance.now() / 1000;
    const last = history.at(-1);
    if (last && last.x === x && last.y === y) return;
    if (!hasCoverageNear(x, y) && !(last && hasCoverageNear((last.x + x) * 0.5, (last.y + y) * 0.5))) {
      if (last && time - last.time > 0.12) history.length = 0;
      return;
    }
    const dt = last ? Math.max(time - last.time, 1 / 240) : 0;
    let speed = 0;
    if (last) {
      const previousSpeed = last.speed * Math.exp(-14 * Math.max(0, dt - 0.04));
      const currentSpeed = Math.hypot(x - last.x, y - last.y) / (unit * Math.min(dt, 0.06));
      speed = 0.55 * previousSpeed + 0.45 * currentSpeed;
    }
    if (last && dt > lifetime) history.length = 0;
    if (last && dt > 0.06) history.push({ ...last, time: time - 0.035, speed: 0 });
    history.push({ x, y, time, speed });
    while (history.length > 2 && history[1].time < time - lifetime) history.shift();

    if (!last || frame) return;
    if (
      Math.max(last.x, x) < 65 ||
      Math.min(last.x, x) > 905 ||
      Math.max(last.y, y) < -65 ||
      Math.min(last.y, y) > height + 120
    ) {
      return;
    }
    frame = requestAnimationFrame(animate);
  }

  function trailAt(now: number) {
    let index = history.length - 1;
    const cursor = history[index];
    const trail: Array<{ x: number; y: number; strength: number; dx: number; dy: number }> = [];
    const release = 1 - smooth(0.32, lifetime, now - cursor.time);
    const duration = Math.min(lifetime, cursor.time - history[0].time);
    let previous = cursor;
    for (let i = 1; i < 16; i++) {
      const time = cursor.time - (duration * i) / 15;
      if (now - time >= lifetime) break;
      while (index > 0 && history[index].time > time) index--;
      const a = history[index];
      const b = history[index + 1] || a;
      const t = Math.max(0, (time - a.time) / Math.max(0.00001, b.time - a.time));
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const speed = a.speed + (b.speed - a.speed) * t;
      const distance = Math.hypot(x - previous.x, y - previous.y);
      const slices = Math.min(10, Math.max(1, Math.ceil(distance / 90)));
      for (let j = 0; j < slices; j++) {
        const f = (j + 0.5) / slices;
        const sx = x + (previous.x - x) * f;
        const sy = y + (previous.y - y) * f;
        const age = now - time - (previous.time - time) * f;
        const velocity = speed + (previous.speed - speed) * f;
        const strength = Math.min(1, velocity / 0.6) * (1 - smooth(0.34, lifetime, age));
        if (strength < 0.002 || Math.abs(sx - cursor.x) + Math.abs(sy - cursor.y) < 0.1) continue;
        trail.push({
          x: sx,
          y: sy,
          strength,
          dx: (cursor.x - sx) * release,
          dy: (cursor.y - sy) * release,
        });
      }
      previous = { x, y, time, speed };
    }
    return trail;
  }

  function updateField(trail: ReturnType<typeof trailAt>): number {
    field.fill(0);
    const radius = Math.sqrt(0.55) * unit;
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (const s of trail) {
      if (s.x < minX) minX = s.x;
      if (s.x > maxX) maxX = s.x;
      if (s.y < minY) minY = s.y;
      if (s.y > maxY) maxY = s.y;
    }
    const minRow = Math.max(0, Math.floor((minY - radius) / step));
    const maxRow = Math.min(rows - 1, Math.ceil((maxY + radius) / step));
    const minCol = Math.max(0, Math.floor((minX - radius) / step));
    const maxCol = Math.min(cols - 1, Math.ceil((maxX + radius) / step));

    let maxPull = 0;
    for (let row = minRow; row <= maxRow; row++) {
      const y = row * step;
      for (let col = minCol; col <= maxCol; col++) {
        const x = col * step;
        let dx = 0,
          dy = 0,
          weight = 0;
        let softX = 0,
          softY = 0,
          softWeight = 0;
        for (const sample of trail) {
          const rx = (x - sample.x) / unit;
          const ry = (y - sample.y) / unit;
          const d2 = rx * rx + ry * ry;
          if (d2 > 0.55) continue;
          const w = Math.exp(-46 * d2) * sample.strength;
          const soft = Math.exp(-15 * d2) * sample.strength;
          dx += sample.dx * w;
          dy += sample.dy * w;
          weight += w;
          softX += sample.dx * soft;
          softY += sample.dy * soft;
          softWeight += soft;
        }
        dx /= Math.max(1, weight);
        dy /= Math.max(1, weight);
        softX *= 0.075 / Math.max(1, softWeight);
        softY *= 0.075 / Math.max(1, softWeight);

        const pull = Math.sqrt(dx * dx + dy * dy);
        const k = (row * cols + col) * 4;
        field[k] = dx;
        field[k + 1] = dy;
        field[k + 2] = softX;
        field[k + 3] = softY;
        if (coverage[k + 3] > 32) {
          maxPull = Math.max(maxPull, pull + Math.abs(softX) + Math.abs(softY));
        }
      }
    }
    return maxPull;
  }

  function stop(): void {
    cancelAnimationFrame(frame);
    frame = 0;
    portrait!.classList.remove('is-moving');
  }

  function reset(): void {
    stop();
    history.length = 0;
  }

  function animate(): void {
    const now = performance.now() / 1000;
    if (!history.length || now - history.at(-1)!.time > lifetime) {
      stop();
      return;
    }
    const trail = trailAt(now);
    if (trail.length && updateField(trail) > 0.35) {
      renderer!.draw(now);
      portrait!.classList.add('is-moving');
    } else {
      portrait!.classList.remove('is-moving');
      if (now - history.at(-1)!.time > 0.08) {
        stop();
        return;
      }
    }
    frame = requestAnimationFrame(animate);
  }

  function randomSequence(): () => number {
    let seed = 918273;
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function readPhoto(w: number, h: number): Uint8ClampedArray {
    const source = document.createElement('canvas');
    source.width = w;
    source.height = h;
    const context = source.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(photo!, 0, 0, w, h);
    return context.getImageData(0, 0, w, h).data;
  }

  function samplePhoto(count: number): Float32Array {
    const pixels = readPhoto(width, height);
    const points = new Float32Array(count * 4);
    const random = randomSequence();
    let x = 0.5,
      y = 0.5,
      used = 0;
    for (let n = 0; used < count && n < count * 8; n++) {
      x = (x + 0.754877666) % 1;
      y = (y + 0.569840291) % 1;
      const index = (Math.floor(y * height) * width + Math.floor(x * width)) * 4;
      if (pixels[index + 3] <= random() * 255) continue;
      const offset = used++ * 4;
      points[offset] = x * width;
      points[offset + 1] = y * height;
      points[offset + 2] = pixels[index] / 255;
      points[offset + 3] = random();
    }
    return points.subarray(0, used * 4);
  }

  const NOISE = `
    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
    vec3 snoiseGrad(vec3 v) {
      const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
      const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
      vec3 i = floor(v + dot(v, C.yyy));
      vec3 x0 = v - i + dot(i, C.xxx);
      vec3 g = step(x0.yzx, x0.xyz);
      vec3 l = 1.0 - g;
      vec3 i1 = min(g.xyz, l.zxy);
      vec3 i2 = max(g.xyz, l.zxy);
      vec3 x1 = x0 - i1 + C.xxx;
      vec3 x2 = x0 - i2 + C.yyy;
      vec3 x3 = x0 - D.yyy;
      i = mod289(i);
      vec4 p = permute(permute(permute(
                i.z + vec4(0.0, i1.z, i2.z, 1.0))
              + i.y + vec4(0.0, i1.y, i2.y, 1.0))
              + i.x + vec4(0.0, i1.x, i2.x, 1.0));
      float n_ = 0.142857142857;
      vec3 ns = n_ * D.wyz - D.xzx;
      vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
      vec4 x_ = floor(j * ns.z);
      vec4 y_ = floor(j - 7.0 * x_);
      vec4 x = x_ * ns.x + ns.yyyy;
      vec4 y = y_ * ns.x + ns.yyyy;
      vec4 h = 1.0 - abs(x) - abs(y);
      vec4 b0 = vec4(x.xy, y.xy);
      vec4 b1 = vec4(x.zw, y.zw);
      vec4 s0 = floor(b0) * 2.0 + 1.0;
      vec4 s1 = floor(b1) * 2.0 + 1.0;
      vec4 sh = -step(h, vec4(0.0));
      vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
      vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
      vec3 p0 = vec3(a0.xy, h.x);
      vec3 p1 = vec3(a0.zw, h.y);
      vec3 p2 = vec3(a1.xy, h.z);
      vec3 p3 = vec3(a1.zw, h.w);
      vec4 nrm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
      p0 *= nrm.x; p1 *= nrm.y; p2 *= nrm.z; p3 *= nrm.w;
      vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
      vec4 m2 = m * m;
      vec4 m4 = m2 * m2;
      vec4 pdotx = vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3));
      vec4 temp = m2 * m * pdotx;
      vec3 grad = -8.0 * (temp.x * x0 + temp.y * x1 + temp.z * x2 + temp.w * x3);
      grad += m4.x * p0 + m4.y * p1 + m4.z * p2 + m4.w * p3;
      return grad * 105.0;
    }
    vec3 curl(vec3 p) {
      vec3 g1 = snoiseGrad(p);
      vec3 g2 = snoiseGrad(p + vec3(31.416, -47.853, 12.793));
      vec3 g3 = snoiseGrad(p + vec3(-233.145, -113.408, -185.31));
      return vec3(g3.y - g2.z, g1.z - g3.x, g2.x - g1.y);
    }
  `;

  function createGLRenderer(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    const vertex = `#version 300 es
      precision highp float;
      layout(location=0) in vec4 point;
      uniform highp sampler2D flow;
      uniform vec2 viewport;
      uniform vec2 photoSize;
      uniform float pixelSize;
      uniform float time;
      ${NOISE}
      uniform bool warm;
      uniform sampler2D original;
      out vec4 ink;
      void main() {
        vec2 uv = (point.xy / ${step}.0 + 0.5) / vec2(${cols}.0, ${rows}.0);
        vec4 pull = texture(flow, uv);
        float lag = 1.0 - 0.8 * pow(point.w, 1.6);
        vec2 displacement = pull.xy * lag;
        float distanceMoved = length(displacement);
        float stretch = smoothstep(12.0, 155.0, distanceMoved);
        vec2 grain = fract(point.xy * vec2(71.3, 37.9)) - 0.5;
        vec2 p = point.xy + displacement + pull.zw;
        if (distanceMoved > 1.59) {
          vec2 origin = (point.xy - vec2(500.0, 395.0)) / 530.0;
          float amp = smoothstep(0.0, 0.45, distanceMoved / 530.0);
          float depth = 0.10 * (0.5 - point.z);
          vec2 delta = displacement / 530.0;
          vec3 c1 = curl(vec3(origin * 2.1 + delta * 1.6, depth * 2.1 + time * 0.45));
          delta += c1.xy * 0.030 * amp;
          vec3 c2 = curl(vec3((origin + delta) * 3.4, time * 0.6 + 7.0));
          p += (c1.xy * 0.030 + c2.xy * 0.010 + grain * 0.010) * 530.0 * amp;
        }
        vec2 pos = (p / vec2(1000.0, 790.0) - vec2(0.5, 1.0)) * photoSize;
        gl_Position = vec4(vec2(0.0,-1.0) + pos * vec2(2.0,-2.0) / viewport, 0.0, 1.0);
        gl_PointSize = max(1.6, pixelSize * (1.85 + grain.x * 0.5 - 0.35 * stretch));
        float tone = mix(point.z, point.z * 0.45 + 0.11, stretch);
        vec3 rgb = warm ? texture(original,point.xy/vec2(1000.,790.)).rgb : vec3(tone);
        ink = vec4(rgb + grain.y * (0.06 + 0.25 * stretch), 1.0 - 0.44 * stretch);
      }`;
    const fragment = `#version 300 es
      precision mediump float;
      in vec4 ink;
      out vec4 color;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float alpha = ink.a * (1.0 - smoothstep(0.12, 1.0, dot(p, p)));
        color = vec4(ink.rgb * alpha, alpha);
      }`;

    const program = gl.createProgram()!;
    function attach(type: number, source: string) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, vertex);
    attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'WebGL error');
    }
    gl.useProgram(program);
    const viewport = gl.getUniformLocation(program, 'viewport');
    const photoSize = gl.getUniformLocation(program, 'photoSize');
    const clock = gl.getUniformLocation(program, 'time');
    const pixelSize = gl.getUniformLocation(program, 'pixelSize');
    const warm = gl.getUniformLocation(program, 'warm');

    gl.uniform1i(gl.getUniformLocation(program, 'original'), 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

    function change() {
      reset();
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo!);
      gl.uniform1i(warm, document.documentElement.classList.contains('magic') ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0);
    }
    change();
    photo!.addEventListener('load', change);

    const particleBudget = innerWidth < 821 ? 180000 : 393216;
    const points = samplePhoto(particleBudget);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, cols, rows);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    return {
      resize() {
        const ratio = Math.min(2, devicePixelRatio || 1);
        canvas.width = Math.round(canvas.clientWidth * ratio);
        canvas.height = Math.round(canvas.clientHeight * ratio);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(viewport, canvas.width, canvas.height);
        gl.uniform2f(photoSize, portrait!.clientWidth * ratio, portrait!.clientHeight * ratio);
        gl.uniform1f(pixelSize, ratio * Math.max(0.78, portrait!.clientHeight / 490));
      },
      draw(now: number) {
        gl.uniform1f(clock, now);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RGBA, gl.FLOAT, field);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.POINTS, 0, points.length / 4);
      },
    };
  }

  function createCanvasRenderer(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d')!;
    let layer: ImageData;
    let pixels: Uint8ClampedArray;
    let seeds: Uint8Array;
    let w = 0,
      h = 0,
      left = 0,
      top = 0;
    const lags = Float32Array.from({ length: 256 }, (_, i) => 1 - 0.8 * (i / 255) ** 1.6);

    const curlX = new Float32Array(256 * 256);
    const curlY = new Float32Array(256 * 256);
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const u = (x * Math.PI) / 128;
        const v = (y * Math.PI) / 128;
        const a = Math.sin(3 * u + 2 * v);
        const b = Math.cos(4 * v - u);
        const c = Math.sin(9 * u - 6 * v + a * 2);
        const d = Math.cos(8 * v + 5 * u + b * 2);
        curlX[y * 256 + x] = 1.2 * b + 0.8 * a + 0.5 * (d - c);
        curlY[y * 256 + x] = 0.3 * b - 1.2 * a - 0.5 * (c + d);
      }
    }

    function resize() {
      const ratio = Math.min(devicePixelRatio || 1, 1.15, 480 / portrait!.clientWidth);
      w = Math.round(portrait!.clientWidth * ratio);
      h = Math.round(portrait!.clientHeight * ratio);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      left = Math.round((canvas.width - w) / 2);
      top = canvas.height - h;
      layer = ctx.createImageData(canvas.width, canvas.height);
      pixels = readPhoto(w, h);
      const random = randomSequence();
      seeds = new Uint8Array(w * h * 2);
      for (let i = 0; i < seeds.length; i++) seeds[i] = random() * 256;
    }

    function interpolate(i: number, fx: number, fy: number) {
      const topVal = field[i] + fx * (field[i + 4] - field[i]);
      const j = i + cols * 4;
      const bottomVal = field[j] + fx * (field[j + 4] - field[j]);
      return topVal + fy * (bottomVal - topVal);
    }

    let tintG = 0;
    let tintB = 0;
    function deposit(out: Uint8ClampedArray, offset: number, tone: number, alpha: number) {
      if (alpha < 1) return;
      out[offset] = tone;
      out[offset + 1] = tone + tintG;
      out[offset + 2] = tone + tintB;
      out[offset + 3] += alpha;
    }

    function draw(now: number) {
      const stride = canvas.width;
      const limitY = canvas.height - 1;
      const out = layer.data;
      const scale = w / width;
      out.fill(0);
      for (let y = 0; y < h; y++) {
        const gy = ((y + 0.5) * (rows - 1)) / h;
        const row = Math.floor(gy);
        const fy = gy - row;
        for (let x = 0; x < w; x++) {
          const index = y * w + x;
          const alpha = pixels[4 * index + 3];
          if (!alpha) continue;
          const tone = pixels[4 * index];
          tintG = pixels[4 * index + 1] - tone;
          tintB = pixels[4 * index + 2] - tone;
          const gx = ((x + 0.5) * (cols - 1)) / w;
          const col = Math.floor(gx);
          const fx = gx - col;
          const k = (row * cols + col) * 4;
          const dx = interpolate(k, fx, fy);
          const dy = interpolate(k + 1, fx, fy);
          const originX = x + left + interpolate(k + 2, fx, fy) * scale;
          const originY = y + top + interpolate(k + 3, fx, fy) * scale;
          if (Math.abs(dx) + Math.abs(dy) < 0.05 && Math.abs(originX - x - left) + Math.abs(originY - y - top) < 0.1) {
            if (originX >= 0 && originX < stride && originY >= 0) {
              deposit(out, ((y + top) * stride + x + left) * 4, tone, alpha);
            }
            continue;
          }
          const pull = Math.sqrt(dx * dx + dy * dy);
          const grains = pull > 16 ? 2 : 1;
          for (let g = 0; g < grains; g++) {
            const seed = seeds[2 * index + g];
            const lag = lags[seed];
            let px = originX + dx * lag * scale;
            let py = originY + dy * lag * scale;
            let shade = tone;
            let opacity = alpha;
            if (pull > 16) {
              const amp = smooth(0, 0.45 * unit, pull * lag);
              const u = Math.floor((x / scale + dx * lag * 0.78) * 0.39 + now * 17);
              const v = Math.floor((y / scale + dy * lag * 0.78) * 0.39 - now * 23);
              const cell = (v & 255) * 256 + (u & 255);
              const jitter = ((seed * 79) & 255) / 255 - 0.5;
              px += (curlX[cell] * 16 + jitter * 5) * scale * amp;
              py += (curlY[cell] * 16 + seed * 0.02 - 2.5) * scale * amp;
              shade += (29 - tone * 0.55 + jitter * 65) * amp;
              opacity *= 1 - 0.36 * amp;
            }
            if (px < 0 || px >= stride - 1 || py < 0 || py >= limitY + 1) continue;
            const ix = Math.floor(px);
            const iy = Math.floor(py);
            const tx = px - ix;
            const ty = py - iy;
            const dest = (iy * stride + ix) * 4;
            deposit(out, dest, shade, (1 - tx) * (1 - ty) * opacity);
            deposit(out, dest + 4, shade, tx * (1 - ty) * opacity);
            if (iy < limitY) {
              deposit(out, dest + stride * 4, shade, (1 - tx) * ty * opacity);
              deposit(out, dest + stride * 4 + 4, shade, tx * ty * opacity);
            }
          }
        }
      }
      ctx.putImageData(layer, 0, 0);
    }

    photo!.addEventListener('load', resize);
    return { resize, draw };
  }

  const surface = document.createElement('canvas');
  surface.setAttribute('aria-hidden', 'true');
  portrait.append(surface);

  function resize() {
    reset();
    renderer?.resize();
  }

  function useCanvas2D() {
    reset();
    const replacement = surface.cloneNode() as HTMLCanvasElement;
    surface.replaceWith(replacement);
    renderer = createCanvasRenderer(replacement);
    resize();
  }

  function init() {
    coverage = readPhoto(cols, rows);
    const rect = portrait!.getBoundingClientRect();
    inView = rect.bottom > 0 && rect.top < innerHeight;
    const gl = surface.getContext('webgl2', { antialias: false, depth: false, stencil: false });
    if (gl) {
      try {
        renderer = createGLRenderer(surface, gl);
        surface.addEventListener('webglcontextlost', useCanvas2D, { once: true });
      } catch (error) {
        console.warn('Beralih ke Canvas 2D.', error);
        useCanvas2D();
      }
    } else {
      renderer = createCanvasRenderer(surface);
    }

    resize();
    new ResizeObserver(resize).observe(portrait!);
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView) reset();
    }).observe(portrait!);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', record, { passive: true });
    window.addEventListener('pointerdown', record, { passive: true });
    window.addEventListener('blur', reset);
    window.addEventListener('scroll', reset, { passive: true });
    document.addEventListener('visibilitychange', reset);
    reduceMotion.addEventListener('change', reset);
  }

  let initialized = false;
  function initOnInteraction() {
    if (initialized) return;
    initialized = true;
    photo!.decode().then(init).catch((error) => {
      reset();
      console.warn('Potret ditampilkan tanpa efek partikel.', error);
    });
  }

  const hero = document.getElementById('beranda');
  if (immediate) {
    initOnInteraction();
  } else {
    hero?.addEventListener('pointermove', initOnInteraction, { once: true, passive: true });
    hero?.addEventListener('pointerdown', initOnInteraction, { once: true, passive: true });
    if (window.innerWidth >= 821) {
      setTimeout(() => {
        if ('requestIdleCallback' in window) {
          (window as Window & { requestIdleCallback: (cb: () => void, opt?: { timeout: number }) => number }).requestIdleCallback(
            initOnInteraction,
            { timeout: 1500 }
          );
        } else {
          initOnInteraction();
        }
      }, 1800);
    }
  }
}
