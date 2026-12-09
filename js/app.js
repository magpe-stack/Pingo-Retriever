/* Pingo Retriever — interface, persistência, PWA. Depende de PingoCatalog, PingoEngine, PingoAudio. */
(function () {
  'use strict';

  var E = window.PingoEngine, C = window.PingoCatalog, A = window.PingoAudio, SN = window.PingoSensors, SO = window.PingoSocial, QR = window.PingoQR;
  var APP_VERSION = '1.3.0';
  var LS_STATE = 'pingo-retriever:state:v1';
  var LS_SETTINGS = 'pingo-retriever:settings:v1';
  var ASSET_CACHE = 'pingo-emoji-v1'; // mesmo nome usado em sw.js
  var GAME_MS = 20000, GAME_TARGET = 10;

  var THEMES = [
    { id: 'original', name: 'Original', native: 'light', c: ['#E5E9F0', '#D8DEE9', '#1E293B', '#3B82F6'] },
    { id: 'noturno', name: 'Noturno Jaraguá', native: 'dark', c: ['#0F172A', '#1E293B', '#F1F5F9', '#38BDF8'] },
    { id: 'papel', name: 'Papel Jornal', native: 'light', c: ['#F4EFE6', '#EAE2D3', '#1C1917', '#B45309'] },
    { id: 'aquarela', name: 'Aquarela Botânica', native: 'light', c: ['#EEF4EC', '#DCE8D8', '#1B3320', '#2E7D32'] },
    { id: 'neon', name: 'Neon Arcade', native: 'dark', c: ['#12091F', '#211138', '#FDF4FF', '#F43F5E'] },
    { id: 'cafe', name: 'Café Torrado', native: 'light', c: ['#F7EFE6', '#EBD9C6', '#2C1810', '#8C4A27'] },
    { id: 'oceano', name: 'Oceano Profundo', native: 'dark', c: ['#081C24', '#103240', '#E0FBFC', '#00B4D8'] },
    { id: 'por', name: 'Pôr do Sol Urbano', native: 'light', c: ['#FFF1E6', '#FDE2CE', '#2B1E19', '#E85D04'] }
  ];
  var THEME_BY_ID = {}; THEMES.forEach(function (t) { THEME_BY_ID[t.id] = t; });
  var MODES = ['system', 'light', 'dark', 'native'];

  var CALL_TEXT = {
    hunger: 'Pingo está com fome!', happy: 'Pingo quer brincar!', dirty: 'Pingo precisa de uma limpeza!',
    sick: 'Pingo não está bem…', tantrum: 'Pingo está fazendo birra!', sleepy: 'Pingo está com sono.',
    light: 'Apague a luz para o Pingo dormir.', cold: 'Pingo está com frio!', walk: 'Pingo quer passear!',
    thirst: 'Pingo está com sede!', groom: 'Pingo precisa de uma escovada!', vetcare: 'Pingo precisa ir ao veterinário!',
    lonely: 'Pingo quer colo e companhia!', bored: 'Pingo está entediado!', train: 'Pingo quer treinar!'
  };
  function ct(k) { return (CALL_TEXT[k] || '').replace(/Pingo/g, state.pet.name || 'Pingo'); }
  var CALL_ICON = { hunger: '🍖', happy: '🎾', dirty: '💩', sick: '🤒', tantrum: '💢', sleepy: '😴', light: '💡', cold: '🥶', walk: '🦮', thirst: '💧', groom: '🪮', vetcare: '🩺', lonely: '🤗', bored: '🥱', train: '🛡️' };
  var CAUSE_TEXT = { age: 'velhice — foi brincar nas estrelas', sick: 'doença', neglect: 'falta de cuidados' };
  var EVENT_TEXT = { event: 'chegou uma surpresa', dream: 'teve um sonho', hatch: 'nasceu', evolve: 'evoluiu', sleep: 'dormiu', wake: 'acordou', poop: 'fez cocô', sick: 'ficou doente', tantrum: 'fez birra', end: 'partiu' };
  var STAGE_SCALE = { egg: 1, baby: 0.62, child: 0.78, teen: 0.92, adult: 1.05, senior: 0.98 };

  // Subconjuntos dos mesmos 107 emojis para contextos específicos (tontura, calor, frio).
  var EXTRA = { dizzy: ['1f974', '1f635_200d_1f4ab', '1f635'], hot: ['1f975', '1fae0'], cold: ['1f976', '1f636_200d_1f32b'] };
  function groupCodes(gid) { if (EXTRA[gid]) return EXTRA[gid]; var g = C.byGroup[gid]; return g ? g.codes : null; }

  var validCodes = {}; C.ALL.forEach(function (i) { validCodes[i.code] = 1; });

  /* ---------------- Utilidades ---------------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function fmtDateTime(t) { var d = new Date(t); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' ' + hhmm(t); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  };
  var storageOk = true;

  var reducedQuery = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function reduced() { return !!reducedQuery.matches; }

  /* ---------------- Estado e configurações ---------------- */
  var settings = loadSettings();
  var state = loadState();

  function loadSettings() {
    var d = { theme: 'original', mode: 'system', text: 'normal', mute: false, vibrate: true, notify: false, sensors: { weather: false, motion: false, battery: true, light: false, mic: false } };
    try {
      var s = JSON.parse(store.get(LS_SETTINGS) || '{}');
      if (THEME_BY_ID[s.theme]) d.theme = s.theme;
      if (MODES.indexOf(s.mode) >= 0) d.mode = s.mode;
      if (['normal', 'large', 'xlarge'].indexOf(s.text) >= 0) d.text = s.text;
      ['mute', 'vibrate', 'notify'].forEach(function (k) { if (typeof s[k] === 'boolean') d[k] = s[k]; });
      if (s.sensors && typeof s.sensors === 'object') Object.keys(d.sensors).forEach(function (k) { if (typeof s.sensors[k] === 'boolean') d.sensors[k] = s.sensors[k]; });
    } catch (e) { /* usa padrão */ }
    return d;
  }
  function saveSettings() { if (!store.set(LS_SETTINGS, JSON.stringify(settings))) storageOk = false; }

  function loadState() {
    var now = Date.now(), raw = store.get(LS_STATE);
    if (raw) {
      try { return E.sanitize(JSON.parse(raw), now, validCodes, true).state; }
      catch (e) { store.set(LS_STATE + ':corrupt', raw); }
    }
    var s = E.defaultState(now);
    E.addLog(s, now, 'birth', 'Um ovo misterioso apareceu.');
    return s;
  }

  var lastAutosave = 0;
  function persist() {
    var payload = { app: E.APP_ID, version: E.FORMAT_VERSION, state: state };
    var ok = store.set(LS_STATE, JSON.stringify(payload));
    if (!ok) storageOk = false;
    lastAutosave = Date.now();
    var chip = $('#saveChip');
    chip.textContent = ok ? '💾 ' + hhmm(lastAutosave) : '⚠ sem salvar';
    chip.classList.toggle('warn', !ok);
    chip.title = ok ? 'Último salvamento automático neste aparelho' : 'O navegador bloqueou o armazenamento local. Use Salvar arquivo para não perder o progresso.';
  }

  /* ---------------- Tema ---------------- */
  var schemeMQ = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : { matches: false };
  function resolveScheme() {
    var t = THEME_BY_ID[settings.theme];
    if (settings.mode === 'light' || settings.mode === 'dark') return settings.mode;
    if (settings.mode === 'native') return t.native;
    return schemeMQ.matches ? 'dark' : 'light';
  }
  function applyTheme() {
    var r = document.documentElement;
    r.dataset.theme = settings.theme; r.dataset.scheme = resolveScheme(); r.dataset.text = settings.text;
    var bg = getComputedStyle(document.body).getPropertyValue('--bg').trim();
    var m = $('meta[name="theme-color"]'); if (m && bg) m.setAttribute('content', bg);
    $('#btnScheme').setAttribute('aria-label', 'Alternar entre tema claro e escuro (agora: ' + (r.dataset.scheme === 'dark' ? 'escuro' : 'claro') + ')');
    syncSettingsUI();
  }
  if (schemeMQ.addEventListener) schemeMQ.addEventListener('change', function () { if (settings.mode === 'system') applyTheme(); });

  /* ---------------- Toasts e fala ---------------- */
  function toast(msg, opts) {
    opts = opts || {};
    var t = el('div', 'toast'); t.appendChild(el('span', null, msg));
    if (opts.action) { var b = el('button', null, opts.action.label); b.type = 'button'; b.onclick = function () { t.remove(); opts.action.fn(); }; t.appendChild(b); }
    $('#toasts').appendChild(t);
    setTimeout(function () { t.remove(); }, opts.ms || 5200);
  }
  var bubbleT = 0;
  function say(msg, o) {
    o = o || {};
    if (msg) {
      var b = $('#bubble'); b.textContent = msg; b.hidden = false;
      clearTimeout(bubbleT); bubbleT = setTimeout(function () { b.hidden = true; }, o.ms || 3200);
      $('#live').textContent = msg;
    }
    if (o.emotion) { showGroup(o.emotion, o.ms || 3200); curMood.faceAt = 0; } // depois da reação, volta à emoção da causa
  }
  function vibrate(p) {
    if (!settings.vibrate) return;
    try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* silencioso */ }
  }

  /* ---------------- Emojis animados ---------------- */
  var refs = {};
  var failed = {};              // códigos cujo .webp não carregou (usa emoji Unicode)
  var bags = {};                // "saco embaralhado" por emoção: sorteia sem repetir até esgotar
  var lastCode = null, faceToken = 0, holdUntil = 0, animOverride = null, animT = 0;
  var staticCache = {}, staticOrder = [];

  function pickCode(gid) {
    var codes = groupCodes(gid); if (!codes) return null;
    var bag = bags[gid];
    if (!bag || !bag.length) {
      var pool = codes.filter(function (c) { return !failed[c]; });
      if (!pool.length) pool = codes;
      bag = shuffle(pool);
      if (bag.length > 1 && bag[bag.length - 1] === lastCode) { var x = bag.pop(); bag.unshift(x); }
      bags[gid] = bag;
    }
    return bag.pop();
  }

  /** Primeiro quadro do .webp como imagem estática (usado com prefers-reduced-motion). */
  function staticUrl(item) {
    if (staticCache[item.code]) return Promise.resolve(staticCache[item.code]);
    return fetch(item.file).then(function (r) { if (!r.ok) throw new Error('http'); return r.blob(); })
      .then(function (b) { return createImageBitmap(b); })
      .then(function (bmp) {
        var cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
        cv.getContext('2d').drawImage(bmp, 0, 0);
        return new Promise(function (res, rej) { cv.toBlob(function (bl) { bl ? res(bl) : rej(new Error('blob')); }, 'image/webp', 0.9); });
      })
      .then(function (bl) {
        var u = URL.createObjectURL(bl);
        staticCache[item.code] = u; staticOrder.push(item.code);
        if (staticOrder.length > 24) { var old = staticOrder.shift(); URL.revokeObjectURL(staticCache[old]); delete staticCache[old]; }
        return u;
      });
  }
  function resolveUrl(item) {
    if (!reduced()) return Promise.resolve(item.file);
    return staticUrl(item).catch(function () { return item.file; });
  }
  function preload(url) {
    return new Promise(function (res, rej) {
      var im = new Image(), to = setTimeout(function () { rej('timeout'); }, 6000);
      im.onload = function () { clearTimeout(to); res(); };
      im.onerror = function () { clearTimeout(to); rej('error'); };
      im.src = url;
    });
  }
  function markSeen(code) {
    if (state.seen.indexOf(code) < 0) { state.seen.push(code); updateAlbumCount(); }
  }
  function showCode(code) {
    var item = C.byCode[code]; if (!item) return Promise.resolve();
    var token = ++faceToken, chain = Promise.resolve(null);
    if (!failed[code]) {
      chain = resolveUrl(item).then(function (u) { return preload(u).then(function () { return u; }); })
        .catch(function (e) { if (e !== 'timeout') failed[code] = 1; return null; });
    }
    return chain.then(function (url) {
      if (token !== faceToken) return;
      lastCode = code; markSeen(code);
      if (state.pet.stage === 'egg') return;
      if (url) { refs.petImg.src = url; refs.petImg.hidden = false; refs.petFallback.hidden = true; }
      else { refs.petFallback.textContent = item.char; refs.petFallback.hidden = false; refs.petImg.hidden = true; }
    });
  }
  function showGroup(gid, holdMs) {
    if (state.pet.stage === 'egg') return;
    var code = pickCode(gid); if (!code) return;
    if (holdMs) holdUntil = Date.now() + holdMs;
    showCode(code);
  }

  /** Humor persistente: vem do estado real (E.mood). Só muda de emoção quando a causa muda. */
  var curMood = { key: '', since: 0, faceAt: 0, g: null };
  var MOOD_MIN_MS = 12000, FACE_SWAP_MS = 30000;
  function currentMood() {
    return E.mood(state, Date.now(), { env: envCat(), prev: curMood.g });
  }
  function moodCategory() { return currentMood().key; }
  function refreshMood(force) {
    var now = Date.now();
    if (now < holdUntil && force !== 'hard') return;
    var m = currentMood();
    if (state.pet.stage === 'egg') { curMood = { key: m.key, since: now, faceAt: now, g: m.g }; return; }
    var changed = m.key !== curMood.key;
    if (changed && !force && curMood.key && m.level < 3 && now - curMood.since < MOOD_MIN_MS) return; // não "pisca" entre emoções
    if (changed || force && !curMood.key) {
      var first = !curMood.key;
      curMood = { key: m.key, since: now, faceAt: now, g: m.g };
      showGroup(m.g);
      if (!first && m.text && !game.active) say(m.text, { ms: 3500 });
    } else if (force === 'hard') {
      curMood.faceAt = now; showGroup(m.g);
    } else if (now - curMood.faceAt > FACE_SWAP_MS) {
      curMood.faceAt = now; showGroup(m.g);      // mesma emoção, outra carinha do mesmo grupo
    }
  }

  /* ---------------- Cenários ---------------- */
  var SCENE_BY_ACT = { meal: 'kitchen', snack: 'kitchen', water: 'kitchen', treat: 'kitchen', clean: 'bathroom', bath: 'bathroom', brush: 'bathroom',
    vet: 'clinic', medicine: 'clinic', walk: 'street', play: 'yard', train: 'yard' };
  var sceneHold = { name: null, until: 0 }, curScene = '', sceneT = 0;
  function holdScene(act, ms) { var n = SCENE_BY_ACT[act]; if (n) { sceneHold = { name: n, until: Date.now() + (ms || 15000) }; } }
  function sceneName() {
    var p = state.pet;
    if (p.ended || p.stage === 'egg') return 'room';
    if (p.sleeping) return 'bedroom';
    if (game.active) return 'yard';
    if (sceneHold.name && Date.now() < sceneHold.until) return sceneHold.name;
    return 'room';
  }
  function applyScene() {
    var n = sceneName(), sc = $('#scene');
    refs.screen.classList.toggle('raining', envCat() === 'rain');
    if (n === curScene) return;
    var first = !curScene; curScene = n;
    if (first || reduced()) { sc.dataset.scene = n; return; }
    sc.classList.add('fade'); clearTimeout(sceneT);
    sceneT = setTimeout(function () { sc.dataset.scene = curScene; sc.classList.remove('fade'); }, 200);
  }

  function baseAnim() { var p = state.pet; return p.ended ? 'idle' : p.sleeping ? 'sleep' : p.sick ? 'sick' : 'idle'; }
  function applyAnim() { refs.pet.className = 'pet a-' + (animOverride || baseAnim()); }
  function setAnim(name, ms) {
    animOverride = name; applyAnim(); clearTimeout(animT);
    if (name) animT = setTimeout(function () { animOverride = null; applyAnim(); }, ms || 1500);
  }

  var walkT = 0;
  function walk() {
    var p = state.pet, w = refs.screen.clientWidth;
    if (Date.now() - lastTiltAt < 3000) { walkT = setTimeout(walk, 1500); return; }
    var x = (p.stage === 'egg' || p.sleeping || p.ended || game.active || reduced()) ? 0 : rnd(-0.26, 0.26) * w;
    refs.pet.style.setProperty('--x', Math.round(x) + 'px');
    walkT = setTimeout(walk, rnd(4500, 8500));
  }

  /* ---------------- Renderização ---------------- */
  var lastAlertKey = '', lastPoops = -1;
  function daypart(t) { var h = new Date(t).getHours(); return h >= 7 && h < 17 ? 'day' : (h >= 17 && h < 19) || h === 6 ? 'dusk' : 'night'; }

  function renderLevels(egg) {
    var p = state.pet, lv = E.levelsOf(p), O = E.overall(p), ov = O.score, rd = Math.round(E.readiness(p));
    var low = E.LEVELS.filter(function (d) { return lv[d.id] < 25; }).length;
    $('#lvSum').textContent = egg ? '' : '🛡️ ' + Math.round(p.work) + ' · geral ' + ov + (low ? ' · ⚠ ' + low : '');
    var dlg = $('#dlgLevels');
    if (!dlg.open) return;
    $('#lvIntro').textContent = 'Bem-estar geral: ' + ov + '/100 (' + O.tier + ') · Prontidão para o trabalho: ' + rd + '/100 (disciplina, saúde, energia e higiene).';
    var box = $('#lvList'), fam = '', html = '';
    E.LEVELS.forEach(function (d) {
      if (d.fam !== fam) { fam = d.fam; html += '<h3 class="lv-fam">' + fam + '</h3>'; }
      var v = Math.round(lv[d.id]);
      html += '<div class="lv-row' + (v < 25 ? ' low' : '') + '"><div class="lv-head"><span aria-hidden="true">' + d.ico + '</span><b>' + d.label + '</b><span class="lv-v">' + v + '</span></div>' +
        '<div class="bar" role="meter" aria-label="' + d.label + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + v + '" style="--v:' + v + '%"><i></i></div>' +
        '<p class="lv-note"><span>▲ ' + d.up + '</span><span>▼ ' + d.down + '</span></p></div>';
    });
    box.innerHTML = html;
  }
  function render() {
    var p = state.pet, now = Date.now(), egg = p.stage === 'egg';
    // Cabeçalho
    $('#genBadge').textContent = '· Geração ' + (state.gen || p.gen);
    $('#petNameLabel').textContent = p.name;
    $('#btnCard').setAttribute('aria-label', 'Carteirinha: Pingo Retriever, chamado ' + p.name + '. Toque para abrir');
    // Tela
    var dp = daypart(now);
    refs.screen.dataset.daypart = dp;
    $('#skyIcon').textContent = dp === 'day' ? '☀️' : dp === 'dusk' ? '🌇' : '🌙';
    refs.screen.classList.toggle('lights-off', !p.lightOn && !egg);
    refs.screen.classList.toggle('is-sleeping', !!p.sleeping && !p.ended);
    refs.pet.dataset.form = p.form;
    refs.pet.style.setProperty('--pet-scale', STAGE_SCALE[p.stage] || 1);
    applyScene();
    updateEvent();
    refs.egg.hidden = !egg;
    if (egg) { refs.petImg.hidden = true; refs.petFallback.hidden = true; }
    refs.pet.setAttribute('aria-label', egg ? 'Ovo de ' + p.name : 'Pingo Retriever ' + p.name + ', ' + E.STAGE_INFO[p.stage].label.toLowerCase());
    applyAnim();

    // Cocôs
    if (p.poops !== lastPoops) {
      refs.poops.textContent = '';
      for (var i = 0; i < p.poops; i++) refs.poops.appendChild(el('span', null, '💩'));
      lastPoops = p.poops;
    }

    // Chamados
    var keys = Object.keys(p.calls);
    var key = keys.join(',');
    if (key !== lastAlertKey) {
      refs.alerts.textContent = '';
      keys.forEach(function (k) {
        var s = el('span', 'alert-ico', CALL_ICON[k]); s.setAttribute('role', 'img'); s.setAttribute('aria-label', ct(k)); s.title = ct(k);
        refs.alerts.appendChild(s);
      });
      lastAlertKey = key;
      document.title = (keys.length ? '(!) ' : '') + 'Pingo Retriever';
      try { if (navigator.setAppBadge) { keys.length ? navigator.setAppBadge(keys.length) : navigator.clearAppBadge(); } } catch (e) { /* badge é opcional */ }
    }

    // Informações
    if (egg) {
      var left = Math.max(0, p.hatchAt - now);
      $('#stageLabel').textContent = 'Ovo · choca em ' + Math.floor(left / 60000) + ':' + pad(Math.floor(left / 1000) % 60) + ' (toque no ovo!)';
      $('#weightLabel').textContent = '—';
    } else {
      $('#stageLabel').textContent = E.STAGE_INFO[p.stage].label + ' · ' + E.FORMS[p.form].label + ' · ' + E.fmtAge(p.ageMin);
      $('#weightLabel').textContent = '⚖ ' + E.fmtWeight(p.weight);
    }

    // Medidores
    $('.stats').style.opacity = egg ? '.45' : '1';
    ['hunger', 'happy', 'energy', 'hygiene', 'health', 'discipline'].forEach(function (k) {
      var v = Math.round(p[k]), m = $('.meter[data-stat="' + k + '"]');
      m.classList.toggle('low', !egg && v < 25);
      var bar = $('.bar', m); bar.style.setProperty('--v', (egg ? 0 : v) + '%');
      bar.setAttribute('aria-valuenow', v); bar.setAttribute('aria-valuetext', v + ' de 100');
      $('#v-' + k).textContent = egg ? '—' : v;
    });

    renderLevels(egg);

    // Ações
    $$('.act[data-call]').forEach(function (b) {
      var cs = (b.dataset.call || '').split(' '), on = cs.some(function (c) { return c && p.calls[c]; });
      b.classList.toggle('needed', !!(on && !p.ended));
    });
    $$('.act.cat').forEach(function (b) {
      var grid = document.querySelector('.drawer-grid[data-cat="' + b.dataset.menu + '"]');
      b.classList.toggle('needed', !!(grid && grid.querySelector('.act.needed')));
    });
    var lb = $('.act[data-act="light"]'); lb.setAttribute('aria-pressed', String(p.lightOn));
    $('#lightLabel').textContent = p.lightOn ? 'Luz acesa' : 'Luz apagada';
    $('#sleepLabel').textContent = p.sleeping ? 'Acordar' : 'Dormir';

    // Fim de vida
    var ec = $('#endcard');
    if (p.ended && ec.hidden) {
      $('#endText').textContent = p.name + ' se foi: ' + CAUSE_TEXT[p.ended.cause] + '. Viveu ' + E.fmtAge(p.ageMin) + '.';
      ec.hidden = false;
    } else if (!p.ended && !ec.hidden) ec.hidden = true;

    var ll = E.lastLog(state), tk = ll ? '📖 ' + hhmm(ll.t) + ' · ' + ll.m : '';
    if (tk !== lastTicker) { $('#ticker').textContent = tk; lastTicker = tk; }
    refreshMood(false);
  }
  var lastTicker = '';

  function updateAlbumCount() { $('#albumCount').textContent = state.seen.length + '/' + C.ALL.length; }

  /* ---------------- Ações do jogador ---------------- */
  function react(res) {
    if (res.sound) A.play(res.sound);
    vibrate(res.ok ? 15 : [60, 40, 60]);
    say(res.msg, { emotion: res.emotion });
    if (res.ok) { if (res.emotion !== 'sleep') setAnim('hop', 1800); }
    else if (res.emotion === 'anger') setAnim('shake', 1400);
  }

  var ACT_TITLES = { feed: 'Alimentar', care: 'Cuidados', love: 'Empatia', fun: 'Diversão', routine: 'Rotina' };
  function openActs(cat, opener) {
    var d = $('#dlgActs');
    $$('.drawer-grid').forEach(function (g) { g.hidden = g.dataset.cat !== cat; });
    $('#tActs').textContent = ACT_TITLES[cat] || 'Ações';
    $$('dialog[open]').forEach(function (x) { if (x !== d) x.close(); });
    if (!d.open) d.showModal();
  }
  function closeActs() { var d = $('#dlgActs'); if (d.open) d.close(); }

  function doAction(act) {
    A.unlock();
    tick();
    var now = Date.now(), res;
    switch (act) {
      case 'meal': res = E.feed(state, 'meal', now); break;
      case 'snack': res = E.feed(state, 'snack', now); break;
      case 'clean': res = E.clean(state, now); break;
      case 'medicine': res = E.medicine(state, now); break;
      case 'discipline': res = E.discipline(state, now); break;
      case 'light': res = E.toggleLight(state, now); break;
      case 'sleep': res = E.toggleSleep(state, now); break;
      case 'bath': res = E.bath(state, now); break;
      case 'water': res = E.water(state, now); break;
      case 'treat': res = E.treat(state, now); break;
      case 'vet': res = E.vet(state, now); break;
      case 'brush': res = E.brush(state, now); break;
      case 'blanket': res = E.blanket(state, now); break;
      case 'walk': res = E.walk(state, now); break;
      case 'music': res = E.music(state, now); break;
      case 'hug': res = E.hug(state, now); break;
      case 'train': res = E.train(state, now); break;
      case 'talk': res = E.talk(state, now); break;
      case 'pet': res = E.stroke(state, now); if (res.ok) spawnHearts(); break;
      case 'name': closeActs(); openDialog('dlgCard'); return;
      case 'play': closeActs(); startGame(); return;
      case 'fetch': closeActs(); startFetch(); return;
    }
    holdScene(act);
    closeActs();
    if (res) react(res);
    persist(); render(); refreshMood(true);
  }

  /* ---------------- Minijogo: Pega-Bola ---------------- */
  var game = { active: false, score: 0, endAt: 0, ticker: 0, spawnT: 0, closeT: 0, mode: 'ball', token: 0, cleanupRound: null };

  var FETCH_OBJS = ['🎾', '🦴', '🪵', '🧸'], FETCH_NAMES = { '🎾': 'a bola', '🦴': 'o osso', '🪵': 'o graveto', '🧸': 'o brinquedo' };
  function wait(ms) { return new Promise(function (r) { setTimeout(r, reduced() ? Math.min(ms, 30) : ms); }); }
  function fly(node, from, to, ms, arc) {
    var dur = reduced() ? 30 : ms;
    var mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - (arc || 0) };
    var a = node.animate([{ transform: 'translate(' + from.x + 'px,' + from.y + 'px)' }, { transform: 'translate(' + mid.x + 'px,' + mid.y + 'px)', offset: arc ? 0.5 : 0.5 }, { transform: 'translate(' + to.x + 'px,' + to.y + 'px)' }], { duration: dur, easing: 'ease-in-out', fill: 'forwards' });
    return a.finished.catch(function () { /* cancelado */ });
  }
  function startFetch() {
    var c = E.canPlay(state.pet);
    if (!c.ok) { react(c); return; }
    var token = ++game.token, F = refs.gameField, fw, fh, home;
    game.active = true; game.mode = 'fetch'; game.score = 0;
    refs.game.hidden = false; refs.gameResult.hidden = true; F.textContent = ''; F.className = 'game-field fetch';
    F.setAttribute('aria-label', 'Campo da Busca do Retriever. Arraste para arremessar, ou use as setas e Enter.');
    refs.screen.classList.add('fetching'); curScene = ''; applyScene();
    var rounds = E.FETCH_ROUNDS, target = E.FETCH_TARGET;
    $('#gameScore').textContent = '0 / ' + target; $('#gameTime').textContent = '1/' + rounds;
    A.play('click'); showGroup('fun', 90000);
    var src = refs.petImg.hidden ? null : refs.petImg.src, fb = refs.petFallback.textContent;
    var order = shuffle(FETCH_OBJS); order.push(FETCH_OBJS[Math.floor(Math.random() * FETCH_OBJS.length)]);
    var hint = el('div', 'fetch-hint', 'Arraste para longe de você para arremessar'); F.appendChild(hint);
    var runner = el('div', 'fetch-runner'); if (src) { var im = el('img', 'face'); im.src = src; im.alt = ''; runner.appendChild(im); } else runner.textContent = fb || '🐶';
    F.appendChild(runner);
    var alive = function () { return game.active && game.token === token; };
    function measure() { var r = F.getBoundingClientRect(); fw = r.width; fh = r.height; home = { x: fw * 0.5, y: fh * 0.8 }; }
    function put(n, p, dx, dy) { n.style.transform = 'translate(' + (p.x - dx) + 'px,' + (p.y - dy) + 'px)'; }
    measure(); put(runner, home, 20, 20);
    var round = 0;
    function newRound() {
      if (!alive()) return;
      if (round >= rounds) return endFetch();
      measure();
      $('#gameTime').textContent = (round + 1) + '/' + rounds;
      var obj = order[round], rad = Math.max(26, Math.min(fw, fh) * 0.15);
      var tg = el('div', 'fetch-target'); tg.style.setProperty('--r', rad + 'px');
      var T = { x: rnd(0.18, 0.82) * fw, y: rnd(0.14, 0.48) * fh }; tg.style.left = T.x + 'px'; tg.style.top = T.y + 'px'; F.appendChild(tg);
      var o = el('div', 'fetch-obj', obj); put(o, home, 14, 14); F.appendChild(o);
      hint.textContent = 'Arremesse ' + FETCH_NAMES[obj] + ' no alvo'; $('#live').textContent = 'Lançamento ' + (round + 1) + ' de ' + rounds + ': arremesse ' + FETCH_NAMES[obj];
      var aim = el('div', 'fetch-aim'), mark = el('div', 'fetch-land'); aim.hidden = mark.hidden = true; F.appendChild(aim); F.appendChild(mark);
      var maxR = Math.hypot(fw * 0.5, fh * 0.7), land = { x: home.x, y: home.y - fh * 0.3 }, drag = null, thrown = false;
      function clampP(p) { return { x: Math.max(fw * 0.06, Math.min(fw * 0.94, p.x)), y: Math.max(fh * 0.1, Math.min(fh * 0.84, p.y)) }; }
      function show(p) {
        var dx = p.x - home.x, dy = p.y - home.y, len = Math.hypot(dx, dy);
        aim.hidden = mark.hidden = false; aim.style.left = home.x + 'px'; aim.style.top = home.y + 'px'; aim.style.width = len + 'px'; aim.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
        mark.style.left = p.x + 'px'; mark.style.top = p.y + 'px';
      }
      function cleanup() { F.removeEventListener('pointerdown', down); F.removeEventListener('pointermove', move); F.removeEventListener('pointerup', up); F.removeEventListener('pointercancel', cancel); document.removeEventListener('keydown', key, true); }
      function down(ev) { if (thrown || !alive()) return; var r = F.getBoundingClientRect(); drag = { x: ev.clientX - r.left, y: ev.clientY - r.top }; try { F.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ } }
      function move(ev) { if (!drag || thrown) return; var r = F.getBoundingClientRect(); var p = { x: ev.clientX - r.left, y: ev.clientY - r.top }; land = clampP({ x: home.x + (p.x - drag.x) * 2.2, y: home.y + (p.y - drag.y) * 2.2 }); show(land); }
      function up() { if (!drag || thrown) return; drag = null; if (Math.hypot(land.x - home.x, land.y - home.y) < 24 || aim.hidden) { hint.textContent = 'Arraste para longe de você para arremessar'; aim.hidden = mark.hidden = true; return; } go(); }
      function cancel() { drag = null; aim.hidden = mark.hidden = true; }
      function key(ev) {
        if (!alive() || thrown) return;
        var step = Math.max(10, fw * 0.06), k = ev.key, used = true;
        if (k === 'ArrowLeft') land.x -= step; else if (k === 'ArrowRight') land.x += step; else if (k === 'ArrowUp') land.y -= step; else if (k === 'ArrowDown') land.y += step;
        else if (k === 'Enter' || k === ' ') { if (aim.hidden) show(land); else { ev.preventDefault(); ev.stopPropagation(); return go(); } }
        else used = false;
        if (used) { ev.preventDefault(); ev.stopPropagation(); land = clampP(land); show(land); }
      }
      async function go() {
        if (thrown) return; thrown = true; cleanup(); hint.textContent = '';
        var power = Math.min(1, Math.hypot(land.x - home.x, land.y - home.y) / maxR);
        var err = Math.hypot(land.x - T.x, land.y - T.y) / rad, fp = E.fetchPoints(power, err);
        aim.hidden = mark.hidden = true; A.play('click'); vibrate(15);
        var f1 = fly(o, { x: home.x - 14, y: home.y - 14 }, { x: land.x - 14, y: land.y - 14 }, 650, 60 + power * 80);
        await wait(120); if (!alive()) return;
        var f2 = fly(runner, { x: home.x - 20, y: home.y - 20 }, { x: land.x - 20, y: land.y - 20 }, 750, 0);
        await f1; await f2; if (!alive()) return;
        A.play('catch'); await wait(150); if (!alive()) return;
        o.getAnimations().forEach(function (a) { a.cancel(); });
        var back = [fly(runner, { x: land.x - 20, y: land.y - 20 }, { x: home.x - 20, y: home.y - 20 }, 850, 0), fly(o, { x: land.x - 14, y: land.y - 34 }, { x: home.x - 14, y: home.y - 34 }, 850, 0)];
        await Promise.all(back); if (!alive()) return;
        game.score += fp.pts; $('#gameScore').textContent = game.score + ' / ' + target;
        var pop = el('div', 'fetch-pop', fp.label + (fp.pts ? ' +' + fp.pts : '')); F.appendChild(pop); $('#live').textContent = fp.label + ', ' + fp.pts + ' pontos';
        if (fp.acc >= 2) { A.play('win'); showGroup('fun', 2500); setAnim('hop', 700); } else if (fp.pts === 0) A.play('lose');
        await wait(900); if (!alive()) return;
        [tg, o, pop, aim, mark].forEach(function (n) { n.remove(); });
        round++; newRound();
      }
      F.addEventListener('pointerdown', down); F.addEventListener('pointermove', move); F.addEventListener('pointerup', up); F.addEventListener('pointercancel', cancel);
      document.addEventListener('keydown', key, true);
      game.cleanupRound = cleanup;
    }
    function endFetch() {
      game.cleanupRound = null; stopGameTimers(); F.textContent = ''; F.className = 'game-field';
      refs.screen.classList.remove('fetching');
      tick();
      var res = E.fetchResult(state, Date.now(), game.score);
      refs.gameResult.textContent = res.msg + ' ' + (res.ok && game.score >= E.FETCH_TARGET ? '🏆' : ''); refs.gameResult.hidden = false;
      A.play(res.sound); vibrate(game.score >= E.FETCH_TARGET ? [60, 40, 60, 40, 120] : 30);
      showGroup(res.emotion, 3500); setAnim(game.score >= E.FETCH_TARGET ? 'hop' : null, 1800);
      persist(); render(); curScene = ''; applyScene();
      game.closeT = setTimeout(closeGame, 2600);
    }
    newRound();
  }

  function startGame() {
    var c = E.canPlay(state.pet);
    if (!c.ok) { react(c); return; }
    game.active = true; game.mode = 'ball'; game.score = 0; game.endAt = Date.now() + GAME_MS;
    refs.gameField.className = 'game-field'; refs.gameField.setAttribute('aria-label', 'Campo do Pega-Bola');
    refs.game.hidden = false; refs.gameResult.hidden = true; refs.gameField.textContent = '';
    $('#gameScore').textContent = '0 / ' + GAME_TARGET; $('#gameTime').textContent = Math.round(GAME_MS / 1000);
    A.play('click'); showGroup('fun', GAME_MS + 500); setAnim('hop', 700);
    applyScene();
    game.ticker = setInterval(gameTick, 200);
    spawnBall();
  }
  function spawnBall() {
    if (!game.active) return;
    if (refs.gameField.children.length < 3) addBall();
    game.spawnT = setTimeout(spawnBall, rnd(520, 950));
  }
  function addBall() {
    var b = el('button', 'ball', '🎾'); b.type = 'button'; b.setAttribute('aria-label', 'Pegar a bolinha');
    b.style.left = rnd(12, 88).toFixed(1) + '%'; b.style.top = rnd(14, 84).toFixed(1) + '%';
    b.addEventListener('click', function () {
      if (!game.active || !b.isConnected) return;
      b.remove(); game.score++;
      $('#gameScore').textContent = game.score + ' / ' + GAME_TARGET;
      A.play('catch'); vibrate(10); setAnim('hop', 600);
      if (game.score % 4 === 0) showGroup(game.score % 8 === 0 ? 'joy' : 'fun', GAME_MS);
    });
    refs.gameField.appendChild(b);
    setTimeout(function () { b.remove(); }, 1500);
  }
  function stopGameTimers() { game.active = false; game.token++; clearInterval(game.ticker); clearTimeout(game.spawnT); if (game.cleanupRound) { game.cleanupRound(); game.cleanupRound = null; } }
  function gameTick() {
    var left = Math.max(0, Math.ceil((game.endAt - Date.now()) / 1000));
    $('#gameTime').textContent = left;
    if (Date.now() >= game.endAt) finishGame();
  }
  function finishGame() {
    stopGameTimers(); refs.gameField.textContent = '';
    tick();
    var res = E.playResult(state, Date.now(), game.score, GAME_TARGET);
    refs.gameResult.textContent = res.msg; refs.gameResult.hidden = false;
    A.play(res.sound); vibrate(res.ok && game.score >= GAME_TARGET ? [60, 40, 60, 40, 120] : 30);
    showGroup(res.emotion, 3500); setAnim(game.score >= GAME_TARGET ? 'hop' : null, 1800);
    persist(); render();
    game.closeT = setTimeout(closeGame, 2300);
  }
  function closeGame() { clearTimeout(game.closeT); refs.game.hidden = true; refs.gameResult.hidden = true; applyScene(); }
  function quitGame() {
    if (!game.active && refs.game.hidden) return;
    stopGameTimers(); refs.gameField.textContent = ''; refs.gameField.className = 'game-field'; refs.screen.classList.remove('fetching'); closeGame();
    say('Brincadeira interrompida.', { emotion: 'curious' });
  }

  /* ---------------- Passagem do tempo ---------------- */
  var notifiedAt = {};
  function snap(p) { return { hunger: p.hunger, happy: p.happy, energy: p.energy, hygiene: p.hygiene, health: p.health, stage: p.stage }; }
  function fmtGap(ms) { return E.fmtAge(ms / 60000); }

  function tick() {
    var now = Date.now();
    if (now < state.lastTick) { state.lastTick = now; return; } // relógio voltou: não pune nem recompensa
    var before = snap(state.pet), callsBefore = Object.keys(state.pet.calls);
    var res = E.advance(state, state.lastTick, now, { tempC: (settings.sensors.weather && active.weather && env.tempC != null) ? env.tempC : null });
    var offline = res.gapMs >= 3 * 60000;
    if (offline) welcomeBack(res, before); else handleEvents(res.events);
    if (offline && state.pet.ended) handleEvents(res.events.filter(function (e) { return e.k === 'end'; }));
    var fresh = Object.keys(state.pet.calls).filter(function (k) { return callsBefore.indexOf(k) < 0; });
    if (fresh.length && !state.pet.ended) onNewCalls(fresh, offline);
    if (!game.active || offline) { /* nada extra */ }
  }

  function handleEvents(evs) {
    evs.forEach(function (e) {
      switch (e.k) {
        case 'event': A.play('alert'); vibrate([40, 40, 40]); say(e.text, { emotion: 'surprise', ms: 4500 }); setAnim('hop', 900); break;
        case 'dream': say('💭 ' + e.text, { emotion: 'joy', ms: 5000 }); break;
        case 'hatch': A.play('hatch'); vibrate([100, 60, 100]); setAnim('evolve', 1700); refs.pet.style.setProperty('--x', '0px'); say('Eu nasci! 🎉', { emotion: 'surprise', ms: 4000 }); break;
        case 'evolve': A.play('evolve'); vibrate([100, 60, 100, 60, 200]); setAnim('evolve', 1700); say('Evoluí: ' + E.STAGE_INFO[e.stage].label + '!', { emotion: 'surprise', ms: 4500 }); toast('✨ Pingo evoluiu para ' + E.STAGE_INFO[e.stage].label + '!'); break;
        case 'sleep': A.play('sleep'); say('Zzz…', { emotion: 'sleep', ms: 2500 }); break;
        case 'wake': say('Bom dia!', { emotion: 'joy', ms: 2500 }); break;
        case 'poop': say('Opa! Fiz cocô.', { emotion: 'surprise', ms: 2500 }); break;
        case 'sick': A.play('alert'); say('Não me sinto bem…', { emotion: 'fear', ms: 3500 }); break;
        case 'tantrum': A.play('alert'); vibrate([80, 60, 80]); say('Hmpf! Quero do meu jeito!', { emotion: 'anger', ms: 3500 }); setAnim('shake', 1400); break;
        case 'end': A.play('lose'); render(); refreshMood('hard'); break;
      }
    });
    if (evs.length) persist();
  }

  function onNewCalls(keys, offline) {
    if (!document.hidden && !offline) {
      A.play('alert'); vibrate([60, 40, 60]);
      if (!refs.bubble.hidden) return;
      say(ct(keys[0]), { ms: 3000 });
    } else {
      keys.forEach(notifyCall);
    }
  }

  /* ---------------- Eventos raros, achados e sequência de dias ---------------- */
  var lastEventKey = '';
  function updateEvent() {
    var ev = state.event, now = Date.now(), p = state.pet, btn = $('#eventBtn'), fx = $('#eventFx');
    if (ev && now >= ev.until) { state.event = null; ev = null; persist(); }
    var key = ev ? ev.k + ev.at : '';
    if (ev && !p.ended && p.stage !== 'egg') {
      var info = E.EVENT_INFO[ev.k];
      if (key !== lastEventKey) {
        $('#eventIco').textContent = info.ico; $('#eventLabel').textContent = info.label;
        fx.dataset.kind = ev.k; fx.textContent = ''; fx.appendChild(el('span', null, ev.k === 'treasure' ? '🕳️' : ev.k === 'gift' ? '🎁' : ev.k === 'birthday' ? '🎂' : ev.k === 'star' ? '🌠' : ''));
        refs.screen.dataset.event = ev.k; btn.setAttribute('aria-label', info.text + ' ' + info.label);
      }
      btn.hidden = false; btn.disabled = !!p.sleeping;
    } else {
      btn.hidden = true; fx.textContent = ''; delete fx.dataset.kind; delete refs.screen.dataset.event;
    }
    lastEventKey = key;
  }
  function claimEvent() {
    A.unlock(); tick();
    var r = E.claimEvent(state, Date.now());
    react(r);
    if (r.ok) {
      spawnHearts(); vibrate([30, 40, 30, 40, 60]);
      if (r.find) toast(r.find.ico + ' ' + r.find.name + (r.find.isNew ? ' · novo na coleção!' : ' · +1 na coleção'), { ms: 5000 });
    }
    persist(); render(); refreshMood(true);
  }
  function checkStreak() {
    var s = E.touchStreak(state, Date.now());
    if (!s) return;
    if (s.milestone) { A.play('win'); toast('🏅 ' + s.count + ' dias seguidos! Ganhou uma medalha e um presente.', { ms: 7000 }); }
    else if (s.up) toast('🔥 ' + s.count + ' dias seguidos com ' + state.pet.name + '!', { ms: 4500 });
    persist();
  }
  function fillFinds() {
    var g = $('#findsGrid'); g.textContent = '';
    var ids = Object.keys(E.FINDS), have = 0;
    ids.forEach(function (id) {
      var f = E.FINDS[id], n = state.finds[id] || 0; if (n) have++;
      var d = el('div', 'find' + (n ? '' : ' locked'));
      d.appendChild(el('span', 'fi', n ? f.ico : '❔')); d.appendChild(el('b', null, n ? f.name : '???')); d.appendChild(el('span', null, n ? '×' + n : 'não achado'));
      g.appendChild(d);
    });
    $('#findsCount').textContent = have + '/' + ids.length;
  }

  function welcomeBack(res, before) {
    var p = state.pet, parts = [];
    var counts = {};
    res.events.forEach(function (e) { counts[e.k] = (counts[e.k] || 0) + 1; });
    Object.keys(counts).forEach(function (k) { if (EVENT_TEXT[k]) parts.push(EVENT_TEXT[k] + (counts[k] > 1 ? ' ×' + counts[k] : '')); });
    var d = function (k, label) { return label + ' ' + Math.round(before[k]) + '→' + Math.round(p[k]); };
    var msg = 'Bem-vindo de volta! Você ficou fora por ' + fmtGap(res.gapMs) + '. ' +
      d('hunger', 'Fome(saciedade)') + ' · ' + d('happy', 'Diversão') + ' · ' + d('energy', 'Energia') + ' · ' + d('hygiene', 'Higiene') +
      (parts.length ? '. Aconteceu: ' + parts.join(', ') + '.' : '.');
    toast(msg, { ms: 9000 });
    persist(); refreshMood(true);
  }

  /* ---------------- Notificações locais ---------------- */
  function notifyCall(key) {
    if (!settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    var now = Date.now(); if (notifiedAt[key] && now - notifiedAt[key] < 15 * 60000) return;
    notifiedAt[key] = now;
    var opts = { body: ct(key), tag: 'pingo-' + key, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', lang: 'pt-BR' };
    var viaSW = navigator.serviceWorker && navigator.serviceWorker.ready
      ? navigator.serviceWorker.ready.then(function (reg) { return reg.showNotification('Pingo Retriever', opts); }) : Promise.reject();
    viaSW.catch(function () { try { new Notification('Pingo Retriever', opts); } catch (e) { /* sem suporte */ } });
  }
  function updateNotifyUI() {
    var btn = $('#btnNotify'), note = $('#notifyNote');
    var base = 'Os avisos aparecem quando o Pingo precisar de você e o app estiver aberto em segundo plano. Sem servidor, o navegador não deixa um app totalmente fechado se auto-acordar.';
    if (!('Notification' in window)) { btn.disabled = true; btn.textContent = '🔕 Notificações indisponíveis'; note.textContent = 'Este navegador não suporta notificações. ' + base; return; }
    if (Notification.permission === 'denied') { btn.disabled = true; btn.textContent = '🔕 Bloqueadas pelo navegador'; note.textContent = 'Libere nas configurações do site (cadeado na barra de endereço) e recarregue. ' + base; return; }
    btn.disabled = false;
    var on = settings.notify && Notification.permission === 'granted';
    btn.textContent = on ? '🔔 Notificações ativadas — tocar para desativar' : '🔔 Ativar notificações';
    note.textContent = base;
  }
  function toggleNotify() {
    if (!('Notification' in window)) return;
    if (settings.notify && Notification.permission === 'granted') { settings.notify = false; saveSettings(); updateNotifyUI(); return; }
    Notification.requestPermission().then(function (perm) {
      settings.notify = perm === 'granted'; saveSettings(); updateNotifyUI();
      toast(settings.notify ? 'Notificações ativadas.' : 'Permissão não concedida.');
    }).catch(function () { toast('Não foi possível pedir permissão.'); });
  }

  /* ---------------- Diálogos ---------------- */
  var opener = null;
  function openDialog(id) {
    var d = document.getElementById(id); if (!d || d.open) return;
    opener = document.activeElement;
    if (opener && opener.closest && opener.closest('#dlgMenu')) opener = $('#btnMenu');
    $$('dialog[open]').forEach(function (x) { if (x !== d && x.id !== 'dlgConfirm') x.close(); });
    if (id === 'dlgShare') fillShare();
    if (id === 'dlgStatus') fillStatus();
    if (id === 'dlgDiary') fillDiary();
    if (id === 'dlgAlbum') fillAlbum();
    if (id === 'dlgCard') fillCard();
    if (id === 'dlgPanel') updateStreakChip();
    if (id === 'dlgAlbum') fillFinds();
    if (id === 'dlgAbout') $('#appVersion2').textContent = APP_VERSION;
    if (id === 'dlgSettings') syncSettingsUI();
    d.showModal();
  }
  function fillCard() {
    var p = state.pet, G = $('#idcGrid'); G.textContent = '';
    function row(k, v) { G.appendChild(el('dt', null, k)); G.appendChild(el('dd', null, v)); }
    $('#idcNumber').textContent = 'Nº ' + p.id.toUpperCase();
    row('Raça', 'Pingo Retriever');
    row('Nome', p.name + (p.named ? '' : ' (padrão)'));
    row('Geração', String(state.gen || p.gen));
    row('Nascimento', new Date(p.bornAt).toLocaleDateString('pt-BR'));
    row('Estágio', E.STAGE_INFO[p.stage].label);
    row('Forma', p.stage === 'egg' ? '—' : E.FORMS[p.form].label);
    row('Idade', p.stage === 'egg' ? 'ainda no ovo' : E.fmtAge(p.ageMin));
    row('Dias seguidos', (state.streak.count || 0) + ' (melhor: ' + (state.streak.best || 0) + ')');
    row('Coleção', Object.keys(state.finds).length + ' de ' + Object.keys(E.FINDS).length + ' achados');
    $('#nameInput').value = p.named ? p.name : '';
    $('#nameInput').placeholder = p.name;
  }
  function submitName(ev) {
    ev.preventDefault();
    var r = E.rename(state, Date.now(), $('#nameInput').value);
    if (!r.ok) { toast(r.msg); A.play('alert'); return; }
    persist(); render(); fillCard(); A.play('win'); toast(r.msg); react(r);
  }
  function fillStatus() {
    var p = state.pet, L = $('#statusList'); L.textContent = '';
    function row(k, v) { L.appendChild(el('dt', null, k)); L.appendChild(el('dd', null, v)); }
    row('Nome', p.name);
    row('Estágio', E.STAGE_INFO[p.stage].label);
    row('Forma', p.stage === 'egg' ? '—' : 'Retriever ' + E.FORMS[p.form].label);
    row('Idade', p.stage === 'egg' ? 'ainda no ovo' : E.fmtAge(p.ageMin));
    row('Peso', p.stage === 'egg' ? '—' : E.fmtWeight(p.weight) + ' (ideal ' + E.fmtWeight(E.idealWeight(p)) + ')');
    row('Geração', String(state.gen || p.gen));
    row('Nascimento do ovo', fmtDateTime(p.bornAt));
    row('Refeições / lanches', p.stats.meals + ' / ' + p.stats.snacks);
    row('Brincadeiras (vitórias)', p.stats.games + ' (' + p.stats.wins + ')');
    row('Limpezas / remédios', p.stats.cleans + ' / ' + p.stats.pills);
    row('Erros de cuidado', String(p.careMistakes));
    row('Estado', p.ended ? 'Foi embora' : p.sick ? 'Doente' : p.sleeping ? 'Dormindo' : 'Bem');
    var H = $('#historyList'); H.textContent = '';
    if (!state.history.length) H.appendChild(el('li', 'diary-empty', 'Nenhuma ainda.'));
    state.history.slice().reverse().forEach(function (h) {
      H.appendChild(el('li', null, 'Geração ' + h.gen + ' — ' + String(h.days).replace('.', ',') + ' dias · ' + E.FORMS[h.form].label + ' · ' + CAUSE_TEXT[h.cause]));
    });
  }
  function fillDiary() {
    var o = $('#diaryList'); o.textContent = '';
    var sm = E.daySummary(state, Date.now()), parts = [];
    [['meal', 'refeição', 'refeições'], ['snack', 'lanche', 'lanches'], ['game', 'brincadeira', 'brincadeiras'], ['pet', 'carinho', 'carinhos'], ['poop', 'cocô', 'cocôs'], ['clean', 'limpeza', 'limpezas'], ['sleep', 'soneca', 'sonecas'], ['visit', 'visita', 'visitas'], ['sick', 'doença', 'doenças']]
      .forEach(function (x) { if (sm[x[0]]) parts.push(sm[x[0]] + ' ' + (sm[x[0]] > 1 ? x[2] : x[1])); });
    $('#diarySummary').textContent = 'Hoje: ' + (parts.length ? parts.join(' · ') : 'nada ainda.');
    if (!state.log.length) { o.appendChild(el('li', 'diary-empty', 'Ainda não aconteceu nada.')); return; }
    state.log.slice().reverse().forEach(function (e) {
      var li = el('li'); var t = el('time', null, fmtDateTime(e.t)); t.setAttribute('datetime', new Date(e.t).toISOString());
      li.appendChild(t); li.appendChild(el('span', null, e.m)); o.appendChild(li);
    });
  }
  var albumIO = null;
  function fillAlbum() {
    var wrap = $('#albumGroups'); wrap.textContent = '';
    if (albumIO) albumIO.disconnect();
    albumIO = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var img = en.target; albumIO.unobserve(img);
        var item = C.byCode[img.dataset.code];
        resolveUrl(item).then(function (u) { img.src = u; });
      });
    }, { root: $('#dlgAlbum .sheet-body'), rootMargin: '120px' }) : null;
    $('#albumHint').textContent = 'Você descobriu ' + state.seen.length + ' de ' + C.ALL.length + ' emoções do Pingo. Toque numa descoberta para o Pingo fazer essa carinha.';
    C.GROUPS.forEach(function (g) {
      var sec = el('section', 'album-group');
      var got = g.codes.filter(function (c) { return state.seen.indexOf(c) >= 0; }).length;
      sec.appendChild(el('h4', null, g.name + ' · ' + got + '/' + g.codes.length));
      var grid = el('div', 'album-grid');
      g.items.forEach(function (it) {
        var seen = state.seen.indexOf(it.code) >= 0;
        var b = el('button', 'album-tile' + (seen ? '' : ' locked')); b.type = 'button';
        if (!seen) { b.textContent = '?'; b.disabled = true; b.setAttribute('aria-label', 'Emoção ainda não descoberta'); }
        else if (failed[it.code]) { b.textContent = it.char; b.setAttribute('aria-label', 'Emoção descoberta ' + it.char); }
        else {
          var img = el('img'); img.alt = ''; img.decoding = 'async'; img.dataset.code = it.code;
          img.onerror = function () { failed[it.code] = 1; b.textContent = it.char; };
          b.appendChild(img); b.setAttribute('aria-label', 'Emoção descoberta ' + it.char);
          if (albumIO) albumIO.observe(img); else resolveUrl(it).then(function (u) { img.src = u; });
        }
        if (seen) b.onclick = function () { $('#dlgAlbum').close(); if (state.pet.stage !== 'egg') { holdUntil = Date.now() + 5000; showCode(it.code); } };
        grid.appendChild(b);
      });
      sec.appendChild(grid); wrap.appendChild(sec);
    });
  }

  function confirmDialog(o) {
    return new Promise(function (resolve) {
      var d = $('#dlgConfirm'), ok = $('#cOk'), cancel = $('#cCancel'), timer = 0, done = false;
      $('#cTitle').textContent = o.title; $('#cText').textContent = o.text; ok.textContent = o.ok || 'Confirmar'; ok.className = 'btn ' + (o.primary ? 'primary' : 'danger');
      function finish(v) { if (done) return; done = true; clearInterval(timer); d.close(); resolve(v); }
      ok.onclick = function () { finish(true); }; cancel.onclick = function () { finish(false); };
      d.oncancel = function (e) { e.preventDefault(); finish(false); };
      if (o.delay) {
        var left = o.delay; ok.disabled = true; ok.textContent = (o.ok || 'Confirmar') + ' (' + left + ')';
        timer = setInterval(function () { left--; if (left <= 0) { clearInterval(timer); ok.disabled = false; ok.textContent = o.ok || 'Confirmar'; } else ok.textContent = (o.ok || 'Confirmar') + ' (' + left + ')'; }, 1000);
      } else ok.disabled = false;
      d.showModal(); cancel.focus();
    });
  }

  /* ---------------- Ajustes (UI) ---------------- */
  function buildThemeGrid() {
    var g = $('#themeGrid'); g.textContent = '';
    THEMES.forEach(function (t) {
      var b = el('button', 'theme-btn'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.theme = t.id;
      var sw = el('span', 'swatch'); sw.setAttribute('aria-hidden', 'true');
      t.c.forEach(function (c) { var i = el('i'); i.style.background = c; sw.appendChild(i); });
      b.appendChild(sw); b.appendChild(el('span', null, t.name));
      b.onclick = function () { settings.theme = t.id; saveSettings(); applyTheme(); };
      g.appendChild(b);
    });
  }
  function syncSettingsUI() {
    $$('#themeGrid .theme-btn').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.theme === settings.theme)); });
    $$('#modeSeg button').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.mode === settings.mode)); });
    $$('#textSeg button').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.text === settings.text)); });
    $('#optMute').checked = settings.mute; $('#optVibrate').checked = settings.vibrate;
    var mb = $('#btnMute'); mb.setAttribute('aria-pressed', String(settings.mute));
    mb.setAttribute('aria-label', settings.mute ? 'Ativar sons (modo silencioso ligado)' : 'Silenciar sons');
    mb.firstChild.textContent = settings.mute ? '🔇' : '🔊';
    var vib = !!navigator.vibrate; $('#optVibrate').disabled = !vib;
    $('#vibNote').textContent = vib ? '' : '(indisponível neste aparelho)';
    updateNotifyUI(); updateSaveNote(); updateInstallUI();
    $('#appVersion').textContent = APP_VERSION;
    syncSensorUI();
    $('#storageNote').textContent = storageOk ? 'progresso salvo automaticamente neste aparelho' : '⚠ armazenamento local bloqueado — use Salvar';
  }
  function setMute(m) {
    settings.mute = !!m; A.setMuted(settings.mute); saveSettings(); syncSettingsUI();
    if (!settings.mute) { A.unlock(); A.play('click'); }
  }

  /* ---------------- Salvar / Abrir arquivo ---------------- */
  function idb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('pingo-retriever', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  function idbGet(k) { return idb().then(function (db) { return new Promise(function (res, rej) { var q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; }); }); }
  function idbSet(k, v) { return idb().then(function (db) { return new Promise(function (res, rej) { var tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = function () { rej(tx.error); }; }); }); }

  function downloadBlob(json, name) {
    var url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  async function writeWithHandle(json, name, today) {
    var rec = null; try { rec = await idbGet('savefile'); } catch (e) { /* sem IDB */ }
    if (rec && rec.date === today && rec.handle) {
      try {
        var perm = await rec.handle.queryPermission({ mode: 'readwrite' });
        if (perm !== 'granted') perm = await rec.handle.requestPermission({ mode: 'readwrite' });
        if (perm === 'granted') { var w0 = await rec.handle.createWritable(); await w0.write(json); await w0.close(); return 'overwrite'; }
      } catch (e) { /* arquivo movido/apagado ou permissão negada: escolhe de novo */ }
    }
    var handle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Save do Pingo Retriever', accept: { 'application/json': ['.json'] } }] });
    var w = await handle.createWritable(); await w.write(json); await w.close();
    try { await idbSet('savefile', { date: today, handle: handle }); } catch (e) { /* ignora */ }
    return 'new';
  }
  async function saveFile() {
    A.unlock(); tick();
    var now = Date.now(), today = E.localDate(now), name = 'pingo-retriever-' + today + '.json';
    var sameDay = state.save.date === today, prev = { date: state.save.date, at: state.save.at, rev: state.save.rev };
    state.save = { date: today, at: now, rev: sameDay ? prev.rev + 1 : 1 };
    var payload = {
      app: E.APP_ID, version: E.FORMAT_VERSION, savedAt: new Date(now).toISOString(), fileName: name,
      settings: { theme: settings.theme, mode: settings.mode }, state: state
    };
    var json = JSON.stringify(payload, null, 2), method = null;
    try {
      if (window.showSaveFilePicker) method = await writeWithHandle(json, name, today);
      else { downloadBlob(json, name); method = 'download'; }
    } catch (e) {
      if (e && e.name === 'AbortError') { state.save = prev; toast('Salvamento cancelado.'); return; }
      try { downloadBlob(json, name); method = 'download'; }
      catch (e2) { state.save = prev; toast('Não foi possível salvar o arquivo: ' + (e2 && e2.message ? e2.message : 'erro desconhecido')); return; }
    }
    persist(); updateSaveNote();
    if (method === 'overwrite') toast('Arquivo de hoje atualizado (revisão ' + state.save.rev + ').');
    else if (method === 'new') toast('Salvo como ' + name + '.');
    else toast(sameDay
      ? 'Baixado de novo como ' + name + '. O Chrome pode nomear como “(1)”: apague o antigo e fique com este (revisão ' + state.save.rev + ').'
      : 'Salvo em Downloads como ' + name + '.', { ms: 8000 });
  }
  function updateSaveNote() {
    var s = state.save, today = E.localDate(Date.now()), t = $('#saveNote');
    var last = s.date ? 'Último arquivo: ' + (s.date === today ? 'hoje' : s.date) + ' às ' + hhmm(s.at) + ' · revisão ' + s.rev + '.' : 'Nenhum arquivo salvo ainda.';
    var how = window.showSaveFilePicker
      ? ' Neste navegador, o primeiro “Salvar” do dia pede o local e os seguintes substituem o mesmo arquivo pingo-retriever-AAAA-MM-DD.json.'
      : ' Este navegador só permite baixar: o app usa o mesmo nome do dia, mas o Chrome pode renomear para “(1)” se o arquivo já existir. A revisão acima indica qual é o mais recente.';
    t.textContent = last + how;
  }
  function openFile(file) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast('Arquivo grande demais para ser um save do Pingo.'); return; }
    file.text().then(function (txt) {
      var parsed; try { parsed = JSON.parse(txt); } catch (e) { throw new Error('O arquivo não é um JSON válido.'); }
      var res = E.sanitize(parsed, Date.now(), validCodes, false);
      return confirmDialog({ title: 'Abrir save?', text: 'O Pingo atual será substituído pelo do arquivo "' + file.name.slice(0, 60) + '" (Geração ' + res.state.gen + ', ' + E.STAGE_INFO[res.state.pet.stage].label + '). Esta ação não pode ser desfeita.', ok: 'Abrir' })
        .then(function (yes) {
          if (!yes) return;
          if (res.state.seen.length < state.seen.length) state.seen.forEach(function (c) { if (res.state.seen.indexOf(c) < 0) res.state.seen.push(c); });
          state = res.state; state.lastTick = Date.now();
          E.addLog(state, Date.now(), 'load', 'Save carregado de arquivo.');
          if (THEME_BY_ID[res.settings.theme]) settings.theme = res.settings.theme;
          if (MODES.indexOf(res.settings.mode) >= 0) settings.mode = res.settings.mode;
          if (['normal', 'large', 'xlarge'].indexOf(res.settings.text) >= 0) settings.text = res.settings.text;
          saveSettings(); applyTheme(); lastPoops = -1; lastAlertKey = ''; bags = {};
          persist(); render(); refreshMood('hard'); updateAlbumCount(); updateSaveNote();
          $('#dlgSettings').close(); toast('Save carregado!');
        });
    }).catch(function (e) { toast('Não foi possível abrir: ' + e.message, { ms: 7000 }); });
  }

  async function resetPet() {
    var a = await confirmDialog({ title: 'Resetar pet (1 de 2)', text: 'Isto apaga o Pingo atual, o diário e as gerações anteriores. Salve um arquivo antes se quiser guardar.', ok: 'Continuar' });
    if (!a) return;
    var b = await confirmDialog({ title: 'Resetar pet (2 de 2)', text: 'Última chance: o progresso será apagado e um ovo novo (Geração 1) aparecerá. O álbum de emoções e os ajustes são mantidos.', ok: 'Apagar e começar de novo', delay: 3 });
    if (!b) return;
    var now = Date.now(), seen = state.seen, save = state.save;
    state = E.defaultState(now); state.seen = seen; state.save = save;
    E.addLog(state, now, 'birth', 'Um novo ovo misterioso apareceu.');
    lastPoops = -1; lastAlertKey = ''; quitGame();
    persist(); render(); $('#dlgSettings').close(); toast('Pingo resetado.');
  }

  /* ---------------- PWA: instalação, tela cheia, offline ---------------- */
  var deferredPrompt = null;
  function isStandalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; updateInstallUI(); });
  window.addEventListener('appinstalled', function () { deferredPrompt = null; toast('App instalado!'); updateInstallUI(); });
  function updateInstallUI() {
    var btn = $('#btnInstall'), note = $('#installNote');
    if (isStandalone()) { btn.disabled = true; btn.textContent = '✅ App já instalado'; note.textContent = 'Você já está usando o Pingo como aplicativo.'; return; }
    if (deferredPrompt) { btn.disabled = false; btn.textContent = '⬇️ Instalar app'; note.textContent = 'Instala o Pingo na tela inicial e abre sem barra do navegador.'; return; }
    btn.disabled = false; btn.textContent = '⬇️ Como instalar';
    note.textContent = isIOS()
      ? 'No iPhone/iPad: toque em Compartilhar (□↑) e depois em “Adicionar à Tela de Início”.'
      : 'Se o Chrome não ofereceu a instalação: menu ⋮ → “Instalar app” (ou “Adicionar à tela inicial”). Se já instalou, abra pelo ícone do aparelho.';
  }
  function installClick() {
    if (!deferredPrompt) { toast($('#installNote').textContent, { ms: 8000 }); return; }
    var p = deferredPrompt; deferredPrompt = null;
    p.prompt(); p.userChoice.then(function (c) { toast(c.outcome === 'accepted' ? 'Instalando…' : 'Instalação cancelada.'); updateInstallUI(); });
  }

  function toggleFullscreen() {
    var de = document.documentElement;
    if (!document.fullscreenEnabled || !de.requestFullscreen) { toast('Tela cheia indisponível aqui. No iPhone, use “Adicionar à Tela de Início” para abrir sem barras.', { ms: 7000 }); return; }
    var p = document.fullscreenElement ? document.exitFullscreen() : de.requestFullscreen({ navigationUI: 'hide' });
    Promise.resolve(p).catch(function () { toast('O navegador não permitiu entrar em tela cheia.'); });
  }
  document.addEventListener('fullscreenchange', function () {
    var on = !!document.fullscreenElement, b = $('#btnFull');
    b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Sair da tela cheia' : 'Entrar em tela cheia');
  });

  function updateNet() {
    var on = navigator.onLine, c = $('#netChip');
    c.textContent = on ? '● Online' : '○ Offline — tudo funciona';
    c.classList.toggle('warn', false);
  }
  window.addEventListener('online', updateNet); window.addEventListener('offline', updateNet);


  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    var secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!secure) return;
    var hadController = !!navigator.serviceWorker.controller, reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (!hadController || reloading) return; reloading = true; persist(); location.reload(); });
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      function offer(w) { toast('Nova versão do Pingo disponível.', { ms: 15000, action: { label: 'Atualizar', fn: function () { w.postMessage('SKIP_WAITING'); } } }); }
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener('updatefound', function () {
        var nw = reg.installing; if (!nw) return;
        nw.addEventListener('statechange', function () { if (nw.state === 'installed' && navigator.serviceWorker.controller) offer(nw); });
      });
    }).catch(function () { /* app continua funcionando sem SW */ });
  }

  /* ---------------- Inicialização ---------------- */
  function init() {
    refs = {
      screen: $('#screen'), pet: $('#pet'), petImg: $('#petImg'), petFallback: $('#petFallback'), egg: $('#egg'),
      poops: $('#poops'), alerts: $('#alerts'), bubble: $('#bubble'),
      game: $('#game'), gameField: $('#gameField'), gameResult: $('#gameResult'), hearts: $('#hearts')
    };
    A.setMuted(settings.mute);
    buildThemeGrid(); applyTheme(); updateNet(); updateAlbumCount();

    // Eventos de UI
    $$('.act[data-act]').forEach(function (b) { b.addEventListener('click', function () { doAction(b.dataset.act); }); });
    $$('.act.cat').forEach(function (b) { b.addEventListener('click', function () { openActs(b.dataset.menu, b); }); });
    $$('[data-open]').forEach(function (b) { b.addEventListener('click', function () { openDialog(b.dataset.open); }); });
    $$('dialog.sheet').forEach(function (d) {
      d.addEventListener('click', function (e) { if (e.target === d && d.id !== 'dlgConfirm') d.close(); });
      d.addEventListener('close', function () { if (d.id === 'dlgShare') stopScanUI(); if (opener && opener.focus && d.id !== 'dlgConfirm') try { opener.focus(); } catch (e) { /* ok */ } });
    });
    $('#nameForm').addEventListener('submit', submitName);
    $('#eventBtn').addEventListener('click', claimEvent);
    watchChips();
    $$('[data-close]').forEach(function (b) { b.addEventListener('click', function () { b.closest('dialog').close(); }); });
    $('#btnMute').addEventListener('click', function () { setMute(!settings.mute); });
    $('#optMute').addEventListener('change', function (e) { setMute(e.target.checked); });
    $('#optVibrate').addEventListener('change', function (e) { settings.vibrate = e.target.checked; saveSettings(); if (settings.vibrate) vibrate(30); });
    $('#btnScheme').addEventListener('click', function () { settings.mode = document.documentElement.dataset.scheme === 'dark' ? 'light' : 'dark'; saveSettings(); applyTheme(); });
    $$('#modeSeg button').forEach(function (b) { b.addEventListener('click', function () { settings.mode = b.dataset.mode; saveSettings(); applyTheme(); }); });
    $$('#textSeg button').forEach(function (b) { b.addEventListener('click', function () { settings.text = b.dataset.text; saveSettings(); applyTheme(); }); });
    $('#btnFull').addEventListener('click', toggleFullscreen);
    $('#btnNotify').addEventListener('click', toggleNotify);
    $('#btnInstall').addEventListener('click', installClick);
    $('#btnSave').addEventListener('click', saveFile);
    $('#btnOpen').addEventListener('click', function () { $('#fileOpen').click(); });
    $('#fileOpen').addEventListener('change', function (e) { var f = e.target.files[0]; e.target.value = ''; openFile(f); });
    $('#btnReset').addEventListener('click', resetPet);
    $('#btnNewGen').addEventListener('click', function () {
      E.newGeneration(state, Date.now()); lastPoops = -1; lastAlertKey = ''; persist(); render();
      A.play('hatch'); toast('Geração ' + state.gen + ' começou!');
    });
    $('#gameQuit').addEventListener('click', quitGame);
    refs.egg.addEventListener('click', function () {
      A.unlock(); var left = E.hatchTap(state, Date.now());
      if (left == null) return;
      A.play('click'); vibrate(15); setAnim('shake', 500); render();
    });
    bindPetGestures(); bindSharing(); bindSensors();
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && game.active) quitGame(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { persist(); if (SN.mic.active()) { SN.mic.stop(); micPaused = true; updateChips(); } }
      else { tick(); render(); if (micPaused) { micPaused = false; startSensor('mic', false); } }
    });
    window.addEventListener('pagehide', persist);
    window.addEventListener('pageshow', function () { tick(); render(); });
    reducedQuery.addEventListener && reducedQuery.addEventListener('change', function () { refreshMood('hard'); });

    // Desbloqueia áudio no primeiro toque (política de autoplay do Chrome)
    var unlock = function () { A.unlock(); document.removeEventListener('pointerdown', unlock); };
    document.addEventListener('pointerdown', unlock);

    // Primeiro estado: simula o tempo offline e mostra
    tick(); checkStreak(); render(); persist(); refreshMood('hard');
    setInterval(function () {
      tick(); checkStreak(); render();
      if (Date.now() - lastAutosave > 10000) persist();
    }, 1000);
    setInterval(function () { if (!game.active) refreshMood(false); }, 3000);
    walk();
    updateSaveNote(); updateInstallUI();
    startEnabledSensors(); checkHash();
    window.addEventListener('hashchange', checkHash);

    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* opcional */ }
    window.addEventListener('load', function () {
      registerSW();
    });
  }

  /* ---------------- Gestos no Pingo: toque, carinho (arrastar) e teclado ---------------- */
  var lastTiltAt = 0, tiltTimer = 0, micPaused = false;
  function spawnHearts() {
    if (reduced()) return;
    for (var i = 0; i < 3; i++) {
      var h = el('span', 'heart', '❤️'); h.style.left = rnd(38, 60) + '%'; h.style.animationDelay = (i * 0.12) + 's';
      refs.hearts.appendChild(h); setTimeout(function (n) { n.remove(); }, 1700, h);
    }
  }
  var lastStroke = 0;
  function petStroke() {
    var now = Date.now(); if (now - lastStroke < 1200) return; lastStroke = now;
    A.unlock(); tick();
    var r = E.stroke(state, now);
    if (r.ok) { A.play('pet'); vibrate([15, 40, 15, 40, 25]); spawnHearts(); setAnim('hop', 900); say(r.msg, { emotion: 'joy', ms: 2200 }); }
    else react(r);
    persist(); render();
  }
  function bindPetGestures() {
    var d = null;
    refs.pet.addEventListener('pointerdown', function (e) {
      if (refs.egg.contains(e.target)) return;
      d = { x: e.clientX, y: e.clientY, dist: 0, pulse: 0, t: Date.now() };
      try { refs.pet.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
    });
    refs.pet.addEventListener('pointermove', function (e) {
      if (!d) return;
      d.dist += Math.hypot(e.clientX - d.x, e.clientY - d.y); d.x = e.clientX; d.y = e.clientY;
      if (d.dist - d.pulse > 110) { d.pulse = d.dist; vibrate(8); }
      if (d.dist > 260) { d.dist = 0; d.pulse = 0; petStroke(); }
    });
    function up() { if (d && d.dist < 14 && Date.now() - d.t < 450) petPoke(); d = null; }
    refs.pet.addEventListener('pointerup', up); refs.pet.addEventListener('pointercancel', function () { d = null; });
    refs.pet.addEventListener('keydown', function (e) { if (e.target === refs.pet && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); petStroke(); } });
  }

  /* ---------------- Sensores e contexto real ---------------- */
  var env = { cat: null, tempC: null, battery: null, lux: null };
  var active = {};            // sensores realmente em funcionamento agora
  var darkSince = 0;
  function envCat() { return settings.sensors.weather && active.weather ? env.cat : null; }
  function recentLog(kind, ms) { var now = Date.now(); return state.log.some(function (e) { return e.k === kind && now - e.t < ms; }); }
  function cap(n) { return n.charAt(0).toUpperCase() + n.slice(1); }
  function setNote(n, text) { var e = $('#n' + cap(n)); if (e) e.textContent = text; }

  /* Resumo curto do botão "Painel": acompanha as pílulas sem acoplar o código que as atualiza. */
  function updatePanelSummary() {
    var parts = ['netChip', 'battChip', 'tempChip'].map(function (id) { var c = $('#' + id); return c && !c.hidden ? c.textContent.trim() : ''; }).filter(Boolean);
    if (!$('#micChip').hidden) parts.push('🎙️');
    $('#panelSummary').textContent = parts.join(' · ') || '● Online';
    var warn = !navigator.onLine || $('#battChip').classList.contains('warn');
    $('#btnPanel').classList.toggle('warn', warn);
  }
  function watchChips() {
    if (!('MutationObserver' in window)) return;
    var mo = new MutationObserver(updatePanelSummary);
    ['netChip', 'battChip', 'tempChip', 'micChip'].forEach(function (id) { mo.observe($('#' + id), { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] }); });
    updatePanelSummary();
  }
  function updateStreakChip() {
    var st = state.streak || { count: 0, best: 0 };
    $('#streakChip').textContent = '🔥 ' + st.count + (st.count === 1 ? ' dia' : ' dias');
    $('#streakNote').textContent = 'Dias seguidos abrindo o app (melhor: ' + st.best + '). Coleção: ' + Object.keys(state.finds || {}).length + ' de ' + Object.keys(E.FINDS).length + ' achados.';
  }
  function updateChips() {
    var b = $('#battChip'), t = $('#tempChip'), m = $('#micChip');
    var bt = env.battery;
    if (active.battery && bt) {
      var pct = Math.round(bt.level * 100); b.hidden = false; b.textContent = '🔋 ' + pct + '%' + (bt.charging ? '⚡' : '');
      b.classList.toggle('warn', pct <= 15 && !bt.charging);
    } else b.hidden = true;
    if (active.weather && env.tempC != null) { t.hidden = false; t.textContent = '🌡️ ' + Math.round(env.tempC) + '°C'; } else t.hidden = true;
    m.hidden = !SN.mic.active();
  }

  function onShake() {
    tick(); var r = E.shaken(state, Date.now());
    if (r.ok) { A.play('alert'); vibrate([40, 30, 40, 30, 80]); setAnim('shake', 1600); say(r.msg, { emotion: 'dizzy', ms: 3000 }); }
    persist(); render();
  }
  function onTilt(v) {
    var p = state.pet; if (p.stage === 'egg' || p.sleeping || p.ended || game.active || reduced()) return;
    lastTiltAt = Date.now();
    refs.pet.style.transition = 'transform .25s ease-out';
    refs.pet.style.setProperty('--x', Math.round(v * 0.3 * refs.screen.clientWidth) + 'px');
    clearTimeout(tiltTimer); tiltTimer = setTimeout(function () { refs.pet.style.transition = ''; }, 1500);
  }
  function onBattery(b) {
    var prev = env.battery; env.battery = b; updateChips();
    var pct = Math.round(b.level * 100);
    setNote('battery', 'Ativo: ' + pct + '%' + (b.charging ? ' (carregando)' : '') + '.');
    var now = Date.now();
    if (prev && b.charging && !prev.charging && !recentLog('battery', 20 * 60000)) { E.note(state, now, 'charging'); say('Que energia boa!', { emotion: 'joy' }); persist(); }
    else if (!b.charging && b.level <= 0.15 && (!prev || prev.level > 0.15 || prev.charging) && !recentLog('battery', 3 * 3600000)) {
      E.note(state, now, 'batteryLow', { p: pct }); say('Bateria baixa… que soninho.', { emotion: 'sleep' }); persist();
    }
  }
  function onLux(lux) {
    env.lux = lux; setNote('light', 'Ativo: ' + Math.round(lux) + ' lx.');
    var now = Date.now(); darkSince = lux < 10 ? (darkSince || now) : 0;
    if (darkSince && now - darkSince > 30000 && state.pet.sleeping && state.pet.lightOn) {
      var r = E.toggleLight(state, now);
      if (r.ok) { E.note(state, now, 'lightAuto'); say('Luz apagada pelo sensor.', {}); persist(); render(); }
      darkSince = 0;
    }
  }
  function onMicEvent(kind) {
    var p = state.pet; if (p.ended || p.stage === 'egg') return;
    tick(); var now = Date.now();
    if (kind === 'startle') { if (p.sleeping) return; vibrate(30); setAnim('hop', 900); say('Que susto!', { emotion: 'surprise', ms: 2500 }); return; }
    var r = E.soundReact(state, now, kind);
    if (r.ok) { setAnim(kind === 'cheer' ? 'hop' : 'shake', 1500); say(r.msg, { emotion: r.emotion, ms: 3000 }); persist(); render(); }
  }

  function weatherNote(res) {
    var d = res.data; env.tempC = d.tempC; env.cat = SN.weather.category(d);
    setNote('weather', 'Ativo: ' + Math.round(d.tempC) + '°C (' + (res.source === 'cache' ? 'do cache, ' : '') + hhmm(d.at) + '). Coordenadas arredondadas, só neste aparelho.');
    if (res.source === 'network' && !recentLog('weather', 6 * 3600000)) {
      E.note(state, Date.now(), env.cat, { t: Math.round(d.tempC) }); persist();
    }
  }
  function refreshWeather(force) {
    return SN.weather.update(force).then(function (res) { if (res.ok) { weatherNote(res); updateChips(); } return res; });
  }

  function startSensor(name, fromUser) {
    var p;
    switch (name) {
      case 'weather': p = refreshWeather(true); break;
      case 'motion': p = SN.motion.start({ onShake: onShake, onTilt: onTilt }); break;
      case 'battery': p = SN.battery.start({ onChange: onBattery }); break;
      case 'light': p = SN.light.start({ onLux: onLux }); break;
      case 'mic': p = SN.mic.start({
        onLevel: function () {}, onEvent: onMicEvent,
        ignore: function (now) { return now - A.lastPlayAt() < 900; }
      }); break;
      default: return Promise.resolve();
    }
    return p.then(function (res) {
      active[name] = !!res.ok;
      if (res.ok) {
        settings.sensors[name] = true;
        if (name === 'motion') setNote(name, 'Ativo: sacuda o aparelho para deixar o Pingo tonto; incline para ele andar.');
        if (name === 'mic') setNote(name, 'Ativo: o som é analisado só no aparelho, nunca gravado nem enviado. Pausa quando o app fica em segundo plano.');
      } else {
        setNote(name, res.message || 'Indisponível.');
        if (fromUser) { settings.sensors[name] = false; toast(res.message || 'Sensor indisponível.'); }
      }
      saveSettings(); updateChips(); syncSensorUI(); return res;
    });
  }
  function stopSensor(name) {
    if (name === 'motion') SN.motion.stop(); if (name === 'battery') SN.battery.stop();
    if (name === 'light') SN.light.stop(); if (name === 'mic') SN.mic.stop();
    active[name] = false; settings.sensors[name] = false; saveSettings();
    if (name === 'weather') { env.cat = null; env.tempC = null; }
    setNote(name, ''); updateChips(); syncSensorUI();
  }
  function startEnabledSensors() {
    Object.keys(settings.sensors).forEach(function (n) { if (settings.sensors[n]) startSensor(n, false); });
    setInterval(function () { if (settings.sensors.weather && active.weather && navigator.onLine) refreshWeather(false); }, 30 * 60000);
    window.addEventListener('online', function () { if (settings.sensors.weather && active.weather) refreshWeather(false); });
  }
  function syncSensorUI() {
    ['weather', 'motion', 'battery', 'light', 'mic'].forEach(function (n) {
      var box = $('#s' + cap(n)); if (!box) return;
      var ok = SN.supports[n]();
      box.checked = !!active[n]; box.disabled = !ok;
      if (!ok && !$('#n' + cap(n)).textContent) setNote(n, 'Indisponível neste navegador ou aparelho.');
    });
  }
  function bindSensors() {
    ['weather', 'motion', 'battery', 'light', 'mic'].forEach(function (n) {
      $('#s' + cap(n)).addEventListener('change', function (e) { if (e.target.checked) startSensor(n, true); else stopSensor(n); });
    });
  }

  /* ---------------- Compartilhar: DNA (link/QR), visitas e backup ---------------- */
  var shareCtx = null;
  function fillShare() {
    var dna = E.makeDna(state), code = SO.toCode(dna), link = SO.link(code);
    shareCtx = { dna: dna, code: code, link: link };
    var box = $('#qrCanvas').parentElement;
    try { QR.draw($('#qrCanvas'), link, 6); box.hidden = false; }
    catch (e) { box.hidden = true; }
    var local = /^(localhost|127\.|\[::1\])/.test(location.hostname) || location.protocol === 'file:';
    $('#dnaInfo').textContent = dna.n + ' (#' + dna.id + ') · Geração ' + dna.g + ' · ' + E.FORMS[dna.f].label + ' · ' + E.STAGE_INFO[dna.s].label +
      (box.hidden ? ' · Link longo demais para QR: use Compartilhar ou Copiar.' : '') +
      (local ? ' · Atenção: o app está em endereço local; o link só abre neste aparelho. Publique em HTTPS para visitar outros aparelhos.' : '');
    var sb = $('#btnShareDna'); sb.disabled = !SO.canShare(); sb.textContent = SO.canShare() ? '📤 Compartilhar' : '📤 Compartilhar (indisponível)';
    SO.canScan().then(function (ok) {
      $('#btnScan').disabled = !ok;
      $('#scanNote').textContent = ok ? '' : 'Este navegador não lê QR dentro do app: abra a câmera do celular (o link abre o app) ou cole o código acima.';
    });
    var probe = typeof File === 'function' ? new File(['{}'], 'x.json', { type: 'application/json' }) : null;
    $('#backupNote').textContent = probe && SO.canShareFile(probe) ? 'Envia o arquivo de backup pelo menu de compartilhamento do aparelho.' : 'Compartilhar arquivos não é suportado aqui: o backup será baixado.';
    var fl = $('#friendList'); fl.textContent = '';
    if (!state.friends.length) fl.appendChild(el('p', 'hint', 'Nenhuma visita ainda.'));
    state.friends.slice().reverse().forEach(function (f) {
      var r = el('div', 'friend'); r.appendChild(el('span', null, (f.name || 'Pingo') + ' #' + f.id + ' · ' + E.FORMS[f.form].label + ' · Ger. ' + f.gen));
      r.appendChild(el('span', null, 'há ' + E.fmtAge((Date.now() - f.at) / 60000))); fl.appendChild(r);
    });
  }
  function stopScanUI() { SO.stopScan(); $('#btnScan').textContent = '📷 Ler QR Code'; }

  /** Valida o texto/link, pede confirmação e aplica a visita. */
  function handleDnaText(text) {
    var dna; try { dna = SO.parse(text); } catch (e) { toast(e.message, { ms: 6000 }); return Promise.resolve(); }
    stopScanUI();
    return confirmDialog({
      title: 'Visita!', primary: true, ok: 'Receber visita',
      text: dna.n + ' (#' + dna.id + ', Geração ' + dna.g + ', ' + E.FORMS[dna.f].label + ', ' + E.STAGE_INFO[dna.s].label + ', ' + String(dna.d).replace('.', ',') + ' dias) quer brincar com o seu. Receber?'
    }).then(function (yes) {
      if (!yes) return;
      A.unlock(); tick();
      var r = E.visit(state, Date.now(), dna);
      react(r); if (r.ok) { setAnim('hop', 1800); spawnHearts(); }
      persist(); render(); $('#dnaInput').value = '';
      if ($('#dlgShare').open) fillShare();
      toast(r.msg);
    });
  }
  function checkHash() {
    var h = location.hash || '';
    if (h.indexOf('#dna=') !== 0) return;
    var code = h.slice(1);
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ok */ }
    handleDnaText(code);
  }
  function backupFile() {
    var now = Date.now(), name = 'pingo-retriever-' + E.localDate(now) + '.json';
    var payload = { app: E.APP_ID, version: E.FORMAT_VERSION, savedAt: new Date(now).toISOString(), fileName: name, settings: { theme: settings.theme, mode: settings.mode }, state: state };
    return { name: name, json: JSON.stringify(payload, null, 2) };
  }
  function bindSharing() {
    $('#btnShareDna').addEventListener('click', function () {
      if (!shareCtx) return;
      SO.share({ title: 'Pingo Retriever', text: 'Visite o meu Pingo Retriever, ' + shareCtx.dna.n + '!', url: shareCtx.link }).then(function (r) {
        if (r === 'unsupported') toast('Compartilhamento indisponível. Use “Copiar link”.');
      });
    });
    $('#btnCopyDna').addEventListener('click', function () {
      if (!shareCtx) return;
      SO.copy(shareCtx.link).then(function (ok) { toast(ok ? 'Link copiado!' : 'Não foi possível copiar. Selecione e copie manualmente: ' + shareCtx.link, { ms: 9000 }); });
    });
    $('#btnReceive').addEventListener('click', function () { handleDnaText($('#dnaInput').value); });
    $('#dnaInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') handleDnaText(e.target.value); });
    $('#btnScan').addEventListener('click', function () {
      var btn = $('#btnScan');
      if (!$('#scanVideo').hidden) { stopScanUI(); return; }
      SO.scan($('#scanVideo'), function (txt) { handleDnaText(txt); }).then(function (r) {
        if (r.ok) btn.textContent = '⏹ Parar leitura'; else $('#scanNote').textContent = r.message;
      });
    });
    $('#btnShareBackup').addEventListener('click', function () {
      tick(); persist();
      var b = backupFile(), file = typeof File === 'function' ? new File([b.json], b.name, { type: 'application/json' }) : null;
      if (file && SO.canShareFile(file)) SO.shareFile(file, 'Backup do Pingo Retriever').then(function (r) { if (r === 'unsupported') { downloadBlob(b.json, b.name); toast('Backup baixado.'); } });
      else { downloadBlob(b.json, b.name); toast('Backup baixado como ' + b.name + '.'); }
    });
  }

  function petPoke() {
    if (state.pet.ended || state.pet.sleeping || game.active) return;
    A.unlock(); A.play('click'); vibrate(10); setAnim('hop', 1700); showGroup(Math.random() < 0.5 ? 'surprise' : 'joy', 2500);
  }

  // Ponto de inspeção para testes/depuração (somente leitura de estado).
  window.__pingo = { get scene() { return curScene; }, get lastCode() { return lastCode; }, get mood() { return curMood; }, get state() { return state; }, get settings() { return settings; }, tick: tick, render: render, failed: failed, showGroup: showGroup };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
