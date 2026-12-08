/* Pingo Retriever — sensores e contexto REAIS, todos opcionais e com degradação graciosa.
 * Cada start() devolve Promise<{ok:true}> ou {ok:false, reason:'unsupported'|'denied'|'nosensor'|'nodevice'|'offline'|'error', message}.
 * Nada é simulado: sem sensor/permissão, o recurso fica desligado. Nenhum dado sai do aparelho,
 * exceto a consulta de clima (coordenadas arredondadas a ~11 km) à API pública Open-Meteo. */
(function (root) {
  'use strict';
  var S = {};
  function fail(reason, message) { return { ok: false, reason: reason, message: message || reason }; }
  function has(o, k) { try { return k in o; } catch (e) { return false; } }

  S.supports = {
    weather: function () { return !!(navigator.geolocation && typeof fetch === 'function'); },
    motion: function () { return has(root, 'DeviceMotionEvent') || has(root, 'DeviceOrientationEvent'); },
    battery: function () { return typeof navigator.getBattery === 'function'; },
    light: function () { return has(root, 'AmbientLightSensor'); },
    mic: function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && (root.AudioContext || root.webkitAudioContext)); }
  };

  /* ---------------- Clima / temperatura (geolocalização + Open-Meteo, com cache) ---------------- */
  var WKEY = 'pingo-retriever:env:v1', WTTL = 3 * 3600e3, WMAX = 12 * 3600e3;
  S.weather = {
    cached: function () {
      try {
        var o = JSON.parse(localStorage.getItem(WKEY));
        if (o && typeof o.tempC === 'number' && isFinite(o.tempC) && typeof o.at === 'number' && Date.now() - o.at < WMAX) return o;
      } catch (e) { /* sem cache */ }
      return null;
    },
    category: function (d) {
      if (!d) return null;
      var c = d.code;
      if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || (c >= 95 && c <= 99)) return 'rain';
      return d.tempC >= 30 ? 'hot' : d.tempC <= 12 ? 'cold' : 'mild';
    },
    /** Usa o cache (< 3 h) quando possível; offline usa o último cache (< 12 h). */
    update: function (force) {
      var c = S.weather.cached();
      if (c && !force && Date.now() - c.at < WTTL) return Promise.resolve({ ok: true, data: c, source: 'cache' });
      if (!S.supports.weather()) return Promise.resolve(fail('unsupported', 'Sem geolocalização neste navegador.'));
      if (navigator.onLine === false) return Promise.resolve(c ? { ok: true, data: c, source: 'cache' } : fail('offline', 'Sem internet e sem clima em cache.'));
      return new Promise(function (res) {
        navigator.geolocation.getCurrentPosition(function (pos) {
          var lat = Math.round(pos.coords.latitude * 10) / 10, lon = Math.round(pos.coords.longitude * 10) / 10;
          var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 10000);
          fetch('https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&current=temperature_2m,weather_code,is_day&timezone=auto', ctl ? { signal: ctl.signal } : undefined)
            .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
            .then(function (j) {
              clearTimeout(to);
              var cu = j && j.current;
              if (!cu || typeof cu.temperature_2m !== 'number' || !isFinite(cu.temperature_2m)) throw new Error('resposta inválida');
              var d = { tempC: Math.round(cu.temperature_2m * 10) / 10, code: typeof cu.weather_code === 'number' ? cu.weather_code : 0, isDay: cu.is_day === 1, at: Date.now() };
              try { localStorage.setItem(WKEY, JSON.stringify(d)); } catch (e) { /* ok */ }
              res({ ok: true, data: d, source: 'network' });
            })
            .catch(function () { clearTimeout(to); res(c ? { ok: true, data: c, source: 'cache' } : fail('error', 'Não foi possível obter o clima agora.')); });
        }, function (err) {
          res(c && err.code !== 1 ? { ok: true, data: c, source: 'cache' } : fail(err.code === 1 ? 'denied' : 'error', err.code === 1 ? 'Permissão de localização negada.' : 'Não foi possível obter a localização.'));
        }, { maximumAge: 3600e3, timeout: 10000, enableHighAccuracy: false });
      });
    }
  };

  /* ---------------- Movimento: acelerômetro (sacudir) e giroscópio (inclinar) ---------------- */
  var motion = null;
  S.motion = {
    /** cb: { onShake(), onTilt(valor -1..1) }. Em iOS a permissão exige gesto do usuário (chame num clique). */
    start: function (cb) {
      if (!S.supports.motion()) return Promise.resolve(fail('unsupported', 'Sem sensores de movimento neste aparelho.'));
      S.motion.stop();
      var ask = (typeof root.DeviceMotionEvent !== 'undefined' && typeof root.DeviceMotionEvent.requestPermission === 'function')
        ? root.DeviceMotionEvent.requestPermission().then(function (r) { return r === 'granted'; }) : Promise.resolve(true);
      return ask.then(function (granted) {
        if (!granted) return fail('denied', 'Permissão de movimento negada.');
        return new Promise(function (res) {
          var seen = false, hits = [], lastShake = 0, lastTilt = 0;
          function onMotion(e) {
            var a = e.accelerationIncludingGravity;
            if (!a || a.x == null || a.y == null || a.z == null) return;
            if (!seen) { seen = true; clearTimeout(timer); res({ ok: true }); }
            var dev = Math.abs(Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z) - 9.81), now = Date.now();
            if (dev > 14) {
              hits.push(now); hits = hits.filter(function (t) { return now - t < 1200; });
              if (hits.length >= 3 && now - lastShake > 6000) { lastShake = now; hits = []; if (cb.onShake) cb.onShake(); }
            }
          }
          function onOri(e) {
            if (e.gamma == null) return;
            if (!seen) { seen = true; clearTimeout(timer); res({ ok: true }); }
            var now = Date.now(); if (now - lastTilt < 100) return; lastTilt = now;
            var landscape = root.screen && screen.orientation && /landscape/.test(screen.orientation.type);
            if (!landscape && cb.onTilt) cb.onTilt(Math.max(-1, Math.min(1, e.gamma / 40)));
          }
          root.addEventListener('devicemotion', onMotion); root.addEventListener('deviceorientation', onOri);
          motion = function () { root.removeEventListener('devicemotion', onMotion); root.removeEventListener('deviceorientation', onOri); };
          var timer = setTimeout(function () { if (!seen) { S.motion.stop(); res(fail('nosensor', 'Nenhum sensor de movimento respondeu (comum em computadores).')); } }, 2500);
        });
      }).catch(function (e) { return fail('error', e && e.message); });
    },
    stop: function () { if (motion) { motion(); motion = null; } }
  };

  /* ---------------- Bateria ---------------- */
  var batteryOff = null;
  S.battery = {
    start: function (cb) {
      if (!S.supports.battery()) return Promise.resolve(fail('unsupported', 'API de bateria indisponível neste navegador.'));
      S.battery.stop();
      return navigator.getBattery().then(function (b) {
        function report() { cb.onChange({ level: b.level, charging: b.charging }); }
        b.addEventListener('levelchange', report); b.addEventListener('chargingchange', report);
        batteryOff = function () { b.removeEventListener('levelchange', report); b.removeEventListener('chargingchange', report); };
        report(); return { ok: true };
      }).catch(function () { return fail('error', 'Não foi possível ler a bateria.'); });
    },
    stop: function () { if (batteryOff) { batteryOff(); batteryOff = null; } }
  };

  /* ---------------- Luz ambiente (AmbientLightSensor; hoje exige recurso experimental no Chrome) ---------------- */
  var lightSensor = null;
  S.light = {
    start: function (cb) {
      if (!S.supports.light()) return Promise.resolve(fail('unsupported', 'Sensor de luz indisponível neste navegador (no Chrome costuma exigir ativar chrome://flags › Generic Sensor Extra Classes).'));
      S.light.stop();
      var perm = navigator.permissions && navigator.permissions.query ? navigator.permissions.query({ name: 'ambient-light-sensor' }).catch(function () { return null; }) : Promise.resolve(null);
      return perm.then(function (p) {
        if (p && p.state === 'denied') return fail('denied', 'Permissão do sensor de luz negada.');
        return new Promise(function (res) {
          try {
            var s = new root.AmbientLightSensor({ frequency: 1 }), done = false;
            s.addEventListener('reading', function () { if (!done) { done = true; res({ ok: true }); } if (cb.onLux) cb.onLux(s.illuminance); });
            s.addEventListener('error', function (ev) {
              var n = ev.error && ev.error.name;
              if (!done) { done = true; res(fail(n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : 'nosensor', 'O aparelho não entregou leituras de luz.')); }
              S.light.stop();
            });
            s.start(); lightSensor = s;
            setTimeout(function () { if (!done) { done = true; S.light.stop(); res(fail('nosensor', 'O aparelho não entregou leituras de luz.')); } }, 3000);
          } catch (e) { res(fail(e && (e.name === 'SecurityError' || e.name === 'NotAllowedError') ? 'denied' : 'unsupported', e && e.message)); }
        });
      });
    },
    stop: function () { if (lightSensor) { try { lightSensor.stop(); } catch (e) { /* ok */ } lightSensor = null; } }
  };

  /* ---------------- Som ambiente (microfone). Áudio analisado localmente: nunca gravado nem enviado. ---------------- */
  var mic = null;
  S.mic = {
    active: function () { return !!mic; },
    /** cb: { onLevel(rms), onEvent('startle'|'cheer'|'stress'), ignore(now)->bool } */
    start: function (cb) {
      if (!S.supports.mic()) return Promise.resolve(fail('unsupported', 'Microfone indisponível (requer HTTPS ou localhost).'));
      S.mic.stop();
      return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } }).then(function (stream) {
        var AC = root.AudioContext || root.webkitAudioContext, ctx = new AC();
        var src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(an); // sem ligar ao alto-falante
        var buf = new Float32Array(an.fftSize), baseline = 0.01, musicMs = 0, loudMs = 0, lastStartle = 0, lastCheer = 0, lastStress = 0;
        var timer = setInterval(function () {
          an.getFloatTimeDomainData(buf);
          var sum = 0; for (var i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
          var rms = Math.sqrt(sum / buf.length), now = Date.now();
          if (cb.onLevel) cb.onLevel(rms);
          if (cb.ignore && cb.ignore(now)) { musicMs = 0; loudMs = 0; return; }  // ignora os sons do próprio jogo
          if (rms > Math.max(0.15, baseline * 4) && now - lastStartle > 8000) { lastStartle = now; cb.onEvent('startle'); }
          baseline = baseline * 0.98 + rms * 0.02;
          musicMs = (rms > 0.02 && rms < 0.3) ? musicMs + 100 : Math.max(0, musicMs - 200);
          loudMs = rms >= 0.3 ? loudMs + 100 : Math.max(0, loudMs - 100);
          if (musicMs >= 20000 && now - lastCheer > 90000) { lastCheer = now; musicMs = 0; cb.onEvent('cheer'); }
          if (loudMs >= 10000 && now - lastStress > 60000) { lastStress = now; loudMs = 0; cb.onEvent('stress'); }
        }, 100);
        mic = { stop: function () { clearInterval(timer); stream.getTracks().forEach(function (t) { t.stop(); }); try { ctx.close(); } catch (e) { /* ok */ } } };
        return { ok: true };
      }).catch(function (e) {
        var n = e && e.name;
        return fail(n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'nodevice' : 'error',
          n === 'NotAllowedError' ? 'Permissão de microfone negada.' : n === 'NotFoundError' ? 'Nenhum microfone encontrado.' : 'Não foi possível abrir o microfone.');
      });
    },
    stop: function () { if (mic) { mic.stop(); mic = null; } }
  };

  root.PingoSensors = S;
})(window);
