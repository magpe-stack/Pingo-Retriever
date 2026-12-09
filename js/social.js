/* Pingo Retriever — Web Share de arquivo (backup). */
(function (root) {
  'use strict';
  var S = {};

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

  root.PingoSocial = S;
})(window);
