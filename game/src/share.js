/* =========================================================
   share.js — 도전장 링크 생성 · 클립보드 복사 · 파일 공유/다운로드
   window.CGShare
   ========================================================= */
(function () {
  'use strict';

  function sanitizeName(name) {
    let s = String(name == null ? '' : name).replace(/[\u0000-\u001F\u007F\u200B-\u200F\u2028-\u202E\uFEFF]/g, '').trim();
    s = Array.from(s).slice(0, 8).join('').trim();
    return s || '익명';
  }

  // {BASE_URL}?n=&s=&g=&c=  (BASE_URL = location.origin + location.pathname, 쿼리·해시 없음)
  function buildChallengeUrl(payload) {
    const base = window.location.origin + window.location.pathname;
    const score = Math.max(0, Math.min(999999, Math.floor(Number(payload.score) || 0)));
    const combo = Math.max(0, Math.min(999, Math.floor(Number(payload.combo) || 0)));
    const grade = String(payload.grade || '').toUpperCase().slice(0, 1);
    const params = new URLSearchParams();
    params.set('n', sanitizeName(payload.name));
    params.set('s', String(score));
    if (/^[SABC]$/.test(grade)) params.set('g', grade);
    params.set('c', String(combo));
    let url = base + '?' + params.toString();
    if (url.length > 2000) url = url.slice(0, 2000); // 항상 2000자 이하 보장
    return url;
  }

  function buildShareText(payload) {
    const score = Math.max(0, Math.floor(Number(payload.score) || 0));
    const ch = payload.challenge;
    if (ch && payload.won) {
      return sanitizeName(ch.name) + '님의 ' + ch.score + '점을 깼어요! (' + score + '점) 도전해 보세요 🎄';
    }
    return '크리스마스 게임에서 ' + score + '점 기록했어요! 도전해 보세요 🎄';
  }

  // 클립보드 복사 → 실패 시 navigator.share → 그것도 안 되면 { ok: false } (호출부에서 직접 복사 UI)
  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(function () {
        return { ok: true, method: 'clipboard' };
      }).catch(function () {
        return tryShare(text);
      });
    }
    return tryShare(text);
  }

  function tryShare(text) {
    if (typeof navigator.share === 'function') {
      return navigator.share({ title: 'christmas-game', text: text }).then(function () {
        return { ok: true, method: 'share' };
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return { ok: false, aborted: true, method: 'none' };
        return { ok: false, method: 'none' };
      });
    }
    return Promise.resolve({ ok: false, method: 'none' });
  }

  function downloadBlob(blob, filename) {
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        try { a.remove(); URL.revokeObjectURL(url); } catch (e) { /* ignore */ }
      }, 4000);
      return true;
    } catch (e) {
      return false;
    }
  }

  // 모바일: canShare({files}) → 공유 시트 우선 / 데스크톱·미지원: 다운로드
  function shareOrDownloadFile(blob, filename, title, text) {
    let file = null;
    try {
      if (typeof File === 'function') file = new File([blob], filename, { type: 'image/png' });
    } catch (e) {
      file = null;
    }

    const canShareFiles = !!(file && typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' && (function () {
        try { return navigator.canShare({ files: [file] }); } catch (e) { return false; }
      })());

    if (canShareFiles) {
      return navigator.share({ files: [file], title: title, text: text }).then(function () {
        return { ok: true, method: 'share' };
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return { ok: false, aborted: true, method: 'share' };
        // 공유 실패 → 다운로드로 대체
        if (downloadBlob(blob, filename)) return { ok: true, method: 'download' };
        return { ok: false, method: 'none' };
      });
    }

    if (downloadBlob(blob, filename)) return Promise.resolve({ ok: true, method: 'download' });
    return Promise.resolve({ ok: false, method: 'none' });
  }

  function openImagePreview(blob) {
    try {
      const url = URL.createObjectURL(blob);
      const w = window.open(url, '_blank');
      return !!w;
    } catch (e) {
      return false;
    }
  }

  window.CGShare = {
    sanitizeName: sanitizeName,
    buildChallengeUrl: buildChallengeUrl,
    buildShareText: buildShareText,
    copyText: copyText,
    downloadBlob: downloadBlob,
    shareOrDownloadFile: shareOrDownloadFile,
    openImagePreview: openImagePreview,
  };
})();
