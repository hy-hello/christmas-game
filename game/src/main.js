/* =========================================================
   main.js — 화면 전환(타이틀 ↔ 플레이 ↔ 일시정지 ↔ 결과) · 입력 · 게임 루프
   ========================================================= */
(function () {
  'use strict';

  const Const = window.CGGameConst;
  const Game = window.CGGame;
  const Storage = window.CGStorage;
  const Audio = window.CGAudio;
  const Renderer = window.CGRenderer;
  const Particles = window.CGParticles;
  const Share = window.CGShare;
  const ShareCard = window.CGShareCard;
  const parseChallenge = window.CGParseChallenge;

  const $ = function (id) { return document.getElementById(id); };

  // 고정 타임스텝 (초)
  const STEP = 1 / 120;

  const els = {};
  let screen = 'title';
  let challenge = null;
  let game = null;
  let resultData = null;
  let muted = true;
  let reducedMotion = false;
  let bestAtStart = 0;
  let lastTs = 0;
  let acc = 0;
  let toastTimer = 0;
  let lastAria = 0;
  let activePointer = null;
  let resizeRaf = 0;
  const keyState = { left: false, right: false };
  let hudCache = {};

  function cacheEls() {
    els.app = $('app');
    els.title = $('screen-title');
    els.play = $('screen-play');
    els.result = $('screen-result');
    els.pause = $('pause-overlay');
    els.confirm = $('confirm-overlay');
    els.copyOverlay = $('copy-overlay');
    els.toast = $('toast');

    els.challengeBanner = $('challenge-banner');
    els.challengeText = $('challenge-text');
    els.challengeMeta = $('challenge-meta');
    els.islandTilt = $('island-tilt');
    els.titleNickname = $('title-nickname');
    els.bestLabel = $('best-label');
    els.startBtn = $('start-btn');
    els.clearRecordsBtn = $('clear-records-btn');

    els.field = $('field');
    els.fieldCanvas = $('field-canvas');
    els.hudScore = $('hud-score');
    els.hudCombo = $('hud-combo');
    els.hudGoal = $('hud-goal');
    els.hudGoalLabel = $('hud-goal-label');
    els.hudGoalFill = $('hud-goal-fill');
    els.hudTime = $('hud-time');
    els.timeBar = $('time-bar');
    els.timeFill = $('time-fill');
    els.hudHearts = $('hud-hearts');
    els.pauseBtn = $('pause-btn');
    els.feverBadge = $('fever-badge');

    els.resumeBtn = $('resume-btn');
    els.restartBtn = $('restart-btn');
    els.quitBtn = $('quit-btn');

    els.resultSparkles = $('result-sparkles');
    els.resultHeadline = $('result-headline');
    els.newBestBadge = $('new-best-badge');
    els.resultScore = $('result-score');
    els.resultGrade = $('result-grade');
    els.resultCombo = $('result-combo');
    els.resultBest = $('result-best');
    els.resultChallenge = $('result-challenge');
    els.againBtn = $('again-btn');
    els.copyLinkBtn = $('copy-link-btn');
    els.savePngBtn = $('save-png-btn');
    els.toTitleBtn = $('to-title-btn');
    els.resultLinkHint = $('result-link-hint');
    els.resultNickname = $('result-nickname');
    els.resultLive = $('result-live');

    els.confirmClearBtn = $('confirm-clear-btn');
    els.confirmCancelBtn = $('confirm-cancel-btn');
    els.copyInput = $('copy-fallback-input');
    els.copyCloseBtn = $('copy-close-btn');
  }

  /* ---------- 공통 UI ---------- */
  function showToast(msg, duration) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('is-show');
    }, duration || 2600);
  }

  function hideToast() {
    clearTimeout(toastTimer);
    if (els.toast) els.toast.classList.remove('is-show');
  }

  function flashClass(el, name, ms) {
    if (!el) return;
    el.classList.remove(name);
    void el.offsetWidth; // 애니메이션 재시작
    el.classList.add(name);
    const key = '_cgT_' + name;
    clearTimeout(el[key]);
    el[key] = setTimeout(function () { el.classList.remove(name); }, ms);
  }

  function popEl(el) {
    if (!el) return;
    el.classList.remove('is-pop');
    void el.offsetWidth;
    el.classList.add('is-pop');
  }

  function updateSoundUI() {
    const on = !muted;
    const buttons = document.querySelectorAll('.js-sound-toggle');
    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      const label = on ? '소리 끄기' : '소리 켜기';
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', label);
      const ico = btn.querySelector('.sound-ico');
      if (ico) ico.textContent = on ? '🔊' : '🔇';
      const txt = btn.querySelector('.js-sound-label');
      if (txt) txt.textContent = label;
    }
  }

  function toggleSound() {
    muted = !muted;
    Storage.setMuted(muted);
    Audio.setMuted(muted);
    if (!muted) {
      Audio.ensureRunning();
      Audio.setScene(screen === 'pause' ? 'paused' : screen === 'play' ? 'play' : screen === 'result' ? 'result' : 'title');
      Audio.sfx('click');
    }
    updateSoundUI();
  }

  function currentAudioScene() {
    if (screen === 'play') return 'play';
    if (screen === 'result') return 'result';
    return 'title';
  }

  /* ---------- 화면 전환 ---------- */
  function setScreen(name) {
    screen = name;
    els.app.dataset.screen = name;
    els.title.hidden = name !== 'title';
    els.play.hidden = !(name === 'play' || name === 'pause');
    els.result.hidden = name !== 'result';
    els.pause.hidden = name !== 'pause';
    const mood = (name === 'play' || name === 'pause') ? 'play' : (name === 'result' ? 'result' : 'title');
    Particles.setMood(mood);
  }

  function refreshTitle() {
    const best = Storage.getBestScore();
    const plays = Storage.getPlays();
    let text;
    if (plays === 0) text = '첫 선물을 받아 보세요!';
    else if (best === 0) text = 'BEST --';
    else text = 'BEST ' + best + '점';
    els.bestLabel.textContent = text;
    els.bestLabel.classList.toggle('is-empty', plays === 0 || best === 0);
    els.titleNickname.value = Storage.getNickname();
  }

  function fillChallengeBanner() {
    if (!challenge) {
      els.challengeBanner.hidden = true;
      els.title.classList.remove('has-banner');
      return;
    }
    els.challengeText.textContent = challenge.name + '님의 ' + challenge.score + '점! 깰 수 있을까요?';
    const parts = [];
    if (challenge.combo !== null) parts.push('최대 콤보 ' + challenge.combo);
    if (challenge.grade) parts.push('등급 ' + challenge.grade);
    if (parts.length) {
      els.challengeMeta.textContent = parts.join(' · ');
      els.challengeMeta.hidden = false;
    } else {
      els.challengeMeta.hidden = true;
      els.challengeMeta.textContent = '';
    }
    els.challengeBanner.hidden = false;
    els.title.classList.add('has-banner');
  }

  function limitNickInput(input) {
    const draft = Storage.cleanDraft(input.value);
    if (draft !== input.value) input.value = draft;
  }

  function saveTitleNickname() {
    const clean = Storage.sanitizeNickname(els.titleNickname.value);
    if (els.titleNickname.value !== clean) els.titleNickname.value = clean;
    Storage.setNickname(clean);
  }

  /* ---------- 게임 시작 ---------- */
  function resetHudCache() {
    hudCache = { score: -1, combo: -1, hearts: -1, timeTenth: -1, feverTenth: -1, goal: -1, timeInt: -1 };
  }

  function clearFieldClasses() {
    els.field.classList.remove('is-fever', 'is-hit', 'is-goal-flash');
    els.timeBar.classList.remove('is-low', 'is-shaking');
  }

  function startGame() {
    saveTitleNickname();
    resultData = null;
    bestAtStart = Storage.getBestScore();
    game = new Game({ challenge: challenge });
    Renderer.reset();
    resetHudCache();
    hideToast();
    acc = 0;
    activePointer = null;
    keyState.left = false;
    keyState.right = false;
    clearFieldClasses();
    Audio.setFever(false);
    Audio.setPaused(false);
    Audio.setScene('play');

    if (challenge) {
      els.hudGoal.hidden = false;
      els.hudGoalLabel.textContent = '목표 ' + challenge.score + '점';
      els.hudGoal.classList.remove('is-done');
      els.hudGoalFill.style.width = '0%';
    } else {
      els.hudGoal.hidden = true;
    }

    setScreen('play');
    updateHud(true);

    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  }

  function goTitle() {
    game = null;
    resultData = null;
    hideToast();
    Audio.setFever(false);
    Audio.setPaused(false);
    Audio.setScene('title');
    refreshTitle();
    setScreen('title');
    els.title.scrollTop = 0;
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  }

  /* ---------- 일시정지 ---------- */
  function pauseGame() {
    if (screen !== 'play' || !game || game.state === 'ended') return;
    keyState.left = false;
    keyState.right = false;
    game.setKeyDir(0);
    activePointer = null;
    setScreen('pause');
    Audio.setPaused(true);
    els.resumeBtn.focus({ preventScroll: true });
  }

  function resumeGame() {
    if (screen !== 'pause') return;
    setScreen('play');
    Audio.setPaused(false);
    acc = 0;
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  }

  /* ---------- HUD ---------- */
  function updateHud(force) {
    if (!game) return;
    const g = game;

    if (force || g.score !== hudCache.score) {
      const prev = hudCache.score;
      hudCache.score = g.score;
      els.hudScore.textContent = String(g.score).padStart(3, '0') + '점';
      if (!force && prev >= 0 && !reducedMotion) popEl(els.hudScore);
    }

    if (force || g.combo !== hudCache.combo) {
      hudCache.combo = g.combo;
      if (g.combo >= 2) {
        els.hudCombo.hidden = false;
        els.hudCombo.textContent = g.combo + ' COMBO';
        els.hudCombo.classList.toggle('is-warm', g.combo >= 5 && g.combo < 10);
        els.hudCombo.classList.toggle('is-hot', g.combo >= 10);
      } else {
        els.hudCombo.hidden = true;
        els.hudCombo.classList.remove('is-warm', 'is-hot');
      }
    }

    const hearts = g.hearts;
    if (force || hearts !== hudCache.hearts) {
      hudCache.hearts = hearts;
      const spans = els.hudHearts.querySelectorAll('.heart');
      for (let i = 0; i < spans.length; i++) {
        const full = i < hearts;
        spans[i].classList.toggle('is-full', full);
        spans[i].textContent = full ? '♥' : '♡';
      }
      els.hudHearts.setAttribute('aria-label', '하트 ' + hearts + '개 남음');
    }

    const timeTenth = Math.ceil(Math.max(0, g.remaining) * 10);
    if (force || timeTenth !== hudCache.timeTenth) {
      hudCache.timeTenth = timeTenth;
      els.hudTime.textContent = Math.max(0, g.remaining).toFixed(1) + '초';
      const pct = Math.max(0, Math.min(100, (g.remaining / Const.DURATION) * 100));
      els.timeFill.style.width = pct.toFixed(1) + '%';
      els.timeBar.classList.toggle('is-low', g.remaining <= 5 && g.state === 'playing');
      const intNow = Math.ceil(Math.max(0, g.remaining));
      if (intNow !== hudCache.timeInt) {
        hudCache.timeInt = intNow;
        els.timeBar.setAttribute('aria-valuenow', String(intNow));
        els.timeBar.setAttribute('aria-valuetext', '남은 시간 ' + Math.max(0, g.remaining).toFixed(1) + '초');
      }
    }

    const feverOn = g.fever > 0;
    const feverTenth = Math.ceil(g.fever * 10);
    if (force || feverTenth !== hudCache.feverTenth) {
      hudCache.feverTenth = feverTenth;
      els.feverBadge.hidden = !feverOn;
      if (feverOn) els.feverBadge.textContent = 'FEVER ×2 · ' + Math.ceil(g.fever) + '초';
      els.field.classList.toggle('is-fever', feverOn);
      Audio.setFever(feverOn);
    }

    if (challenge) {
      const goalPct = Math.min(100, Math.round((g.score / Math.max(1, challenge.score)) * 100));
      if (force || goalPct !== hudCache.goal) {
        hudCache.goal = goalPct;
        els.hudGoalFill.style.width = goalPct + '%';
        els.hudGoal.classList.toggle('is-done', g.score >= challenge.score);
      }
    }

    const now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (force || now - lastAria > 700) {
      lastAria = now;
      els.fieldCanvas.setAttribute('aria-label',
        '게임 필드 — 점수 ' + g.score + '점, 남은 시간 ' + Math.max(0, g.remaining).toFixed(1) +
        '초, 하트 ' + g.hearts + '개, 콤보 ' + g.combo);
    }
  }

  /* ---------- 게임 이벤트 ---------- */
  function handleEvents() {
    if (!game) return;
    const events = game.drainEvents();
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      switch (ev.type) {
        case 'start':
          Audio.sfx('start');
          break;
        case 'catch':
          onCatch(ev);
          break;
        case 'comboMilestone':
          showToast(ev.combo + ' COMBO!');
          Audio.sfx('combo');
          break;
        case 'fever':
          Audio.sfx('golden');
          break;
        case 'goal':
          showToast('목표 달성! 🎉', 1800);
          flashClass(els.field, 'is-goal-flash', 620);
          Audio.sfx('goal');
          break;
        case 'hit':
          onHit(ev);
          break;
        case 'end':
          endGame();
          break;
        default:
          break;
      }
    }
  }

  function clampX(x) {
    return Math.max(30, Math.min(Const.W - 30, x));
  }

  function onCatch(ev) {
    const colors = { gift: '#e04a5c', star: '#ffd76a', golden: '#fff3c4' };
    if (ev.kind === 'gift') Audio.sfx('gift');
    else if (ev.kind === 'star') Audio.sfx('star');
    Renderer.burst(ev.x, ev.y, colors[ev.kind] || '#ffd76a', ev.kind === 'golden' ? 14 : 7, reducedMotion);
    Renderer.floatText('+' + ev.points, clampX(ev.x), ev.y - 16, {
      color: ev.kind === 'golden' ? '#fff3c4' : ev.kind === 'star' ? '#ffd76a' : '#ffe9b8',
      size: ev.kind === 'golden' ? 21 : 16,
      bold: true,
    });
  }

  function onHit(ev) {
    if (ev.kind === 'icicle') {
      Audio.sfx('hit_icicle');
      flashClass(els.field, 'is-hit', 420);
      Renderer.burst(game.playerX, 578, '#bfe9ff', 10, reducedMotion);
      Renderer.floatText('하트 -1', game.playerX, 548, { color: '#ff8a9a', size: 16, bold: true });
    } else {
      Audio.sfx('hit_coal');
      flashClass(els.timeBar, 'is-shaking', 330);
      Renderer.floatText('-3초', clampX(ev.x), ev.y - 14, { color: '#ffd1e8', size: 17, bold: true });
    }
  }

  /* ---------- 게임 종료 → 결과 ---------- */
  function endGame() {
    const g = game;
    const score = g.score;
    const grade = Const.gradeFor(score);
    const isNewBest = score > bestAtStart;
    const best = Math.max(bestAtStart, score);
    if (isNewBest) Storage.setBestScore(score);
    Storage.setPlays(Storage.getPlays() + 1);

    const ch = g.challenge;
    const won = ch ? score >= ch.score : false;

    resultData = {
      score: score, maxCombo: g.maxCombo, grade: grade, best: best,
      isNewBest: isNewBest, challenge: ch, won: won, endReason: g.endReason,
    };

    let headline;
    if (ch && won) headline = '🎉 도전 성공!';
    else if (isNewBest) headline = '🎉 신기록!';
    else if (ch && !won) headline = '아쉬워요!';
    else headline = '게임 종료!';

    els.resultHeadline.textContent = headline;
    els.newBestBadge.hidden = !isNewBest;
    els.resultScore.textContent = String(score);
    els.resultGrade.textContent = grade.grade + ' · ' + grade.title;
    els.resultCombo.textContent = '최대 콤보 ' + g.maxCombo;
    els.resultBest.textContent = 'BEST ' + best + '점';

    if (ch) {
      els.resultChallenge.hidden = false;
      els.resultChallenge.textContent = won
        ? '🎉 ' + ch.name + '님의 ' + ch.score + '점을 깼어요! (' + score + '점)'
        : '아쉬워요, ' + (ch.score - score) + '점 차이! 다시 도전해 볼까요?';
    } else {
      els.resultChallenge.hidden = true;
      els.resultChallenge.textContent = '';
    }

    els.resultNickname.value = Storage.getNickname();
    els.resultLinkHint.hidden = true;
    els.resultLinkHint.textContent = '';
    els.copyLinkBtn.disabled = false;
    els.savePngBtn.disabled = false;

    buildResultSparkles(grade.grade);

    els.resultLive.textContent = '결과: ' + score + '점, ' + grade.grade + '등급 ' + grade.title +
      ', 최대 콤보 ' + g.maxCombo + (isNewBest ? ', 신기록' : '') +
      (ch ? (won ? ', 도전 성공' : ', 도전 실패') : '');

    setScreen('result');
    els.result.scrollTop = 0;
    Audio.setFever(false);
    Audio.setScene('result');
    Audio.sfx(isNewBest ? 'record' : 'result');

    try { els.againBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }

  function buildResultSparkles(grade) {
    const box = els.resultSparkles;
    if (!box) return;
    while (box.firstChild) box.removeChild(box.firstChild);
    if (reducedMotion) return;
    const count = grade === 'S' ? 18 : grade === 'A' ? 12 : grade === 'B' ? 8 : 4;
    const colors = ['#ffd76a', '#ffe9b8', '#ffd1e8', '#fff7e0'];
    for (let i = 0; i < count; i++) {
      const sp = document.createElement('i');
      sp.className = 'rspark';
      sp.style.left = (Math.random() * 100).toFixed(1) + '%';
      sp.style.top = (Math.random() * 62).toFixed(1) + '%';
      sp.style.background = colors[i % colors.length];
      sp.style.animationDelay = (Math.random() * 1.2).toFixed(2) + 's';
      sp.style.setProperty('--d', (1.4 + Math.random() * 1.4).toFixed(2) + 's');
      box.appendChild(sp);
    }
  }

  /* ---------- 결과 화면 동작 ---------- */
  function currentResultPayload() {
    const r = resultData;
    const name = Storage.sanitizeNickname(els.resultNickname.value);
    return {
      score: r.score, maxCombo: r.maxCombo, grade: r.grade, best: r.best,
      isNewBest: r.isNewBest, challenge: r.challenge, won: r.won,
      nickname: name || '익명',
    };
  }

  function buildResultUrl() {
    const p = currentResultPayload();
    return Share.buildChallengeUrl({ name: p.nickname, score: p.score, grade: p.grade.grade, combo: p.maxCombo });
  }

  function onCopyLink() {
    if (!resultData || els.copyLinkBtn.disabled) return;
    const url = buildResultUrl();
    els.copyLinkBtn.disabled = true;
    Share.copyText(url).then(function (res) {
      els.copyLinkBtn.disabled = false;
      if (res && res.ok) {
        Audio.sfx('click');
        els.resultLinkHint.textContent = url;
        els.resultLinkHint.hidden = false;
        if (res.method === 'share') showToast('도전장 링크를 공유했어요!');
        else showToast('도전장 링크를 복사했어요! 카톡에 붙여넣어 보내 보세요');
      } else if (res && res.aborted) {
        // 사용자가 공유 시트를 닫음
      } else {
        openCopyFallback(url);
      }
    }, function () {
      els.copyLinkBtn.disabled = false;
      openCopyFallback(url);
    });
  }

  function openCopyFallback(url) {
    els.copyInput.value = url;
    els.resultLinkHint.textContent = url;
    els.resultLinkHint.hidden = false;
    els.copyOverlay.hidden = false;
    setTimeout(function () {
      try { els.copyInput.focus(); els.copyInput.select(); } catch (e) { /* ignore */ }
    }, 30);
  }

  function closeCopyFallback() {
    els.copyOverlay.hidden = true;
    try { els.copyLinkBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }

  function onSavePng() {
    if (!resultData || els.savePngBtn.disabled) return;
    const p = currentResultPayload();
    els.savePngBtn.disabled = true;
    const shareText = Share.buildShareText({ score: p.score, challenge: p.challenge, won: p.won });
    ShareCard.render(p).then(function (out) {
      return Share.shareOrDownloadFile(out.blob, out.filename, 'christmas-game', shareText);
    }).then(function (res) {
      els.savePngBtn.disabled = false;
      if (res && res.ok) {
        Audio.sfx('click');
        if (res.method === 'share') showToast('결과 카드를 공유 시트로 보냈어요!');
        else showToast('결과 카드를 저장했어요! (' + 'christmas-game-' + p.score + '.png)');
      } else if (res && res.aborted) {
        // 취소
      } else {
        throw new Error('download failed');
      }
    }).catch(function () {
      els.savePngBtn.disabled = false;
      showToast('저장이 안 되면 브라우저로 열어 다시 시도해 주세요');
    });
  }

  /* ---------- 확인 모달 ---------- */
  function openConfirmClear() {
    els.confirm.hidden = false;
    try { els.confirmCancelBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }

  function closeConfirmClear() {
    els.confirm.hidden = true;
    try { els.clearRecordsBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }

  function doClearRecords() {
    Storage.clearAll();
    muted = true; // cg:muted 기본값 "1" (음소거)으로 복귀
    Audio.setMuted(true);
    updateSoundUI();
    refreshTitle();
    Audio.setScene('title');
    els.confirm.hidden = true;
    showToast('기록을 지웠어요');
    try { els.clearRecordsBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }

  /* ---------- 입력 ---------- */
  function pointerToLogicalX(clientX) {
    const rect = els.field.getBoundingClientRect();
    if (!rect || !rect.width) return Const.W / 2;
    return ((clientX - rect.left) / rect.width) * Const.W;
  }

  function isTypingTarget(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
  }

  function isButtonTarget(el) {
    if (!el) return false;
    return el.tagName === 'BUTTON' || el.tagName === 'A';
  }

  function onKeyDown(e) {
    const key = e.key;

    // 열린 모달이 있으면 먼저 처리
    if (!els.confirm.hidden) {
      if (key === 'Escape') { e.preventDefault(); closeConfirmClear(); }
      return;
    }
    if (!els.copyOverlay.hidden) {
      if (key === 'Escape') { e.preventDefault(); closeCopyFallback(); }
      return;
    }

    if (screen === 'play' || screen === 'pause') {
      if (key === 'p' || key === 'P' || key === 'Escape') {
        e.preventDefault();
        if (screen === 'play') pauseGame(); else resumeGame();
        return;
      }
    }

    if (screen === 'play') {
      if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
        keyState.left = true;
        e.preventDefault();
        return;
      }
      if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        keyState.right = true;
        e.preventDefault();
        return;
      }
      return;
    }

    if (screen === 'title' || screen === 'result') {
      if (key === ' ' || key === 'Enter') {
        if (isTypingTarget(document.activeElement) || isButtonTarget(document.activeElement)) return;
        e.preventDefault();
        startGame();
      }
      return;
    }

    if (screen === 'pause') {
      if (key === ' ' || key === 'Enter') {
        if (isButtonTarget(document.activeElement)) return; // 포커스된 버튼의 기본 클릭에 맡김
        e.preventDefault();
        resumeGame();
      }
    }
  }

  function onKeyUp(e) {
    const key = e.key;
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') keyState.left = false;
    if (key === 'ArrowRight' || key === 'd' || key === 'D') keyState.right = false;
  }

  function bindEvents() {
    // 소리 토글 (고정 · HUD · 일시정지)
    const soundBtns = document.querySelectorAll('.js-sound-toggle');
    for (let i = 0; i < soundBtns.length; i++) {
      soundBtns[i].addEventListener('click', toggleSound);
    }

    // 타이틀
    els.titleNickname.addEventListener('input', function () { limitNickInput(els.titleNickname); });
    els.titleNickname.addEventListener('blur', saveTitleNickname);
    els.titleNickname.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveTitleNickname();
        startGame();
      }
    });
    els.startBtn.addEventListener('click', startGame);
    els.clearRecordsBtn.addEventListener('click', openConfirmClear);
    els.confirmCancelBtn.addEventListener('click', closeConfirmClear);
    els.confirmClearBtn.addEventListener('click', doClearRecords);

    // 플레이 입력 (필드 + 좌우 여백 포함)
    els.play.addEventListener('pointerdown', function (e) {
      if (screen !== 'play' || !game) return;
      if (e.target && e.target.closest && e.target.closest('button')) return;
      activePointer = e.pointerId;
      game.setPointerX(pointerToLogicalX(e.clientX));
      if (e.pointerType !== 'mouse') e.preventDefault();
    });
    els.play.addEventListener('pointermove', function (e) {
      if (screen !== 'play' || !game) return;
      if (e.target && e.target.closest && e.target.closest('button')) return;
      if (e.pointerType === 'mouse') {
        game.setPointerX(pointerToLogicalX(e.clientX));
      } else if (activePointer === e.pointerId) {
        game.setPointerX(pointerToLogicalX(e.clientX));
      }
    });
    function releasePointer(e) {
      if (activePointer === e.pointerId) activePointer = null;
    }
    els.play.addEventListener('pointerup', releasePointer);
    els.play.addEventListener('pointercancel', releasePointer);
    els.play.addEventListener('contextmenu', function (e) {
      if (screen === 'play') e.preventDefault();
    });

    // 일시정지 버튼 · 오버레이
    els.pauseBtn.addEventListener('click', pauseGame);
    els.resumeBtn.addEventListener('click', resumeGame);
    els.restartBtn.addEventListener('click', startGame);
    els.quitBtn.addEventListener('click', goTitle);

    // 결과 화면
    els.againBtn.addEventListener('click', startGame);
    els.toTitleBtn.addEventListener('click', goTitle);
    els.copyLinkBtn.addEventListener('click', onCopyLink);
    els.savePngBtn.addEventListener('click', onSavePng);
    els.copyCloseBtn.addEventListener('click', closeCopyFallback);
    els.copyInput.addEventListener('focus', function () {
      try { els.copyInput.select(); } catch (e) { /* ignore */ }
    });

    els.resultNickname.addEventListener('input', function () {
      limitNickInput(els.resultNickname);
      if (resultData && !els.resultLinkHint.hidden) els.resultLinkHint.textContent = buildResultUrl();
    });
    els.resultNickname.addEventListener('blur', function () {
      const clean = Storage.sanitizeNickname(els.resultNickname.value);
      if (els.resultNickname.value !== clean) els.resultNickname.value = clean;
      Storage.setNickname(clean);
      if (resultData && !els.resultLinkHint.hidden) els.resultLinkHint.textContent = buildResultUrl();
    });
    els.resultNickname.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        els.resultNickname.blur();
      }
    });

    // 키보드
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', function () {
      keyState.left = false;
      keyState.right = false;
    });

    // 탭 숨김 → 자동 일시정지
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (screen === 'play') pauseGame();
        Audio.setPaused(true);
      } else if (screen !== 'pause') {
        Audio.setPaused(false);
      }
    });

    // 타이틀 3D 기울기 · 배경 패럴랙스
    window.addEventListener('pointermove', function (e) {
      if (reducedMotion) return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      Particles.setParallax(-nx, -ny);
      if (screen === 'title' && els.islandTilt) {
        els.islandTilt.style.setProperty('--par-x', (-nx).toFixed(3));
        els.islandTilt.style.setProperty('--par-y', (-ny).toFixed(3));
      }
    });

    // 창 크기 변경 시 레이아웃 안정화(가로/세로 전환)
    window.addEventListener('resize', function () {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(function () {
        if (screen === 'play' && game) updateHud(true);
      });
    });

    // 첫 제스처에서 오디오 재개 (이전에 소리를 켜 둔 경우)
    function firstGesture() {
      if (!muted) {
        Audio.ensureRunning();
        Audio.setScene(currentAudioScene());
      }
      window.removeEventListener('pointerdown', firstGesture, true);
      window.removeEventListener('keydown', firstGesture, true);
    }
    window.addEventListener('pointerdown', firstGesture, true);
    window.addEventListener('keydown', firstGesture, true);
  }

  /* ---------- 메인 루프 ---------- */
  function loop(ts) {
    window.requestAnimationFrame(loop);
    const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;

    if (screen === 'play' && game) {
      const dir = (keyState.right ? 1 : 0) - (keyState.left ? 1 : 0);
      game.setKeyDir(dir);

      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard++ < 24) {
        game.step(STEP);
        acc -= STEP;
        handleEvents();
        if (screen !== 'play') break;
      }

      if (screen === 'play' && game) {
        updateHud(false);
        Renderer.render(game, dt, reducedMotion);
      }
    } else if (screen === 'pause' && game) {
      // 일시정지 동안의 시간은 흐르지 않는다 (마지막 프레임 유지)
    }
  }

  /* ---------- 부팅 ---------- */
  function init() {
    cacheEls();

    // 움직임 최소화 설정
    const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    function applyReduced() {
      reducedMotion = !!(mq && mq.matches);
      if (els.islandTilt && reducedMotion) {
        els.islandTilt.style.setProperty('--par-x', '0');
        els.islandTilt.style.setProperty('--par-y', '0');
      }
    }
    applyReduced();
    if (mq) {
      const onChange = function () { applyReduced(); Particles.setReduced(reducedMotion); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }

    // 도전장 URL 파라미터 (열 때 한 번만 읽어 메모리에 보관)
    challenge = parseChallenge(window.location.search);
    fillChallengeBanner();

    // 소리 상태 (기본 음소거)
    muted = Storage.isMuted();
    Audio.setMuted(muted);
    updateSoundUI();

    // 타이틀 정보
    refreshTitle();

    // 배경 파티클 · 게임 렌더러
    Particles.init({ reduced: reducedMotion });
    Renderer.init(els.fieldCanvas);

    bindEvents();
    setScreen('title');
    window.requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
