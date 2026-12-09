const E=require(require('path').join(__dirname,'..','js','engine.js')),assert=require('assert');
const T0=new Date(2026,0,5,10).getTime();
let s=E.defaultState(T0); E.advance(s,T0,T0+2*60000,{rand:()=>0.5});
assert.equal(s.pet.name,'Pingo'); assert(!s.pet.named);
assert.equal(E.sanitizeName('  <b>Rex</b>  '),'bRexb'); assert.equal(E.sanitizeName('A'.repeat(30)).length,12); assert.equal(E.sanitizeName('   '),'');
assert(!E.rename(s,T0,'###').ok);
let r=E.rename(s,T0,'Thor'); assert(r.ok); assert.equal(s.pet.name,'Thor'); assert(s.pet.named);
// DNA e save v2 round-trip
const dna=E.makeDna(s); assert.equal(dna.n,'Thor'); assert.equal(E.validateDna(JSON.parse(JSON.stringify(dna))).n,'Thor');
let ok=E.sanitize(JSON.parse(JSON.stringify({app:'pingo-retriever',version:2,state:s})),T0+1e5); assert.equal(ok.state.pet.name,'Thor');
// migração v1 (sem campos novos)
const old=JSON.parse(JSON.stringify({app:'pingo-retriever',version:1,state:s})); ['name','named','comfort','blanket','walkNeed'].forEach(k=>delete old.state.pet[k]);
ok=E.sanitize(old,T0+1e5); assert.equal(ok.state.pet.name,'Pingo'); assert.equal(ok.state.pet.comfort,100); assert.equal(ok.state.pet.blanket,false);
// frio: dormir sem cobertor
const night=new Date(2026,0,5,23).getTime(); s=E.defaultState(night); E.advance(s,night,night+2*60000,{rand:()=>0.5});
s.pet.sleeping=true; s.pet.lightOn=false; let t=night+2*60000;
E.advance(s,t,t+3*3600000,{rand:()=>0.9}); assert(s.pet.comfort<30,'comfort '+s.pet.comfort); assert(E.getCalls(s.pet).cold);
assert(E.blanket(s,t+3*3600000).ok); assert(s.pet.blanket);
t+=3*3600000; E.advance(s,t,t+3*3600000,{rand:()=>0.9}); assert(s.pet.comfort>60,'warm '+s.pet.comfort);
// com cobertor desde o início: sem frio
s=E.defaultState(night); E.advance(s,night,night+2*60000,{rand:()=>0.5}); s.pet.sleeping=true; E.blanket(s,night); t=night+2*60000;
E.advance(s,t,t+3*3600000,{rand:()=>0.9}); assert(s.pet.comfort>=90);
// passeio
s=E.defaultState(T0); E.advance(s,T0,T0+2*60000,{rand:()=>0.5}); t=T0+2*60000; s.pet.walkNeed=5;
assert(E.getCalls(s.pet).walk); const hp=s.pet.happy; assert(E.walk(s,t,()=>0.1).ok); assert.equal(s.pet.walkNeed,100); assert(s.pet.happy>hp);
// frio externo derruba conforto mesmo acordado
s=E.defaultState(T0); E.advance(s,T0,T0+2*60000,{rand:()=>0.5}); t=T0+2*60000; E.advance(s,t,t+2*3600000,{rand:()=>0.9,tempC:0}); assert(s.pet.comfort<70,'cold out '+s.pet.comfort);
console.log('engine v1.2 stage1 OK');
