/* Catálogo dos 108 emojis animados, agrupados por emoção. Gerado a partir da especificação. */
(function (root) {
  'use strict';
  var GROUPS = [
  {
    "id": "joy",
    "name": "Alegria, Sorriso e Carinho",
    "codes": [
      "1f600",
      "1f601",
      "1f603",
      "1f604",
      "1f607",
      "1f609",
      "1f60a",
      "1f60d",
      "1f617",
      "1f618",
      "1f619",
      "1f61a",
      "1f642",
      "1f917",
      "1f929",
      "1f970",
      "1f972",
      "1f973",
      "1f979",
      "263a"
    ]
  },
  {
    "id": "fun",
    "name": "Diversão, Risada e Brincadeira",
    "codes": [
      "1f602",
      "1f606",
      "1f61b",
      "1f61c",
      "1f61d",
      "1f643",
      "1f920",
      "1f921",
      "1f923"
    ]
  },
  {
    "id": "hunger",
    "name": "Fome, Apetite e Alívio Pós-Refeição",
    "codes": [
      "1f60b",
      "1f60c",
      "1f62e_200d_1f4a8",
      "1f924"
    ]
  },
  {
    "id": "sleep",
    "name": "Sono, Cansaço e Clima/Temperatura",
    "codes": [
      "1f629",
      "1f62a",
      "1f62b",
      "1f634",
      "1f636_200d_1f32b",
      "1f971",
      "1f975",
      "1f976",
      "1fae0",
      "1fae9",
      "1faea"
    ]
  },
  {
    "id": "sad",
    "name": "Tristeza, Desânimo e Choro",
    "codes": [
      "1f612",
      "1f614",
      "1f61e",
      "1f622",
      "1f623",
      "1f625",
      "1f62d",
      "1f641",
      "1f97a",
      "2639"
    ]
  },
  {
    "id": "anger",
    "name": "Raiva, Irritação e Tédio/Julgamento",
    "codes": [
      "1f620",
      "1f621",
      "1f624",
      "1f644",
      "1f928",
      "1f92c",
      "1fae4"
    ]
  },
  {
    "id": "fear",
    "name": "Medo, Ansiedade, Tontura e Saúde/Mal-Estar",
    "codes": [
      "1f605",
      "1f613",
      "1f616",
      "1f626",
      "1f628",
      "1f630",
      "1f631",
      "1f635",
      "1f635_200d_1f4ab",
      "1f637",
      "1f912",
      "1f915",
      "1f922",
      "1f927",
      "1f92e",
      "1f974",
      "1fae8"
    ]
  },
  {
    "id": "surprise",
    "name": "Surpresa, Espanto e Confusão",
    "codes": [
      "1f615",
      "1f61f",
      "1f627",
      "1f62e",
      "1f62f",
      "1f632",
      "1f92f",
      "1fae2",
      "1fae3"
    ]
  },
  {
    "id": "curious",
    "name": "Curiosidade, Atitude, Segredo e Estilo",
    "codes": [
      "1f60e",
      "1f60f",
      "1f610",
      "1f611",
      "1f62c",
      "1f633",
      "1f636",
      "1f642_200d_2194",
      "1f642_200d_2195",
      "1f910",
      "1f911",
      "1f913",
      "1f914",
      "1f925",
      "1f92a",
      "1f92b",
      "1f92d",
      "1f978",
      "1fae1",
      "1fae5",
      "1f9d0"
    ]
  }
];
  var VS16_AFTER = { '263a': 1, '2639': 1, '2194': 1, '2195': 1 };
  function toChar(code) {
    var parts = code.split('_');
    var s = parts.map(function (h) {
      var c = String.fromCodePoint(parseInt(h, 16));
      return VS16_AFTER[h] ? c + '\uFE0F' : c;
    }).join('');
    return s;
  }
  var ALL = [], byCode = {}, byGroup = {};
  GROUPS.forEach(function (g) {
    byGroup[g.id] = g;
    g.items = g.codes.map(function (code) {
      var it = { code: code, group: g.id, file: 'assets/emoji_u' + code + '_2d.webp', char: toChar(code) };
      byCode[code] = it; ALL.push(it); return it;
    });
  });
  root.PingoCatalog = { GROUPS: GROUPS, ALL: ALL, byCode: byCode, byGroup: byGroup };
})(typeof window !== 'undefined' ? window : globalThis);
