const E=require(require('path').join(__dirname,'..','js','engine.js')),assert=require('assert');
const T=new Date(2026,0,5,14).getTime(),MIN=60000;
function mk(){const s=E.defaultState(T);E.advance(s,T,T+2*MIN,{rand:()=>.5});Object.assign(s.pet,{stage:'adult',sleeping:false});return s}
let x=5;const rnd=()=>{x=(x*1664525+1013904223)%4294967296;return x/4294967296};
// 1) com o app aberto, nunca passa de 10 min sem pulso (5 h de dia, passos de 1 s simulados em 1 min)
{const s=mk();let t=T+2*MIN,last=t,max=0,n=0;
 for(let i=0;i<5*60;i++){const nt=t+MIN;const r=E.advance(s,t,nt,{rand:rnd});t=nt;s.pet.sleeping=false;s.pet.energy=80;
  r.events.filter(e=>e.k==='pulse').forEach(e=>{max=Math.max(max,t-last);last=t;n++;assert(E.PULSE_TEXT[e.id]);assert(e.text.includes(s.pet.name)||e.id==='vet')});
  const p=s.pet;if(p.hunger<40)E.feed(s,'meal',t,rnd);if(p.water<40)E.water(s,t);if(p.poops)E.clean(s,t);if(p.sick)E.medicine(s,t);if(p.ended)break}
 assert(max<=10*MIN+1,'intervalo máx '+max/MIN+' min');assert(n>=5*60/10-6,'pulsos '+n)}
// 2) alvo é o nível mais carente
{const s=mk();s.pet.water=5;s.pet.hunger=90;s.pet.happy=90;s.pet.hygiene=95;s.pet.energy=90;s.pet.affection=90;s.pet.mind=90;s.pet.walkNeed=90;s.pet.groom=95;s.pet.vet=95;s.pet.comfort=95;s.pet.discipline=90;
 s.pulse.next=T+3*MIN;const out={events:[]};E.pulseCheck(s,T+4*MIN,{rand:()=>.5,offline:false},out);assert.equal(out.events[0].id,'water')}
// 3) atendido sobe Afeto; ignorado desce Afeto
{const s=mk();s.pet.water=5;s.pulse.next=T+3*MIN;let o={events:[]};E.pulseCheck(s,T+4*MIN,{rand:()=>.5,offline:false},o);
 E.water(s,T+5*MIN);const a=s.pet.affection;s.pulse.next=T+6*MIN;E.pulseCheck(s,T+7*MIN,{rand:()=>.5,offline:false},{events:[]});assert(s.pulse.ans===1);
 const s2=mk();s2.pet.water=5;s2.pulse.next=T+3*MIN;E.pulseCheck(s2,T+4*MIN,{rand:()=>.5,offline:false},{events:[]});const a2=s2.pet.affection;s2.pet.water=5;s2.pulse.next=T+6*MIN;E.pulseCheck(s2,T+7*MIN,{rand:()=>.5,offline:false},{events:[]});assert(s2.pulse.ign===1&&s2.pet.affection<a2||s2.pet.affection===0)}
// 4) dormindo não pulsa; ausência longa gera um só pulso com contagem de perdidos
{const s=mk();s.pet.sleeping=true;s.pulse.next=T+3*MIN;const o={events:[]};E.pulseCheck(s,T+4*MIN,{rand:()=>.5},o);assert.equal(o.events.length,0);assert(s.pulse.next>T+4*MIN);
 const s3=mk();s3.pulse.next=T+3*MIN;const o3={events:[]};E.pulseCheck(s3,T+3*MIN+120*MIN,{rand:()=>.5,offline:true},o3);assert.equal(o3.events.length,1);assert(o3.events[0].missed>=10)}
// 5) migração: save sem pulse
{const st=JSON.parse(JSON.stringify(mk()));delete st.pulse;const m=E.sanitize({app:'pingo-retriever',version:2,state:st},T+1000,null,false);assert(m.state.pulse&&m.state.pulse.seq===0)}
console.log('pulse OK');
