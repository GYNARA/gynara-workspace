// Motion lirik: tipografi bergerak dari lirik bersinkron milik pemutar Spotify.
(() => {
  const box = document.getElementById('motionStage');
  const canvas = document.getElementById('lyricMotionCanvas');
  if (!box || !canvas) return;
  const g = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FACE = "'Poppins', system-ui, sans-serif";
  const LAYOUTS = ['Tengah', 'Poster', 'Blok', 'Miring'];
  const THEMES = ['Titik', 'Polos', 'Grid', 'Gelombang', 'Cincin'];
  const load = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
  const save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  let layout = load('gynara_motion_layout') % LAYOUTS.length;
  let theme = load('gynara_motion_theme') % THEMES.length;
  let shown = '', age = 0, mode = -1, t = 0, energy = 0.25, last = performance.now();
  let seenPos = -1, seenAt = 0;

  const layoutBtn = document.getElementById('motionLayoutBtn');
  const themeBtn = document.getElementById('motionThemeBtn');
  const label = () => {
    layoutBtn.textContent = 'Layout: ' + LAYOUTS[layout];
    themeBtn.textContent = 'Latar: ' + THEMES[theme];
  };
  layoutBtn.addEventListener('click', () => {
    layout = (layout + 1) % LAYOUTS.length; save('gynara_motion_layout', layout); age = 0; label();
  });
  themeBtn.addEventListener('click', () => {
    theme = (theme + 1) % THEMES.length; save('gynara_motion_theme', theme); label();
  });
  document.getElementById('motionFullBtn').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else box.requestFullscreen?.().catch(() => {});
  });
  label();
  document.fonts?.load('700 40px Poppins').catch(() => {});

  const clamp = (v) => Math.max(0, Math.min(1, v));
  const back = (x) => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);
  const font = (z) => { g.font = `700 ${z}px ${FACE}`; };

  function currentText(state, now) {
    // pemutar memperbarui posisi tiap 500 ms; di antaranya diperhalus
    if (state.pos !== seenPos) { seenPos = state.pos; seenAt = now; }
    const pos = state.pos + (state.playing ? Math.min(600, now - seenAt) : 0);
    if (!state.lyrics.length) return state.title || 'GYNARA MOTION';
    let text = null;
    for (const line of state.lyrics) {
      if (line.timeMs > pos) break;
      text = line.text;
    }
    return text ?? '♪';
  }

  function backdrop(w, h) {
    const beat = Math.pow(Math.max(0, Math.sin(t * 5)), 6) * energy;
    g.lineWidth = 1.5;
    if (theme === 0) {
      g.fillStyle = 'rgba(120,170,255,.45)';
      for (let i = 0; i < 40; i++) {
        const x = ((i * 97) % 101) / 101 * w;
        const y = h - (((i * 53) % 89) / 89 * h + t * (12 + i % 25)) % h;
        g.beginPath(); g.arc(x, y, 1 + (i % 3) * 0.6, 0, 7); g.fill();
      }
    } else if (theme === 2) {
      const top = h * 0.6;
      g.strokeStyle = `rgba(30,107,255,${0.3 + beat * 0.25})`;
      for (let i = -10; i <= 10; i++) {
        g.beginPath(); g.moveTo(w / 2 + i * w * 0.03, top); g.lineTo(w / 2 + i * w * 0.2, h); g.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const q = ((i + t * 0.6) % 8) / 8, y = top + (h - top) * q * q;
        g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
      }
    } else if (theme === 3) {
      for (let j = 0; j < 3; j++) {
        g.fillStyle = `rgba(30,107,255,${0.14 + j * 0.05})`;
        g.beginPath(); g.moveTo(0, h);
        for (let x = 0; x <= w + 10; x += 10) {
          g.lineTo(x, h * (0.72 + j * 0.07) + Math.sin(x * 0.012 + t * (1.2 + j * 0.4) + j * 2) * h * 0.04 * (1 + beat));
        }
        g.lineTo(w, h); g.fill();
      }
    } else if (theme === 4) {
      const R = Math.hypot(w, h) / 2;
      for (let i = 0; i < 7; i++) {
        const q = ((i + t * 0.45) % 7) / 7;
        g.strokeStyle = `rgba(30,107,255,${(1 - q) * 0.45})`;
        g.beginPath(); g.arc(w / 2, h / 2, 20 + q * R, 0, 7); g.stroke();
      }
    }
  }

  function typography(text, w, h, dt) {
    if (text !== shown) { shown = text; age = 0; mode = (mode + 1) % 6; }
    age += dt;
    const words = text.toUpperCase().split(/\s+/).filter(Boolean);
    const maxW = w * (layout === 3 ? 0.72 : 0.86), maxH = h * (layout === 3 ? 0.62 : 0.8), cy = h / 2;
    const out = [], blocks = [];
    g.textAlign = 'left'; g.textBaseline = 'middle';

    if (layout === 1) {
      const per = Math.max(1, Math.ceil(words.length / 4)), rows = [];
      for (let i = 0; i < words.length; i += per) rows.push(words.slice(i, i + per).join(' '));
      font(100);
      let sizes = rows.map((r) => Math.min((100 * maxW) / g.measureText(r).width, h * 0.3));
      const fit = Math.min(1, maxH / sizes.reduce((a, b) => a + b * 1.02, 0));
      sizes = sizes.map((z) => z * fit);
      let y = cy - sizes.reduce((a, b) => a + b * 1.02, 0) / 2;
      rows.forEach((word, r) => {
        const size = sizes[r];
        font(size);
        out.push({ word, x: w * 0.07, y: y + size * 0.51, m: g.measureText(word).width, size, r });
        y += size * 1.02;
      });
    } else {
      let size = Math.max(22, Math.min(w * 0.09, h * 0.18)), rows, gap;
      for (;;) {
        font(size); gap = size * 0.3; rows = [[]];
        let used = 0;
        for (const word of words) {
          const m = Math.min(g.measureText(word).width, maxW);
          if (used && used + gap + m > maxW) { rows.push([]); used = 0; }
          rows[rows.length - 1].push([word, m]);
          used += (used ? gap : 0) + m;
        }
        if (rows.length * size * 1.35 <= maxH || size <= 12) break;
        size *= 0.9;
      }
      const lh = size * (layout === 2 ? 1.35 : 1.15);
      rows.forEach((row, r) => {
        const rw = row.reduce((a, b) => a + b[1], 0) + gap * (row.length - 1);
        let x = layout === 2 ? w * 0.07 + size * 0.2 : (w - rw) / 2;
        const y = cy + (r - (rows.length - 1) / 2) * lh;
        if (layout === 2) blocks.push({ x: x - size * 0.2, y: y - size * 0.62, w: rw + size * 0.4, h: size * 1.22, r });
        for (const [word, m] of row) { out.push({ word, x, y, m, size, r }); x += m + gap; }
      });
    }

    g.save();
    if (layout === 3) { g.translate(w / 2, cy); g.rotate(-0.12); g.translate(-w / 2, -cy); }
    g.fillStyle = '#0047f5';
    for (const b of blocks) g.fillRect(b.x, b.y, b.w * (calm ? 1 : clamp((age - b.r * 0.08) / 0.3)), b.h);

    out.forEach(({ word, x, y, m, size, r }, i) => {
      const q = calm ? 1 : clamp((age - i * Math.min(0.1, 1 / out.length)) / 0.4);
      const e = calm ? 1 : back(q), rest = 1 - e;
      let dx = 0, dy = calm ? 0 : Math.sin(t * 4 - i) * size * 0.04 * energy, rot = 0, sx = 1, sy = 1, a = q, chars = word;
      if (mode === 0) dy += rest * size;
      else if (mode === 1) dx = rest * w * 0.6 * (r % 2 ? 1 : -1);
      else if (mode === 2) sx = sy = Math.max(0.01, e);
      else if (mode === 3) { rot = rest * (i % 2 ? 0.9 : -0.9); dy -= rest * size * 1.5; }
      else if (mode === 4) sy = Math.max(0.01, e);
      else if (!calm) {
        const before = out.slice(0, i).reduce((n, o) => n + o.word.length, 0);
        const typed = Math.max(0, Math.floor(age * 28) - before);
        a = typed ? 1 : 0; dy = 0; chars = Array.from(word).slice(0, typed).join('');
      }
      font(size);
      g.save(); g.translate(x + m / 2 + dx, y + dy); g.rotate(rot); g.scale(sx, sy);
      g.globalAlpha = a; g.fillStyle = '#eef3ff'; g.fillText(chars, -m / 2, 0, m);
      g.restore();
    });
    g.restore();
    g.globalAlpha = 1;
  }

  function draw(now) {
    requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const state = window.gynaraMotionState?.();
    if (!w || !h || !state) return;
    energy += ((state.playing ? 1 : 0.25) - energy) * dt * 2;
    t += dt * energy * (calm ? 0.2 : 1);
    const d = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
      canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
    }
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, h);
    backdrop(w, h);
    typography(currentText(state, now), w, h, dt);
  }
  requestAnimationFrame(draw);
})();
