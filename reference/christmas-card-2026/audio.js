/* =========================================================
   audio.js — Web Audio API 오르골 멜로디 · 볼륨 · 소리 토글
   window.CardAudio
   ========================================================= */
(() => {
  'use strict';

  const BPM = 88;
  const BEAT = 60 / BPM;
  const MASTER_VOL = 0.9;

  const NOTES = {
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50, D6: 1174.66, E6: 1318.51, G6: 1567.98, A6: 1760.00,
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const $ = (id) => document.getElementById(id);

  let actx = null, bus = null, master = null;
  let events = [], loopBeats = 48, ei = 0, nextEventTime = 0, schedulerId = null;
  let soundOn = false;
  let volume = 1; // 0 ~ 1

  /* ---------- 악보 ---------- */
  function buildSong() {
    const ev = [];
    let b = 0;

    // Jingle Bells (후렴) — 오르골 높은 음역
    const melody = [
      ['E5', 1], ['E5', 1], ['E5', 2],
      ['E5', 1], ['E5', 1], ['E5', 2],
      ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
      ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
      ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
      ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1],
      ['D5', 2], ['G5', 2],
      // 잔잔한 브리지 아르페지오
      ['G4', 0.5], ['C5', 0.5], ['E5', 0.5], ['G5', 0.5], ['E5', 0.5], ['C5', 0.5], ['E5', 1],
      ['F4', 0.5], ['A4', 0.5], ['C5', 0.5], ['F5', 0.5], ['C5', 0.5], ['A4', 0.5], ['C5', 1],
      ['G4', 0.5], ['B4', 0.5], ['D5', 0.5], ['G5', 0.5], ['D5', 0.5], ['B4', 0.5], ['D5', 1],
      ['C5', 0.5], ['E5', 0.5], ['G5', 0.5], ['C6', 0.5], ['G5', 1], ['E5', 1],
    ];
    for (const [name, beats] of melody) {
      ev.push({
        b, kind: 'melody', note: name, beats,
        pan: (Math.round(b * 2) % 2 === 0) ? -0.1 : 0.1,
      });
      b += beats;
    }
    const loopBeatsLen = b; // 48박

    // 낮은 베이스 (마디마다 근음 → 5음)
    const bars = [
      [0, 'C3', 'G3'], [4, 'C3', 'G3'], [8, 'C3', 'G3'], [12, 'C3', 'G3'],
      [16, 'F3', 'C4'], [20, 'C3', 'G3'], [24, 'G3', 'D4'], [28, 'G3', 'D4'],
      [32, 'C3', 'G3'], [36, 'F3', 'C4'], [40, 'G3', 'D4'], [44, 'C3', 'G3'],
    ];
    for (const [start, root, fifth] of bars) {
      ev.push({ b: start, kind: 'bass', note: root });
      ev.push({ b: start + 2, kind: 'bass', note: fifth });
    }

    // 가끔 들리는 윈드차임 반짝임
    const chimes = [[7.5, 'G6'], [15.5, 'E6'], [23.5, 'C6'], [31.5, 'G6'], [39.5, 'E6'], [47.2, 'C6']];
    for (const [t, name] of chimes) ev.push({ b: t, kind: 'chime', note: name });

    ev.sort((x, y) => x.b - y.b);
    return { events: ev, loopBeats: loopBeatsLen };
  }

  function makeImpulse(ctx, seconds, decay) {
    const rate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(rate * seconds));
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buf;
  }

  function initAudio() {
    if (actx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      actx = new AC();

      master = actx.createGain();
      master.gain.value = 0;

      const comp = actx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 24;
      comp.ratio.value = 4;
      comp.attack.value = 0.006;
      comp.release.value = 0.25;
      master.connect(comp);
      comp.connect(actx.destination);

      bus = actx.createGain();
      bus.gain.value = 1;
      bus.connect(master);

      // 부드러운 잔향 (노이즈 임펄스로 만든 리버브)
      const lp = actx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3400;
      const conv = actx.createConvolver();
      conv.buffer = makeImpulse(actx, 2.4, 2.8);
      const wet = actx.createGain();
      wet.gain.value = 0.3;
      bus.connect(lp);
      lp.connect(conv);
      conv.connect(wet);
      wet.connect(master);

      const song = buildSong();
      events = song.events;
      loopBeats = song.loopBeats;
      return true;
    } catch (err) {
      actx = null;
      return false;
    }
  }

  function masterTarget() {
    return MASTER_VOL * volume;
  }

  function playTone(freq, t, opts) {
    const vol = opts.vol !== undefined ? opts.vol : 0.1;
    const decay = opts.decay !== undefined ? opts.decay : 1.4;
    const type = opts.type || 'triangle';
    const bright = opts.bright !== undefined ? opts.bright : 0.04;
    const pan = opts.pan !== undefined ? opts.pan : 0;

    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);

    const o1 = actx.createOscillator();
    o1.type = type;
    o1.frequency.setValueAtTime(freq, t);
    o1.connect(g);

    const o2 = actx.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(freq * 2.003, t);
    const g2 = actx.createGain();
    g2.gain.setValueAtTime(bright, t);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + decay * 0.45);
    o2.connect(g2);
    g2.connect(g);

    let out = g;
    if (actx.createStereoPanner) {
      const p = actx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      out = p;
    }
    out.connect(bus);

    const stopAt = t + decay + 0.15;
    o1.start(t); o1.stop(stopAt);
    o2.start(t); o2.stop(stopAt);
    o1.onended = () => {
      try { out.disconnect(); g.disconnect(); g2.disconnect(); } catch (e) {}
    };
  }

  function playEvent(ev, t) {
    const f = NOTES[ev.note];
    if (!f) return;
    if (ev.kind === 'melody') {
      const decay = clamp(ev.beats * BEAT * 1.5 + 0.45, 1.0, 2.8);
      playTone(f, t, { vol: 0.115, decay, type: 'triangle', bright: 0.05, pan: ev.pan });
    } else if (ev.kind === 'bass') {
      playTone(f, t, { vol: 0.07, decay: 1.7, type: 'sine', bright: 0.02, pan: 0 });
    } else {
      playTone(f, t, { vol: 0.028, decay: 1.9, type: 'sine', bright: 0.02, pan: 0.25 });
    }
  }

  function scheduler() {
    if (!actx || !soundOn || actx.state !== 'running') return;
    const horizon = actx.currentTime + 0.24;
    let guard = 0;
    while (nextEventTime < horizon && guard++ < 64) {
      const ev = events[ei];
      if (!ev) return;
      playEvent(ev, nextEventTime);
      const curB = ev.b;
      ei++;
      if (ei >= events.length) {
        ei = 0;
        nextEventTime += (loopBeats - curB) * BEAT;
      } else {
        nextEventTime += (events[ei].b - curB) * BEAT;
      }
    }
  }

  /* ---------- 토글 버튼 ---------- */
  function updateSoundButton() {
    const btn = $('sound-toggle');
    const label = $('sound-label');
    if (!btn || !label) return;
    btn.setAttribute('aria-pressed', String(soundOn));
    const text = soundOn ? '소리 끄기' : '소리 켜기';
    label.textContent = text;
    btn.setAttribute('aria-label', text);
  }

  /* ---------- 재생 제어 ---------- */
  function start() {
    if (!initAudio()) {
      updateSoundButton();
      return false;
    }
    if (actx.state === 'suspended') actx.resume().catch(() => {});
    if (!schedulerId) schedulerId = setInterval(scheduler, 40);
    soundOn = true;
    const t = actx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(masterTarget(), t, 0.3);
    if (nextEventTime < t + 0.08) nextEventTime = t + 0.15;
    updateSoundButton();
    return true;
  }

  function stop() {
    soundOn = false;
    if (actx) {
      const t = actx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(0, t, 0.1);
    }
    updateSoundButton();
  }

  function toggle() {
    if (soundOn) stop();
    else start();
  }

  function setVolume(percent) {
    const n = Number(percent);
    volume = clamp(Number.isFinite(n) ? n : 100, 0, 100) / 100;
    if (actx && master && soundOn) {
      const t = actx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(masterTarget(), t, 0.05);
    }
  }

  const toggleBtn = $('sound-toggle');
  if (toggleBtn) toggleBtn.addEventListener('click', toggle);
  updateSoundButton();

  window.CardAudio = {
    start,
    stop,
    toggle,
    setVolume,
    isOn: () => soundOn,
    isSupported: () => !!(window.AudioContext || window.webkitAudioContext),
    syncButton: updateSoundButton,
  };
})();
