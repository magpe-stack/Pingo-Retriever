/* Pingo Retriever — efeitos sonoros sintetizados com Web Audio API (nenhum arquivo de áudio). */
(function (root) {
  'use strict';
  var ctx = null, master = null, muted = false, unsupported = false, lastAt = 0;

  function ensure() {
    if (unsupported) return null;
    if (!ctx) {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) { unsupported = true; return null; }
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.5;
        master.connect(ctx.destination);
      } catch (e) { unsupported = true; ctx = null; return null; }
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
    return ctx;
  }

  /** Toca um tom: freq (Hz), duração (s), tipo de onda, atraso (s), volume, freq final opcional. */
  function tone(freq, dur, type, delay, vol, slideTo) {
    var c = ensure(); if (!c || muted) return;
    var t = c.currentTime + (delay || 0) + 0.005;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    var v = vol == null ? 0.25 : vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function seq(notes, type, step, dur, vol) {
    notes.forEach(function (n, i) { if (n) tone(n, dur || step, type, i * step, vol); });
  }

  var SOUNDS = {
    click: function () { tone(880, 0.06, 'square', 0, 0.15); },
    eat: function () { tone(330, 0.08, 'square', 0, 0.2); tone(440, 0.08, 'square', 0.1, 0.2); tone(330, 0.08, 'square', 0.2, 0.2); tone(520, 0.1, 'square', 0.3, 0.2); },
    win: function () { seq([523, 659, 784, 1047], 'square', 0.1, 0.12, 0.22); tone(1047, 0.3, 'triangle', 0.4, 0.2); },
    lose: function () { seq([392, 330, 262], 'triangle', 0.14, 0.2, 0.25); },
    sleep: function () { seq([523, 440, 349, 262], 'sine', 0.22, 0.3, 0.22); },
    evolve: function () { seq([262, 330, 392, 523, 392, 523, 659, 784, 1047], 'square', 0.09, 0.11, 0.2); tone(1047, 0.5, 'triangle', 0.85, 0.22); },
    alert: function () { tone(740, 0.1, 'square', 0, 0.2); tone(740, 0.1, 'square', 0.16, 0.2); },
    clean: function () { tone(300, 0.35, 'sawtooth', 0, 0.12, 1200); tone(1200, 0.1, 'triangle', 0.35, 0.15); },
    heal: function () { seq([659, 784, 988], 'triangle', 0.1, 0.14, 0.22); },
    hatch: function () { tone(200, 0.08, 'square', 0, 0.2); tone(250, 0.08, 'square', 0.1, 0.2); seq([523, 659, 784, 1047, 1319], 'square', 0.08, 0.1, 0.2); },
    catch: function () { tone(660, 0.05, 'square', 0, 0.15, 990); },
    tick: function () { tone(1200, 0.03, 'square', 0, 0.08); },
    pet: function () { tone(520, 0.12, 'sine', 0, 0.12, 640); tone(660, 0.14, 'sine', 0.1, 0.1, 780); }
  };

  root.PingoAudio = {
    play: function (name) { var f = SOUNDS[name]; if (f && !muted) { lastAt = Date.now(); try { f(); } catch (e) { /* som nunca deve quebrar o jogo */ } } },
    /** Deve ser chamado dentro de um gesto do usuário para liberar o áudio no Chrome. */
    unlock: function () { ensure(); },
    setMuted: function (m) {
      muted = !!m;
      if (master && ctx) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(muted ? 0 : 0.5, ctx.currentTime);
      }
      if (muted && ctx && ctx.state === 'running') { try { ctx.suspend(); } catch (e) { /* ignore */ } }
      if (!muted && ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
    },
    isMuted: function () { return muted; },
    /** Instante do último efeito sonoro (o microfone o usa para não reagir ao próprio jogo). */
    lastPlayAt: function () { return lastAt; },
    isSupported: function () { return !!(root.AudioContext || root.webkitAudioContext); }
  };
})(window);
