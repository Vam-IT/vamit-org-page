// Pillar scenes on the homepages, small companions to the hero scene (js/hero-scene.js):
// - data-scene="infra": a platform that runs itself. One resource fails, the
//   automation finds it, tears it down and rebuilds it, then everything runs again.
// - data-scene="ai": sheets fly one by one from a messy pile of documents into a
//   robot, which lights up as it takes them in.
//
// Same rules as the hero: plain Canvas 2D with a small orthographic 3D projection,
// animates only while visible, 30 fps on touch devices, a still frame with
// prefers-reduced-motion.
(function () {
  const canvases = document.querySelectorAll('canvas[data-scene]');
  if (!canvases.length) return;

  const TAU = Math.PI * 2;
  const RISE = 0.84; // screen height of one unit of z
  const TILT = 0.52; // screen height of one unit of depth
  const CALM = 0.7; // playback speed: the scenes are meant as quiet accents

  // RGB. Light theme: the scenes sit directly on the page's light background, so
  // faces are light greys and the accent is --teal (cyan is too faint on white).
  const CYAN = [0, 130, 136]; // accent: lines, edges, glows
  const AMBER = [224, 161, 63];
  const INK = [190, 202, 212]; // shaded block faces
  const PANEL = [240, 244, 246]; // lit block faces
  const EDGE = [140, 158, 174];
  const WHITE = [120, 222, 226]; // brief flash on a freshly built block
  const GREEN = [48, 160, 120];

  const clamp = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
  const rgba = (c, alpha = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
  const smooth = (p) => p * p * (3 - 2 * p);
  // ease-out with a slight overshoot, so blocks "click" into place
  const snap = (p) => 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);

  // Pre-rendered glow, much cheaper than shadowBlur on phones
  function makeGlow(color) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, rgba(color, 0.7));
      grad.addColorStop(0.2, rgba(color, 0.22));
      grad.addColorStop(1, rgba(color, 0));
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
    }
    return c;
  }
  const GLOW = makeGlow(CYAN);
  const GLOW_AMBER = makeGlow(AMBER);

  function corners(x, y, half, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return [[-half, -half], [half, -half], [half, half], [-half, half]]
      .map(([a, b]) => [x + a * c - b * s, y + a * s + b * c]);
  }

  // Drawing helpers bound to one canvas
  function createView(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const v = { ctx, width: 0, height: 0, dpr: 1, scale: 1, stroke: 1, ox: 0, oy: 0, cos: 1, sin: 0 };

    v.yaw = (angle) => { v.cos = Math.cos(angle); v.sin = Math.sin(angle); };
    v.project = (x, y, z) => [
      v.ox + (x * v.cos - y * v.sin) * v.scale,
      v.oy + ((x * v.sin + y * v.cos) * TILT - z * RISE) * v.scale
    ];
    v.depth = (x, y) => x * v.sin + y * v.cos;

    function trace(points) {
      ctx.beginPath();
      points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    }
    v.polygon = (points, fill, stroke) => {
      trace(points);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
    };
    v.line = (points, stroke) => {
      trace(points);
      ctx.strokeStyle = stroke;
      ctx.stroke();
    };
    v.spark = (point, size, alpha, img = GLOW) => {
      if (alpha <= 0) return;
      const s = size * v.scale;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(img, point[0] - s / 2, point[1] - s / 2, s, s);
      ctx.globalAlpha = 1;
    };
    // A prism standing on the points in `base`. `decorate` gets each visible side.
    v.prism = (base, z, tall, colors, decorate) => {
      for (let i = 0; i < base.length; i++) {
        const a = base[i];
        const b = base[(i + 1) % base.length];
        const nx = b[1] - a[1];
        const ny = a[0] - b[0];
        if (nx * v.sin + ny * v.cos <= 0) continue; // faces away from the viewer

        const light = clamp(0.5 + (nx * v.cos - ny * v.sin) / Math.hypot(nx, ny) * 0.5);
        v.polygon([
          v.project(a[0], a[1], z), v.project(b[0], b[1], z),
          v.project(b[0], b[1], z + tall), v.project(a[0], a[1], z + tall)
        ], rgba(mix(colors.dark, colors.side, light)), colors.edge);

        if (decorate) {
          decorate((u, w) => v.project(lerp(a[0], b[0], u), lerp(a[1], b[1], u), z + tall * w), i);
        }
      }
      v.polygon(base.map((p) => v.project(p[0], p[1], z + tall)), colors.top, colors.edge);
    };
    return v;
  }

  function platform(v, half) {
    v.prism(corners(0, 0, half, 0), -0.26, 0.26, {
      dark: INK,
      side: mix(INK, PANEL, 0.6),
      top: rgba(mix(PANEL, [255, 255, 255], 0.6), 0.96),
      edge: rgba(mix(EDGE, CYAN, 0.3))
    });
    for (let g = -2; g <= 2; g++) {
      v.line([v.project(g, -half, 0), v.project(g, half, 0)], rgba(EDGE, 0.28));
      v.line([v.project(-half, g, 0), v.project(half, g, 0)], rgba(EDGE, 0.28));
    }
  }

  // Right-angled cable from the centre to (x, y): first along x, then along y
  function cable(v, x, y) {
    const first = Math.abs(x);
    const total = first + Math.abs(y);
    const at = (d) => (d < first
      ? v.project(Math.sign(x) * d, 0, 0.02)
      : v.project(x, Math.sign(y) * (d - first), 0.02));
    return { total, at, points: [v.project(0, 0, 0.02), v.project(x, 0, 0.02), v.project(x, y, 0.02)] };
  }

  // Server, database or container, in the style of the hero scene
  function block(v, b, tall, tone, leds, time) {
    const colors = {
      dark: mix(INK, tone, 0.07),
      side: mix(PANEL, tone, 0.16),
      top: rgba(mix(PANEL, tone, 0.36)),
      edge: rgba(tone, 0.8)
    };
    tall = Math.max(0.02, tall);

    if (b.kind === 'database') {
      const ring = [];
      for (let i = 0; i < 20; i++) {
        const a = i / 20 * TAU;
        ring.push([b.x + Math.cos(a) * 0.55, b.y + Math.sin(a) * 0.55]);
      }
      const stripe = rgba(tone, 0.75);
      v.prism(ring, 0, tall, { ...colors, edge: null }, (at) => {
        [0, 0.36, 0.7, 1].forEach((w) => v.line([at(0, w), at(1, w)], stripe));
      });
      return;
    }

    const half = b.kind === 'container' ? 0.6 : 0.5;
    v.prism(corners(b.x, b.y, half, 0), 0, tall, colors, (at, face) => {
      if (b.kind === 'container') {
        for (let u = 0.18; u < 0.9; u += 0.16) v.line([at(u, 0.18), at(u, 0.82)], rgba(tone, 0.45));
        return;
      }
      const rows = Math.max(1, Math.round(tall / 0.3));
      for (let r = 0; r < rows; r++) {
        const w = (r + 0.5) / rows;
        v.line([at(0.14, w), at(0.64, w)], rgba(tone, 0.4));
        const on = Math.sin(time * (2 + r * 0.7) + b.i * 2 + face) > -0.6;
        const led = at(0.8, w);
        const size = Math.max(1.2, v.scale * 0.05);
        v.ctx.fillStyle = rgba(leds === 'alert' ? (on ? AMBER : EDGE) : on ? GREEN : EDGE);
        v.ctx.fillRect(led[0] - size / 2, led[1] - size / 2, size, size);
      }
    });
  }

  // ── Cloud-Infrastruktur: self-healing platform ─────────────────────────
  const INFRA_BLOCKS = [
    { x: -1.55, y: -1.55, h: 1.35, kind: 'server' },
    { x: 1.55, y: -1.55, h: 0.95, kind: 'database' },
    { x: 1.55, y: 1.55, h: 1.15, kind: 'server' },
    { x: -1.55, y: 1.55, h: 0.75, kind: 'container' }
  ].map((b, i) => ({ ...b, i }));
  const INFRA_PERIOD = 7;
  const INFRA_ORDER = [0, 2, 3, 1]; // which block fails in which round

  function drawInfra(v, time) {
    const t = time % INFRA_PERIOD;
    const target = INFRA_ORDER[Math.floor(time / INFRA_PERIOD) % INFRA_ORDER.length];

    // the story of one round
    const fail = t < 3 ? smooth(clamp((t - 0.6) / 0.5)) : 0; // turns amber
    const scan = clamp((t - 1.2) / 1.0); // automation sweeps the platform
    const repair = clamp((t - 2.0) / 0.5); // fix travels down the cable
    const sink = t < 2.5 ? 0 : t < 3 ? smooth((t - 2.5) / 0.5) : 0; // old one goes
    const rise = t < 3 ? 1 : t < 4 ? snap((t - 3) / 1) : 1; // new one clicks in
    const busy = t > 0.6 && t < 4; // no regular traffic to the target meanwhile

    v.yaw(Math.PI / 4 + Math.sin(time * 0.2) * 0.09);
    platform(v, 2.6);

    // cables with traffic
    INFRA_BLOCKS.forEach((b) => {
      const c = cable(v, b.x, b.y);
      const hit = b.i === target;
      v.line(c.points, rgba(mix(CYAN, AMBER, hit ? fail : 0), 0.38));
      if (hit && busy) {
        if (repair > 0 && repair < 1) v.spark(c.at(c.total * smooth(repair)), 1.1, 1);
        return;
      }
      let p = (time * 0.42 + b.i * 0.37) % 1;
      if (b.i % 2) p = 1 - p; // traffic runs in both directions
      v.spark(c.at(c.total * p), 0.6, 1);
    });

    // detection sweep: a square that grows from the hub
    if (scan > 0 && scan < 1) {
      const r = lerp(0.5, 2.6, smooth(scan));
      v.ctx.setLineDash([4, 5]);
      v.polygon(corners(0, 0, r, 0).map((p) => v.project(p[0], p[1], 0.02)), null, rgba(CYAN, 0.7 * (1 - scan)));
      v.ctx.setLineDash([]);
    }

    // blocks and hub, back to front
    const items = INFRA_BLOCKS.map((b) => ({ b, depth: v.depth(b.x, b.y) }));
    items.push({ hub: true, depth: 0 });
    items.sort((a, b) => a.depth - b.depth).forEach((item) => {
      if (item.hub) {
        const alert = Math.max(fail * (1 - repair), 0);
        v.prism(corners(0, 0, 0.5, 0), 0, 0.2, {
          dark: INK,
          side: PANEL,
          top: rgba(mix(PANEL, CYAN, 0.35)),
          edge: rgba(CYAN)
        });
        v.spark(v.project(0, 0, 0.2), 1.5 + Math.sin(time * 2.2) * 0.2 + (scan > 0 && scan < 1 ? 0.6 : 0), 0.75);
        if (alert > 0) v.spark(v.project(0, 0, 0.45), 0.7, alert * (0.6 + Math.sin(time * 9) * 0.4), GLOW_AMBER);
        return;
      }
      const b = item.b;
      if (b.i !== target) {
        block(v, b, b.h, CYAN, 'ok', time);
        return;
      }
      if (t >= 3 && t < 4) {
        // footprint while the new block is being built
        v.ctx.setLineDash([2, 4]);
        const half = b.kind === 'container' ? 0.6 : 0.55;
        v.polygon(corners(b.x, b.y, half, 0).map((p) => v.project(p[0], p[1], 0)), null, rgba(CYAN, 0.6));
        v.ctx.setLineDash([]);
      }
      const fresh = t >= 3 && t < 4.6 ? 1 - clamp((t - 3) / 1.6) : 0;
      const tone = mix(mix(CYAN, AMBER, fail), WHITE, fresh * 0.45);
      block(v, b, b.h * (1 - sink) * rise, tone, fail > 0.5 ? 'alert' : 'ok', time);
      if (fail > 0) v.spark(v.project(b.x, b.y, b.h * (1 - sink) + 0.25), 0.9, fail * (0.5 + Math.sin(time * 9) * 0.3), GLOW_AMBER);
    });
  }

  // ── KI-Integration: a messy pile of documents goes into a robot ────────
  const PILE = { x: -1.3, y: 1.1, sheets: 12, step: 0.06 };
  const ROBOT = { x: 1.25, y: -1.05 };
  const HEAD_Z = 1.07; // bottom of the head
  const HEAD_H = 0.55;
  const PAPER = [255, 255, 255];

  // rectangle around (x, y), half sizes hw/hh, turned by angle
  function rect(x, y, hw, hh, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]
      .map(([a, b]) => [x + a * c - b * s, y + a * s + b * c]);
  }

  // a flat sheet of paper lying at height z, with three lines of text
  function sheet(v, x, y, z, angle, size, tone, alpha) {
    if (alpha <= 0) return;
    const hw = 0.42 * size;
    const hh = 0.55 * size;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const at = (a, b) => v.project(x + a * c - b * s, y + a * s + b * c, z);
    v.ctx.globalAlpha = alpha;
    v.polygon(rect(x, y, hw, hh, angle).map((p) => v.project(p[0], p[1], z)), rgba(mix(PAPER, tone, 0.08)), rgba(tone, 0.85));
    for (let r = 0; r < 3; r++) {
      const b = -hh * 0.45 + r * hh * 0.42;
      v.line([at(-hw * 0.6, b), at(hw * (r === 2 ? 0.1 : 0.6), b)], rgba(tone, 0.55));
    }
    v.ctx.globalAlpha = 1;
  }

  function drawAi(v, time) {
    v.yaw(Math.PI / 4 + Math.sin(time * 0.2) * 0.09);
    platform(v, 2.6);

    // the messy pile: every sheet a little shifted and turned
    for (let i = 0; i < PILE.sheets; i++) {
      sheet(v,
        PILE.x + Math.sin(i * 2.3) * 0.2,
        PILE.y + Math.cos(i * 1.7) * 0.17,
        0.02 + i * PILE.step,
        Math.sin(i * 3.1) * 0.4,
        1, AMBER, 1);
    }
    const pileTop = 0.02 + PILE.sheets * PILE.step;
    const headTop = HEAD_Z + HEAD_H;

    // sheets in flight, and how close the next one is to the robot
    const flights = [];
    let absorb = 0;
    for (let k = 0; k < 3; k++) {
      const p = (time / 2.4 + k / 3) % 1;
      const travel = smooth(p);
      flights.push({
        x: lerp(PILE.x, ROBOT.x, travel),
        y: lerp(PILE.y, ROBOT.y, travel),
        z: lerp(pileTop, headTop + 0.05, travel) + Math.sin(Math.PI * travel) * 1.1,
        angle: travel * Math.PI + k,
        size: lerp(1, 0.3, clamp((p - 0.75) / 0.25)),
        tone: mix(AMBER, CYAN, smooth(clamp((p - 0.35) / 0.5))),
        alpha: clamp(p / 0.08) * (1 - clamp((p - 0.9) / 0.1))
      });
      absorb = Math.max(absorb, clamp((p - 0.85) / 0.08) * (1 - clamp((p - 0.93) / 0.07)));
    }

    // the robot, facing the pile
    const shell = {
      dark: INK,
      side: PANEL,
      top: rgba(mix(PANEL, CYAN, 0.15)),
      edge: rgba(CYAN, 0.85)
    };
    const FRONT = 2; // the side that faces the pile
    v.prism(rect(ROBOT.x, ROBOT.y, 0.55, 0.45, 0), 0, 0.95, shell, (at, face) => {
      if (face !== FRONT) return;
      v.polygon([at(0.3, 0.35), at(0.7, 0.35), at(0.7, 0.7), at(0.3, 0.7)],
        rgba(mix(PANEL, CYAN, 0.2 + absorb * 0.6)), rgba(CYAN, 0.7));
    });
    v.prism(rect(ROBOT.x, ROBOT.y, 0.14, 0.14, 0), 0.95, HEAD_Z - 0.95, shell);
    const blink = (time % 3.7) < 0.14 ? 0.15 : 1;
    v.prism(rect(ROBOT.x, ROBOT.y, 0.42, 0.36, 0), HEAD_Z, HEAD_H, shell, (at, face) => {
      if (face !== FRONT) return;
      [0.32, 0.68].forEach((u) => {
        v.ctx.lineWidth = v.stroke * 2.5;
        v.line([at(u, 0.55 - 0.1 * blink), at(u, 0.55 + 0.1 * blink)], rgba(CYAN));
        v.ctx.lineWidth = v.stroke;
        v.spark(at(u, 0.55), 0.3, 0.6);
      });
    });
    // intake slot on top of the head, and the antenna
    v.ctx.lineWidth = v.stroke * 2;
    v.line([v.project(ROBOT.x, ROBOT.y - 0.2, headTop), v.project(ROBOT.x, ROBOT.y + 0.2, headTop)], rgba(mix(EDGE, CYAN, absorb)));
    v.ctx.lineWidth = v.stroke;
    const tip = v.project(ROBOT.x + 0.2, ROBOT.y - 0.15, headTop + 0.38);
    v.line([v.project(ROBOT.x + 0.2, ROBOT.y - 0.15, headTop), tip], rgba(CYAN, 0.8));
    v.spark(tip, 0.45 + absorb * 0.6 + Math.sin(time * 2.2) * 0.05, 0.9);

    // flying sheets on top, so they disappear into the head
    flights.forEach((f) => sheet(v, f.x, f.y, f.z, f.angle, f.size, f.tone, f.alpha));
  }

  const SCENES = {
    // fit: units wide, units tall, vertical offset of the platform centre
    infra: { draw: drawInfra, fit: [8.2, 6.0, 0.55], still: 5.5 },
    ai: { draw: drawAi, fit: [8.2, 6.0, 0.6], still: 1.0 }
  };

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const touch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  const interval = touch ? 1000 / 30 : 1000 / 60;

  canvases.forEach((canvas) => {
    const scene = SCENES[canvas.dataset.scene];
    const v = scene && createView(canvas);
    if (!v) return;

    let time = 0;
    let frame = 0;
    let last = null;
    let inView = !('IntersectionObserver' in window);

    function draw() {
      if (!v.width || !v.height) return;
      const ctx = v.ctx;
      ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      ctx.clearRect(0, 0, v.width, v.height);
      ctx.lineWidth = v.stroke;
      ctx.lineJoin = 'round';
      scene.draw(v, time);
    }

    function resize() {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (w === v.width && h === v.height && ratio === v.dpr) return;
      v.width = w;
      v.height = h;
      v.dpr = ratio;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      v.scale = Math.min(w / scene.fit[0], h / scene.fit[1]);
      v.stroke = Math.max(1, v.scale / 70);
      v.ox = w / 2;
      v.oy = h / 2 + scene.fit[2] * v.scale;
      draw(); // resizing clears the canvas
    }

    function tick(now) {
      frame = requestAnimationFrame(tick);
      if (last === null) last = now;
      const elapsed = now - last;
      if (elapsed < interval - 2) return;
      last = now;
      time += Math.min(elapsed, 100) / 1000 * CALM;
      draw();
    }

    function update() {
      cancelAnimationFrame(frame);
      last = null;
      if (motion.matches) {
        time = scene.still;
        draw();
        return;
      }
      if (inView && !document.hidden) frame = requestAnimationFrame(tick);
    }

    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        inView = entries[entries.length - 1].isIntersecting;
        update();
      }, { threshold: 0.2 }).observe(canvas);
    }

    document.addEventListener('visibilitychange', update);
    motion.addEventListener('change', update);

    if (motion.matches) time = scene.still;
    resize();
    update();
  });
})();
