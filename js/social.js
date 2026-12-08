/* Pingo Retriever — DNA, link/QR de visita, Web Share, leitura de QR e cópia. Sem servidor: tudo vai no próprio link. */
(function (root) {
  'use strict';
  var S = {};

  function b64urlEncode(str) {
    var bytes = new TextEncoder().encode(str), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(code) {
    var s = code.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    var bin = atob(s), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  S.toCode = function (dna) { return b64urlEncode(JSON.stringify(dna)); };
  S.link = function (code) { return location.href.split('#')[0].split('?')[0] + '#dna=' + code; };

  /** Aceita link completo, "#dna=..." ou só o código. Devolve DNA validado ou lança Error em PT-BR. */
  S.parse = function (text) {
    text = String(text || '').trim();
    if (!text) throw new Error('Cole um link ou código de DNA.');
    if (text.length > 1200) throw new Error('Texto longo demais para ser um DNA.');
    var m = text.match(/dna=([A-Za-z0-9_-]+)/), code = m ? m[1] : text;
    if (!/^[A-Za-z0-9_-]+$/.test(code)) throw new Error('Código de DNA inválido.');
    var obj; try { obj = JSON.parse(b64urlDecode(code)); } catch (e) { throw new Error('Código de DNA inválido ou corrompido.'); }
    return root.PingoEngine.validateDna(obj);
  };

  S.canShare = function () { return typeof navigator.share === 'function'; };
  /** Web Share de texto/link. Devolve 'shared' | 'cancelled' | 'unsupported'. */
  S.share = function (data) {
    if (!S.canShare()) return Promise.resolve('unsupported');
    return navigator.share(data).then(function () { return 'shared'; }, function (e) { return e && e.name === 'AbortError' ? 'cancelled' : 'unsupported'; });
  };
  S.canShareFile = function (file) { try { return typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] }); } catch (e) { return false; } };
  S.shareFile = function (file, title) {
    return navigator.share({ files: [file], title: title }).then(function () { return 'shared'; }, function (e) { return e && e.name === 'AbortError' ? 'cancelled' : 'unsupported'; });
  };

  S.copy = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    return Promise.resolve(legacyCopy(text));
  };
  function legacyCopy(text) {
    try {
      var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;top:0';
      document.body.appendChild(t); t.select(); var ok = document.execCommand('copy'); t.remove(); return !!ok;
    } catch (e) { return false; }
  }

  /* ---------------- Leitura de QR pela câmera (BarcodeDetector) ---------------- */
  var scanStop = null;
  S.canScan = function () {
    if (!('BarcodeDetector' in root) || !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return Promise.resolve(false);
    return root.BarcodeDetector.getSupportedFormats ? root.BarcodeDetector.getSupportedFormats().then(function (f) { return f.indexOf('qr_code') >= 0; }, function () { return false; }) : Promise.resolve(true);
  };
  /** Abre a câmera traseira no <video> e chama onResult(texto) ao ler um QR. Devolve Promise<{ok}|{ok:false,message}>. */
  S.scan = function (video, onResult) {
    S.stopScan();
    return S.canScan().then(function (ok) {
      if (!ok) return { ok: false, message: 'Este navegador não lê QR dentro do app. Use a câmera do celular e abra o link, ou cole o código abaixo.' };
      return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }).then(function (stream) {
        var det = new root.BarcodeDetector({ formats: ['qr_code'] }), alive = true, busy = false;
        video.srcObject = stream; video.hidden = false; video.play().catch(function () { /* ok */ });
        var timer = setInterval(function () {
          if (!alive || busy || video.readyState < 2) return; busy = true;
          det.detect(video).then(function (codes) { busy = false; if (codes && codes.length && alive) { var v = codes[0].rawValue; S.stopScan(); onResult(v); } }, function () { busy = false; });
        }, 300);
        scanStop = function () { alive = false; clearInterval(timer); stream.getTracks().forEach(function (t) { t.stop(); }); video.srcObject = null; video.hidden = true; };
        return { ok: true };
      }, function (e) {
        return { ok: false, message: e && e.name === 'NotAllowedError' ? 'Permissão de câmera negada.' : 'Não foi possível abrir a câmera.' };
      });
    });
  };
  S.stopScan = function () { if (scanStop) { scanStop(); scanStop = null; } };

  root.PingoSocial = S;
})(window);
