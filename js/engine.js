/* Pingo Retriever — motor do jogo (lógica pura, sem DOM). Funciona no navegador e no Node (testes). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PingoEngine = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var MIN = 60000, HOUR = 3600000, DAY = 86400000;
  var FORMAT_VERSION = 1;
  var APP_ID = 'pingo-retriever';
  var EGG_MS = 3 * MIN;                // tempo até o ovo chocar
  var LIFESPAN_MIN = 14 * 1440;        // 14 dias de vida natural
  var OFFLINE_GRACE_MS = 24 * HOUR;    // proteção: o pet não morre numa única ausência < 24 h
  var CALL_MISTAKE_MS = 25 * MIN;      // chamado ignorado por 25 min = erro de cuidado
  var TANTRUM_MS = 20 * MIN;

  var STAGES = ['egg', 'baby', 'child', 'teen', 'adult', 'senior'];
  var STAGE_INFO = {
    egg:    { label: 'Ovo',         from: 0,        ideal: 0 },
    baby:   { label: 'Filhote',     from: 0,        ideal: 800 },
    child:  { label: 'Jovem',       from: 12 * 60,  ideal: 4000 },
    teen:   { label: 'Adolescente', from: 48 * 60,  ideal: 14000 },
    adult:  { label: 'Adulto',      from: 4 * 1440, ideal: 29000 },
    senior: { label: 'Sênior',      from: 10 * 1440, ideal: 28000 }
  };
  var FORMS = {
    radiante: { label: 'Radiante', decay: 0.9, tantrum: 0.7 },
    comum:    { label: 'Comum',    decay: 1.0, tantrum: 1.0 },
    travesso: { label: 'Travesso', decay: 1.1, tantrum: 1.5 }
  };
  var CALL_KEYS = ['hunger', 'happy', 'dirty', 'sick', 'tantrum', 'sleepy', 'light'];
  var NO_MISTAKE = { light: 1, sleepy: 1 };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, min, max, def) {
    v = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
    return (typeof v === 'number' && isFinite(v)) ? clamp(v, min, max) : def;
  }
  function str(v, max, def) { return typeof v === 'string' ? v.slice(0, max) : def; }
  function bool(v, def) { return typeof v === 'boolean' ? v : def; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function localDate(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function isNight(t) { var h = new Date(t).getHours(); return h >= 22 || h < 7; }


  /* ---------------- Diário procedural: várias frases curtas por evento ---------------- */
  var PHRASES = {
    birth: ['Pingo nasceu! Geração {g}.', 'A casca rachou: oi, mundo! Geração {g}.', 'Chegou um filhote novo. Geração {g}.'],
    evolve: ['Evoluiu para {stage} ({form}).', 'Cresceu: agora é {stage} ({form}).', 'Virou {stage} ({form})!'],
    sleep_night: ['Foi dormir sob as estrelas.', 'Bocejou e apagou.', 'Enrolou o rabo e dormiu.'],
    sleep_nap: ['Caiu de sono.', 'Tirou uma sonequinha.', 'Cansou e deitou.'],
    sleep_manual: ['Foi para a caminha.', 'Ganhou boa noite e fechou os olhos.'],
    wake: ['Acordou descansado.', 'Espreguiçou e abriu os olhos.', 'Bom dia, rabinho abanando!'],
    wake_manual: ['Foi acordado.', 'Acordou com um carinho.'],
    poop: ['Fez cocô.', 'Deixou um presentinho.', 'Precisou ir ao cantinho.'],
    sick: ['Ficou doente.', 'Amanheceu abatido: está doente.', 'Espirrou e ficou de cama.'],
    tantrum: ['Fez birra.', 'Emburrou e bateu o pé.', 'Rosnou de mau humor.'],
    mistake_tantrum: ['Birra ignorada (erro de cuidado).', 'Ninguém ligou para a birra (erro de cuidado).'],
    mistake_call: ['Chamado ignorado (erro de cuidado).', 'Pediu ajuda e ficou esperando (erro de cuidado).'],
    meal: ['Devorou a refeição.', 'Lambeu o prato.', 'Comeu tudo e abanou o rabo.'],
    snack: ['Crocou um lanchinho.', 'Roubou um biscoito.', 'Petisco aprovado.'],
    clean_poop: ['Limpeza feita ({n} cocô{pl}).', 'Casa limpa: {n} cocô{pl} a menos.'],
    clean_bath: ['Tomou banho.', 'Saiu do banho cheiroso.', 'Ensaboado e feliz.'],
    heal: ['Foi curado.', 'A febre passou.', 'Recuperou a saúde.'],
    pill: ['Tomou uma dose de remédio.', 'Engoliu o remédio fazendo careta.'],
    discipline_ok: ['Levou uma bronca e aprendeu.', 'Ouviu a bronca e baixou as orelhas.'],
    discipline_bad: ['Bronca sem motivo… ficou triste.', 'Levou bronca injusta e ficou chateado.'],
    game_win: ['Pega-Bola: {n} bolinhas, vitória!', 'Ganhou o Pega-Bola com {n} bolinhas!'],
    game_lose: ['Pega-Bola: {n} bolinhas.', 'Perdeu por pouco: {n} bolinhas.'],
    end_age: ['Pingo viveu uma vida longa e foi brincar nas estrelas.'],
    end_sick: ['Pingo não resistiu à doença.'],
    end_neglect: ['Pingo ficou sem cuidados e foi embora.'],
    gen: ['Um novo ovo apareceu — Geração {g}.', 'Geração {g} começou com um ovo novo.'],
    pet: ['Ganhou carinho e fechou os olhinhos.', 'Derreteu com o carinho.', 'Pediu mais cafuné.'],
    visit: ['Recebeu a visita do Pingo #{id} ({form}, Geração {g}).', 'Brincou com o Pingo #{id} ({form}).'],
    shake: ['Foi sacudido e ficou tonto.', 'O mundo girou: tontura!'],
    sound_cheer: ['Gostou do som e dançou.', 'Ouviu música e abanou o rabo.'],
    sound_stress: ['Muito barulho: ficou estressado.', 'Tapou as orelhas com o barulho.'],
    weather_hot: ['Lá fora: {t}°C. Pingo está derretendo.', 'Calorão ({t}°C): língua de fora.'],
    weather_cold: ['Lá fora: {t}°C. Pingo está tremendo.', 'Friozinho ({t}°C): quer cobertor.'],
    weather_rain: ['Está chovendo ({t}°C). Pingo olha pela janela.', 'Chuva lá fora ({t}°C).'],
    weather_mild: ['Tempo agradável ({t}°C).', 'Clima gostoso: {t}°C.'],
    battery_low: ['Bateria baixa ({p}%): bocejou de cansaço.', 'Aparelho com {p}%: Pingo ficou sonolento.'],
    battery_charge: ['Ligou na tomada: cócegas de energia.', 'Carregando: Pingo sentiu um friozinho bom.'],
    light_auto: ['Apagou a luz sozinho (sensor de luz).', 'Escureceu e a luz foi apagada.']
  };
  function phrase(key, vars, rand) {
    var arr = PHRASES[key]; if (!arr) return '';
    var t = arr[Math.floor((rand || Math.random)() * arr.length)];
    return t.replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] != null ? vars[k] : ''; });
  }
  function randId() {
    var a = 'abcdefghjkmnpqrstuvwxyz23456789', s = '';
    for (var i = 0; i < 6; i++) s += a.charAt(Math.floor(Math.random() * a.length));
    return s;
  }

  function newPet(now, gen) {
    return {
      id: randId(), stage: 'egg', gen: gen, bornAt: now, hatchAt: now + EGG_MS, ageMin: 0,
      hunger: 80, happy: 80, energy: 90, hygiene: 100, health: 100, discipline: 50,
      weight: 0, sick: false, pills: 0, poops: 0, poopTimer: null,
      sleeping: false, lightOn: true, stayAwake: false,
      tantrum: false, tantrumSince: 0,
      form: 'comum', careAcc: 0, careDt: 0, mistakesSinceEvo: 0, careMistakes: 0,
      calls: {}, ended: null,
      stats: { meals: 0, snacks: 0, games: 0, wins: 0, pills: 0, cleans: 0, pets: 0, visits: 0 }
    };
  }

  function defaultState(now) {
    return {
      v: FORMAT_VERSION, lastTick: now, gen: 1,
      pet: newPet(now, 1), log: [], history: [], seen: [], friends: [],
      save: { date: null, at: 0, rev: 0 }
    };
  }

  function addLog(state, t, kind, msg) {
    state.log.push({ t: t, k: kind, m: msg });
    if (state.log.length > 150) state.log.splice(0, state.log.length - 150);
  }

  function idealWeight(pet) { return STAGE_INFO[pet.stage] ? STAGE_INFO[pet.stage].ideal : 0; }
  function stageForAge(min) {
    var s = 'baby';
    for (var i = 1; i < STAGES.length; i++) if (min >= STAGE_INFO[STAGES[i]].from) s = STAGES[i];
    return s;
  }
  function careQuality(pet) {
    if (pet.careDt <= 0) return 60;
    return clamp(pet.careAcc / pet.careDt - pet.mistakesSinceEvo * 4, 0, 100);
  }

  function getCalls(pet) {
    var c = {};
    if (pet.stage === 'egg' || pet.ended) return c;
    if (pet.hunger < 20) c.hunger = true;
    if (pet.happy < 20) c.happy = true;
    if (pet.hygiene < 25 || pet.poops >= 2) c.dirty = true;
    if (pet.sick) c.sick = true;
    if (pet.tantrum) c.tantrum = true;
    if (pet.energy < 15 && !pet.sleeping) c.sleepy = true;
    if (pet.sleeping && pet.lightOn) c.light = true;
    return c;
  }

  function endPet(state, t, cause, out) {
    var pet = state.pet;
    pet.ended = { cause: cause, at: t };
    state.history.push({
      gen: pet.gen, days: Math.round(pet.ageMin / 1440 * 10) / 10, form: pet.form,
      cause: cause, at: t, stage: pet.stage
    });
    if (state.history.length > 30) state.history.shift();
    addLog(state, t, 'end', phrase('end_' + cause));
    out.events.push({ k: 'end', cause: cause });
  }

  function evolve(state, t, next, rand, out) {
    var pet = state.pet, q = careQuality(pet);
    if (pet.stage === 'baby') pet.form = q >= 75 ? 'radiante' : q >= 50 ? 'comum' : 'travesso';
    pet.stage = next;
    pet.weight = idealWeight(pet);
    pet.careAcc = 0; pet.careDt = 0; pet.mistakesSinceEvo = 0;
    addLog(state, t, 'evolve', phrase('evolve', { stage: STAGE_INFO[next].label, form: FORMS[pet.form].label }, rand));
    out.events.push({ k: 'evolve', stage: next });
  }

  function hatch(state, t, out) {
    var pet = state.pet;
    pet.stage = 'baby'; pet.ageMin = 0; pet.weight = STAGE_INFO.baby.ideal;
    pet.hunger = 80; pet.happy = 90; pet.energy = 90; pet.hygiene = 100; pet.health = 100;
    addLog(state, Math.min(t, pet.hatchAt), 'birth', phrase('birth', { g: pet.gen }));
    out.events.push({ k: 'hatch' });
  }

  function stepOnce(state, t, dt, ctx, out) {
    var pet = state.pet, rand = ctx.rand, h = dt / HOUR;

    if (pet.stage === 'egg') {
      if (t >= pet.hatchAt) hatch(state, t, out);
      return;
    }
    pet.ageMin += dt / MIN;

    var want = stageForAge(pet.ageMin);
    if (want !== pet.stage && STAGES.indexOf(want) > STAGES.indexOf(pet.stage)) evolve(state, t, want, rand, out);
    if (pet.ageMin >= LIFESPAN_MIN) { endPet(state, t, 'age', out); return; }

    var night = isNight(t);
    if (!night) pet.stayAwake = false;

    // Sono
    if (!pet.sleeping) {
      if ((night && !pet.stayAwake) || pet.energy <= 8) {
        pet.sleeping = true;
        addLog(state, t, 'sleep', phrase(night ? 'sleep_night' : 'sleep_nap', null, rand));
        out.events.push({ k: 'sleep' });
      }
    } else if (!night && pet.energy >= 90) {
      pet.sleeping = false;
      addLog(state, t, 'wake', phrase('wake', null, rand));
      out.events.push({ k: 'wake' });
    }

    var f = FORMS[pet.form] || FORMS.comum;
    if (pet.sleeping) {
      pet.hunger -= 3 * h * f.decay;
      pet.happy -= 1.5 * h * f.decay;
      pet.energy += (pet.lightOn ? 5 : 16) * h;
      if (pet.lightOn) pet.happy -= 2 * h;
    } else {
      pet.hunger -= 9 * h * f.decay;
      pet.happy -= 7 * h * f.decay;
      pet.energy -= 5 * h;
      pet.weight = Math.max(idealWeight(pet) * 0.8, pet.weight * (1 - 0.0015 * h));
    }
    pet.hygiene -= (2.5 + 3.5 * pet.poops) * h;
    pet.hunger = clamp(pet.hunger, 0, 100); pet.happy = clamp(pet.happy, 0, 100);
    pet.energy = clamp(pet.energy, 0, 100); pet.hygiene = clamp(pet.hygiene, 0, 100);

    // Cocô
    if (pet.poopTimer != null) {
      pet.poopTimer -= dt / MIN;
      if (pet.poopTimer <= 0) {
        pet.poops = Math.min(4, pet.poops + 1); pet.poopTimer = null;
        addLog(state, t, 'poop', phrase('poop', null, rand));
        out.events.push({ k: 'poop' });
      }
    }

    // Doença
    if (!pet.sick) {
      var risky = pet.hygiene < 25 || pet.poops >= 3 || pet.hunger < 15 || pet.happy < 10;
      var rate = risky ? 0.12 : 0.004;
      if (rand() < 1 - Math.exp(-rate * h)) {
        pet.sick = true; pet.pills = 2;
        addLog(state, t, 'sick', phrase('sick', null, rand));
        out.events.push({ k: 'sick' });
      }
    }

    // Birra
    if (!pet.sleeping) {
      if (!pet.tantrum) {
        var tr = (pet.discipline < 50 ? 0.25 : 0.10) * f.tantrum;
        if (rand() < 1 - Math.exp(-tr * h)) {
          pet.tantrum = true; pet.tantrumSince = t;
          addLog(state, t, 'tantrum', phrase('tantrum', null, rand));
          out.events.push({ k: 'tantrum' });
        }
      } else if (t - pet.tantrumSince > TANTRUM_MS) {
        pet.tantrum = false; pet.careMistakes++; pet.mistakesSinceEvo++;
        pet.discipline = clamp(pet.discipline - 10, 0, 100);
        addLog(state, t, 'mistake', phrase('mistake_tantrum', null, rand));
      }
    }

    // Saúde
    var dmg = 0;
    if (pet.hunger <= 0) dmg += 6;
    if (pet.energy <= 0) dmg += 4;
    if (pet.hygiene < 10) dmg += 3;
    if (pet.sick) dmg += 5;
    if (pet.poops >= 3) dmg += 1.5;
    if (pet.weight > idealWeight(pet) * 1.5) dmg += 1.5;
    var prevHealth = pet.health;
    if (dmg > 0) pet.health -= dmg * h;
    else if (!pet.sick && Math.min(pet.hunger, pet.happy, pet.energy, pet.hygiene) >= 30) pet.health += 3 * h;
    pet.health = clamp(pet.health, 0, 100);
    if (ctx.offline && (t - ctx.t0) < OFFLINE_GRACE_MS) pet.health = Math.max(pet.health, Math.min(prevHealth, 5));
    if (pet.health <= 0) { endPet(state, t, pet.sick ? 'sick' : 'neglect', out); return; }

    // Chamados / erros de cuidado
    var active = getCalls(pet), k;
    for (k in active) {
      if (!pet.calls[k]) pet.calls[k] = { since: t, mistake: false };
      else if (pet.sleeping && k !== 'sick') pet.calls[k].since = t;
      else if (!NO_MISTAKE[k] && !pet.calls[k].mistake && t - pet.calls[k].since > CALL_MISTAKE_MS) {
        pet.calls[k].mistake = true; pet.careMistakes++; pet.mistakesSinceEvo++;
        addLog(state, t, 'mistake', phrase('mistake_call', null, rand));
      }
    }
    for (k in pet.calls) if (!active[k]) delete pet.calls[k];

    pet.careAcc += (pet.hunger + pet.happy + pet.energy + pet.hygiene + pet.health) / 5 * (dt / MIN);
    pet.careDt += dt / MIN;
  }

  /** Avança a simulação de t0 a t1 (ms). Usa passos de 1 min (ou maiores em ausências muito longas). */
  function advance(state, t0, t1, opts) {
    opts = opts || {};
    var out = { events: [], gapMs: Math.max(0, t1 - t0) };
    var pet = state.pet;
    if (t1 <= t0) return out;
    if (pet.ended) { state.lastTick = t1; return out; }
    var total = t1 - t0;
    var stepMs = Math.max(MIN, Math.ceil(total / 3000 / MIN) * MIN);
    var ctx = { rand: opts.rand || Math.random, offline: total > 3 * MIN, t0: t0 };
    var t = t0;
    while (t < t1 && !state.pet.ended) {
      var dt = Math.min(stepMs, t1 - t);
      t += dt;
      stepOnce(state, t, dt, ctx, out);
    }
    state.lastTick = t1;
    return out;
  }

  /* ---------------- Ações ---------------- */
  function R(ok, msg, emotion, sound) { return { ok: ok, msg: msg, emotion: emotion, sound: sound }; }
  function blocked(pet) {
    if (pet.ended) return R(false, 'Pingo não está mais aqui.', 'sad', 'alert');
    if (pet.stage === 'egg') return R(false, 'Ainda é um ovo…', 'surprise', 'alert');
    return null;
  }

  function flavor(t) {
    var h = new Date(t).getHours();
    if (Math.random() > 0.35) return '';
    return h < 5 ? ' · madrugada' : h < 12 ? ' · de manhã' : h < 18 ? ' · à tarde' : ' · à noite';
  }

  function feed(state, kind, now, rand) {
    var pet = state.pet, b = blocked(pet); if (b) return b;
    if (pet.sleeping) return R(false, 'Shhh… está dormindo.', 'sleep', 'alert');
    var meal = kind === 'meal';
    if (meal && pet.hunger >= 90) return R(false, 'Sem fome agora. Recusou a refeição.', 'anger', 'alert');
    if (!meal && (pet.hunger >= 95 || pet.happy >= 96)) return R(false, 'Não quer lanche agora.', 'curious', 'alert');
    if (meal) {
      pet.hunger = clamp(pet.hunger + 35, 0, 100); pet.happy = clamp(pet.happy + 2, 0, 100);
      pet.weight *= 1.02; pet.stats.meals++;
      addLog(state, now, 'meal', phrase('meal') + flavor(now));
    } else {
      pet.hunger = clamp(pet.hunger + 10, 0, 100); pet.happy = clamp(pet.happy + 10, 0, 100);
      pet.weight *= 1.03; pet.stats.snacks++;
      addLog(state, now, 'snack', phrase('snack'));
    }
    if (pet.poopTimer == null && pet.poops < 4) pet.poopTimer = 45 + (rand || Math.random)() * 75;
    return R(true, meal ? 'Nham nham! Refeição completa.' : 'Lanchinho gostoso!', 'hunger', 'eat');
  }

  function clean(state, now) {
    var pet = state.pet, b = blocked(pet); if (b) return b;
    if (pet.poops === 0 && pet.hygiene >= 95) return R(false, 'Já está limpinho!', 'joy', 'alert');
    var n = pet.poops;
    pet.hygiene = clamp(pet.hygiene + 20 + 15 * n, 0, 100); pet.poops = 0; pet.stats.cleans++;
    addLog(state, now, 'clean', n ? phrase('clean_poop', { n: n, pl: n > 1 ? 's' : '' }) : phrase('clean_bath'));
    return R(true, 'Tudo limpinho!', 'joy', 'clean');
  }

  function medicine(state, now) {
    var pet = state.pet, b = blocked(pet); if (b) return b;
    if (!pet.sick) return R(false, 'Não está doente. Recusou o remédio.', 'anger', 'alert');
    pet.pills--; pet.stats.pills++;
    if (pet.pills <= 0) {
      pet.sick = false; pet.pills = 0; pet.health = clamp(pet.health + 15, 0, 100);
      addLog(state, now, 'heal', phrase('heal'));
      return R(true, 'Curado! Que alívio.', 'joy', 'heal');
    }
    addLog(state, now, 'pill', phrase('pill'));
    return R(true, 'Mais uma dose e fica bom.', 'fear', 'heal');
  }

  function discipline(state, now) {
    var pet = state.pet, b = blocked(pet); if (b) return b;
    if (pet.sleeping) return R(false, 'Está dormindo.', 'sleep', 'alert');
    if (pet.tantrum) {
      pet.tantrum = false; pet.discipline = clamp(pet.discipline + 15, 0, 100);
      pet.happy = clamp(pet.happy - 5, 0, 100);
      addLog(state, now, 'discipline', phrase('discipline_ok'));
      return R(true, 'Aprendeu a lição.', 'sad', 'click');
    }
    pet.happy = clamp(pet.happy - 6, 0, 100);
    addLog(state, now, 'discipline', phrase('discipline_bad'));
    return R(false, 'Sem motivo! Ficou chateado.', 'sad', 'alert');
  }

  function toggleLight(state, now) {
    var pet = state.pet, b = blocked(pet); if (b) return b;
    pet.lightOn = !pet.lightOn;
    return R(true, pet.lightOn ? 'Luz acesa.' : 'Luz apagada.', pet.sleeping ? 'sleep' : 'curious', 'click');
  }

  function toggleSleep(state, now) {
    var pet = state.pet, b = blocked(pet); if (b) return b;
    var night = isNight(now);
    if (!pet.sleeping) {
      if (!night && pet.energy > 85) return R(false, 'Sem sono agora.', 'curious', 'alert');
      pet.sleeping = true; pet.stayAwake = false;
      addLog(state, now, 'sleep', phrase('sleep_manual'));
      return R(true, 'Boa noite, Pingo…', 'sleep', 'sleep');
    }
    if (pet.energy < 25 && night) return R(false, 'Ainda está muito cansado.', 'sleep', 'alert');
    pet.sleeping = false; if (night) pet.stayAwake = true;
    addLog(state, now, 'wake', phrase('wake_manual'));
    return R(true, 'Bom dia!', 'surprise', 'click');
  }

  function canPlay(pet) {
    var b = blocked(pet); if (b) return b;
    if (pet.sleeping) return R(false, 'Está dormindo.', 'sleep', 'alert');
    if (pet.sick) return R(false, 'Doente demais para brincar.', 'fear', 'alert');
    if (pet.energy < 20) return R(false, 'Cansado demais para brincar.', 'sleep', 'alert');
    if (pet.hunger < 10) return R(false, 'Com fome demais para brincar.', 'hunger', 'alert');
    return R(true, '', 'fun', 'click');
  }

  function playResult(state, now, score, target) {
    var pet = state.pet, win = score >= target;
    pet.happy = clamp(pet.happy + (win ? 30 : 12), 0, 100);
    pet.energy = clamp(pet.energy - 12, 0, 100);
    pet.hunger = clamp(pet.hunger - 8, 0, 100);
    pet.weight *= 0.98; pet.stats.games++; if (win) pet.stats.wins++;
    addLog(state, now, 'game', phrase(win ? 'game_win' : 'game_lose', { n: score }) + flavor(now));
    return R(true, win ? 'Vitória! ' + score + ' bolinhas!' : score + ' bolinhas. Quase!', win ? 'joy' : 'sad', win ? 'win' : 'lose');
  }

  /** Carinho (gesto de arrastar sobre o Pingo ou Enter com foco nele). */
  function stroke(state, now) {
    var pet = state.pet, b = blocked(pet); if (b) return b;
    if (pet.sleeping) return R(false, 'Shhh… está dormindo.', 'sleep', 'alert');
    var gain = pet.happy >= 95 ? 0 : 3;
    pet.happy = clamp(pet.happy + gain, 0, 100);
    pet.stats.pets++;
    if (pet.stats.pets % 6 === 1) addLog(state, now, 'pet', phrase('pet'));
    return R(true, gain ? 'Que delícia de carinho!' : 'Já está radiante!', 'joy', 'pet');
  }

  /** Sacudir o aparelho (acelerômetro real). */
  function shaken(state, now) {
    var pet = state.pet, b = blocked(pet); if (b) return b;
    if (pet.sleeping) return R(false, 'Zzz… (mexeram na caminha)', 'sleep', 'alert');
    pet.happy = clamp(pet.happy - 2, 0, 100);
    addLog(state, now, 'shake', phrase('shake'));
    return R(true, 'Ui, que tontura!', 'dizzy', 'alert');
  }

  /** Reação a som ambiente (microfone): 'cheer' = música/ambiente animado, 'stress' = barulho forte. */
  function soundReact(state, now, kind) {
    var pet = state.pet, b = blocked(pet); if (b) return b;
    if (pet.sleeping) return R(false, '', 'sleep', null);
    if (kind === 'cheer') { pet.happy = clamp(pet.happy + 2, 0, 100); addLog(state, now, 'sound', phrase('sound_cheer')); return R(true, 'Que som legal!', 'fun', 'catch'); }
    pet.happy = clamp(pet.happy - 2, 0, 100); addLog(state, now, 'sound', phrase('sound_stress'));
    return R(true, 'Barulho demais!', 'fear', 'alert');
  }

  /** Anotações de contexto real (clima, bateria, luz): só diário, nada simulado. */
  function note(state, now, kind, vars) {
    var map = { hot: 'weather_hot', cold: 'weather_cold', rain: 'weather_rain', mild: 'weather_mild', batteryLow: 'battery_low', charging: 'battery_charge', lightAuto: 'light_auto' };
    var k = map[kind]; if (!k) return;
    addLog(state, now, k.indexOf('weather') === 0 ? 'weather' : k.indexOf('battery') === 0 ? 'battery' : 'light', phrase(k, vars));
  }

  /* ---------------- DNA e visitas ---------------- */
  function makeDna(state) {
    var p = state.pet;
    return { a: APP_ID, v: 1, id: p.id, g: state.gen || p.gen, f: p.form, s: p.stage, d: Math.round(p.ageMin / 1440 * 10) / 10, e: state.seen.length, c: p.careMistakes };
  }
  function validateDna(o) {
    if (!o || typeof o !== 'object' || o.a !== APP_ID) throw new Error('Este código não é um DNA de Pingo Retriever.');
    if (typeof o.id !== 'string' || !/^[a-z0-9]{4,12}$/.test(o.id)) throw new Error('DNA com identificação inválida.');
    return {
      id: o.id, g: Math.round(num(o.g, 1, 9999, 1)), f: FORMS[o.f] ? o.f : 'comum',
      s: STAGES.indexOf(o.s) >= 0 ? o.s : 'baby', d: num(o.d, 0, 9999, 0), e: Math.round(num(o.e, 0, 500, 0)), c: Math.round(num(o.c, 0, 99999, 0))
    };
  }
  function visit(state, now, dna) {
    var pet = state.pet, b = blocked(pet); if (b) return b;
    if (dna.id === pet.id) return R(false, 'Esse é o DNA do seu próprio Pingo!', 'curious', 'alert');
    var f = null; state.friends.forEach(function (x) { if (x.id === dna.id) f = x; });
    if (f && now - f.at < 6 * HOUR) return R(false, 'Esse amigo já visitou há pouco. Tente mais tarde.', 'curious', 'alert');
    if (pet.sleeping) return R(false, 'Pingo está dormindo. Receba a visita depois.', 'sleep', 'alert');
    pet.happy = clamp(pet.happy + 20, 0, 100); pet.stats.visits++;
    if (f) { f.at = now; f.gen = dna.g; f.form = dna.f; }
    else { state.friends.push({ id: dna.id, gen: dna.g, form: dna.f, at: now }); if (state.friends.length > 20) state.friends.shift(); }
    addLog(state, now, 'visit', phrase('visit', { id: dna.id, form: FORMS[dna.f].label, g: dna.g }));
    return R(true, 'Visita do Pingo #' + dna.id + '!', 'joy', 'win');
  }

  function lastLog(state) { return state.log.length ? state.log[state.log.length - 1] : null; }
  function daySummary(state, now) {
    var day = localDate(now), c = {};
    state.log.forEach(function (e) { if (localDate(e.t) === day) c[e.k] = (c[e.k] || 0) + 1; });
    return c;
  }

  function hatchTap(state, now) {
    var pet = state.pet;
    if (pet.stage !== 'egg') return null;
    pet.hatchAt = Math.max(now, pet.hatchAt - 10000);
    return Math.max(0, pet.hatchAt - now);
  }

  function newGeneration(state, now) {
    state.gen = (state.gen || 1) + 1;
    state.pet = newPet(now, state.gen);
    state.lastTick = now;
    addLog(state, now, 'gen', phrase('gen', { g: state.gen }));
  }

  /* ---------------- Validação de arquivo ---------------- */
  var LOG_KINDS = ['birth', 'evolve', 'sleep', 'wake', 'poop', 'sick', 'tantrum', 'mistake', 'meal', 'snack', 'clean', 'heal', 'pill', 'discipline', 'game', 'end', 'gen', 'load', 'save', 'pet', 'visit', 'shake', 'sound', 'weather', 'battery', 'light'];
  var CAUSES = ['age', 'sick', 'neglect'];

  /** Constrói um estado limpo a partir de dados não confiáveis. Lança Error com mensagem em PT-BR se inválido. */
  function sanitize(raw, now, validCodes, keepTick) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('O arquivo não contém um objeto válido.');
    if (raw.app !== APP_ID) throw new Error('Este arquivo não é um save do Pingo Retriever.');
    var version = num(raw.version, 0, 1e6, NaN);
    if (!isFinite(version)) throw new Error('Versão do save ausente.');
    if (version > FORMAT_VERSION) throw new Error('Save de uma versão mais nova do app (v' + version + ').');
    var s = raw.state;
    if (!s || typeof s !== 'object' || !s.pet || typeof s.pet !== 'object') throw new Error('Estado do pet ausente ou corrompido.');
    var p = s.pet, d = newPet(now, 1);
    var stage = STAGES.indexOf(p.stage) >= 0 ? p.stage : null;
    if (!stage) throw new Error('Estágio do pet inválido.');
    var pet = newPet(now, 1);
    pet.stage = stage;
    pet.id = typeof p.id === 'string' && /^[a-z0-9]{4,12}$/.test(p.id) ? p.id : pet.id;
    pet.gen = Math.round(num(p.gen, 1, 9999, 1));
    pet.bornAt = num(p.bornAt, 0, now + DAY, now);
    pet.hatchAt = num(p.hatchAt, 0, now + DAY, now);
    pet.ageMin = num(p.ageMin, 0, LIFESPAN_MIN * 2, 0);
    ['hunger', 'happy', 'energy', 'hygiene', 'health', 'discipline'].forEach(function (k) { pet[k] = num(p[k], 0, 100, d[k]); });
    pet.weight = num(p.weight, 0, 200000, STAGE_INFO[stage].ideal);
    pet.sick = bool(p.sick, false); pet.pills = Math.round(num(p.pills, 0, 5, pet.sick ? 2 : 0));
    pet.poops = Math.round(num(p.poops, 0, 4, 0));
    pet.poopTimer = p.poopTimer == null ? null : num(p.poopTimer, 0, 1000, null);
    pet.sleeping = bool(p.sleeping, false); pet.lightOn = bool(p.lightOn, true); pet.stayAwake = bool(p.stayAwake, false);
    pet.tantrum = bool(p.tantrum, false); pet.tantrumSince = num(p.tantrumSince, 0, now + DAY, now);
    pet.form = FORMS[p.form] ? p.form : 'comum';
    pet.careAcc = num(p.careAcc, 0, 1e9, 0); pet.careDt = num(p.careDt, 0, 1e7, 0);
    pet.mistakesSinceEvo = Math.round(num(p.mistakesSinceEvo, 0, 9999, 0));
    pet.careMistakes = Math.round(num(p.careMistakes, 0, 99999, 0));
    pet.calls = {};
    if (p.calls && typeof p.calls === 'object') CALL_KEYS.forEach(function (k) {
      var c = p.calls[k];
      if (c && typeof c === 'object') pet.calls[k] = { since: num(c.since, 0, now + DAY, now), mistake: bool(c.mistake, false) };
    });
    if (p.ended && typeof p.ended === 'object' && CAUSES.indexOf(p.ended.cause) >= 0) pet.ended = { cause: p.ended.cause, at: num(p.ended.at, 0, now + DAY, now) };
    var st = p.stats && typeof p.stats === 'object' ? p.stats : {};
    Object.keys(pet.stats).forEach(function (k) { pet.stats[k] = Math.round(num(st[k], 0, 1e7, 0)); });

    var out = defaultState(now);
    out.pet = pet;
    out.gen = Math.round(num(s.gen, 1, 9999, pet.gen));
    if (Array.isArray(s.log)) s.log.slice(-150).forEach(function (e) {
      if (!e || typeof e !== 'object') return;
      out.log.push({ t: num(e.t, 0, now + DAY, now), k: LOG_KINDS.indexOf(e.k) >= 0 ? e.k : 'save', m: str(e.m, 140, '') });
    });
    if (Array.isArray(s.history)) s.history.slice(-30).forEach(function (e) {
      if (!e || typeof e !== 'object') return;
      out.history.push({
        gen: Math.round(num(e.gen, 1, 9999, 1)), days: num(e.days, 0, 9999, 0),
        form: FORMS[e.form] ? e.form : 'comum', cause: CAUSES.indexOf(e.cause) >= 0 ? e.cause : 'neglect',
        at: num(e.at, 0, now + DAY, now), stage: STAGES.indexOf(e.stage) >= 0 ? e.stage : 'baby'
      });
    });
    if (Array.isArray(s.seen)) {
      var set = {};
      s.seen.slice(0, 500).forEach(function (c) { if (typeof c === 'string' && (!validCodes || validCodes[c])) set[c] = 1; });
      out.seen = Object.keys(set);
    }
    if (Array.isArray(s.friends)) s.friends.slice(-20).forEach(function (f) {
      if (!f || typeof f !== 'object' || typeof f.id !== 'string' || !/^[a-z0-9]{4,12}$/.test(f.id)) return;
      out.friends.push({ id: f.id, gen: Math.round(num(f.gen, 1, 9999, 1)), form: FORMS[f.form] ? f.form : 'comum', at: num(f.at, 0, now + DAY, 0) });
    });
    var sv = s.save && typeof s.save === 'object' ? s.save : {};
    out.save = {
      date: typeof sv.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sv.date) ? sv.date : null,
      at: num(sv.at, 0, now + DAY, 0), rev: Math.round(num(sv.rev, 0, 1e6, 0))
    };
    // Arquivo aberto pelo usuário: o tempo "para" (lastTick = agora). Restauração local: preserva o tick para simular o tempo offline.
    out.lastTick = keepTick ? num(s.lastTick, 0, now, now) : now;
    var cfg = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    return { state: out, settings: { theme: str(cfg.theme, 20, null), mode: str(cfg.mode, 10, null) } };
  }

  function fmtAge(min) {
    min = Math.floor(min);
    var d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
    return d > 0 ? d + 'd ' + h + 'h' : h > 0 ? h + 'h ' + m + 'min' : m + 'min';
  }
  function fmtWeight(g) { return g < 1000 ? Math.round(g) + ' g' : (g / 1000).toFixed(1).replace('.', ',') + ' kg'; }

  return {
    FORMAT_VERSION: FORMAT_VERSION, APP_ID: APP_ID, MIN: MIN, HOUR: HOUR, DAY: DAY,
    STAGES: STAGES, STAGE_INFO: STAGE_INFO, FORMS: FORMS, CALL_KEYS: CALL_KEYS,
    defaultState: defaultState, newPet: newPet, advance: advance, getCalls: getCalls,
    feed: feed, clean: clean, medicine: medicine, discipline: discipline,
    toggleLight: toggleLight, toggleSleep: toggleSleep, canPlay: canPlay, playResult: playResult,
    hatchTap: hatchTap, newGeneration: newGeneration, stroke: stroke, shaken: shaken, soundReact: soundReact, note: note,
    makeDna: makeDna, validateDna: validateDna, visit: visit, lastLog: lastLog, daySummary: daySummary, phrase: phrase, sanitize: sanitize, addLog: addLog,
    isNight: isNight, localDate: localDate, fmtAge: fmtAge, fmtWeight: fmtWeight, idealWeight: idealWeight
  };
});
