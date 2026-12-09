const E=require(require('path').join(__dirname,'..','js','engine.js')),assert=require('assert');
function seeded(s){return ()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296}}
const day=new Date(2026,0,5,10).getTime(); const MIN=60000;
function mk(t){const s=E.defaultState(t);E.advance(s,t,t+2*MIN,{rand:()=>0.5});s.pet.hunger=s.pet.happy=s.pet.hygiene=s.pet.energy=90;return s}
// 1) taxa: em 200 h acordado de dia surgem eventos, mas com tempo entre eles >= 60 min
let s=mk(day),t=day+2*MIN,rnd=seeded(7),evs=[],last=null,minGap=1e12;
for(let i=0;i<200*60;i++){ const nt=t+MIN; const o=E.advance(s,t,nt,{rand:rnd}); t=nt; const p=s.pet; p.hunger=p.happy=p.hygiene=90; p.energy=90; p.health=100; p.sleeping=false; p.stayAwake=true; p.tantrum=false; p.sick=false; p.poops=0;
  o.events.filter(e=>e.k==='event').forEach(e=>{evs.push(e.kind); if(last!=null) minGap=Math.min(minGap,t-last); last=t;});
  if(s.event&&t-s.event.at>5*MIN){ E.claimEvent(s,t,rnd); } }
console.log('eventos em 200h:',evs.length,[...new Set(evs)],'menor intervalo(min):',minGap/MIN); assert(evs.length>=4&&evs.length<=45); assert(minGap>=90*MIN);
assert(Object.keys(s.finds).length>=1);
// 2) condições: 'treasure'/'rainbow' só de dia, 'star' só à noite
s=mk(day); t=day+2*MIN; const night=new Date(2026,0,5,21).getTime(); const kinds={}; 
function run(base,hours,seed,keepAwake){const st=mk(base);let tt=base+2*MIN;const r=seeded(seed);const ks=new Set();for(let i=0;i<hours*60;i++){const o=E.advance(st,tt,tt+MIN,{rand:r});tt+=MIN;st.pet.sleeping=false;st.pet.stayAwake=true;st.pet.energy=90;st.pet.hunger=90;st.pet.happy=90;st.pet.health=100;st.pet.hygiene=90;st.pet.poops=0;o.events.filter(e=>e.k==='event').forEach(e=>ks.add(e.kind));st.event=null;st.evCd=0;}return ks}
const dk=run(new Date(2026,0,5,8).getTime(),8,3), nk=run(new Date(2026,0,5,19,30).getTime(),9,4);
console.log('dia(8-16h):',[...dk],'noite:',[...nk]); assert(!dk.has('star')); assert(!nk.has('treasure')&&!nk.has('rainbow'));
// 3) reclamar
s=mk(day); t=day+2*MIN; s.event={k:'treasure',at:t,until:t+15*MIN}; let r=E.claimEvent(s,t+MIN,seeded(1)); assert(r.ok&&r.find&&s.event===null&&s.finds[r.find.id]===1&&r.find.isNew);
s.event={k:'gift',at:t,until:t+30*MIN}; r=E.claimEvent(s,t+5*MIN,seeded(2)); assert(r.ok); 
s.event={k:'rainbow',at:t,until:t+MIN}; r=E.claimEvent(s,t+5*MIN); assert(!r.ok&&s.event===null); // expirou
s.event={k:'star',at:t,until:t+10*MIN}; s.pet.sleeping=true; assert(!E.claimEvent(s,t+MIN).ok&&s.event); s.pet.sleeping=false;
assert(!E.claimEvent(E.defaultState(day),day).ok);
// 4) expira sozinho no avanço
s=mk(day); t=day+2*MIN; s.event={k:'rainbow',at:t,until:t+5*MIN}; s.evCd=t+1e9; E.advance(s,t,t+10*MIN,{rand:()=>0.99}); assert.equal(s.event,null);
// 5) aniversário (data real)
const f=new Date(2025,5,10,9).getTime(); s=E.defaultState(f); s.firstAt=f; const bt=new Date(2026,5,10,12).getTime(); E.advance(s,f,f+2*MIN,{rand:()=>0.5}); s.lastTick=bt-MIN; s.pet.hunger=s.pet.happy=s.pet.hygiene=s.pet.energy=90; s.pet.ageMin=30;
let o=E.advance(s,bt-MIN,bt,{rand:()=>0.5}); assert(o.events.some(e=>e.kind==='birthday'),'aniversário'); assert.equal(s.bdayYear,2026); assert(E.claimEvent(s,bt+MIN).find.id==='bolo');
s.evCd=0; o=E.advance(s,bt,bt+MIN,{rand:()=>0.5}); assert(!o.events.some(e=>e.kind==='birthday'),'só uma vez no ano');
// 6) presente ao voltar de ausência longa
s=mk(day); t=day+2*MIN; let hits=0; for(let i=0;i<200;i++){const c=JSON.parse(JSON.stringify(s)); c.evCd=0; const r2=seeded(i+1); E.advance(c,t,t+2*3600000,{rand:r2}); if(c.event) hits++;} console.log('presentes após 2h fora (200 tentativas):',hits); assert(hits>20&&hits<140);
// 7) sequência de dias
s=E.defaultState(day); let x=E.touchStreak(s,day); assert.equal(x.count,1); assert(!x.up); assert.equal(E.touchStreak(s,day+3600000),null);
x=E.touchStreak(s,day+DAYMS(1)); assert.equal(x.count,2); x=E.touchStreak(s,day+DAYMS(2)); assert.equal(x.count,3); assert.equal(x.milestone,3); assert.equal(s.finds.medalha,1);
x=E.touchStreak(s,day+DAYMS(5)); assert.equal(x.count,1); assert.equal(s.streak.best,3);
function DAYMS(n){return n*86400000}
// 8) save
s.finds.gema=2; s.event={k:'gift',at:day,until:day+1e6}; const o2=E.sanitize(JSON.parse(JSON.stringify({app:'pingo-retriever',version:2,state:s})),day+1e5); assert.equal(o2.state.finds.gema,2); assert(o2.state.event); assert.equal(o2.state.streak.best,3);
const raw=JSON.parse(JSON.stringify({app:'pingo-retriever',version:2,state:s})); raw.state.finds={gema:'x',hack:5,osso:99999}; raw.state.event={k:'evil'}; raw.state.streak={last:'<b>',count:-4}; const o3=E.sanitize(raw,day+1e5); assert(!o3.state.finds.gema&&!o3.state.finds.hack&&o3.state.finds.osso===9999&&o3.state.event===null&&o3.state.streak.last===null&&o3.state.streak.count===0);
const old=JSON.parse(JSON.stringify({app:'pingo-retriever',version:1,state:E.defaultState(day)})); delete old.state.finds; delete old.state.streak; const o4=E.sanitize(old,day+1e5); assert.deepEqual(o4.state.finds,{}); assert.equal(o4.state.streak.count,0);
console.log('events OK');
