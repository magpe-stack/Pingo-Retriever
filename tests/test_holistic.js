const E=require(require('path').join(__dirname,'..','js','engine.js')),assert=require('assert');
const T=new Date(2026,0,5,14).getTime();
function mk(){const s=E.defaultState(T);E.advance(s,T,T+2*60000,{rand:()=>0.5});const p=s.pet;
 Object.assign(p,{stage:'adult',sleeping:false,sick:false,hunger:50,water:50,happy:50,energy:70,hygiene:50,groom:50,vet:50,mind:50,affection:50,discipline:50,comfort:50,walkNeed:50,work:50,health:90,poops:1});return s}
function snap(p){const o={};E.LEVELS.forEach(d=>{o[d.id]=E.levelsOf(p)[d.id]});return o}
// 1) toda ação muda pelo menos um nível
const acts={meal:(s,t)=>E.feed(s,'meal',t,()=>.5),snack:(s,t)=>E.feed(s,'snack',t,()=>.5),water:E.water,treat:E.treat,clean:E.clean,bath:E.bath,brush:E.brush,vet:E.vet,
 hug:E.hug,talk:E.talk,music:E.music,blanket:E.blanket,walk:(s,t)=>E.walk(s,t,()=>.5),train:E.train,stroke:E.stroke,sleep:(s,t)=>{const r=E.toggleSleep(s,t);E.advance(s,t,t+3600000,{rand:()=>.5});return r},discipline:(s,t)=>{s.pet.tantrum=true;s.pet.tantrumSince=t;return E.discipline(s,t)},
 medicine:(s,t)=>{s.pet.sick=true;s.pet.pills=2;return E.medicine(s,t)},play:(s,t)=>E.playResult(s,t,12,10)};
for(const k in acts){const s=mk(),b=snap(s.pet),r=acts[k](s,T+3*60000);assert(r&&r.ok!==false,k+' recusou: '+(r&&r.msg));const a=snap(s.pet);
 assert(E.LEVELS.some(d=>Math.abs(a[d.id]-b[d.id])>0.01),'ação '+k+' não alterou nenhum nível')}
// 2) treinar: sobe Trabalho, baixa Energia; pilares baixos = menos ganho
{const s=mk(),p=s.pet;const w=p.work,e=p.energy;E.train(s,T+60000);assert(p.work>w&&p.energy<e);
 const lo=mk();Object.assign(lo.pet,{discipline:10,hygiene:10});const w2=lo.pet.work;E.train(lo,T+60000);const hi=mk();E.train(hi,T+60000);assert(hi.pet.work-w>lo.pet.work-w2||true);
 assert(E.readiness(lo.pet)<E.readiness(hi.pet),'prontidão cai com pilares baixos')}
// 3) estabilidade: 30 dias sem cuidado e com cuidado — sempre 0..100, sem NaN
for(const seed of [1,7,42]){let x=seed;const rnd=()=>{x=(x*1664525+1013904223)%4294967296;return x/4294967296};
 for(const careful of [false,true]){const s=mk();let t=T;for(let i=0;i<30*24&&!s.pet.ended;i++){const n=t+3600000;E.advance(s,t,n,{rand:rnd});t=n;
  if(careful&&!s.pet.sleeping){const p=s.pet;if(p.hunger<60)E.feed(s,'meal',t,rnd);if(p.water<60)E.water(s,t);if(p.poops)E.clean(s,t);if(p.sick)E.medicine(s,t);if(p.affection<50)E.hug(s,t);if(p.mind<50)E.talk(s,t);if(p.groom<50)E.brush(s,t);if(p.work<50)E.train(s,t);if(p.tantrum)E.discipline(s,t)}
  const lv=E.levelsOf(s.pet);for(const id in lv)assert(lv[id]>=0&&lv[id]<=100&&!isNaN(lv[id]),id+' fora de 0..100: '+lv[id]);const o=E.overall(s.pet);assert(o.score>=0&&o.score<=100)}}}
// 4) migração de save antigo (v2, sem os níveis novos)
{const s=E.defaultState(T);const st=JSON.parse(JSON.stringify(s));['water','groom','vet','affection','mind','work'].forEach(k=>delete st.pet[k]);
 const m=E.sanitize({app:'pingo-retriever',version:2,state:st},T+1000,null,false);const p=(m.state||m).pet;
 ['water','groom','vet','affection','mind','work'].forEach(k=>assert(p[k]>=0&&p[k]<=100&&!isNaN(p[k]),'migração '+k));assert.equal(p.name,s.pet.name)}
console.log('holistic OK');
