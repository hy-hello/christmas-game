/* =========================================================
   particles.js — 별 · 눈송이 · 별똥별(캔버스) · 반짝이(DOM)
   window.CardParticles
   ========================================================= */
(() => {
  'use strict';

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* 눈 내리는 속도 배율 */
  const SNOW_SPEEDS = { slow: 0.5, normal: 1, fast: 1.9 };

  /* 배경 색감 테마별 눈송이 색감 */
  const THEME_PALETTE = {
    classic: { snow: [230, 238, 255], transition: [255, 236, 224], main: [238, 242, 255] },
    pink:    { snow: [255, 234, 246], transition: [255, 230, 222], main: [255, 238, 248] },
    forest:  { snow: [226, 250, 240], transition: [240, 248, 224], main: [234, 250, 242] },
  };

  const STAR_TINT = [
    [255, 248, 232],
    [255, 224, 150],
    [200, 190, 255],
  ];

  const SPARK_COLORS = ['#ffe9a8', '#ffe1b0', '#ffd1e8', '#fff7e0', '#ffb3c7', '#cdb8ff'];

  let canvas = null;
  let cx = null;
  let sparklesEl = null;

  let W = 0, H = 0, DPR = 1;
  let stars = [], snow = [], shots = [];
  let lastTs = 0, time = 0;

  let snowSpeed = 1;
  let theme = 'classic';
  let started = false;

  let openingShotTimer = null;
  let mainShotTimer = null;

  // 장면별 색/밝기 목표값 (부드럽게 보간)
  const mix = { snow: [230, 238, 255], star: 1 };

  // 3D 패럴랙스: pointer 가 가리키는 방향 (-1.5 ~ 1.5). 먼 별은 반대로, 가까운 눈은 크게 움직인다.
  const parallax = { tx: 0, ty: 0, cx: 0, cy: 0 };

  function sceneTargets() {
    const p = THEME_PALETTE[theme] || THEME_PALETTE.classic;
    return {
      opening:    { snow: p.snow, star: 1.00 },
      transition: { snow: p.transition, star: 0.55 },
      main:       { snow: p.main, star: 1.00 },
    };
  }

  /* ---------- 캔버스 크기 / 별 / 눈 ---------- */
  function resizeCanvas() {
    if (!canvas || !cx) return;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    makeStars();
    makeSnow();
  }

  function makeStars() {
    const count = clamp(Math.round((W * H) / 13000), 34, 110);
    stars = [];
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      stars.push({
        x: Math.round(rand(0, W)),
        y: Math.round(rand(0, H * 0.94)),
        s: r > 0.84 ? 3 : r > 0.48 ? 2 : 1,
        cross: r > 0.9,
        phase: rand(0, Math.PI * 2),
        speed: rand(0.7, 2.2),
        base: rand(0.35, 0.95),
        tint: r > 0.7 ? 0 : r > 0.35 ? 1 : 2,
      });
    }
  }

  function makeSnow() {
    const count = clamp(Math.round((W * H) / 15000), 26, 90);
    snow = [];
    for (let i = 0; i < count; i++) snow.push(newFlake(true));
  }

  function newFlake(initial) {
    const sizes = [2, 2, 3, 3, 4, 5];
    const s = pick(sizes);
    return {
      x: rand(-12, W + 12),
      y: initial ? rand(-H, H) : rand(-24, -4),
      s,
      vy: rand(16, 40) * (s <= 2 ? 1 : s === 3 ? 0.82 : 0.62),
      amp: rand(6, 22),
      freq: rand(0.4, 1.1),
      phase: rand(0, Math.PI * 2),
      alpha: rand(0.35, 0.9),
      wind: rand(0.6, 1.4),
    };
  }

  /* ---------- 별똥별 ---------- */
  function spawnShooting(opts = {}) {
    if (!W || !H) return;
    const dir = opts.dir || (Math.random() < 0.5 ? -1 : 1);
    const angle = rand(0.42, 0.66); // 라디안, 아래쪽으로 기우는 각도
    const speed = rand(520, 760);
    const vx = dir * Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    const startX = dir < 0 ? rand(W * 0.42, W * 0.96) : rand(W * 0.04, W * 0.58);
    const startY = rand(0, H * 0.3);
    const total = rand(0.7, 1.05);
    shots.push({
      x: startX, y: startY, vx, vy,
      len: rand(48, 88),
      life: total, maxLife: total,
    });
  }

  /* ---------- 갱신 / 그리기 ---------- */
  function updateCanvas(dt) {
    const targets = sceneTargets();
    const target = targets[document.body.dataset.scene] || targets.opening;
    const k = 1 - Math.pow(0.001, dt); // 프레임 독립 보간
    mix.snow[0] = lerp(mix.snow[0], target.snow[0], k);
    mix.snow[1] = lerp(mix.snow[1], target.snow[1], k);
    mix.snow[2] = lerp(mix.snow[2], target.snow[2], k);
    mix.star = lerp(mix.star, target.star, k);

    // 패럴랙스도 같은 호흡으로 부드럽게 따라감
    parallax.cx = lerp(parallax.cx, parallax.tx, k);
    parallax.cy = lerp(parallax.cy, parallax.ty, k);

    // 눈
    const windDir = Math.sin(time * 0.13) * 9;
    for (let i = 0; i < snow.length; i++) {
      const f = snow[i];
      f.y += f.vy * snowSpeed * dt;
      f.x += windDir * f.wind * (0.55 + 0.45 * snowSpeed) * dt;
      if (f.y > H + 10 || f.x < -40 || f.x > W + 40) {
        snow[i] = newFlake(false);
      }
    }

    // 별똥별
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0 || s.x < -120 || s.x > W + 120 || s.y > H + 60) shots.splice(i, 1);
    }
  }

  function drawCanvas() {
    if (!cx) return;
    cx.clearRect(0, 0, W, H);

    // 패럴랙스 오프셋: 별(먼 층)은 작게, 눈(가까운 층)은 크게
    const starOx = -parallax.cx * 6;
    const starOy = -parallax.cy * 4;
    const snowOx = parallax.cx * 14;
    const snowOy = parallax.cy * 9;

    // 별
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      const tw = 0.55 + 0.45 * Math.sin(time * st.speed + st.phase);
      const a = clamp(st.base * tw * mix.star + 0.08, 0, 1);
      const c = STAR_TINT[st.tint];
      cx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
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
          ? `rgba(255,250,230,${a.toFixed(3)})`
          : `rgba(255,225,170,${(a * 0.85).toFixed(3)})`;
        cx.fillRect(px, py, sz, sz);
      }
    }

    // 눈
    const [r, g, b] = mix.snow;
    for (let i = 0; i < snow.length; i++) {
      const f = snow[i];
      const x = Math.round(f.x + Math.sin(time * f.freq + f.phase) * f.amp + snowOx);
      const y = Math.round(f.y + snowOy);
      cx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${f.alpha.toFixed(3)})`;
      cx.fillRect(x, y, f.s, f.s);
      if (f.s >= 4) {
        // 큰 눈송이는 살짝 반짝이는 픽셀 십자
        cx.fillStyle = `rgba(255,255,255,${(f.alpha * 0.55).toFixed(3)})`;
        cx.fillRect(x + 1, y - 2, 2, 2);
      }
    }
  }

  function frame(ts) {
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    time += dt;
    updateCanvas(dt);
    drawCanvas();
    requestAnimationFrame(frame);
  }

  /* ---------- 별똥별 예약 ---------- */
  function scheduleOpeningShooting() {
    clearTimeout(openingShotTimer);
    openingShotTimer = setTimeout(() => {
      if (document.body.dataset.scene === 'opening') spawnShooting({});
      scheduleOpeningShooting();
    }, rand(6500, 12500));
  }

  function scheduleMainShooting() {
    clearTimeout(mainShotTimer);
    if (document.body.dataset.scene !== 'main') return;
    mainShotTimer = setTimeout(() => {
      if (document.body.dataset.scene === 'main') spawnShooting({});
      scheduleMainShooting();
    }, rand(2800, 6500));
  }

  function onScene(scene) {
    clearTimeout(openingShotTimer);
    clearTimeout(mainShotTimer);
    if (scene === 'opening') scheduleOpeningShooting();
    else if (scene === 'main') scheduleMainShooting();
  }

  /* ---------- 전환 장면 반짝이 ---------- */
  function burstSparkles() {
    if (!sparklesEl) return;
    sparklesEl.innerHTML = '';
    const vw = W || window.innerWidth;
    const vh = H || window.innerHeight;
    const count = vw < 480 ? 26 : 44;
    const reach = Math.min(vw, vh) * 0.52;
    for (let i = 0; i < count; i++) {
      const el = document.createElement('i');
      el.className = 'sparkle' + (Math.random() < 0.45 ? ' is-star' : '');
      const ang = rand(-Math.PI * 0.95, -Math.PI * 0.05); // 위쪽으로 퍼지도록
      const dist = rand(0.18, 1) * reach;
      const s = rand(4, 11);
      el.style.setProperty('--tx', Math.round(Math.cos(ang) * dist) + 'px');
      el.style.setProperty('--ty', Math.round(Math.sin(ang) * dist - reach * 0.3) + 'px');
      el.style.setProperty('--s', s.toFixed(1) + 'px');
      el.style.setProperty('--c', pick(SPARK_COLORS));
      el.style.setProperty('--d', rand(1.3, 2.5).toFixed(2) + 's');
      el.style.setProperty('--delay', rand(0, 1.35).toFixed(2) + 's');
      sparklesEl.appendChild(el);
    }
  }

  function clearSparkles() {
    if (sparklesEl) sparklesEl.innerHTML = '';
  }

  /* ---------- 설정 ---------- */
  function setSnowSpeed(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      snowSpeed = Math.max(0.1, value);
      return;
    }
    snowSpeed = (SNOW_SPEEDS[value] != null) ? SNOW_SPEEDS[value] : 1;
  }

  function setTheme(name) {
    theme = THEME_PALETTE[name] ? name : 'classic';
  }

  /* 3D 패럴랙스 목표값 (-1.5 ~ 1.5) */
  function setParallax(x, y) {
    const nx = Number(x);
    const ny = Number(y);
    parallax.tx = clamp(Number.isFinite(nx) ? nx : 0, -1.5, 1.5);
    parallax.ty = clamp(Number.isFinite(ny) ? ny : 0, -1.5, 1.5);
  }

  /* ---------- 시작 ---------- */
  function init() {
    if (started) return;
    canvas = document.getElementById('sky');
    if (!canvas || !canvas.getContext) return;
    cx = canvas.getContext('2d');
    sparklesEl = document.getElementById('sparkles');
    started = true;

    resizeCanvas();
    window.addEventListener('resize', () => {
      clearTimeout(resizeCanvas._t);
      resizeCanvas._t = setTimeout(resizeCanvas, 150);
    });
    requestAnimationFrame(frame);
  }

  window.CardParticles = {
    init,
    setSnowSpeed,
    setTheme,
    setParallax,
    onScene,
    spawnShooting,
    burstSparkles,
    clearSparkles,
  };
})();
