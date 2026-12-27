/* =========================================================
   audio.js — Web Audio 합성 오르골 BGM + 효과음 (외부 음원 0건)
   - 타이틀/결과: Jingle Bells BPM 88 · 플레이: BPM 104
   - 피버: 반짝이는 고음 윈드차임 아르페지오
   - 기본 음소거: 사용자가 소리를 켤 때 AudioContext 생성/resume()
   window.CGAudio
   ========================================================= */
(function () {
  'use strict';

  const NOTES = {
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50, D6: 1174.66, E6: 1318.51, G6: 1567.98, A6: 1760.00,
  };

  const SCENE_BPM = { title: 88, result: 88, play: 104 };
  const MASTER_VOL = 0.9;
  const clamp01 = function (v) { return Math.max(0, Math.min(1, v)); };

  let ctx = null;
  let master = null;
  let bus = null;
  let sfxBus = null;
  let noiseBuf = null;

  let events = [];
  let loopBeats = 48;
  let ei = 0;
  let nextEventTime = 0;
  let schedulerId = null;

  let muted = true;
  let paused = false;
  let scene = 'title';
  let bpm = 88;
  let feverOn = false;
  let nextFeverTime = 0;
  let feverStep = 0;
  let supported = !!(window.AudioContext || window.webkitAudioContext);

  /* ---------- 악보 (Jingle Bells 후렴 + 브리지 아르페지오) ---------- */
  function buildSong() {
    const ev = [];
    let b = 0;
    const melody = [
      ['E5', 1], ['E5', 1], ['E5', 2],
      ['E5', 1], ['E5', 1], ['E5', 2],
      ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
      ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
      ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
      ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1],
      ['D5', 2], ['G5', 2],
      ['G4', 0.5], ['C5', 0.5], ['E5', 0.5], ['G5', 0.5], ['E5', 0.5], ['C5', 0.5], ['E5', 1],
      ['F4', 0.5], ['A4', 0.5], ['C5', 0.5], ['F5', 0.5], ['C5', 0.5], ['A4', 0.5], ['C5', 1],
      ['G4', 0.5], ['B4', 0.5], ['D5', 0.5], ['G5', 0.5], ['D5', 0.5], ['B4', 0.5], ['D5', 1],
      ['C5', 0.5], ['E5', 0.5], ['G5', 0.5], ['C6', 0.5], ['G5', 1], ['E5', 1],
    ];
    for (let i = 0; i < melody.length; i++) {
      const name = melody[i][0], beats = melody[i][1];
      ev.push({ b: b, kind: 'melody', note: name, beats: beats, pan: (Math.round(b * 2) % 2 === 0) ? -0.1 : 0.1 });
      b += beats;
    }
    const loopLen = b; // 48박

    const bars = [
      [0, 'C3', 'G3'], [4, 'C3', 'G3'], [8, 'C3', 'G3'], [12, 'C3', 'G3'],
      [16, 'F3', 'C4'], [20, 'C3', 'G3'], [24, 'G3', 'D4'], [28, 'G3', 'D4'],
      [32, 'C3', 'G3'], [36, 'F3', 'C4'], [40, 'G3', 'D4'], [44, 'C3', 'G3'],
    ];
    for (let i = 0; i < bars.length; i++) {
      ev.push({ b: bars[i][0], kind: 'bass', note: bars[i][1] });
      ev.push({ b: bars[i][0] + 2, kind: 'bass', note: bars[i][2] });
    }

    const chimes = [[7.5, 'G6'], [15.5, 'E6'], [23.5, 'C6'], [31.5, 'G6'], [39.5, 'E6'], [47.2, 'C6']];
    for (let i = 0; i < chimes.length; i++) ev.push({ b: chimes[i][0], kind: 'chime', note: chimes[i][1] });

    ev.sort(function (x, y) { return x.b - y.b; });
    return { events: ev, loopBeats: loopLen };
  }

  function makeImpulse(c, seconds, decay) {
    const rate = c.sampleRate;
    const len = Math.max(1, Math.floor(rate * seconds));
    const buf = c.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buf;
  }

  function makeNoise(c) {
    const len = Math.floor(c.sampleRate * 0.5);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function ensure() {
    if (ctx) return true;
    if (!supported) return false;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();

      master = ctx.createGain();
      master.gain.value = 0;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 24;
      comp.ratio.value = 4;
      comp.attack.value = 0.006;
      comp.release.value = 0.25;
      master.connect(comp);
      comp.connect(ctx.destination);

      bus = ctx.createGain();
      bus.gain.value = 1;
      bus.connect(master);

      sfxBus = ctx.createGain();
      sfxBus.gain.value = 1;
      sfxBus.connect(master);

      // 부드러운 오르골 잔향
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3400;
      const conv = ctx.createConvolver();
      conv.buffer = makeImpulse(ctx, 2.4, 2.8);
      const wet = ctx.createGain();
      wet.gain.value = 0.3;
      bus.connect(lp);
      lp.connect(conv);
      conv.connect(wet);
      wet.connect(master);

      noiseBuf = makeNoise(ctx);

      const song = buildSong();
      events = song.events;
      loopBeats = song.loopBeats;
      return true;
    } catch (e) {
      ctx = null;
      return false;
    }
  }

  /* ---------- 오르골 톤 ---------- */
  function playTone(freq, t, opts) {
    if (!ctx) return;
    const o = opts || {};
    const vol = o.vol !== undefined ? o.vol : 0.1;
    const decay = o.decay !== undefined ? o.decay : 1.4;
    const type = o.type || 'triangle';
    const bright = o.bright !== undefined ? o.bright : 0.04;
    const pan = o.pan !== undefined ? o.pan : 0;
    const dest = o.dest || bus;

    try {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, clamp01(vol)), t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);

      const o1 = ctx.createOscillator();
      o1.type = type;
      o1.frequency.setValueAtTime(freq, t);
      o1.connect(g);

      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(freq * 2.003, t);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(Math.max(0.0001, bright), t);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + decay * 0.45);
      o2.connect(g2);
      g2.connect(g);

      let out = g;
      if (ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = pan;
        g.connect(p);
        out = p;
      }
      out.connect(dest);

      const stopAt = t + decay + 0.15;
      o1.start(t); o1.stop(stopAt);
      o2.start(t); o2.stop(stopAt);
      o1.onended = function () {
        try { out.disconnect(); g.disconnect(); g2.disconnect(); } catch (e) { /* ignore */ }
      };
    } catch (e) { /* 조용히 무음 */ }
  }

  function playEvent(ev, t, beat) {
    const f = NOTES[ev.note];
    if (!f) return;
    if (ev.kind === 'melody') {
      const decay = Math.max(1.0, Math.min(2.8, ev.beats * beat * 1.5 + 0.45));
      playTone(f, t, { vol: 0.115, decay: decay, type: 'triangle', bright: 0.05, pan: ev.pan, dest: bus });
    } else if (ev.kind === 'bass') {
      playTone(f, t, { vol: 0.07, decay: 1.7, type: 'sine', bright: 0.02, pan: 0, dest: bus });
    } else {
      playTone(f, t, { vol: 0.028, decay: 1.9, type: 'sine', bright: 0.02, pan: 0.25, dest: bus });
    }
  }

  function scheduler() {
    if (!ctx || muted || paused || ctx.state !== 'running') return;
    const beat = 60 / bpm;
    const horizon = ctx.currentTime + 0.24;
    let guard = 0;
    while (nextEventTime < horizon && guard++ < 64) {
      const ev = events[ei];
      if (!ev) return;
      if (nextEventTime >= ctx.currentTime - 0.05) playEvent(ev, nextEventTime, beat);
      const curB = ev.b;
      ei++;
      if (ei >= events.length) {
        ei = 0;
        nextEventTime += (loopBeats - curB) * beat;
      } else {
        nextEventTime += (events[ei].b - curB) * beat;
      }
    }
    if (feverOn) {
      const seq = ['C6', 'E6', 'G6', 'E6', 'A6', 'G6', 'E6', 'C6'];
      let fguard = 0;
      while (nextFeverTime < horizon && fguard++ < 16) {
        if (nextFeverTime >= ctx.currentTime - 0.03) {
          const f = NOTES[seq[feverStep % seq.length]] || 1046;
          playTone(f, nextFeverTime, { vol: 0.032, decay: 0.5, type: 'sine', bright: 0.02, pan: 0.3, dest: bus });
        }
        feverStep++;
        nextFeverTime += 0.145;
      }
    }
  }

  function fadeTo(target, tau) {
    if (!ctx || !master) return;
    try {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(target, t, tau);
    } catch (e) { /* ignore */ }
  }

  /* ---------- 공개 API ---------- */
  function setMuted(flag) {
    muted = !!flag;
    if (muted) {
      feverOn = false;
      fadeTo(0, 0.08);
      return;
    }
    if (!ensure()) return; // AudioContext 미지원
    try {
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume().catch(function () {});
    } catch (e) { /* ignore */ }
    if (!schedulerId) schedulerId = setInterval(scheduler, 40);
    const now = ctx.currentTime;
    fadeTo(MASTER_VOL, 0.25);
    if (nextEventTime < now + 0.08) nextEventTime = now + 0.12;
  }

  function ensureRunning() {
    if (muted || !ensure()) return;
    try {
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume().catch(function () {});
    } catch (e) { /* ignore */ }
    if (!schedulerId) schedulerId = setInterval(scheduler, 40);
  }

  function setScene(name) {
    scene = name || 'title';
    bpm = SCENE_BPM[scene] || 88;
    feverOn = false;
    if (ctx && !muted && !paused) {
      // 새 화면에 맞춰 멜로디를 처음부터 다시 (템포 변경 반영)
      ei = 0;
      nextEventTime = ctx.currentTime + 0.12;
    }
  }

  function setPaused(flag) {
    paused = !!flag;
    if (paused) {
      fadeTo(0, 0.08);
      return;
    }
    if (!muted && ensure()) {
      try {
        if (ctx.state === 'suspended' && ctx.resume) ctx.resume().catch(function () {});
      } catch (e) { /* ignore */ }
      const now = ctx.currentTime;
      fadeTo(MASTER_VOL, 0.12);
      if (nextEventTime < now + 0.05) nextEventTime = now + 0.1;
    }
  }

  function setFever(flag) {
    const on = !!flag;
    if (on === feverOn) return;
    feverOn = on;
    if (on && ctx) nextFeverTime = ctx.currentTime + 0.05;
  }

  /* ---------- 효과음 ---------- */
  function sfxTone(freq, at, opts) {
    if (!ctx) return;
    const o = opts || {};
    const dur = o.dur || 0.15;
    const vol = o.vol !== undefined ? o.vol : 0.14;
    const attack = o.attack || 0.008;
    try {
      const t = Math.max(at, ctx.currentTime);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, clamp01(vol)), t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const osc = ctx.createOscillator();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
      osc.connect(g);
      g.connect(sfxBus || bus);
      osc.start(t);
      osc.stop(t + dur + 0.05);
      osc.onended = function () { try { g.disconnect(); } catch (e) { /* ignore */ } };
    } catch (e) { /* ignore */ }
  }

  function sfxNoise(at, dur, fromHz, toHz, vol) {
    if (!ctx || !noiseBuf) return;
    try {
      const t = Math.max(at, ctx.currentTime);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(fromHz, t);
      filt.frequency.exponentialRampToValueAtTime(Math.max(40, toHz), t + dur);
      filt.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filt);
      filt.connect(g);
      g.connect(sfxBus || bus);
      src.start(t);
      src.stop(t + dur + 0.05);
    } catch (e) { /* ignore */ }
  }

  function sfx(name) {
    if (muted || paused || !ctx) return;
    if (ctx.state !== 'running') {
      try { if (ctx.resume) ctx.resume().catch(function () {}); } catch (e) { /* ignore */ }
      if (ctx.state !== 'running') return;
    }
    const t = ctx.currentTime + 0.01;
    try {
      switch (name) {
        case 'click':
          sfxTone(720, t, { dur: 0.06, type: 'triangle', vol: 0.07 });
          sfxTone(1080, t + 0.025, { dur: 0.045, type: 'triangle', vol: 0.04 });
          break;
        case 'start':
          sfxTone(NOTES.G5, t, { dur: 0.16, type: 'triangle', vol: 0.11 });
          sfxTone(NOTES.C6, t + 0.09, { dur: 0.24, type: 'triangle', vol: 0.11 });
          break;
        case 'gift': // 짧고 귀여운 "뽁" — 살짝 올라가는 피치
          sfxTone(520, t, { dur: 0.14, type: 'sine', vol: 0.17, to: 900 });
          sfxTone(780, t, { dur: 0.08, type: 'triangle', vol: 0.05, to: 1200 });
          break;
        case 'star': // 반짝이는 2음 아르페지오
          sfxTone(NOTES.A5, t, { dur: 0.15, type: 'triangle', vol: 0.12 });
          sfxTone(NOTES.E6, t + 0.06, { dur: 0.22, type: 'triangle', vol: 0.11 });
          break;
        case 'golden': // 밝은 종소리 3음 팡파르
          sfxTone(NOTES.C6, t, { dur: 0.5, type: 'triangle', vol: 0.13, bright: 0.05 });
          sfxTone(NOTES.E6, t + 0.07, { dur: 0.5, type: 'triangle', vol: 0.13, bright: 0.05 });
          sfxTone(NOTES.G6, t + 0.14, { dur: 0.65, type: 'triangle', vol: 0.14, bright: 0.06 });
          sfxTone(NOTES.C6 * 2, t + 0.21, { dur: 0.7, type: 'sine', vol: 0.07 });
          break;
        case 'combo': // 상승하는 3음 스케일
          sfxTone(NOTES.E5, t + 0.05, { dur: 0.16, type: 'triangle', vol: 0.11 });
          sfxTone(NOTES.A5, t + 0.115, { dur: 0.16, type: 'triangle', vol: 0.11 });
          sfxTone(NOTES.C6 * 1.122, t + 0.18, { dur: 0.24, type: 'triangle', vol: 0.12 });
          break;
        case 'hit_icicle': // 둔탁한 얼음 깨짐 "탁" + 낮은 피치
          sfxNoise(t, 0.14, 2200, 320, 0.24);
          sfxNoise(t + 0.03, 0.1, 1100, 200, 0.12);
          sfxTone(160, t, { dur: 0.22, type: 'sawtooth', vol: 0.07, to: 65 });
          break;
        case 'hit_coal': // 낮게 꺼지는 "웅"
          sfxTone(125, t, { dur: 0.42, type: 'sine', vol: 0.2, to: 52 });
          sfxTone(190, t, { dur: 0.28, type: 'triangle', vol: 0.08, to: 70 });
          break;
        case 'goal': // 도전장 목표 달성: 반짝임 + 종소리
          sfxTone(NOTES.E6, t, { dur: 0.3, type: 'triangle', vol: 0.11 });
          sfxTone(NOTES.G6, t + 0.06, { dur: 0.3, type: 'triangle', vol: 0.11 });
          sfxTone(NOTES.C6 * 2, t + 0.12, { dur: 0.5, type: 'triangle', vol: 0.12 });
          sfxTone(NOTES.E6 * 2, t + 0.18, { dur: 0.5, type: 'sine', vol: 0.06 });
          break;
        case 'record': // 신기록: 짧은 오르골 팡파르 4음
          sfxTone(NOTES.E5, t, { dur: 0.5, type: 'triangle', vol: 0.13 });
          sfxTone(NOTES.G5, t + 0.13, { dur: 0.5, type: 'triangle', vol: 0.13 });
          sfxTone(NOTES.C6, t + 0.26, { dur: 0.6, type: 'triangle', vol: 0.14 });
          sfxTone(NOTES.E6, t + 0.4, { dur: 0.95, type: 'triangle', vol: 0.15, bright: 0.05 });
          sfxTone(NOTES.C3, t + 0.4, { dur: 1.1, type: 'sine', vol: 0.08 });
          break;
        case 'result': // 부드러운 오르골 종료 화음
          sfxTone(NOTES.C5, t, { dur: 1.6, type: 'triangle', vol: 0.085 });
          sfxTone(NOTES.E5, t + 0.03, { dur: 1.6, type: 'triangle', vol: 0.08 });
          sfxTone(NOTES.G5, t + 0.06, { dur: 1.7, type: 'triangle', vol: 0.075 });
          sfxTone(NOTES.C6, t + 0.2, { dur: 1.5, type: 'sine', vol: 0.05 });
          break;
        default:
          break;
      }
    } catch (e) { /* 조용히 무음 */ }
  }

  window.CGAudio = {
    setMuted: setMuted,
    isMuted: function () { return muted; },
    ensureRunning: ensureRunning,
    setScene: setScene,
    setPaused: setPaused,
    setFever: setFever,
    sfx: sfx,
    isSupported: function () { return supported; },
  };
})();
