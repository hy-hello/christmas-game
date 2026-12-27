/* =========================================================
   storage.js — localStorage(cg: 4키) 안전 래퍼 + 도전장 URL 파라미터 파싱
   - 허용 키: cg:bestScore · cg:nickname · cg:muted · cg:plays (이 4개만 사용)
   - 저장소를 쓸 수 없으면 메모리 변수로만 동작(조용히 계속)
   ========================================================= */
(function () {
  'use strict';

  const KEYS = {
    bestScore: 'cg:bestScore',
    nickname: 'cg:nickname',
    muted: 'cg:muted',
    plays: 'cg:plays',
  };

  const memory = {};
  let storageOk = false;
  try {
    const probe = '__cg_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    storageOk = true;
  } catch (e) {
    storageOk = false;
  }

  function rawGet(key) {
    try {
      if (storageOk) return window.localStorage.getItem(key);
    } catch (e) { /* 저장소 차단 → 메모리 사용 */ }
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
  }

  function rawSet(key, value) {
    memory[key] = String(value);
    try {
      if (storageOk) window.localStorage.setItem(key, String(value));
    } catch (e) { /* 메모리만 갱신 */ }
  }

  function rawRemove(key) {
    delete memory[key];
    try {
      if (storageOk) window.localStorage.removeItem(key);
    } catch (e) { /* 무시 */ }
  }

  // 정수 문자열만 허용(범위 검증). "12abc", "-5", "1.5" 등은 모두 무효
  function parseIntInRange(str, min, max) {
    if (typeof str !== 'string' || !/^\d+$/.test(str)) return null;
    const n = Number(str);
    if (!Number.isInteger(n) || n < min || n > max) return null;
    return n;
  }

  const CONTROL_CHARS = /[\u0000-\u001F\u007F\u200B-\u200F\u2028-\u202E\uFEFF]/g;

  // 입력 중 초안: 제어문자만 제거하고 최대 8글자(코드 포인트 기준)로 자름
  function cleanDraft(input) {
    if (typeof input !== 'string') return '';
    const s = input.replace(CONTROL_CHARS, '');
    return Array.from(s).slice(0, 8).join('');
  }

  // 저장·표시용: 제어문자 제거 + 앞뒤 공백 제거 + 최대 8글자
  function sanitizeNickname(input) {
    return cleanDraft(input).trim();
  }

  const CGStorage = {
    KEYS: KEYS,
    cleanDraft: cleanDraft,
    sanitizeNickname: sanitizeNickname,

    getBestScore: function () {
      const n = parseIntInRange(rawGet(KEYS.bestScore), 0, 999999);
      return n === null ? 0 : n;
    },
    setBestScore: function (score) {
      const n = Number(score);
      if (!Number.isFinite(n)) return;
      const clamped = Math.max(0, Math.min(999999, Math.floor(n)));
      rawSet(KEYS.bestScore, String(clamped));
    },

    getNickname: function () {
      return sanitizeNickname(rawGet(KEYS.nickname) || '');
    },
    setNickname: function (name) {
      rawSet(KEYS.nickname, sanitizeNickname(name));
    },

    isMuted: function () {
      const v = rawGet(KEYS.muted);
      return v === '0' ? false : true; // 기본값 "1" (음소거)
    },
    setMuted: function (muted) {
      rawSet(KEYS.muted, muted ? '1' : '0');
    },

    getPlays: function () {
      const n = parseIntInRange(rawGet(KEYS.plays), 0, 999999);
      return n === null ? 0 : n;
    },
    setPlays: function (count) {
      const n = Number(count);
      if (!Number.isFinite(n)) return;
      const clamped = Math.max(0, Math.min(999999, Math.floor(n)));
      rawSet(KEYS.plays, String(clamped));
    },

    clearAll: function () {
      rawRemove(KEYS.bestScore);
      rawRemove(KEYS.nickname);
      rawRemove(KEYS.muted);
      rawRemove(KEYS.plays);
    },

    isPersistent: function () {
      return storageOk;
    },
  };

  /* ---------- 도전장 URL 파라미터 (?n=&s=&g=&c=) ---------- */
  // 값이 없거나 잘못되면 "그 값만" 무시한다. s가 무효면 도전장 모드 자체가 해제된다.
  function parseChallenge(search) {
    let params;
    try {
      params = new URLSearchParams(search || '');
    } catch (e) {
      return null;
    }

    const sRaw = params.get('s');
    if (sRaw === null) return null;
    const sTrim = sRaw.trim();
    if (!/^\d+$/.test(sTrim)) return null;
    const target = Number(sTrim);
    if (!Number.isInteger(target) || target < 0 || target > 999999) return null;

    const name = sanitizeNickname(params.get('n') || '') || '익명';

    const gRaw = (params.get('g') || '').trim().toUpperCase();
    const grade = /^[SABC]$/.test(gRaw) ? gRaw : null;

    const cRaw = (params.get('c') || '').trim();
    let combo = null;
    if (/^\d+$/.test(cRaw)) {
      const c = Number(cRaw);
      if (Number.isInteger(c) && c >= 0 && c <= 999) combo = c;
    }

    return { name: name, score: target, grade: grade, combo: combo };
  }

  window.CGStorage = CGStorage;
  window.CGParseChallenge = parseChallenge;
})();
