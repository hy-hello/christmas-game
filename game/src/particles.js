/* =========================================================
   particles.js — 배경 밤하늘 파티클 (별 · 눈송이 · 별똥별 · 패럴랙스)
   레퍼런스 카드의 particles.js 감성을 게임용으로 경량화해 계승
   window.CGParticles
   ========================================================= */
(function () {
  'use strict';

  const rand = function (a, b) { return a + Math.random() * (b - a); };
  const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const lerp = function (a, b, t) { return a + (b - a) * t; };

  const STAR_TINT = [
    [255, 248, 232],
    [255, 224, 150],
    [200, 190, 255],
  ];

  // 화면(무드)별 설정
  const MOODS = {
    title:  { snowSpeed: 1.0,  snowAlpha: 0.85, star: 1.0, shotMin: 6500, shotMax: 12500 },
    play:   { snowSpeed: 0.7,  snowAlpha: 0.45, star: 0.75, shotMin: 0, shotMax: 0 },
    result: { snowSpeed: 0.85, snowAlpha: 0.65, star: 1.0, shotMin: 5200, shotMax: 9800 },
  };

  let canvas = null;
  let cx = null;
  let W = 0, H = 0, DPR = 1;
  let stars = [], snow = [], shots = [];
  let lastTs = 0, time = 0;
  let started = false;
  let reduced = false;
  let mood = 'title';
  let shotTimer = null;
  let snowSpeed = 1;

  const mix = { snowSpeed: 1, snowAlpha: 0.85, star: 1 };
  const parallax = { tx: 0, ty: 0, cx: 0, cy: 0 };

  function resizeCanvas() {
    if (!canvas || !cx) return;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.max(1, Math.round(W * DPR));
    canvas.height = Math.max(1, Math.round(H * DPR));
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    makeStars();
    makeSnow();
  }

  function makeStars() {
    let count = clamp(Math.round((W * H) / 13000), 34, 110);
    if (reduced) count = Math.max(8, Math.round(count / 4));
    stars = [];
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      stars.push({
        x: Math.round(rand(0, W)),
        y: Math.round(rand(0, H * 0.94)),
        s: r > 0.84 ? 3 : r > 0.48 ? 2 : 1,
        cross: r > 0.9 && !reduced,
        phase: rand(0, Math.PI * 2),
        speed: rand(0.7, 2.2),
        base: rand(0.35, 0.95),
        tint: r > 0.7 ? 0 : r > 0.35 ? 1 : 2,
      });
    }
  }

  function newFlake(initial) {
    const sizes = [2, 2, 3, 3, 4, 5];
    const s = pick(sizes);
    return {
      x: rand(-12, W + 12),
      y: initial ? rand(-H, H) : rand(-24, -4),
      s: s,
      vy: rand(16, 40) * (s <= 2 ? 1 : s === 3 ? 0.82 : 0.62),
      amp: rand(6, 22),
      freq: rand(0.4, 1.1),
      phase: rand(0, Math.PI * 2),
      alpha: rand(0.35, 0.9),
      wind: rand(0.6, 1.4),
    };
  }

  function makeSnow() {
    let count = clamp(Math.round((W * H) / 15000), 26, 90);
    if (reduced) count = Math.max(4, Math.round(count / 4));
    snow = [];
    for (let i = 0; i < count; i++) snow.push(newFlake(true));
  }

  function spawnShooting() {
    if (!W || !H || reduced) return;
    const dir = Math.random() < 0.5 ? -1 : 1;
    const angle = rand(0.42, 0.66);
    const speed = rand(520, 760);
    const vx = dir * Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    const startX = dir < 0 ? rand(W * 0.42, W * 0.96) : rand(W * 0.04, W * 0.58);
    const startY = rand(0, H * 0.3);
    const total = rand(0.7, 1.05);
    shots.push({ x: startX, y: startY, vx: vx, vy: vy, len: rand(48, 88), life: total, maxLife: total });
  }

  function scheduleShooting() {
    clearTimeout(shotTimer);
    const m = MOODS[mood] || MOODS.title;
    if (reduced || !m.shotMax) return;
    shotTimer = setTimeout(function () {
      if (mood === 'title' || mood === 'result') spawnShooting();
      scheduleShooting();
    }, rand(m.shotMin || 6000, m.shotMax));
  }

  function update(dt) {
    const m = MOODS[mood] || MOODS.title;
    const k = 1 - Math.pow(0.001, dt);
    mix.snowSpeed = lerp(mix.snowSpeed, m.snowSpeed, k);
    mix.snowAlpha = lerp(mix.snowAlpha, m.snowAlpha, k);
    mix.star = lerp(mix.star, m.star, k);
    parallax.cx = lerp(parallax.cx, reduced ? 0 : parallax.tx, k);
    parallax.cy = lerp(parallax.cy, reduced ? 0 : parallax.ty, k);

    snowSpeed = mix.snowSpeed;
    const windDir = reduced ? 0 : Math.sin(time * 0.13) * 9;
    for (let i = 0; i < snow.length; i++) {
      const f = snow[i];
      f.y += f.vy * snowSpeed * dt;
      f.x += windDir * f.wind * (0.55 + 0.45 * snowSpeed) * dt;
      if (f.y > H + 10 || f.x < -40 || f.x > W + 40) snow[i] = newFlake(false);
    }

    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0 || s.x < -120 || s.x > W + 120 || s.y > H + 60) shots.splice(i, 1);
    }
  }

  function draw() {
    if (!cx) return;
    cx.clearRect(0, 0, W, H);

    const starOx = -parallax.cx * 6;
    const starOy = -parallax.cy * 4;
    const snowOx = parallax.cx * 14;
    const snowOy = parallax.cy * 9;

    // 별
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      const tw = reduced ? 1 : 0.55 + 0.45 * Math.sin(time * st.speed + st.phase);
      const a = clamp(st.base * tw * mix.star + 0.08, 0, 1);
      const c = STAR_TINT[st.tint];
      cx.fillStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')';
      const sx = Math.round(st.x + starOx);
      const sy = Math.round(st.y + starOy);
      if (st.cross) {
        cx.fillRect(sx - 3, sy + 1, 8, 1);
        cx.fillRect(sx + 1, sy - 2, 1, 8);
      }
      cx.fillRect(sx, sy, st.s, st.s);
    }

    // 별똥별 (픽셀 꼬리)
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i];
      const sp = Math.hypot(s.vx, s.vy) || 1;
      const ux = s.vx / sp, uy = s.vy / sp;
      const fade = clamp(s.life / s.maxLife, 0, 1);
      const alphaIn = clamp((s.maxLife - s.life) / 0.12, 0, 1);
      const segs = 11;
      for (let j = segs; j >= 0; j--) {
        const t = j / segs;
        const px = Math.round(s.x - ux * s.len * t + starOx);
        const py = Math.round(s.y - uy * s.len * t + starOy);
        const a = (1 - t) * fade * alphaIn;
        if (a <= 0.02) continue;
        const sz = j <= 1 ? 3 : 2;
        cx.fillStyle = j <= 1
          ? 'rgba(255,250,230,' + a.toFixed(3) + ')'
          : 'rgba(255,225,170,' + (a * 0.85).toFixed(3) + ')';
        cx.fillRect(px, py, sz, sz);
      }
    }

    // 눈
    for (let i = 0; i < snow.length; i++) {
      const f = snow[i];
      const x = Math.round(f.x + (reduced ? 0 : Math.sin(time * f.freq + f.phase) * f.amp) + snowOx);
      const y = Math.round(f.y + snowOy);
      const alpha = f.alpha * mix.snowAlpha;
      cx.fillStyle = 'rgba(230,238,255,' + alpha.toFixed(3) + ')';
      cx.fillRect(x, y, f.s, f.s);
      if (f.s >= 4 && !reduced) {
        cx.fillStyle = 'rgba(255,255,255,' + (alpha * 0.55).toFixed(3) + ')';
        cx.fillRect(x + 1, y - 2, 2, 2);
      }
    }
  }

  function frame(ts) {
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    time += dt;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  function init(opts) {
    if (started) return;
    reduced = !!(opts && opts.reduced);
    canvas = document.getElementById('sky');
    if (!canvas || !canvas.getContext) return;
    cx = canvas.getContext('2d');
    started = true;
    resizeCanvas();
    window.addEventListener('resize', function () {
      clearTimeout(resizeCanvas._t);
      resizeCanvas._t = setTimeout(resizeCanvas, 150);
    });
    scheduleShooting();
    requestAnimationFrame(frame);
  }

  window.CGParticles = {
    init: init,
    setMood: function (name) {
      if (!MOODS[name]) name = 'title';
      if (mood === name) return;
      mood = name;
      scheduleShooting();
    },
    setParallax: function (x, y) {
      const nx = Number(x), ny = Number(y);
      parallax.tx = clamp(Number.isFinite(nx) ? nx : 0, -1.5, 1.5);
      parallax.ty = clamp(Number.isFinite(ny) ? ny : 0, -1.5, 1.5);
    },
    setReduced: function (flag) {
      reduced = !!flag;
      if (W && H) { makeStars(); makeSnow(); }
      scheduleShooting();
    },
    spawnShooting: spawnShooting,
  };
})();
