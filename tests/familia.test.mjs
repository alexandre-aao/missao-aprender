import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const ctx=vm.createContext({window:{}});
for(const file of ['core/journey','ui/family']){
 vm.runInContext(readFileSync(new URL('../src/'+file+'.js',import.meta.url),'utf8'),ctx);
}
const {report}=ctx.window.MissaoAprenderJourney;
const {render}=ctx.window.MissaoAprenderFamily;
const missions=[
 {id:'a',world:'math',unit:'numbers',title:'Contar',desc:'Até dez'},
 {id:'b',world:'science',title:'Som',desc:'Ouvir'}
];
const now=new Date(2026,0,3,12);
const answer=(offset,firstTry=true,id='a',hour=0)=>({
 id,firstTry,date:new Date(2026,0,3+offset,hour).toISOString(),errors:firstTry?0:3
});
const stats=(records,span=7)=>report({records},missions,span,now);

test('sete dias incluem a meia-noite local e separam o acumulado',()=>{
 const r=stats([answer(-7,true,'a',23),answer(-6,false),answer(0),answer(0,true,'b')]);
 assert.equal(r.history.count,4);
 assert.equal(r.count,3);
 assert.equal(r.days,2);
 assert.equal(r.accuracy,67);
 assert.equal(r.worlds.math.accuracy,50);
 assert.equal(r.units.numbers.count,2);
 assert.equal(r.worlds.science.first,1);
 assert.deepEqual(Array.from(r.buckets,b=>b.count),[1,0,0,0,0,0,2]);
});

test('quatro semanas consecutivas respeitam a virada de ano',()=>{
 const r=stats([-28,-27,-21,-20,-14,-13,-7,-6,0].map(d=>answer(d)),28);
 assert.deepEqual(Array.from(r.buckets,b=>b.count),[2,2,2,2]);
 assert.equal(r.days,8);
 assert.equal(r.buckets.at(-1).end,new Date(2026,0,3).getTime());
});

test('ignora missões fora da trilha e respostas inválidas ou futuras',()=>{
 const r=stats([answer(0,true,'outro-ano'),answer(0,true,'a',13),answer(0,null),{...answer(0),date:'?'}]);
 assert.equal(r.history.count,0);
 assert.equal(r.accuracy,null);
 assert.equal(stats([answer(0,false)]).accuracy,0);
});

test('nova tentativa conta uma vez por desafio e o reforço usa só os cinco mais recentes',()=>{
 const records=[answer(-6,false),answer(-5,false),answer(-4),answer(-3),answer(-2),answer(-1),answer(0,false)];
 assert.equal(stats(records).reinforcement.length,0);
 assert.equal(stats([answer(-7,false),answer(0,false)]).reinforcement.length,0);
 const [pick]=stats([answer(-7,false),answer(0,false)],28).reinforcement;
 assert.equal(pick.retries,2);
 assert.equal(pick.sample,2);
});

test('dois acertos de primeira seguidos retiram a revisão mesmo com registros fora de ordem',()=>{
 const records=[answer(-1),answer(-4,false),answer(-2,false)];
 assert.equal(stats(records).reinforcement.length,1);
 assert.equal(stats([answer(0),...records]).reinforcement.length,0);
});

test('painel explica ausência de dados e evita duplicar a atividade de reforço',()=>{
 const panel=records=>render({report:stats(records),worlds:{math:{name:'Matemática'},science:{name:'Ciências'}},
  units:{numbers:{label:'Números'}},route:missions.map(mission=>({mission})),active:'a',local:true,grade:1});
 assert.match(panel([]),/Ainda não há respostas/);
 assert.doesNotMatch(panel([]),/data-bucket/);
 const html=panel([answer(-1,false),answer(0,false)]);
 assert.equal(html.match(/data-start="a"/g).length,1);
 assert.match(html,/Continuar · Contar/);
 assert.match(html,/2 dos últimos 2/);
 assert.match(html,/Sem respostas/);
});
