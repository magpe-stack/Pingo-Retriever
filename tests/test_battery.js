const E=require(require('path').join(__dirname,'..','js','engine.js')),assert=require('assert');
const T=new Date(2026,0,5,14).getTime(),MIN=60000;
function mk(){const s=E.defaultState(T);E.advance(s,T,T+2*MIN,{rand:()=>.5});Object.assign(s.pet,{stage:'adult',sleeping:false,energy:50,happy:50,affection:50,comfort:50,health:80});return s}
assert.equal(E.batState(null),null);assert.equal(E.batState({level:.05,charging:false}),'critical');assert.equal(E.batState({level:.15,charging:false}),'low');
assert.equal(E.batState({level:.5,charging:true}),'charging');assert.equal(E.batState({level:.99,charging:true}),'full');assert.equal(E.batState({level:.6,charging:false}),'ok');assert.equal(E.batState({level:NaN}),null);
function run(b){const s=mk();let t=T+2*MIN;for(let i=0;i<30;i++){E.advance(s,t,t+MIN,{rand:()=>.5,battery:b});t+=MIN;s.pet.sleeping=false}return s.pet}
const base=run(null),chg=run({level:.5,charging:true}),low=run({level:.15,charging:false}),crit=run({level:.04,charging:false}),full=run({level:1,charging:true});
assert(chg.energy>base.energy&&chg.affection>base.affection,'carregando recarrega');
assert(low.energy<base.energy&&low.happy<base.happy,'baixa cansa');assert(crit.energy<low.energy,'crítica pior');
assert(full.happy>base.happy,'cheia alegra');
// sem API: nada muda; ausência longa ignora bateria
const a=mk(),b=mk();E.advance(a,T+2*MIN,T+3*3600000,{rand:()=>.5});E.advance(b,T+2*MIN,T+3*3600000,{rand:()=>.5,battery:{level:.04,charging:false}});assert.equal(Math.round(a.pet.energy),Math.round(b.pet.energy));
// humor
const s=mk();s.pet.happy=80;
assert.equal(E.mood(s,T,{battery:'charging'}).cause,'charging');assert.equal(E.mood(s,T,{battery:'low'}).cause,'battery_low');assert.equal(E.mood(s,T,{battery:'critical'}).cause,'battery_crit');assert.equal(E.mood(s,T,{battery:'full'}).cause,'battery_full');
assert.notEqual(E.mood(s,T,{}).cause,'charging');
// pulso de bateria
const p=mk();p.pulse.next=T+3*MIN;const o={events:[]};E.pulseCheck(p,T+4*MIN,{rand:()=>.5,offline:false,bat:'low'},o);assert.equal(o.events[0].id,'battery');
console.log('battery OK');
