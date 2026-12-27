/* =========================================================
   game.js — 하늘섬 선물 받기 아케이드 순수 게임 로직
   (DOM · 캔버스와 분리: 낙하물 생성/이동/충돌, 점수·콤보·피버·하트·타이머)
   논리 좌표: 360 × 640
   ========================================================= */
(function () {
  'use strict';

  const W = 360;
  const H = 640;
  const DURATION = 30;          // 한 판 30초
  const MAX_HEARTS = 3;
  const MAX_ITEMS = 6;          // 동시에 떠 있는 낙하물 최대 6개
  const SPAWN_MIN_GAP = 80;     // 같은 세로줄 최소 가로 간격(논리 단위)
  const ITEM_MARGIN = 24;
  const READY_TIME = 0.5;       // 시작 전 준비 시간
  const FEVER_TIME = 3;         // 황금종 피버 3초
  const INVINCIBLE_TIME = 0.8;  // 고드름 피격 후 무적 0.8초
  const COAL_PENALTY = 3;       // 석탄 -3초
  const KEY_SPEED = 340;        // ←/→·A/D 이동 속도 (논리 단위/초)
  const POINTER_SPEED = 1250;   // 터치·마우스를 따라가는 최대 속도
  const PLAYER_HALF_W = 32;     // 바구니 너비 64
  const PLAYER_Y = 590;
  const CATCH_HALF_W = 30;
  const CATCH_HALF_H = 18;

  // 난이도 3구간: 경과 시간(실제 플레이 시간) 기준
  const PHASES = [
    {
      start: 0, fallTime: 1.8, interval: 0.80,
      weights: [['gift', 45], ['star', 25], ['icicle', 20], ['coal', 10], ['golden', 0]],
    },
    {
      start: 10, fallTime: 1.4, interval: 0.65,
      weights: [['gift', 35], ['star', 25], ['icicle', 25], ['coal', 10], ['golden', 5]],
    },
    {
      start: 20, fallTime: 1.1, interval: 0.55,
      weights: [['gift', 30], ['star', 25], ['icicle', 25], ['coal', 5], ['golden', 15]],
    },
  ];

  const ITEMS = {
    gift:   { points: 10, size: 32, label: '선물' },
    star:   { points: 20, size: 32, label: '별' },
    golden: { points: 50, size: 36, label: '황금종' },
    icicle: { size: 32, label: '고드름' },
    coal:   { size: 32, label: '석탄' },
  };

  const GRADES = [
    { min: 800, grade: 'S', title: '선물 대장' },
    { min: 550, grade: 'A', title: '하늘섬 산타' },
    { min: 300, grade: 'B', title: '반짝이는 썰매꾼' },
    { min: 0,   grade: 'C', title: '겨울 산책자' },
  ];

  function gradeFor(score) {
    const s = Math.max(0, Math.floor(Number(score) || 0));
    for (let i = 0; i < GRADES.length; i++) {
      if (s >= GRADES[i].min) {
        return { grade: GRADES[i].grade, title: GRADES[i].title, min: GRADES[i].min };
      }
    }
    return { grade: 'C', title: '겨울 산책자', min: 0 };
  }

  function comboMultiplier(combo) {
    if (combo >= 10) return 2.0;
    if (combo >= 5) return 1.5;
    return 1.0;
  }

  function phaseIndexFor(elapsed) {
    let idx = 0;
    for (let i = 0; i < PHASES.length; i++) {
      if (elapsed >= PHASES[i].start) idx = i;
    }
    return idx;
  }

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function pickWeighted(weights) {
    let total = 0;
    for (let i = 0; i < weights.length; i++) total += weights[i][1];
    let r = Math.random() * total;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i][1];
      if (r < 0) return weights[i][0];
    }
    return weights[0][0];
  }

  /* ---------- Game ---------- */
  function Game(opts) {
    this.challenge = (opts && opts.challenge) || null; // { name, score, grade, combo }
    this.reset();
  }

  Game.prototype.reset = function () {
    this.state = 'ready'; // 'ready' → 'playing' → 'ended'
    this.readyTime = READY_TIME;
    this.elapsed = 0;          // 난이도 구간용 실제 플레이 시간
    this.remaining = DURATION; // 남은 시간(석탄 -3초 반영)
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.hearts = MAX_HEARTS;
    this.fever = 0;
    this.invincible = 0;
    this.playerX = W / 2;
    this.targetX = W / 2;
    this.keyDir = 0;
    this.items = [];
    this.spawnTimer = 0.25;
    this.nextId = 1;
    this.goalReached = false;
    this.endReason = null;
    this.events = [];
    this.time = 0;
  };

  Game.prototype.phaseIndex = function () {
    return phaseIndexFor(this.elapsed);
  };

  Game.prototype.phase = function () {
    return PHASES[this.phaseIndex()];
  };

  Game.prototype.setPointerX = function (x) {
    const n = Number(x);
    if (!Number.isFinite(n)) return;
    this.targetX = clamp(n, PLAYER_HALF_W, W - PLAYER_HALF_W);
  };

  Game.prototype.setKeyDir = function (dir) {
    this.keyDir = dir < 0 ? -1 : dir > 0 ? 1 : 0;
  };

  Game.prototype.updatePlayer = function (dt) {
    const minX = PLAYER_HALF_W;
    const maxX = W - PLAYER_HALF_W;
    if (this.keyDir !== 0) {
      this.playerX = clamp(this.playerX + this.keyDir * KEY_SPEED * dt, minX, maxX);
      this.targetX = this.playerX;
    } else {
      const dx = this.targetX - this.playerX;
      const maxStep = POINTER_SPEED * dt;
      if (Math.abs(dx) <= maxStep) this.playerX = this.targetX;
      else this.playerX += dx > 0 ? maxStep : -maxStep;
      this.playerX = clamp(this.playerX, minX, maxX);
    }
  };

  Game.prototype.trySpawn = function () {
    if (this.items.length >= MAX_ITEMS) return;
    const ph = this.phase();
    const type = pickWeighted(ph.weights);

    // 같은 세로줄(위쪽에서 막 나온 낙하물)과 가로 최소 80 간격 유지
    const minX = ITEM_MARGIN;
    const maxX = W - ITEM_MARGIN;
    let x = null;
    for (let attempt = 0; attempt < 30; attempt++) {
      const cand = minX + Math.random() * (maxX - minX);
      let ok = true;
      for (let i = 0; i < this.items.length; i++) {
        const other = this.items[i];
        if (other.y < 140 && Math.abs(other.x - cand) < SPAWN_MIN_GAP) {
          ok = false;
          break;
        }
      }
      if (ok) { x = cand; break; }
    }
    if (x === null) return; // 자리가 없으면 이번 차례는 건너뜀

    const startY = -20;
    const endY = H + 24;
    const vy = (endY - startY) / ph.fallTime; // 필드 위→바구니 낙하 시간 = fallTime
    this.items.push({
      id: this.nextId++,
      type: type,
      x: x,
      y: startY,
      vy: vy,
      size: ITEMS[type].size,
      age: 0,
      phase: Math.random() * Math.PI * 2,
    });
  };

  Game.prototype.spawnLoop = function (dt) {
    this.spawnTimer -= dt;
    let guard = 0;
    while (this.spawnTimer <= 0 && guard++ < 4) {
      this.spawnTimer += this.phase().interval;
      this.trySpawn();
    }
  };

  // 장애물/아이템 충돌 처리. 아이템을 제거해야 하면 true
  Game.prototype.handleItem = function (item) {
    const type = item.type;

    if (type === 'icicle' || type === 'coal') {
      if (this.invincible > 0) return true; // 무적 중에는 장애물을 그냥 통과
      this.combo = 0; // 장애물 피격 → 콤보 초기화

      if (type === 'icicle') {
        this.hearts = Math.max(0, this.hearts - 1);
        this.invincible = INVINCIBLE_TIME;
        this.events.push({ type: 'hit', kind: 'icicle', x: item.x, y: item.y, hearts: this.hearts });
      } else {
        this.remaining = Math.max(0, this.remaining - COAL_PENALTY);
        this.events.push({ type: 'hit', kind: 'coal', x: item.x, y: item.y, remaining: this.remaining });
      }
      return true;
    }

    // 아이템 획득
    const def = ITEMS[type];
    this.combo += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    const mult = comboMultiplier(this.combo);
    const inFever = this.fever > 0; // 피버 중이면 이번 점수도 2배(피버를 켜는 황금종은 켜기 전 상태 기준)
    const points = Math.round(def.points * mult * (inFever ? 2 : 1));
    this.score += points;

    this.events.push({
      type: 'catch', kind: type, points: points, combo: this.combo,
      mult: mult, fever: inFever, x: item.x, y: item.y,
    });

    if (this.combo === 5 || (this.combo >= 10 && this.combo % 10 === 0)) {
      this.events.push({ type: 'comboMilestone', combo: this.combo });
    }

    if (type === 'golden') {
      const refreshed = this.fever > 0;
      this.fever = FEVER_TIME; // 중첩 없음: 남은 시간을 3초로 갱신
      this.events.push({ type: 'fever', refreshed: refreshed });
    }

    if (this.challenge && !this.goalReached && this.score >= this.challenge.score) {
      this.goalReached = true;
      this.events.push({ type: 'goal', score: this.score, target: this.challenge.score });
    }

    return true;
  };

  Game.prototype.finish = function (reason) {
    if (this.state === 'ended') return;
    this.state = 'ended';
    this.endReason = reason; // 'time' | 'hearts'
    this.events.push({
      type: 'end', reason: reason, score: this.score,
      maxCombo: this.maxCombo, grade: gradeFor(this.score),
    });
  };

  // 고정 타임스텝(dt)으로 한 번 진행
  Game.prototype.step = function (dt) {
    if (this.state === 'ended') return;
    this.time += dt;

    if (this.state === 'ready') {
      this.updatePlayer(dt);
      this.readyTime -= dt;
      if (this.readyTime <= 0) {
        this.readyTime = 0;
        this.state = 'playing';
        this.events.push({ type: 'start' });
      }
      return;
    }

    this.elapsed += dt;
    this.remaining -= dt;
    if (this.fever > 0) this.fever = Math.max(0, this.fever - dt);
    if (this.invincible > 0) this.invincible = Math.max(0, this.invincible - dt);

    this.updatePlayer(dt);
    this.spawnLoop(dt);

    const catchLeft = this.playerX - CATCH_HALF_W;
    const catchRight = this.playerX + CATCH_HALF_W;
    const catchTop = PLAYER_Y - CATCH_HALF_H;
    const catchBottom = PLAYER_Y + CATCH_HALF_H;

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.y += it.vy * dt;
      it.age += dt;

      if (it.y > H + 30) { this.items.splice(i, 1); continue; } // 놓침 페널티 없음

      const half = it.size / 2;
      const overlapX = it.x + half > catchLeft && it.x - half < catchRight;
      const overlapY = it.y + half > catchTop && it.y - half < catchBottom;
      if (overlapX && overlapY) {
        if (this.handleItem(it)) this.items.splice(i, 1);
      }
    }

    // 종료 조건: 같은 순간에 시간 종료와 하트 소진이 겹치면 시간 종료(클리어) 우선
    if (this.remaining <= 0) {
      this.remaining = 0;
      this.finish('time');
      return;
    }
    if (this.hearts <= 0) {
      this.finish('hearts');
    }
  };

  Game.prototype.drainEvents = function () {
    const out = this.events;
    this.events = [];
    return out;
  };

  window.CGGame = Game;
  window.CGGameConst = {
    W: W, H: H, DURATION: DURATION, MAX_HEARTS: MAX_HEARTS, MAX_ITEMS: MAX_ITEMS,
    READY_TIME: READY_TIME, FEVER_TIME: FEVER_TIME, INVINCIBLE_TIME: INVINCIBLE_TIME,
    COAL_PENALTY: COAL_PENALTY, PLAYER_Y: PLAYER_Y, PLAYER_HALF_W: PLAYER_HALF_W,
    ITEMS: ITEMS, PHASES: PHASES, GRADES: GRADES,
    gradeFor: gradeFor, comboMultiplier: comboMultiplier, phaseIndexFor: phaseIndexFor,
  };
})();
