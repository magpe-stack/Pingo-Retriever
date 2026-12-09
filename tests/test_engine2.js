const E=require(require('path').join(__dirname,'..','js','engine.js')); const assert=require('assert');
const T0=new Date(2026,0,5,14,0,0).getTime(); let rnd=(s=>()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296})(7);
function baby(){const s=E.defaultState(T0);E.advance(s,T0,T0+5*60000,{rand:rnd});return s}
let s=baby();
// carinho
s.pet.happy=50; let r=E.stroke(s,T0+9e5); assert(r.ok&&s.pet.happy===53&&s.pet.stats.pets===1); s.pet.happy=99; r=E.stroke(s,T0+9e5); assert(s.pet.happy===99);
s.pet.sleeping=true; assert(!E.stroke(s,T0).ok); s.pet.sleeping=false;
// sacudir / som
s.pet.happy=60; assert(E.shaken(s,T0).ok&&s.pet.happy===58&&E.lastLog(s).k==='shake');
assert(E.soundReact(s,T0,'cheer').ok&&s.pet.happy===60); assert(E.soundReact(s,T0,'stress').ok&&s.pet.happy===58);
// notas de contexto
E.note(s,T0,'hot',{t:33}); assert(/33/.test(E.lastLog(s).m)&&E.lastLog(s).k==='weather'); E.note(s,T0,'batteryLow',{p:12}); assert(E.lastLog(s).k==='battery'); E.note(s,T0,'xyz');
const o=baby();
// sanitize: save novo e save antigo (v1.0, sem id/friends/novos stats)
const raw=JSON.parse(JSON.stringify({app:'pingo-retriever',version:1,state:o})); const ok=E.sanitize(raw,T0+9e8); assert.equal(ok.state.pet.id,o.pet.id); 
const old=JSON.parse(JSON.stringify({app:'pingo-retriever',version:1,state:baby()})); delete old.state.pet.id; delete old.state.pet.stats.pets;
const ok2=E.sanitize(old,T0+9e8); assert(/^[a-z0-9]{6}$/.test(ok2.state.pet.id)&&ok2.state.pet.stats.pets===0); 
raw.state.log.push({t:1,k:'visit',m:'ok'},{t:1,k:'hack',m:'x'}); const ok3=E.sanitize(raw,T0+9e8); assert(ok3.state.log.at(-1).k==='save'&&ok3.state.log.at(-2).k==='visit');
// diário procedural: variedade e resumo
const set=new Set(); for(let i=0;i<60;i++) set.add(E.phrase('meal')); assert(set.size>=3,'varia as frases'); 
for(const k of ['birth','evolve','sleep_night','poop','game_win','weather_cold','battery_charge','light_auto']) assert(E.phrase(k,{g:1,stage:'Jovem',form:'Comum',n:3,id:'abc',t:5,p:9}).length>5&&!/[{}]/.test(E.phrase(k,{g:1,stage:'a',form:'b',n:1,id:'x',t:1,p:1})),k);
const sm=E.daySummary(s,T0); assert(sm.shake>=1&&sm.weather===1);
console.log('engine v1.1 OK');
