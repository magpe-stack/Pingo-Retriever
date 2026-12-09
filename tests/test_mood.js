const E=require(require('path').join(__dirname,'..','js','engine.js')),assert=require('assert');
const day=new Date(2026,0,5,14).getTime(), night=new Date(2026,0,5,23).getTime();
function mk(t){const s=E.defaultState(t);E.advance(s,t,t+2*60000,{rand:()=>0.5});s.pet.hunger=s.pet.happy=s.pet.hygiene=s.pet.energy=90;s.pet.calls={};return s}
let s=mk(day), t=day+2*60000;
assert.equal(E.mood(s,t).g,'joy');
// determinismo: mesmo estado, mesmo humor, 100 vezes
for(let i=0;i<100;i++) assert.equal(E.mood(s,t).key,'joy:happy');
// histerese: happy 58 mantém joy se antes era joy, curious se não
s.pet.happy=58; assert.equal(E.mood(s,t,{prev:'joy'}).g,'joy'); assert.equal(E.mood(s,t,{prev:'curious'}).g,'curious');
// carinho / punição injusta
s.pet.happy=90; let r=E.discipline(s,t); assert(!r.ok); assert.equal(r.emotion,'anger'); assert.equal(E.mood(s,t+1000).key,'anger:unjust'); assert.notEqual(E.mood(s,t+4*60000).g,'anger');
// luz acesa dormindo = raiva; apagada = sono
s=mk(night); t=night+2*60000; s.pet.sleeping=true; s.pet.lightOn=true; assert.equal(E.mood(s,t).key,'anger:light_on');
s.pet.lightOn=false; assert.equal(E.mood(s,t).key,'sleep:sleeping');
// frio dormindo sem cobertor
s.pet.comfort=10; assert.equal(E.mood(s,t).g,'cold'); E.blanket(s,t); s.pet.comfort=80; assert.equal(E.mood(s,t).g,'sleep');
// acordado no escuro com energia: medo; cansado: sono
s=mk(night); t=night+2*60000; s.pet.sleeping=false; s.pet.lightOn=false; s.pet.energy=80; assert.equal(E.mood(s,t).key,'fear:dark');
s.pet.lightOn=true; s.pet.energy=40; assert.equal(E.mood(s,t).key,'sleep:sleepy');
// necessidades
s=mk(day); t=day+2*60000; s.pet.hunger=5; assert.equal(E.mood(s,t).g,'hunger'); s.pet.hunger=90; s.pet.comfort=10; assert.equal(E.mood(s,t).g,'cold');
s.pet.comfort=100; s.pet.sick=true; assert.equal(E.mood(s,t).level,3); s.pet.sick=false; s.pet.tantrum=true; assert.equal(E.mood(s,t).g,'anger');
s.pet.tantrum=false; assert.equal(E.mood(s,t,{env:'hot'}).g,'hot');
// grudge persiste no save
s=mk(day); E.discipline(s,day+9e4); const o=E.sanitize(JSON.parse(JSON.stringify({app:'pingo-retriever',version:2,state:s})),day+1e6); assert(o.state.pet.grudgeUntil>0);
console.log('mood OK');
