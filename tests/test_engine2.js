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
// DNA
const dna=E.makeDna(s); assert(dna.id===s.pet.id); const v=E.validateDna(JSON.parse(JSON.stringify(dna))); assert.equal(v.id,dna.id);
for(const bad of [null,{},{a:'x'},{a:'pingo-retriever',id:'<script>'},{a:'pingo-retriever',id:'ab'}]) assert.throws(()=>E.validateDna(bad));
const weird=E.validateDna({a:'pingo-retriever',id:'abc123',g:'9e9',f:'hack',s:'zzz',d:-5,e:1e9,c:'x'}); assert(weird.g===9999&&weird.f==='comum'&&weird.s==='baby'&&weird.d===0&&weird.e===500&&weird.c===0);
// visitas
const o=baby(); assert(!E.visit(o,T0,E.validateDna(E.makeDna(o))).ok,'próprio DNA');
const guest={id:'zzz999',g:3,f:'radiante',s:'adult',d:5,e:40,c:0}; o.pet.happy=40; r=E.visit(o,T0+1e6,guest); assert(r.ok&&o.pet.happy===60&&o.friends.length===1&&o.pet.stats.visits===1);
assert(!E.visit(o,T0+2e6,guest).ok,'cooldown 6h'); assert(E.visit(o,T0+7*3600000,guest).ok&&o.friends.length===1,'após 6h ok, sem duplicar');
o.pet.sleeping=true; assert(!E.visit(o,T0+20*3600000,{...guest,id:'new111'}).ok);
for(let i=0;i<25;i++){o.pet.sleeping=false;E.visit(o,T0+i*1e5,{...guest,id:'g'+String(i).padStart(4,'0')});} assert(o.friends.length<=20);
const egg=E.defaultState(T0); assert(!E.visit(egg,T0,guest).ok,'ovo não recebe visita');
// sanitize: save novo e save antigo (v1.0, sem id/friends/novos stats)
const raw=JSON.parse(JSON.stringify({app:'pingo-retriever',version:1,state:o})); const ok=E.sanitize(raw,T0+9e8); assert.equal(ok.state.pet.id,o.pet.id); assert(ok.state.friends.length===o.friends.length);
const old=JSON.parse(JSON.stringify({app:'pingo-retriever',version:1,state:baby()})); delete old.state.friends; delete old.state.pet.id; delete old.state.pet.stats.pets; delete old.state.pet.stats.visits;
const ok2=E.sanitize(old,T0+9e8); assert(/^[a-z0-9]{6}$/.test(ok2.state.pet.id)&&ok2.state.friends.length===0&&ok2.state.pet.stats.pets===0); 
raw.state.friends.push({id:'<b>',gen:1}); raw.state.log.push({t:1,k:'visit',m:'ok'},{t:1,k:'hack',m:'x'}); const ok3=E.sanitize(raw,T0+9e8); assert(ok3.state.friends.every(f=>/^[a-z0-9]+$/.test(f.id))&&ok3.state.log.at(-1).k==='save'&&ok3.state.log.at(-2).k==='visit');
// diário procedural: variedade e resumo
const set=new Set(); for(let i=0;i<60;i++) set.add(E.phrase('meal')); assert(set.size>=3,'varia as frases'); 
for(const k of ['birth','evolve','sleep_night','poop','game_win','visit','weather_cold','battery_charge','light_auto']) assert(E.phrase(k,{g:1,stage:'Jovem',form:'Comum',n:3,id:'abc',t:5,p:9}).length>5&&!/[{}]/.test(E.phrase(k,{g:1,stage:'a',form:'b',n:1,id:'x',t:1,p:1})),k);
const sm=E.daySummary(s,T0); assert(sm.shake>=1&&sm.weather===1);
console.log('engine v1.1 OK');
