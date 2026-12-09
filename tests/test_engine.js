const E=require(require('path').join(__dirname,'..','js','engine.js'));
const assert=require('assert');
function seeded(s){return ()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296}}
const T0=new Date(2026,0,5,10,0,0).getTime();
// 1) ovo choca
let s=E.defaultState(T0); let r=E.advance(s,T0,T0+4*60000,{rand:seeded(1)});
assert.equal(s.pet.stage,'baby'); assert(r.events.some(e=>e.k==='hatch'));
// 2) offline 3h: necessidades caem, sem morrer
s=E.defaultState(T0); E.advance(s,T0,T0+5*60000,{rand:seeded(2)}); let t=T0+5*60000;
const h0=s.pet.hunger; E.advance(s,t,t+3*3600000,{rand:seeded(2)});
console.log('3h: hunger',h0.toFixed(1),'->',s.pet.hunger.toFixed(1),'happy',s.pet.happy.toFixed(1),'energy',s.pet.energy.toFixed(1));
assert(s.pet.hunger<h0 && !s.pet.ended);
// 3) ausência de 8h não mata (grace 12h) (proteção)
E.advance(s,t+3*3600000,t+11*3600000,{rand:seeded(3)}); console.log('23h total: ended?',s.pet.ended,'health',s.pet.health.toFixed(1),'stage',s.pet.stage,'sleeping',s.pet.sleeping);
assert(!s.pet.ended);
// 4) ausência de 6 dias → evolução e talvez fim
s=E.defaultState(T0); E.advance(s,T0,T0+5*60000,{rand:seeded(4)}); t=T0+5*60000;
E.advance(s,t,t+6*86400000,{rand:seeded(4)}); console.log('6d: stage',s.pet.stage,'form',s.pet.form,'ended',JSON.stringify(s.pet.ended),'age',E.fmtAge(s.pet.ageMin));
// 5) cuidado ativo: alimentar regularmente mantém vivo 5 dias
s=E.defaultState(T0); E.advance(s,T0,T0+5*60000,{rand:seeded(5)}); t=T0+5*60000; const rnd=seeded(6);
for(let i=0;i<5*24*4;i++){ const nt=t+15*60000; E.advance(s,t,nt,{rand:rnd}); t=nt; const p=s.pet;
 if(p.hunger<60)E.feed(s,'meal',t,rnd); if(p.happy<60&&E.canPlay(p).ok)E.playResult(s,t,12,10); if(p.poops||p.hygiene<60)E.clean(s,t); if(p.sick)E.medicine(s,t); if(p.tantrum)E.discipline(s,t); if(p.sleeping&&p.lightOn)E.toggleLight(s,t); if(!p.sleeping&&p.energy<20)E.toggleSleep(s,t);
 if(p.water<60)E.water(s,t); if(p.groom<50)E.brush(s,t); if(p.vet<40)E.vet(s,t); if(p.affection<50)E.hug(s,t); if(p.mind<50)E.talk(s,t); if(p.walkNeed<40)E.walk(s,t,rnd); if(p.work<50)E.train(s,t); if(p.sleeping&&!p.blanket)E.blanket(s,t);}
console.log('5d cuidado: stage',s.pet.stage,'form',s.pet.form,'mistakes',s.pet.careMistakes,'ended',s.pet.ended,'health',s.pet.health.toFixed(0),'meals',s.pet.stats.meals,'log',s.log.length);
assert(!s.pet.ended);
// 6) sanitize
const raw=JSON.parse(JSON.stringify({app:'pingo-retriever',version:1,state:s,settings:{theme:'neon',mode:'dark'}}));
const ok=E.sanitize(raw,t); assert.equal(ok.state.pet.stage,s.pet.stage); assert.equal(ok.settings.theme,'neon');
raw.state.pet.hunger='abc'; raw.state.pet.health=9999; raw.state.log.push({t:'x',k:'<script>',m:'a'.repeat(999)});
const ok2=E.sanitize(raw,t); assert.equal(ok2.state.pet.health,100); assert(ok2.state.log.at(-1).m.length===140);
for(const bad of [null,[],{app:'x'},{app:'pingo-retriever',version:99,state:{}},{app:'pingo-retriever',version:1,state:{pet:{stage:'zzz'}}}]){ assert.throws(()=>E.sanitize(bad,t)); }
console.log('engine OK');
