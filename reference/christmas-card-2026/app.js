/* =========================================================
   app.js — 장면 전환 · 편집 설정(localStorage) · UI 바인딩
   ========================================================= */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const body = document.body;

  /* =========================================================
     1. 편집 설정 (개별 키 cfg:* / 기본값)
     ========================================================= */
  const CFG = {
    openingTitle: { key: 'cfg:openingTitle', def: '크리스마스 인사가 도착했어요' },
    openBtn:      { key: 'cfg:openBtn',      def: '인사 열어보기' },
    greeting:     { key: 'cfg:greeting',     def: '메리크리스마스!' },
    name:         { key: 'cfg:name',         def: '' },
    theme:        { key: 'cfg:theme',        def: 'classic' },
    snowSpeed:    { key: 'cfg:snowSpeed',    def: 'normal' },
    volume:       { key: 'cfg:volume',       def: '100' },
  };

  const TEXT_KEYS = ['openingTitle', 'openBtn', 'greeting', 'name'];
  const THEMES = {
    classic: { color: '#0b0e2b' },
    pink:    { color: '#1d0c2c' },
    forest:  { color: '#081a20' },
  };
  // 저장값이 영문 코드든 한글 이름이든 모두 받아 준다.
  const THEME_ALIAS = {
    classic: 'classic', '클래식 밤하늘': 'classic',
    pink: 'pink', '핑크 노을': 'pink',
    forest: 'forest', '포근한 겨울숲': 'forest',
  };
  const SNOW_ALIAS = {
    slow: 'slow', '느리게': 'slow',
    normal: 'normal', '보통': 'normal',
    fast: 'fast', '빠르게': 'fast',
  }; 

  // 로드할 때 기본값으로 덮어쓰지 않고, 사용자가 직접 바꿀 때만 저장한다.
  const store = {
    get(key) {
      try { return window.localStorage.getItem(key); } catch (e) { return null; }
    },
    set(key, value) {
      try { window.localStorage.setItem(key, value); } catch (e) {}
    },
    remove(key) {
      try { window.localStorage.removeItem(key); } catch (e) {}
    },
    keys() {
      try {
        const list = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (typeof k === 'string') list.push(k);
        }
        return list;
      } catch (e) { return []; }
    },
  };

  /* ---------- DOM 참조 ---------- */
  const openingCopy = $('opening-title');
  const openBtnLabel = $('open-btn-label');
  const greetingTitle = $('greeting-title');
  const greetingName = $('greeting-name');
  const metaTheme = $('theme-color-meta');

  const card = $('opening-card');
  const opening = $('opening');
  const openBtn = $('open-btn');
  const replayBtn = $('replay-btn');
  const soundToggle = $('sound-toggle');

  const editToggle = $('edit-toggle');
  const panel = $('edit-panel');
  const backdrop = $('edit-backdrop');
  const editClose = $('edit-close');
  const saveStatus = $('save-status');
  const resetBtn = $('reset-btn');
  const toast = $('toast');

  const inputs = {
    openingTitle: $('cfg-openingTitle'),
    openBtn: $('cfg-openBtn'),
    greeting: $('cfg-greeting'),
    name: $('cfg-name'),
  };
  const volumeInput = $('cfg-volume');
  const volumeOut = $('volume-out');
  const themeInputs = Array.from(document.querySelectorAll('input[name="cfg-theme"]'));
  const snowInputs = Array.from(document.querySelectorAll('input[name="cfg-snowSpeed"]'));

  /* 추가 문구 · 커스텀 항목 DOM */
  const customLinesEl = $('custom-lines');
  const customListEl = $('custom-list');
  const customEmptyEl = $('custom-empty');
  const customAddToggle = $('custom-add-toggle');
  const customForm = $('custom-form');
  const customLabelInput = $('custom-label');
  const customTextInput = $('custom-text');
  const customCancelBtn = $('custom-cancel');
  const customPresetBtns = Array.from(document.querySelectorAll('.preset-chip'));

  const state = {
    openingTitle: CFG.openingTitle.def,
    openBtn: CFG.openBtn.def,
    greeting: CFG.greeting.def,
    name: CFG.name.def,
    theme: CFG.theme.def,
    snowSpeed: CFG.snowSpeed.def,
    volume: CFG.volume.def,
  };

  /* ---------- 값 정리 / 적용 ---------- */
  function cleanText(raw, def) {
    const v = raw == null ? '' : String(raw);
    return v.trim() === '' ? def : v;
  }

  function applyText(name, raw) {
    const text = cleanText(raw, CFG[name].def);
    if (name === 'openingTitle') openingCopy.textContent = text;
    else if (name === 'openBtn') openBtnLabel.textContent = text;
    else if (name === 'greeting') greetingTitle.textContent = text;
    else if (name === 'name') {
      greetingName.textContent = text;
      greetingName.hidden = text.trim() === '';
    }
  }

  function applyDocTitle() {
    const greeting = cleanText(state.greeting, CFG.greeting.def);
    const name = cleanText(state.name, CFG.name.def);
    document.title = '🎄 ' + greeting + (name ? ' — ' + name : '');
  }

  function normalizeTheme(value) {
    return THEME_ALIAS[value] || null;
  }

  function normalizeSnowSpeed(value) {
    return SNOW_ALIAS[value] || null;
  }

  function applyTheme(value) {
    const theme = normalizeTheme(value) || CFG.theme.def;
    body.dataset.theme = theme;
    if (metaTheme) metaTheme.setAttribute('content', THEMES[theme].color);
    if (window.CardParticles) window.CardParticles.setTheme(theme);
    return theme;
  }

  function applySnowSpeed(value) {
    const mode = normalizeSnowSpeed(value) || CFG.snowSpeed.def;
    if (window.CardParticles) window.CardParticles.setSnowSpeed(mode);
    return mode;
  }

  function clampVolume(value) {
    const n = parseFloat(value);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 100;
  }

  function applyVolume(value) {
    const v = clampVolume(value);
    if (window.CardAudio) window.CardAudio.setVolume(v);
    return v;
  }

  function applyAll(cfg) {
    state.openingTitle = cfg.openingTitle;
    state.openBtn = cfg.openBtn;
    state.greeting = cfg.greeting;
    state.name = cfg.name;
    state.theme = applyTheme(cfg.theme);
    state.snowSpeed = applySnowSpeed(cfg.snowSpeed);
    state.volume = String(applyVolume(cfg.volume));
    TEXT_KEYS.forEach((name) => applyText(name, cfg[name]));
    applyDocTitle();
  }

  function loadCfg() {
    const cfg = {};
    Object.keys(CFG).forEach((name) => {
      const saved = store.get(CFG[name].key);
      cfg[name] = saved !== null ? saved : CFG[name].def;
    });
    cfg.theme = normalizeTheme(cfg.theme) || CFG.theme.def;
    cfg.snowSpeed = normalizeSnowSpeed(cfg.snowSpeed) || CFG.snowSpeed.def;
    cfg.volume = String(clampVolume(cfg.volume));
    return cfg;
  }

  function fillForm(cfg) {
    TEXT_KEYS.forEach((name) => {
      inputs[name].value = cfg[name] == null ? '' : String(cfg[name]);
    });
    themeInputs.forEach((input) => { input.checked = (input.value === cfg.theme); });
    snowInputs.forEach((input) => { input.checked = (input.value === cfg.snowSpeed); });
    volumeInput.value = String(cfg.volume);
    volumeOut.textContent = cfg.volume + '%';
  }

  /* =========================================================
     2-b. 추가 문구 · 커스텀 항목
          (cfg:custom:<id> 개별 키 + cfg:custom_index 배열 키)
     ========================================================= */
  const CUSTOM_INDEX_KEY = 'cfg:custom_index';
  const CUSTOM_PREFIX = 'cfg:custom:';
  const CUSTOM_MAX = 6;
  const CUSTOM_LABEL_MAX = 12;
  const CUSTOM_TEXT_MAX = 60;

  let customItems = [];
  let editingCustomId = null;
  let customFormOpen = false;

  function readCustomIndex() {
    const raw = store.get(CUSTOM_INDEX_KEY);
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr.filter((id) => typeof id === 'string' && id !== '');
    } catch (e) {
      return [];
    }
  }

  function writeCustomIndex(ids) {
    if (!ids.length) store.remove(CUSTOM_INDEX_KEY);
    else store.set(CUSTOM_INDEX_KEY, JSON.stringify(ids));
  }

  function cleanCustomLabel(raw) {
    return String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, CUSTOM_LABEL_MAX);
  }

  function cleanCustomText(raw) {
    return String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, CUSTOM_TEXT_MAX);
  }

  // 저장값은 JSON {"label":"P.S.","text":"..."} 형태. 순수 문자열도 받아 준다.
  function parseCustomItem(id, raw) {
    if (raw === null || raw === undefined) return null;
    let label = '';
    let text = '';
    try {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') {
        label = typeof obj.label === 'string' ? obj.label : '';
        text = typeof obj.text === 'string' ? obj.text : '';
      } else if (typeof obj === 'string') {
        text = obj;
      }
    } catch (e) {
      const rawText = String(raw).trim();
      // 깨진 JSON 조각은 버린다. 그 밖의 순수 문자열은 내용으로 받아 준다.
      if (rawText === '' || rawText.charAt(0) === '{' || rawText.charAt(0) === '[') return null;
      text = rawText;
    }
    label = cleanCustomLabel(label);
    text = cleanCustomText(text);
    if (!text) return null;
    return { id: id, label: label, text: text };
  }

  function loadCustomItems() {
    const ids = readCustomIndex();
    const taken = {};
    const items = [];
    ids.forEach((id) => {
      if (taken[id]) return;
      taken[id] = true;
      const item = parseCustomItem(id, store.get(CUSTOM_PREFIX + id));
      if (item && items.length < CUSTOM_MAX) items.push(item);
    });
    return items;
  }

  function newCustomId() {
    let id = '';
    do {
      id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    } while (store.get(CUSTOM_PREFIX + id) !== null);
    return id;
  }

  function makeEl(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }

  function makeBtn(cls, text, type) {
    const btn = makeEl('button', cls, text);
    btn.setAttribute('type', type || 'button');
    return btn;
  }

  /* ---------- 메인 인사 화면의 추가 문구 줄 ---------- */
  function renderCustomLines() {
    if (!customLinesEl) return;
    customLinesEl.textContent = '';
    customItems.forEach((item) => {
      const li = makeEl('li', 'custom-line');
      if (item.label) li.appendChild(makeEl('span', 'custom-line__label', item.label));
      li.appendChild(makeEl('span', 'custom-line__text', item.text));
      customLinesEl.appendChild(li);
    });
    customLinesEl.hidden = customItems.length === 0;
  }

  /* ---------- 편집 패널 목록 ---------- */
  function updateCustomToggle() {
    if (!customAddToggle) return;
    const full = customItems.length >= CUSTOM_MAX;
    customAddToggle.disabled = full;
    if (full) {
      customAddToggle.textContent = '+ 새 항목 추가 (' + CUSTOM_MAX + '개까지)';
    } else {
      customAddToggle.textContent = customFormOpen ? '− 추가 폼 닫기' : '+ 새 항목 추가';
    }
    customAddToggle.setAttribute('aria-expanded', customFormOpen && !full ? 'true' : 'false');
  }

  function buildCustomRow(item) {
    const row = makeEl('div', 'custom-item__view');
    const body = makeEl('div', 'custom-item__body');
    const name = item.label ? item.label + ' ' : '';
    if (item.label) body.appendChild(makeEl('span', 'custom-item__label', item.label));
    body.appendChild(makeEl('p', 'custom-item__text', item.text));
    row.appendChild(body);

    const actions = makeEl('div', 'custom-item__actions');
    const editBtn = makeBtn('custom-mini-btn', '수정', 'button');
    editBtn.setAttribute('aria-label', name + '내용 수정');
    editBtn.addEventListener('click', () => {
      editingCustomId = item.id;
      renderCustomList();
    });
    actions.appendChild(editBtn);

    const delBtn = makeBtn('custom-mini-btn custom-mini-btn--danger', '삭제', 'button');
    delBtn.setAttribute('aria-label', name + '삭제');
    delBtn.addEventListener('click', () => deleteCustomItem(item.id));
    actions.appendChild(delBtn);

    row.appendChild(actions);
    return row;
  }

  function buildCustomEditForm(item) {
    const form = makeEl('form', 'custom-edit-form');
    form.noValidate = true;

    const labelField = makeEl('label', 'field');
    labelField.appendChild(makeEl('span', 'field-label', '라벨 (선택)'));
    const labelInput = makeEl('input', 'field-input');
    labelInput.type = 'text';
    labelInput.maxLength = CUSTOM_LABEL_MAX;
    labelInput.value = item.label;
    labelInput.setAttribute('autocomplete', 'off');
    labelInput.setAttribute('spellcheck', 'false');
    labelInput.setAttribute('placeholder', 'P.S.');
    labelField.appendChild(labelInput);
    form.appendChild(labelField);

    const textField = makeEl('label', 'field');
    textField.appendChild(makeEl('span', 'field-label', '내용'));
    const textInput = makeEl('input', 'field-input');
    textInput.type = 'text';
    textInput.maxLength = CUSTOM_TEXT_MAX;
    textInput.value = item.text;
    textInput.setAttribute('autocomplete', 'off');
    textInput.setAttribute('spellcheck', 'false');
    textInput.setAttribute('placeholder', '덧붙이고 싶은 말을 적어 주세요');
    textField.appendChild(textInput);
    form.appendChild(textField);

    const actions = makeEl('div', 'custom-form-actions');
    actions.appendChild(makeBtn('custom-save-btn', '저장', 'submit'));
    const cancelBtn = makeBtn('custom-cancel-btn', '취소', 'button');
    cancelBtn.addEventListener('click', () => {
      editingCustomId = null;
      renderCustomList();
    });
    actions.appendChild(cancelBtn);
    form.appendChild(actions);

    form.addEventListener('submit', (e) => {
      if (e && e.preventDefault) e.preventDefault();
      const text = cleanCustomText(textInput.value);
      if (!text) {
        showToast('내용을 입력해 주세요');
        if (typeof textInput.focus === 'function') textInput.focus();
        return;
      }
      const idx = findCustomIndex(item.id);
      if (idx === -1) {
        editingCustomId = null;
        renderCustomList();
        return;
      }
      const updated = { id: item.id, label: cleanCustomLabel(labelInput.value), text: text };
      customItems[idx] = updated;
      store.set(CUSTOM_PREFIX + item.id, JSON.stringify({ label: updated.label, text: updated.text }));
      editingCustomId = null;
      renderCustomLines();
      renderCustomList();
      showToast('항목을 수정했어요');
      markSaved();
    });

    return form;
  }

  function findCustomIndex(id) {
    for (let i = 0; i < customItems.length; i++) {
      if (customItems[i].id === id) return i;
    }
    return -1;
  }

  function renderCustomList() {
    if (customListEl) {
      customListEl.textContent = '';
      customItems.forEach((item) => {
        const li = makeEl('li', 'custom-item');
        li.appendChild(editingCustomId === item.id ? buildCustomEditForm(item) : buildCustomRow(item));
        customListEl.appendChild(li);
      });
    }
    if (customEmptyEl) customEmptyEl.hidden = customItems.length > 0;
    updateCustomToggle();
  }

  /* ---------- 추가 / 삭제 / 되돌리기 ---------- */
  function saveNewCustomItem(label, text) {
    const id = newCustomId();
    const item = { id: id, label: label, text: text };
    customItems.push(item);
    store.set(CUSTOM_PREFIX + id, JSON.stringify({ label: label, text: text }));
    writeCustomIndex(customItems.map((it) => it.id));
    renderCustomLines();
    return item;
  }

  function deleteCustomItem(id) {
    const idx = findCustomIndex(id);
    if (idx === -1) return;
    customItems.splice(idx, 1);
    store.remove(CUSTOM_PREFIX + id);
    writeCustomIndex(customItems.map((it) => it.id));
    if (editingCustomId === id) editingCustomId = null;
    renderCustomLines();
    renderCustomList();
    showToast('항목을 삭제했어요');
    markSaved();
  }

  function clearCustomItems() {
    readCustomIndex().forEach((id) => store.remove(CUSTOM_PREFIX + id));
    store.keys().forEach((key) => {
      if (key === CUSTOM_INDEX_KEY || key.indexOf(CUSTOM_PREFIX) === 0) store.remove(key);
    });
    store.remove(CUSTOM_INDEX_KEY);
    customItems = [];
    editingCustomId = null;
    customFormOpen = false;
    if (customForm) customForm.hidden = true;
    if (customLabelInput) customLabelInput.value = '';
    if (customTextInput) customTextInput.value = '';
    syncPresetChips();
    renderCustomLines();
    renderCustomList();
  }

  /* ---------- 추가 폼 열기 / 닫기 ---------- */
  function syncPresetChips() {
    const current = customLabelInput ? cleanCustomLabel(customLabelInput.value) : '';
    customPresetBtns.forEach((btn) => {
      const on = current !== '' && btn.getAttribute('data-label') === current;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setCustomFormOpen(open) {
    customFormOpen = !!open;
    if (customForm) customForm.hidden = !customFormOpen;
    updateCustomToggle();
  }

  function openCustomForm() {
    if (customItems.length >= CUSTOM_MAX) {
      showToast('항목은 최대 ' + CUSTOM_MAX + '개까지 추가할 수 있어요');
      return;
    }
    if (customLabelInput) customLabelInput.value = '';
    if (customTextInput) customTextInput.value = '';
    syncPresetChips();
    setCustomFormOpen(true);
    if (customLabelInput && typeof customLabelInput.focus === 'function') customLabelInput.focus();
  }

  function closeCustomForm() {
    setCustomFormOpen(false);
  }

  if (customAddToggle) {
    customAddToggle.addEventListener('click', () => {
      if (customFormOpen) closeCustomForm();
      else openCustomForm();
    });
  }

  if (customForm) {
    customForm.addEventListener('submit', (e) => {
      if (e && e.preventDefault) e.preventDefault();
      if (customItems.length >= CUSTOM_MAX) {
        showToast('항목은 최대 ' + CUSTOM_MAX + '개까지 추가할 수 있어요');
        return;
      }
      const text = cleanCustomText(customTextInput.value);
      if (!text) {
        showToast('내용을 입력해 주세요');
        if (typeof customTextInput.focus === 'function') customTextInput.focus();
        return;
      }
      saveNewCustomItem(cleanCustomLabel(customLabelInput.value), text);
      if (customLabelInput) customLabelInput.value = '';
      if (customTextInput) customTextInput.value = '';
      syncPresetChips();
      setCustomFormOpen(false);
      renderCustomList();
      showToast('새 항목을 추가했어요');
      markSaved();
    });
  }

  if (customCancelBtn) customCancelBtn.addEventListener('click', closeCustomForm);

  if (customLabelInput) customLabelInput.addEventListener('input', syncPresetChips);

  customPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const label = btn.getAttribute('data-label') || '';
      if (!customLabelInput) return;
      if (cleanCustomLabel(customLabelInput.value) === label) customLabelInput.value = '';
      else customLabelInput.value = label;
      syncPresetChips();
      if (customTextInput && typeof customTextInput.focus === 'function') customTextInput.focus();
    });
  });

  /* ---------- 저장 표시 / 토스트 ---------- */
  let saveTimer = null;
  function markSaved() {
    if (!saveStatus) return;
    saveStatus.textContent = '저장했어요';
    saveStatus.classList.add('is-show');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveStatus.classList.remove('is-show'), 1400);
  }

  let toastTimer = null;
  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-show'), 1800);
  }

  /* =========================================================
     2. 편집 패널 바인딩
     ========================================================= */
  TEXT_KEYS.forEach((name) => {
    const input = inputs[name];
    if (!input) return;
    input.addEventListener('input', () => {
      const raw = input.value;
      state[name] = raw;
      applyText(name, raw);
      applyDocTitle();
      if (raw.trim() === '') store.remove(CFG[name].key);
      else store.set(CFG[name].key, raw);
      markSaved();
    });
  });

  themeInputs.forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      state.theme = applyTheme(input.value);
      store.set(CFG.theme.key, state.theme);
      markSaved();
    });
  });

  snowInputs.forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      state.snowSpeed = applySnowSpeed(input.value);
      store.set(CFG.snowSpeed.key, state.snowSpeed);
      markSaved();
    });
  });

  volumeInput.addEventListener('input', () => {
    const v = applyVolume(volumeInput.value);
    state.volume = String(v);
    volumeOut.textContent = v + '%';
    store.set(CFG.volume.key, String(v));
    markSaved();
  });

  resetBtn.addEventListener('click', () => {
    Object.keys(CFG).forEach((name) => store.remove(CFG[name].key));
    clearCustomItems();
    const defaults = {};
    Object.keys(CFG).forEach((name) => { defaults[name] = CFG[name].def; });
    applyAll(defaults);
    fillForm(defaults);
    showToast('기본값으로 되돌렸어요');
  });

  /* ---------- 시트 열기 / 닫기 ---------- */
  let panelOpen = false;
  let panelCloseTimer = null;

  function openPanel() {
    clearTimeout(panelCloseTimer);
    panelOpen = true;
    backdrop.hidden = false;
    panel.hidden = false;
    void panel.offsetWidth; // 트랜지션 시작용 reflow
    backdrop.classList.add('is-open');
    panel.classList.add('is-open');
    editToggle.setAttribute('aria-expanded', 'true');
  }

  function closePanel() {
    if (!panelOpen) return;
    panelOpen = false;
    panel.classList.remove('is-open');
    backdrop.classList.remove('is-open');
    editToggle.setAttribute('aria-expanded', 'false');
    panelCloseTimer = setTimeout(() => {
      if (panelOpen) return;
      panel.hidden = true;
      backdrop.hidden = true;
    }, 360);
  }

  editToggle.addEventListener('click', () => {
    if (panelOpen) closePanel();
    else openPanel();
  });
  editClose.addEventListener('click', closePanel);
  backdrop.addEventListener('click', closePanel);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panelOpen) closePanel();
  });

  /* =========================================================
     2-c. 3D 입체 연출 (오프닝 카드 기울기 · 메인 하늘섬 패럴랙스)
          - pointermove 로 목표 좌표(-1~1)를 잡고 rAF 에서 감쇠 보간
          - 손을 떼면 제자리로 돌아오며, 가만히 있을 땐 숨 쉬듯 미세하게 움직임
          - prefers-reduced-motion 이면 기울기·패럴랙스를 모두 끔
     ========================================================= */
  const motion = (() => {
    const TILT_MAX = 12;    // 최대 기울기 각도(deg)
    const TILT_RATE = 5.2;  // 기울기 감쇠 보간 속도(1/s)
    const PAR_RATE = 4.6;   // 패럴랙스 감쇠 보간 속도(1/s)
    const wrapEl = $('opening-card-wrap');
    const reduceMq = (typeof window.matchMedia === 'function')
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

    let reduced = !!(reduceMq && reduceMq.matches);
    let scene = 'opening';
    let running = false;
    let rafId = 0;
    let lastTs = 0;
    let time = 0;

    const target = { x: 0, y: 0 };        // pointer 목표 (-1 ~ 1)
    const tilt = { x: 0, y: 0 };          // 보간된 카드 기울기 좌표
    const par = { x: 0, y: 0 };           // 보간된 패럴랙스 좌표
    const anim = { y: 0, x: 0 };          // 자동 호흡 모션
    const written = { rx: null, ry: null, pos: null, alpha: null, px: null, py: null };

    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

    function writeVar(el, prop, value) {
      if (el && el.style && typeof el.style.setProperty === 'function') {
        el.style.setProperty(prop, value);
      }
    }

    function setTarget(ev) {
      if (reduced) return;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      const cx = (ev && typeof ev.clientX === 'number') ? ev.clientX : w / 2;
      const cy = (ev && typeof ev.clientY === 'number') ? ev.clientY : h / 2;
      target.x = clamp((cx / w - 0.5) * 2, -1, 1);
      target.y = clamp((cy / h - 0.5) * 2, -1, 1);
    }

    function release() {
      target.x = 0;
      target.y = 0;
    }

    function resetVars() {
      writeVar(wrapEl, '--tilt-x', '0deg');
      writeVar(wrapEl, '--tilt-y', '0deg');
      writeVar(card, '--sheen-pos', '50% 50%');
      writeVar(card, '--sheen-alpha', '0');
      writeVar(body, '--par-x', '0');
      writeVar(body, '--par-y', '0');
      if (window.CardParticles && typeof window.CardParticles.setParallax === 'function') {
        window.CardParticles.setParallax(0, 0);
      }
      written.rx = null; written.ry = null;
      written.pos = null; written.alpha = null;
      written.px = null; written.py = null;
    }

    function frame(ts) {
      if (!running) return;
      const now = (typeof ts === 'number') ? ts : 0;
      const dt = lastTs ? Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000)) : 0.016;
      lastTs = now;
      time += dt;

      // 1) pointer 목표로 부드럽게 감쇠 보간
      const kT = 1 - Math.exp(-dt * TILT_RATE);
      const kP = 1 - Math.exp(-dt * PAR_RATE);
      tilt.x += (target.x - tilt.x) * kT;
      tilt.y += (target.y - tilt.y) * kT;
      par.x += (target.x - par.x) * kP;
      par.y += (target.y - par.y) * kP;

      // 2) 가만히 있을 때 숨 쉬듯 미세하게 떠다니는 3D 모션
      const still = Math.max(0, 1 - Math.hypot(tilt.x, tilt.y) * 1.5);
      const breathTiltY = Math.sin(time * 2 * Math.PI / 6.4) * 0.22 * still;
      const breathTiltX = Math.sin(time * 2 * Math.PI / 8.6 + 1.1) * 0.13 * still;
      const breathe = 1 + Math.sin(time * 2 * Math.PI / 5.2) * 0.04;

      // 3) 오프닝 카드: 기울기 + 광택
      const openingActive = scene === 'opening' && !(card && card.classList.contains('is-open'));
      let nx = 0, ny = 0;
      if (openingActive) {
        nx = clamp(tilt.x + breathTiltY, -1, 1);  // 좌우 (rotateY)
        ny = clamp(tilt.y + breathTiltX, -1, 1);  // 상하 (rotateX)
      }
      const ry = -nx * TILT_MAX;   // 오른쪽을 가리키면 오른쪽이 가까워지게
      const rx = ny * TILT_MAX;    // 아래를 가리키면 아래쪽이 가까워지게

      if (written.ry === null || Math.abs(ry - written.ry) > 0.02) {
        writeVar(wrapEl, '--tilt-y', ry.toFixed(2) + 'deg');
        written.ry = ry;
      }
      if (written.rx === null || Math.abs(rx - written.rx) > 0.02) {
        writeVar(wrapEl, '--tilt-x', rx.toFixed(2) + 'deg');
        written.rx = rx;
      }

      // 광택(shimmer): 기울기 방향으로 하이라이트가 따라 움직이고, 기울수록 밝아짐
      const posX = 50 + nx * 30;
      const posY = 50 + ny * 24;
      const posKey = posX.toFixed(1) + '% ' + posY.toFixed(1) + '%';
      const alpha = openingActive ? (0.28 + Math.min(1, Math.hypot(nx, ny)) * 0.4) * breathe : 0;
      if (written.pos !== posKey) {
        writeVar(card, '--sheen-pos', posKey);
        written.pos = posKey;
      }
      if (written.alpha === null || Math.abs(alpha - written.alpha) > 0.01) {
        writeVar(card, '--sheen-alpha', alpha.toFixed(3));
        written.alpha = alpha;
      }

      // 4) 메인 화면: 하늘섬·문구·하늘 배경이 서로 다른 폭으로 움직이는 패럴랙스
      const driftX = Math.sin(time * 2 * Math.PI / 9.5) * 0.12 * still;
      const driftY = Math.cos(time * 2 * Math.PI / 11.5) * 0.08 * still;
      const px = clamp(par.x + driftX, -1.2, 1.2);
      const py = clamp(par.y + driftY, -1.2, 1.2);
      if (written.px === null || Math.abs(px - written.px) > 0.002 || Math.abs(py - written.py) > 0.002) {
        writeVar(body, '--par-x', px.toFixed(4));
        writeVar(body, '--par-y', py.toFixed(4));
        if (window.CardParticles && typeof window.CardParticles.setParallax === 'function') {
          window.CardParticles.setParallax(px, py);
        }
        written.px = px;
        written.py = py;
      }

      rafId = requestAnimationFrame(frame);
    }

    function start() {
      if (running || reduced) return;
      running = true;
      lastTs = 0;
      rafId = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      rafId = 0;
    }

    function onReduceChange() {
      reduced = !!(reduceMq && reduceMq.matches);
      if (reduced) {
        stop();
        release();
        resetVars();
      } else {
        start();
      }
    }

    function init() {
      if (typeof window.addEventListener === 'function') {
        window.addEventListener('pointermove', setTarget, { passive: true });
        window.addEventListener('pointerdown', setTarget, { passive: true });
        window.addEventListener('pointerup', release, { passive: true });
        window.addEventListener('pointercancel', release, { passive: true });
        window.addEventListener('pointerleave', release, { passive: true });
        window.addEventListener('blur', release);
      }
      if (document && typeof document.addEventListener === 'function') {
        document.addEventListener('pointerleave', release, { passive: true });
      }
      if (reduceMq) {
        if (typeof reduceMq.addEventListener === 'function') reduceMq.addEventListener('change', onReduceChange);
        else if (typeof reduceMq.addListener === 'function') reduceMq.addListener(onReduceChange);
      }
      if (reduced) resetVars();
      else start();
    }

    function setSceneMode(name) {
      scene = name || 'opening';
    }

    return {
      init: init,
      setScene: setSceneMode,
      release: release,
    };
  })();

  /* =========================================================
     3. 장면 전환 타임라인
     ========================================================= */
  const TRANSITION_MS = 2850;
  let timers = [];
  let busy = false;
  let preferSound = true;

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }
  function later(fn, ms) {
    timers.push(setTimeout(fn, ms));
  }
  function setScene(scene) {
    body.dataset.scene = scene;
    motion.setScene(scene);
    if (window.CardParticles) window.CardParticles.onScene(scene);
  }

  function openCard() {
    if (busy) return;
    busy = true;
    clearTimers();

    card.classList.add('is-open');
    setScene('transition');
    soundToggle.hidden = false;
    if (preferSound) window.CardAudio.start();
    else window.CardAudio.syncButton();

    window.CardParticles.burstSparkles();
    later(() => window.CardParticles.spawnShooting({ dir: -1 }), 300);
    later(() => window.CardParticles.spawnShooting({ dir: 1 }), 900);
    later(() => window.CardParticles.spawnShooting({ dir: -1 }), 1500);
    later(() => window.CardParticles.spawnShooting({ dir: 1 }), 2050);
    later(() => window.CardParticles.spawnShooting({ dir: -1 }), 2450);

    later(() => {
      setScene('main');
      busy = false;
    }, TRANSITION_MS);
  }

  function replay() {
    clearTimers();
    busy = false;

    preferSound = window.CardAudio.isOn();
    window.CardAudio.stop();
    soundToggle.hidden = true;

    setScene('opening');

    // 카드·오프닝 진입 애니메이션 즉시 초기화
    card.classList.add('reset-instant');
    card.classList.remove('is-open');
    opening.classList.remove('enter');
    window.CardParticles.clearSparkles();
    void card.offsetWidth; // reflow
    card.classList.remove('reset-instant');
    requestAnimationFrame(() => opening.classList.add('enter'));
  }

  openBtn.addEventListener('click', openCard);
  replayBtn.addEventListener('click', replay);

  /* =========================================================
     4. 시작
     ========================================================= */
  if (window.CardParticles) window.CardParticles.init();
  motion.init();

  const initial = loadCfg();
  applyAll(initial);
  fillForm(initial);

  customItems = loadCustomItems();
  renderCustomLines();
  renderCustomList();

  window.CardAudio.syncButton();
  opening.classList.add('enter');
  setScene('opening');
})();
