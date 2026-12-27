/* =========================================================
   renderer.js — 게임 필드 캔버스 렌더링 (픽셀 아트 스프라이트 · 이펙트)
   논리 좌표 360×640 · 캔버스 내부 720×1280 (2배 스케일)
   window.CGRenderer
   ========================================================= */
(function () {
  'use strict';

  const W = 360;
  const H = 640;
  const SCALE = 2; // 캔버스 내부 배율(논리 1단위 = 2px)
  const FONT = '"Galmuri11","Galmuri9","DungGeunMo","Apple SD Gothic Neo","Noto Sans KR",sans-serif';

  // 픽셀 팔레트 (한 글자 = 한 픽셀 블록)
  const PAL = {
    R: '#e04a5c', r: '#9a1f33', G: '#ffd76a', L: '#fff3c4', Y: '#ffe9b8', W: '#ffffff',
    o: '#c98a2e', B: '#8b5a2b', b: '#5c3a1c',
    C: '#bfe9ff', c: '#eef9ff', i: '#6fb6e8',
    K: '#20202e', k: '#44445e', d: '#0c0c18', e: '#8b8bb5',
    P: '#ff7a9a', N: '#ff5a3c', S: '#e8f1ff', s: '#b9c8ee', D: '#3b315e',
  };

  // 스프라이트 정의 (cell = 논리 픽셀 크기)
  const SPRITE_DEFS = {
    gift: {
      cell: 4,
      rows: [
        '.GG..GG.',
        '..GGGG..',
        'RRRGGRRR',
        'RRRGGRRR',
        '.RRGGRR.',
        '.RRGGRR.',
        '.RRGGRR.',
        '.rrGGrr.',
      ],
    },
    star: {
      cell: 4,
      rows: [
        '...GG...',
        '...GG...',
        'GGGGGGGG',
        '.GGGGGG.',
        '..GLLG..',
        '.GGGGGG.',
        '.GG..GG.',
        'GG....GG',
      ],
    },
    golden: {
      cell: 5,
      rows: [
        '...oo...',
        '..GGGG..',
        '..GLLG..',
        '.GGLLGG.',
        '.GGLLGG.',
        'GGGGGGGG',
        '.GGGGGG.',
        '...RR...',
      ],
    },
    icicle: {
      cell: 4,
      rows: [
        '..CCCC..',
        '.CCcCCC.',
        '.CCcCCC.',
        '.CCcCCC.',
        '..CcCC..',
        '..CcCC..',
        '...cc...',
        '...i....',
      ],
    },
    coal: {
      cell: 4,
      rows: [
        '..eeee..',
        '.eKKKKe.',
        'eKkkkKKe',
        'eKkKKKKd',
        'eKKKKKdd',
        'eKdKKKde',
        '.eKKdde.',
        '..eeee..',
      ],
    },
    player: {
      cell: 4,
      rows: [
        '..WGGGGGGGGGGW..',
        '.GYYYYYYYYYYYYG.',
        '.RRRRRRRRRRRRRR.',
        '.RrRRRRrRRRRrRR.',
        '.RRRRRRRRRRRRRR.',
        '.rRRrRRRrRRRrRR.',
        '..rrrrrrrrrrrr..',
        '..B..........B..',
        '..BB........BB..',
        '.BB..........BB.',
        '.BBBBBBBBBBBBBB.',
      ],
    },
  };

  let canvas = null;
  let ctx = null;
  let sprites = {};
  let floaters = [];
  let bursts = [];
  let visTime = 0;

  function makeSprite(def) {
    const rows = def.rows;
    const h = rows.length;
    const w = rows[0].length;
    const c = document.createElement('canvas');
    c.width = w * 8;
    c.height = h * 8;
    const g = c.getContext('2d');
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = PAL[ch];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x * 8, y * 8, 8, 8);
      }
    }
    return { canvas: c, w: w * def.cell, h: h * def.cell };
  }

  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    for (const k in SPRITE_DEFS) sprites[k] = makeSprite(SPRITE_DEFS[k]);
  }

  function reset() {
    floaters = [];
    bursts = [];
    visTime = 0;
  }

  function burst(x, y, color, count, reduced) {
    const n = reduced ? Math.min(3, count || 5) : (count || 6);
    for (let i = 0; i < n; i++) {
      const ang = (Math.PI * 2 * i) / n + Math.random() * 0.8;
      const sp = 40 + Math.random() * 90;
      bursts.push({
        x: x, y: y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 60,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        size: Math.random() < 0.35 ? 4 : 3,
        color: color || '#ffd76a',
      });
    }
  }

  function floatText(text, x, y, opts) {
    const o = opts || {};
    const maxLife = o.life || 0.85;
    floaters.push({
      text: String(text),
      x: x, y: y,
      vy: o.vy !== undefined ? o.vy : -44,
      life: maxLife, maxLife: maxLife,
      color: o.color || '#ffe9b8',
      size: o.size || 16,
      bold: o.bold !== false,
    });
  }

  function drawGround() {
    // 픽셀 눈밭 + 아래쪽 어두운 암반(하늘섬 가장자리 느낌)
    for (let i = 0; i < 45; i++) {
      const x = i * 8;
      const wave = Math.round(Math.sin(i * 0.7) * 2 + Math.sin(i * 0.23) * 2);
      const top = 608 + Math.max(0, wave);
      ctx.fillStyle = '#e8f1ff';
      ctx.fillRect(x, top, 8, 12);
      ctx.fillStyle = '#c3d3f4';
      ctx.fillRect(x, top + 9, 8, 7);
      ctx.fillStyle = '#3b315e';
      ctx.fillRect(x, top + 16, 8, H - (top + 16));
      if (i % 5 === 1) {
        ctx.fillStyle = '#5b4a8a';
        ctx.fillRect(x + 2, top + 3, 3, 3);
      }
      if (i % 4 === 2) {
        ctx.fillStyle = '#bfe9ff';
        ctx.fillRect(x + 2, top + 13, 4, 5);
      }
    }
  }

  function drawGoalLine(game) {
    if (!game.challenge) return;
    const gy = 176;
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 1.5;
    if (ctx.setLineDash) ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(12, gy);
    ctx.lineTo(W - 12, gy);
    ctx.stroke();
    if (ctx.setLineDash) ctx.setLineDash([]);
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 11px ' + FONT;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('목표 ' + game.challenge.score + '점', W - 14, gy - 4);
    ctx.restore();
  }

  function drawSparkle(x, y, size, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x - size), Math.round(y), size * 2 + 1, 2);
    ctx.fillRect(Math.round(x), Math.round(y - size), 2, size * 2 + 1);
    ctx.restore();
  }

  function render(game, dt, reduced) {
    if (!ctx) return;
    visTime += dt;
    const t = visTime;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);

    drawGoalLine(game);

    // 낙하물
    for (let i = 0; i < game.items.length; i++) {
      const it = game.items[i];
      const sp = sprites[it.type] || sprites.gift;
      const sway = reduced ? 0 : Math.sin(it.age * 2.6 + it.phase) * 1.4;
      const x0 = Math.round(it.x - sp.w / 2 + sway);
      const y0 = Math.round(it.y - sp.h / 2);

      if (it.type === 'golden') {
        const pulse = reduced ? 0.7 : 0.55 + 0.45 * Math.sin(t * 8 + it.phase);
        ctx.save();
        ctx.globalAlpha = 0.22 + pulse * 0.22;
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath();
        ctx.arc(Math.round(it.x), Math.round(it.y), 20 + pulse * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.drawImage(sp.canvas, x0, y0, sp.w, sp.h);

      if (it.type === 'golden' && !reduced) {
        const tw = 0.5 + 0.5 * Math.sin(t * 9 + it.phase);
        drawSparkle(x0 + sp.w - 2, y0 + 4, 3, '#fff7e0', 0.4 + tw * 0.6);
        drawSparkle(x0 + 3, y0 + sp.h - 6, 2, '#ffe9b8', 0.25 + (1 - tw) * 0.5);
      }
    }

    // 눈밭(낙하물이 이 뒤로 사라짐)
    drawGround();

    // 플레이어 바구니(썰매)
    const pl = sprites.player;
    const blink = game.invincible > 0 && Math.floor(t * 18) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.35;
    ctx.fillStyle = 'rgba(6, 8, 24, 0.4)';
    ctx.beginPath();
    ctx.ellipse(Math.round(game.playerX), 613, 34, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(pl.canvas, Math.round(game.playerX - pl.w / 2), Math.round(590 - pl.h / 2), pl.w, pl.h);
    ctx.restore();

    // 콤보 버스트 파티클
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= dt;
      if (b.life <= 0) { bursts.splice(i, 1); continue; }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 420 * dt;
      ctx.globalAlpha = Math.max(0, Math.min(1, b.life / b.maxLife));
      ctx.fillStyle = b.color;
      ctx.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
    }
    ctx.globalAlpha = 1;

    // 플로팅 텍스트 (+10, -3초, 하트 -1 …)
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.life -= dt;
      if (f.life <= 0) { floaters.splice(i, 1); continue; }
      f.y += f.vy * dt;
      f.vy *= Math.pow(0.15, dt);
      const a = Math.max(0, Math.min(1, f.life / (f.maxLife * 0.45)));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = (f.bold ? 'bold ' : '') + f.size + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#060818';
      ctx.strokeText(f.text, Math.round(f.x), Math.round(f.y));
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
      ctx.restore();
    }

    // 준비 시간 표시
    if (game.state === 'ready') {
      ctx.save();
      ctx.font = 'bold 26px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#060818';
      ctx.strokeText('준비!', W / 2, 310);
      ctx.fillStyle = '#ffd76a';
      ctx.fillText('준비!', W / 2, 310);
      ctx.restore();
    }
  }

  window.CGRenderer = {
    init: init,
    reset: reset,
    render: render,
    burst: burst,
    floatText: floatText,
  };
})();
