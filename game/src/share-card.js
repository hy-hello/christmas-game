/* =========================================================
   share-card.js — 1080×1080 결과 카드 PNG 생성 (Canvas)
   동일 출처 assets/ 이미지 + 픽셀 폰트 스택만 사용 · 외부 요청 0건
   window.CGShareCard
   ========================================================= */
(function () {
  'use strict';

  const SIZE = 1080;
  const FONT = '"Galmuri11","Galmuri9","DungGeunMo","Apple SD Gothic Neo","Noto Sans KR",sans-serif';

  let islandPromise = null;

  function loadIsland() {
    if (islandPromise) return islandPromise;
    islandPromise = new Promise(function (resolve) {
      let settled = false;
      function done(img) {
        if (settled) return;
        settled = true;
        resolve(img);
      }
      try {
        const img = new Image();
        img.onload = function () { done(img.naturalWidth ? img : null); };
        img.onerror = function () { done(null); };
        img.src = 'assets/winter-island-blend.png';
        setTimeout(function () {
          done(img.complete && img.naturalWidth ? img : null);
        }, 2500);
      } catch (e) {
        done(null);
      }
    });
    return islandPromise;
  }

  function waitFonts() {
    return new Promise(function (resolve) {
      if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
        const t = setTimeout(resolve, 1500);
        document.fonts.ready.then(function () { clearTimeout(t); resolve(); }).catch(function () { clearTimeout(t); resolve(); });
      } else {
        resolve();
      }
    });
  }

  function seededRandom(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function roundRect(c, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.lineTo(x + w - rr, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rr);
    c.lineTo(x + w, y + h - rr);
    c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    c.lineTo(x + rr, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rr);
    c.lineTo(x, y + rr);
    c.quadraticCurveTo(x, y, x + rr, y);
    c.closePath();
  }

  function fitFont(c, text, maxWidth, startPx, weight) {
    let px = startPx;
    do {
      c.font = weight + ' ' + px + 'px ' + FONT;
      if (c.measureText(text).width <= maxWidth) break;
      px -= 2;
    } while (px > 16);
    return px;
  }

  function drawCard(c, img, r, dateStr) {
    const W = SIZE, H = SIZE;

    // 1. 밤하늘 배경
    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1c1552');
    bg.addColorStop(0.42, '#12113c');
    bg.addColorStop(0.75, '#0b0e2b');
    bg.addColorStop(1, '#060818');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    let rg = c.createRadialGradient(W / 2, 250, 40, W / 2, 250, 540);
    rg.addColorStop(0, 'rgba(120, 90, 220, .32)');
    rg.addColorStop(1, 'rgba(120, 90, 220, 0)');
    c.fillStyle = rg;
    c.fillRect(0, 0, W, H);

    rg = c.createRadialGradient(W / 2, 720, 20, W / 2, 720, 440);
    rg.addColorStop(0, 'rgba(255, 200, 120, .12)');
    rg.addColorStop(1, 'rgba(255, 200, 120, 0)');
    c.fillStyle = rg;
    c.fillRect(0, 0, W, H);

    // 2. 별·눈 파티클 (점수 시드 → 매번 같은 느낌)
    const rnd = seededRandom((Math.abs(r.score | 0) * 7919 + 12345) >>> 0);
    for (let i = 0; i < 140; i++) {
      const x = Math.floor(rnd() * W);
      const y = Math.floor(rnd() * H * 0.94);
      const big = rnd() > 0.86;
      const a = (0.22 + rnd() * 0.62).toFixed(2);
      c.fillStyle = rnd() > 0.7 ? 'rgba(255,224,150,' + a + ')' : 'rgba(255,248,232,' + a + ')';
      const s = big ? 5 : (rnd() > 0.5 ? 3 : 2);
      c.fillRect(x, y, s, s);
      if (big) {
        c.fillRect(x - 4, y + 2, 13, 2);
        c.fillRect(x + 2, y - 4, 2, 13);
      }
    }
    for (let i = 0; i < 46; i++) {
      const x = Math.floor(rnd() * W);
      const y = Math.floor(rnd() * H);
      c.fillStyle = 'rgba(230,238,255,' + (0.16 + rnd() * 0.4).toFixed(2) + ')';
      const s = rnd() > 0.8 ? 6 : 4;
      c.fillRect(x, y, s, s);
    }

    // 3. 골드 프레임
    c.strokeStyle = '#ffd76a';
    c.lineWidth = 10;
    c.strokeRect(20, 20, W - 40, H - 40);
    c.strokeStyle = 'rgba(255, 233, 184, .45)';
    c.lineWidth = 3;
    c.strokeRect(38, 38, W - 76, H - 76);

    // 4. 하늘섬 (동일 출처 이미지 · 실패해도 나머지는 그림)
    if (img) {
      try {
        const iw = 540;
        const ratio = (img.naturalHeight / img.naturalWidth) || 0.75;
        const ih = Math.round(iw * ratio);
        c.drawImage(img, (W - iw) / 2, 50, iw, ih);
      } catch (e) { /* 이미지 없이 계속 */ }
    }

    // 5. 로고 + 소개
    const logoY = img ? 520 : 300;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = 'bold 78px ' + FONT;
    c.fillStyle = '#7a1426';
    c.fillText('christmas-game', W / 2 + 5, logoY + 5);
    c.fillStyle = '#ffd76a';
    c.fillText('christmas-game', W / 2, logoY);
    c.font = 'bold 30px ' + FONT;
    c.fillStyle = '#ffe9b8';
    c.fillText('하늘섬 선물 받기 아케이드', W / 2, logoY + 48);

    // 6. 닉네임
    const name = r.nickname || '익명';
    c.font = 'bold 34px ' + FONT;
    c.fillStyle = '#fff7e6';
    c.fillText(name + '님의 기록', W / 2, logoY + 100);

    // 7. 점수
    const scoreY = logoY + 250;
    c.font = 'bold 148px ' + FONT;
    const scoreText = r.score + '점';
    c.fillStyle = '#060818';
    c.fillText(scoreText, W / 2 + 6, scoreY + 6);
    c.fillStyle = '#ffd76a';
    c.fillText(scoreText, W / 2, scoreY);

    // 8. 등급 뱃지
    const gradeText = r.grade.grade + ' · ' + r.grade.title;
    c.font = 'bold 38px ' + FONT;
    const gw = Math.max(380, Math.min(940, c.measureText(gradeText).width + 80));
    const gx = (W - gw) / 2;
    const gy = scoreY + 34;
    const gh = 70;
    roundRect(c, gx, gy, gw, gh, 10);
    c.fillStyle = '#c62c40';
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = '#ffd76a';
    c.stroke();
    c.fillStyle = '#ffffff';
    c.textBaseline = 'middle';
    c.fillText(gradeText, W / 2, gy + gh / 2 + 2);
    c.textBaseline = 'alphabetic';

    // 9. 최대 콤보 · BEST
    c.font = '30px ' + FONT;
    c.fillStyle = '#ffe9b8';
    c.fillText('최대 콤보 ' + r.maxCombo + '   ·   BEST ' + r.best + '점', W / 2, gy + gh + 62);

    // 10. 도전장 승/패 한 줄
    if (r.challenge) {
      const ch = r.challenge;
      const line = r.won
        ? ch.name + '님의 ' + ch.score + '점을 깼어요! (' + r.score + '점)'
        : '아쉬워요, ' + (ch.score - r.score) + '점 차이!';
      fitFont(c, line, 930, 28, 'bold');
      c.fillStyle = r.won ? '#ffd76a' : '#ffd1e8';
      c.fillText(line, W / 2, gy + gh + 106);
    }

    // 11. 날짜
    c.font = '24px ' + FONT;
    c.fillStyle = 'rgba(255, 247, 230, .72)';
    c.fillText(dateStr, W / 2, 1012);

    // 12. NEW BEST 배지
    if (r.isNewBest) {
      c.save();
      c.translate(116, scoreY - 108);
      c.rotate(-0.14);
      roundRect(c, -92, -28, 184, 56, 8);
      c.fillStyle = '#ffd76a';
      c.fill();
      c.lineWidth = 4;
      c.strokeStyle = '#7a1426';
      c.stroke();
      c.fillStyle = '#3a0a14';
      c.font = 'bold 28px ' + FONT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('NEW BEST', 0, 2);
      c.restore();
    }
  }

  function dataUrlToBlob(dataUrl) {
    try {
      const parts = dataUrl.split(',');
      const mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/png';
      const bin = atob(parts[1]);
      const len = bin.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
      return new Blob([bytes], { type: mime });
    } catch (e) {
      return null;
    }
  }

  function render(result) {
    return waitFonts().then(function () {
      return loadIsland();
    }).then(function (img) {
      const cv = document.createElement('canvas');
      cv.width = SIZE;
      cv.height = SIZE;
      const c = cv.getContext('2d');
      const d = new Date();
      const dateStr = d.getFullYear() + '.' +
        String(d.getMonth() + 1).padStart(2, '0') + '.' +
        String(d.getDate()).padStart(2, '0');
      drawCard(c, img, result, dateStr);

      const filename = 'christmas-game-' + result.score + '.png';
      return new Promise(function (resolve, reject) {
        function finish(blob) {
          if (!blob) {
            try {
              const dataUrl = cv.toDataURL('image/png');
              blob = dataUrlToBlob(dataUrl);
            } catch (e) { blob = null; }
          }
          if (!blob) { reject(new Error('PNG 생성 실패')); return; }
          resolve({ blob: blob, filename: filename });
        }
        if (typeof cv.toBlob === 'function') {
          try {
            cv.toBlob(function (b) { finish(b); }, 'image/png');
          } catch (e) {
            finish(null);
          }
        } else {
          finish(null);
        }
      });
    });
  }

  window.CGShareCard = { render: render, SIZE: SIZE };
})();
