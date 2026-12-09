const E=require(require('path').join(__dirname,'..','js','engine.js')),assert=require('assert');
const day=new Date(2026,0,5,14).getTime();
function mk(){const s=E.defaultState(day);E.advance(s,day,day+2*60000,{rand:()=>0.5});const p=s.pet;p.hunger=50;p.happy=50;p.hygiene=40;p.energy=80;p.comfort=60;return s}
let s=mk(),t=day+2*60000,r;
r=E.water(s,t); assert(r.ok); r=E.water(s,t+1000); assert(!r.ok); s.pet.water=40; assert(E.water(s,t+5*60000).ok); s.pet.water=95; assert(!E.water(s,t+20*60000).ok,'cheio recusa');
r=E.treat(s,t); assert(r.ok); const d=s.pet.discipline; assert(!E.treat(s,t+1000).ok);
r=E.bath(s,t); assert(r.ok); assert.equal(s.pet.hygiene,100); assert(s.pet.comfort<60); assert(!E.bath(s,t+1000).ok);
s.pet.sick=true; s.pet.pills=2; r=E.vet(s,t); assert(r.ok&&!s.pet.sick); assert(!E.vet(s,t+1000).ok); assert(E.vet(s,t+31*60000).ok);
assert(E.brush(s,t).ok); assert(!E.brush(s,t+1000).ok); assert(E.brush(s,t+100000).ok);
let c0=s.pet.comfort; assert(E.hug(s,t).ok); assert(s.pet.comfort>c0);
assert(E.talk(s,t).ok); assert(E.music(s,t).ok); assert(!E.music(s,t+1000).ok);
// dormindo
s=mk(); s.pet.sleeping=true; s.pet.lightOn=false; ['water','treat','bath','vet','brush','hug','talk'].forEach(a=>assert(!E[a](s,t).ok,a));
r=E.music(s,t); assert(r.ok&&r.emotion==='sleep'); s.pet.lightOn=true; assert(!E.music(s,t+120000).ok);
// ovo / fim
const e=E.defaultState(day); ['water','vet','bath','music'].forEach(a=>assert(!E[a](e,day).ok));
// cd persiste e é sanitizado
s=mk(); E.water(s,t); const raw=JSON.parse(JSON.stringify({app:'pingo-retriever',version:2,state:s})); raw.state.pet.cd['x y']=5; raw.state.pet.cd.bad='abc';
const o=E.sanitize(raw,t+1000); assert(o.state.pet.cd.water>t); assert(!('x y' in o.state.pet.cd));
console.log('actions OK');
