import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {IDS_MISSOES} from '../api/catalogo.js';
import {emptyProgress,mesclarProgressos,normalizarEstado,profileStorageKey} from '../sync-core.js';

const read = name => readFileSync(new URL('../'+name,import.meta.url),'utf8');
const core = ['curriculo.js','novos-mundos.js','novas-atividades.js','src/core/progress.js','src/core/journey.js','src/ui/atlas.js','src/core/rewards.js','src/ui/album.js','src/ui/family.js','src/ui/learning.js','app.js'];
const boot = (storage=new Map(),motion=true) => {
 const events=new Map(),elements=new Map(),windowEvents=[];
 const getElementById=id=>{
  if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',setAttribute(){}});
  return elements.get(id);
 };
 const document={getElementById,querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(name,fn)=>events.set(name,fn)};
 const context=vm.createContext({
  document,Date,Math,Intl,console,scrollTo(){},matchMedia:()=>({matches:motion}),setTimeout,clearTimeout,
  Event:class{constructor(type){this.type=type}},
  dispatchEvent:event=>windowEvents.push(event.type),
  localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)}
 });
 context.window=context;
 for(const path of core)vm.runInContext(read(path),context,{filename:path});
 const click=dataset=>events.get('click')({target:{closest:()=>({id:'',dataset})}});
 return {context,click,storage,html:()=>getElementById('main').innerHTML,element:getElementById,windowEvents};
};
const game=(app,name,value='')=>app.click({game:name,value:String(value)});
const paths={
 'log-labirinto':['D','D','R','R','R'],
 'cod-setas':['R','R'],
 'cod-caminho':['D','R','R','U'],
 'cod-ordem':['R','R','D','D'],
 'cod-corrigir':['R','R','D'],
 'cod-repetir':['R2'],
 'cod-limite':['R2','D2'],
 'cod-foguete':['R','R','L','L','D','D','R','R'],
 'cod-final':['R2','D2']
};
const purchases={
 'fin-moedas':[['50 centavos'],['1 real']],
 'fin-notas':[['Nota de 5 reais']],
 'fin-soma':[['a','b']],
 'fin-loja':[['Lápis','Caderno']],
 'fin-troco':[['a','b']],
 'fin-orcamento':[['Maçã','Suco']],
 'fin-poupar':[['Nota de 2 reais']]
};

test('143 IDs únicos coincidem com o catálogo do aplicativo e há oito cartões em Aventuras',()=>{
 const app=boot();
 const {MISSIONS, WORLDS}=app.context.MissaoAprenderTest;
 assert.equal(Object.keys(WORLDS).length,8);
 assert.equal(MISSIONS.length,143);
 assert.deepEqual([...MISSIONS.map(m=>m.id)].sort(),[...IDS_MISSOES].sort());
 assert.equal(new Set(IDS_MISSOES).size,143);
 const counts=Object.fromEntries(Object.keys(WORLDS).map(key=>[key,MISSIONS.filter(m=>m.world===key).length]));
 assert.deepEqual(counts,{math:69,review:10,science:20,words:12,logic:8,code:8,english:8,money:8});
 app.click({nav:'adventures'});
 assert.equal((app.html().match(/class="world /g)||[]).length,8);
});

test('44 missões podem ser concluídas pelos controles e integrar o progresso sem perder estrelas antigas',()=>{
 const app=boot(),old=emptyProgress();
 old.missions['m-contar']={stars:3,lastStars:3,completedAt:'2026-11-15T12:00:00.000Z'};
 const key=profileStorageKey('416f19ef-9599-4465-b4ce-7345094a307a','11111111-1111-4111-8111-111111111111');
 app.context.MissaoAprenderSyncBridge.selectScope(key,old);
 const {missions,activity}=app.context.MissaoMundos;
 for(const m of missions){
  app.click({start:m.id});
  m.rounds.forEach((round,index)=>{
   assert.match(app.html(),/Ouvir instrução/,m.id);
   game(app,'hint');
   assert.equal(app.element('exp-message').textContent,round.hint,m.id);
   switch(round.kind){
   case 'choose': game(app,'choose',round.goal);break;
   case 'collect':
   case 'order': round.goal.forEach(id=>game(app,'select',id));game(app,'check');break;
   case 'shop': purchases[m.id][index].forEach(id=>game(app,'select',id));game(app,'check');break;
   case 'match': round.goal.forEach(id=>{game(app,'source',id);game(app,'pair',id)});break;
   case 'mosaic': round.goal.forEach((id,index)=>{game(app,'source',id);game(app,'pair',index)});break;
   case 'route': paths[m.id].forEach(dir=>game(app,'move',dir));break;
   case 'program':
    if(round.seed){
     assert.equal(activity.programSteps(round,round.seed).success,false,m.id);
     game(app,'run');
     assert.match(app.html(),/Confira o bloco|O caminho parou/,m.id);
     round.seed.forEach(()=>game(app,'remove',0));
    }
    paths[m.id].forEach(token=>{
     if(token[1])game(app,'repeat');
     game(app,'append',token[0]);
    });
    game(app,'run');break;
   case 'memory':{
    // Read the shuffled positions through public card interactions.
    const positions=new Map();
    for(let i=0;i<6;i++){
     game(app,'card',i);
     const name=app.html().match(new RegExp(`Carta ${i+1}(?:, par encontrado)?\\. </span><span class="exp-icon"[^>]*>[^<]+</span><span>([^<]+)</span>`))?.[1];
     assert.ok(name,m.id);
     positions.set(name,[...(positions.get(name)||[]),i]);
     if(i%2===1&&app.html().includes('Virar as cartas de volta'))game(app,'hide');
    }
    for(const [a,b] of positions.values()){game(app,'card',a);game(app,'card',b)}
    break;
   }
   }
   assert.match(app.html(),/data-next="1"/,m.id+' passo '+index);
   app.click({next:'1'});
  });
  assert.match(app.html(),/Missão concluída!/,m.id);
 }
 assert.equal(app.windowEvents.filter(e=>e==='missao-aprender:mission-complete').length,44);
 const state=normalizarEstado(JSON.parse(app.storage.get(key)));
 assert.equal(Object.keys(state.missions).length,45);
 assert.equal(state.missions['m-contar'].stars,3);
 for(const m of missions)assert.equal(state.records.find(r=>r.id===m.id)?.world,m.world);
 const merged=mesclarProgressos(state,old);
 assert.equal(Object.keys(merged.missions).length,45);
 const restored=boot(app.storage);
 restored.context.MissaoAprenderSyncBridge.selectScope(key,merged);
 assert.match(restored.html(),/Conquistas recentes/);
 assert.match(restored.html(),/O cofrinho da meta/);
});

test('retoma o passo de alfabetização no perfil correto',()=>{
 const app=boot();
 app.click({start:'pal-letras'});
 game(app,'choose','M');
 app.click({next:'1'});
 const reopened=boot(app.storage);
 assert.match(reopened.html(),/<h1>Caça às letras<\/h1>/);
 reopened.click({start:'pal-letras',resume:'1'});
 assert.match(reopened.html(),/Passo 2 de 2/);
 game(reopened,'select','B');
 game(reopened,'select','A');
 game(reopened,'check');
 reopened.click({next:'1'});
 assert.match(reopened.html(),/\+3 estrelas novas/);
});

test('robô percorre casas reais e detecta colisões, repetição e objetivo sem coleta',()=>{
 const {missions,activity}=boot().context.MissaoMundos;
 const final=missions.find(m=>m.id==='cod-final').rounds[0];
 const run=activity.programSteps(final,paths['cod-final']);
 assert.equal(run.success,true);
 assert.deepEqual(JSON.parse(JSON.stringify(run.frames.map(f=>f.pos))),[[0,1],[0,2],[1,2],[2,2]]);
 assert.equal(run.frames[1].collected,true);
 assert.equal(activity.programSteps(final,['D']).blocked,0);
 const rocket=missions.find(m=>m.id==='cod-foguete').rounds[0];
 assert.equal(activity.programSteps(rocket,['D','D','R','R']).success,false);
});

test('Inglês solicita voz local en-US e mantém a alternativa escrita',()=>{
 const app=boot();
 app.click({start:'ing-cores'});
 assert.match(app.html(),/lang="en-US">red/);
 game(app,'english');
 assert.match(app.element('exp-message').textContent,/palavra escrita em inglês/);
 let spoken;
 app.context.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
 app.context.speechSynthesis={getVoices:()=>[{lang:'en-US',localService:true}],cancel(){},speak:utterance=>{spoken=utterance}};
 game(app,'english');
 assert.equal(spoken.lang,'en-US');
 assert.equal(spoken.text,'red');
});

test('a loja rejeita compras acima do orçamento e permite retirar produtos',()=>{
 const app=boot();
 app.click({start:'fin-orcamento'});
 assert.match(app.html(),/Dinheiro fictício/);
 game(app,'select','Caderno');
 game(app,'select','Suco');
 assert.match(app.html(),/Acima do orçamento/);
 game(app,'check');
 assert.match(app.html(),/feedback try-again/);
 game(app,'select','Caderno');
 game(app,'select','Maçã');
 game(app,'check');
 assert.match(app.html(),/data-next="1"/);
});

test('fábrica mantém a montagem após a inversão e registra os três pedidos',()=>{
 const app=boot();
 const {activity,fabrica}=app.context.MissaoMundos;
 for(const m of fabrica){
  app.click({start:m.id});
  for(const round of m.rounds){
   const filling=round.goal===10;
   for(let n=0;n<(filling?0:Math.floor(round.goal/10));n++)game(app,'box','add');
   for(let n=0;n<(filling?10:round.goal%10);n++)game(app,'piece','add');
   game(app,'check');
   assert.match(app.html(),/data-next="1"/);
   app.click({next:'1'});
  }
  assert.match(app.html(),/Missão concluída!/);
 }
 const round=fabrica[1].rounds[0],state=activity.create(round);
 for(let n=0;n<4;n++)activity.action(round,state,'box','add');
 activity.action(round,state,'piece','add');
 assert.equal(activity.action(round,state,'check',''),'wrong');
 assert.match(activity.factoryHint(round,state),/4 caixas cheias/);
 assert.equal(state.boxes,4);
 assert.equal(state.pieces,1);
});

test('contagem retoma o próximo passo sem repetir respostas nem perder erros',()=>{
 const app=boot();
 const start={start:'m-contar',resume:'1'};
 app.click(start);
 app.click({answer:'-1'});
 const reload=boot(app.storage);
 reload.click(start);
 reload.click({answer:reload.context.MissaoAprenderTest.getCurrentAnswer()});
 const again=boot(app.storage);
 assert.match(again.html(),/Continuar/);
 again.click(start);
 assert.match(again.html(),/Passo 2 de 4/);
 assert.equal(again.context.MissaoAprenderTest.getData().records[0].firstTry,false);
 for(let n=2;n<=4;n++){
  again.click({answer:again.context.MissaoAprenderTest.getCurrentAnswer()});
  if(n!==4)again.click({next:'1'});
 }
 const final=boot(app.storage);
 assert.match(final.html(),/Ver resultado/);
 final.click(start);
 assert.match(final.html(),/Missão concluída/);
 assert.equal(final.context.MissaoAprenderTest.getData().records.length,4);
 assert.equal(app.storage.has('missao-aprender-unificado-v1::retomar'),false);
});
test('retomada é local ao perfil, permite recomeçar e rejeita etapa inválida',()=>{
 const app=boot();
 const start={start:'m-contar',resume:'1'};
 app.click(start);
 app.click({answer:app.context.MissaoAprenderTest.getCurrentAnswer()});
 app.context.MissaoAprenderSyncBridge.selectScope('outro',emptyProgress());
 app.click(start);
 assert.match(app.html(),/Passo 1 de 4/);
 const original=boot(app.storage);
 original.click({start:'m-contar'});
 assert.match(original.html(),/Passo 1 de 4/);
 app.storage.set('missao-aprender-unificado-v1::retomar',JSON.stringify({id:'m-contar',step:80,at:new Date().toISOString()}));
 const invalid=boot(app.storage);
 invalid.click(start);
 assert.match(invalid.html(),/Passo 1 de 4/);
});
test('falha de gravação exibe aviso e preserva os dados da sessão',()=>{
 const app=boot();
 const store=app.context.localStorage,write=store.setItem;
 store.setItem=()=>{throw Error('sem espaço')};
 app.click({start:'m-contar'});
 app.click({answer:app.context.MissaoAprenderTest.getCurrentAnswer()});
 assert.equal(app.element('storage-warning').hidden,false);
 app.click({nav:'home'});
 app.click({start:'m-contar',resume:'1'});
 assert.match(app.html(),/Passo 2 de 4/);
 store.setItem=write;
 app.click({answer:app.context.MissaoAprenderTest.getCurrentAnswer()});
 assert.equal(app.element('storage-warning').hidden,true);
 assert.equal(boot(app.storage).context.MissaoAprenderTest.getData().records.length,2);
});

test('a barra avança no acerto e chega ao total antes do botão de conclusão',()=>{
 const app=boot(),api=app.context.MissaoAprenderTest;
 app.click({start:'m-contar'});
 assert.match(app.html(),/<h1>Conte os desenhos<\/h1>/);
 assert.match(app.html(),/worlds\/math\.webp/);
 app.click({answer:'-1'});
 assert.match(app.html(),/aria-valuenow="0"/);
 assert.match(app.html(),/feedback try-again/);
 assert.match(app.html(),/Ouvir dica/);
 for(let i=1;i<=4;i++){
  app.click({answer:api.getCurrentAnswer()});
  assert.ok(app.html().includes('aria-valuenow="'+i+'"'));
  assert.match(app.html(),/Ouvir explicação/);
  assert.match(app.html(),/class="feedback-guide"/);
  if(i<4)app.click({next:'1'});
 }
 assert.match(app.html(),/width:100%/);
 assert.match(app.html(),/Concluir missão/);
});

test('o cabeçalho mostra o planeta de cada mundo e o total de etapas da missão',()=>{
 const app=boot(),api=app.context.MissaoAprenderTest;
 for(const key of Object.keys(api.WORLDS)){
  for(const m of api.worldMissions(key)){
   app.click({start:m.id});
   assert.ok(app.html().includes('/assets/worlds/'+key+'.webp'),m.id);
   assert.ok(app.html().includes('aria-valuemax="'+m.questions+'" aria-valuenow="0"'),m.id);
  }
 }
});

test('a dificuldade responde ao desempenho recente da missão, mesmo após sincronização fora de ordem',()=>{
 const {adaptation}=boot().context.MissaoAprenderJourney;
 const plan=(outcomes,skills={})=>{
  const records=[...outcomes].map((v,i)=>({id:'a',firstTry:v==='1',date:new Date(2025,0,1,i).toISOString()})).reverse();
  records.push({id:'b',firstTry:false,date:new Date(2025,1,1).toISOString()});
  return adaptation({records,skills},'a',new Date(2026,0,1));
 };
 assert.equal(plan('').level,1);
 assert.equal(plan('11').level,1);
 assert.equal(plan('111').level,2);
 assert.equal(plan('11111110').level,3);
 assert.equal(plan('11111100').level,1);
 assert.equal(plan('11111100').support,true);
 assert.equal(plan('001').support,true);
 assert.equal(plan('0011').support,false);
 assert.equal(plan('00111').level,2);
 const legacy={a:{correct:50,tries:51}};
 assert.equal(plan('',legacy).level,3);
 assert.equal(plan('00',legacy).level,1);
});

test('os níveis das missões ilustradas respeitam os limites e mantêm respostas válidas',()=>{
 const {MISSIONS,generateQuestion}=boot().context.MissaoAprenderTest;
 for(const id of ['m-contar','p-contar','m-somar','m-comparar']){
  const m=MISSIONS.find(x=>x.id===id);
  for(const level of [1,2,3]){
   const limit=(id==='p-contar'?[3,4,5]:[5,8,10])[level-1];
   const q=generateQuestion(m,()=>.999,level);
   assert.ok(q.answers.includes(q.answer));
   assert.ok(q.parts.every(p=>p.n>0&&p.n<=limit));
   if(id==='m-comparar')assert.notEqual(q.parts[0].n,q.parts[1].n);
   else assert.equal(Number(q.answer),limit);
  }
 }
});

test('duas novas tentativas antecipam uma pista e a retomada preserva a pergunta',()=>{
 const app=boot(),start={start:'m-contar',resume:'1'};
 app.click(start);
 for(let i=0;i<2;i++){
  assert.doesNotMatch(app.html(),/guided-tip/);
  app.click({answer:'-1'});
  app.click({answer:app.context.MissaoAprenderTest.getCurrentAnswer()});
  app.click({next:'1'});
 }
 assert.match(app.html(),/guided-tip/);
 const reopened=boot(app.storage);
 reopened.click(start);
 assert.equal(reopened.html(),app.html());
 assert.equal(reopened.context.MissaoAprenderTest.getData().records.length,2);
 reopened.click({start:'m-somar'});
 assert.doesNotMatch(reopened.html(),/guided-tip/);
});

test('partida ilustrada anterior à adaptação conserva o intervalo de geração original',()=>{
 const app=boot(),key='missao-aprender-unificado-v1::retomar';
 const marker={id:'m-contar',level:1,seed:123,step:1,at:new Date().toISOString()};
 app.storage.set(key,JSON.stringify(marker));
 app.click({start:marker.id,resume:'1'});
 const {makeQuestion,getCurrentAnswer}=app.context.MissaoAprenderTest;
 const previous=makeQuestion({type:'count'},app.context.MissaoAprenderProgress.randomSource(marker.seed));
 assert.equal(getCurrentAnswer(),previous.answer);
 assert.equal(JSON.parse(app.storage.get(key)).level,3);
});

test('atividade interativa oferece a dica da rodada sem avançar nem registrar resposta',()=>{
 const app=boot(),api=app.context.MissaoAprenderTest;
 for(let i=0;i<2;i++)api.getData().records.push({id:'ing-cores',date:new Date().toISOString(),firstTry:false});
 app.click({start:'ing-cores'});
 const round=api.MISSIONS.find(m=>m.id==='ing-cores').rounds[0];
 assert.ok(app.html().includes(round.hint));
 let spoken;
 app.context.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
 app.context.speechSynthesis={getVoices:()=>[{lang:'pt-BR',localService:true}],cancel(){},speak:u=>{spoken=u.text}};
 game(app,'speak');
 assert.ok(spoken.includes(round.hint));
 assert.match(app.html(),/Passo 1 de/);
 assert.equal(api.getData().records.length,2);
});

test('mesma pergunta e alternativas após sair e voltar à etapa em andamento',()=>{
 for(const id of ['m-contar','m-comparar','h07']){
  const app=boot();
  const start={start:id,resume:'1'};
  app.click(start);
  app.click({answer:app.context.MissaoAprenderTest.getCurrentAnswer()});
  app.click({next:'1'});
  assert.match(app.html(),/Passo 2 de/);
  const reopened=boot(app.storage);
  reopened.click(start);
  assert.equal(reopened.html(),app.html());
 }
});

test('meta semanal considera segunda a domingo, descartando outros anos e datas futuras',()=>{
 const {goal}=boot().context.MissaoAprenderJourney;
 const available=['a','b','c','d'].map(id=>({id}));
 const missions={};
 for(const [id,day] of Object.entries({a:28,b:29,c:35,d:36,hidden:30})){
  missions[id]={completedAt:new Date(2025,11,day).toISOString()};
 }
 const week=goal({missions},available,new Date(2026,0,4,19));
 assert.equal(week.target,3);
 assert.equal(week.start,new Date(2025,11,29).getTime());
 assert.equal(week.end,new Date(2026,0,4).getTime());
 assert.deepEqual(Array.from(week.completed,m=>m.id),['b','c']);
 const monday=goal({missions},available.slice(0,2),new Date(2026,0,5));
 assert.equal(monday.target,2);
 assert.equal(monday.completed.length,0);
});

test('revisões contam dias distintos, reiniciam após nova tentativa e filtram o catálogo',()=>{
 const {schedule}=boot().context.MissaoAprenderJourney;
 const available=[{id:'a'}],data=emptyProgress();
 const add=(day,firstTry=true,id='a')=>data.records.unshift({id,firstTry,date:new Date(2026,0,day,18).toISOString()});
 const plan=day=>schedule(data,available,new Date(2026,0,day,20));
 add(1,true,'hidden');add(12);
 assert.equal(plan(1).length,0);
 add(1);add(1);
 assert.equal(plan(3)[0].ready,false);
 assert.equal(plan(4)[0].ready,true);
 add(4);
 assert.equal(plan(4)[0].interval,7);
 add(11);
 assert.equal(plan(11)[0].interval,14);
 assert.equal(plan(12)[0].interval,30);
 add(13,false);add(13);
 assert.equal(plan(13)[0].ready,false);
 assert.equal(plan(14)[0].interval,1);
 assert.equal(plan(14)[0].ready,true);
});

test('sondagem usa assuntos diferentes em todos os anos e não altera jogo, estrelas ou retomada',()=>{
 const app=boot(),api=app.context.MissaoAprenderTest;
 app.click({start:'m-contar'});
 const marker=app.storage.get('missao-aprender-unificado-v1::retomar');
 for(let grade=1;grade<=6;grade++){
  api.getData().grade=String(grade);
  const snapshot=JSON.stringify(api.getData());
  const pool=api.worldMissions('math');
  const items=app.context.MissaoAprenderJourney.diagnosticItems(pool);
  assert.equal(new Set(items.map(m=>m.unit)).size,items.length);
  assert.ok(items.length>0&&items.length<=5);
  app.click({nav:'journey'});
  assert.match(app.html(),/Começar sondagem/);
  app.click({check:'start'});
  for(let i=0;i<items.length;i++){
   assert.match(app.html(),/data-option="0"/);
   app.click({option:'0'});
   const feedback=app.html();
   app.click({option:'1'});
   assert.equal(app.html(),feedback);
   assert.ok(feedback.includes('aria-valuenow="'+(i+1)+'"'));
   app.click({check:'next'});
  }
  assert.match(app.html(),/Você terminou a sondagem/);
  assert.equal(app.storage.get('missao-aprender-unificado-v1::retomar'),marker);
  assert.equal(JSON.stringify(api.getData()),snapshot);
 }
 const results=JSON.parse(app.storage.get('missao-aprender-unificado-v1::sondagem'));
 assert.equal(Object.keys(results).length,6);
 assert.deepEqual(Object.keys(results['1'].answers[0]).sort(),['id','ok']);
 app.context.MissaoAprenderSyncBridge.selectScope('segundo-perfil',emptyProgress());
 app.click({nav:'journey'});
 assert.doesNotMatch(app.html(),/Resultado de/);
 app.click({check:'start'});
 app.click({nav:'home'});
 assert.equal(app.storage.has('segundo-perfil::sondagem'),false);
});

test('uma habilidade da sondagem deixa de ser pendência depois da prática correspondente',()=>{
 const {assessment,roadmap}=boot().context.MissaoAprenderJourney;
 const data=emptyProgress(),available=['x','y'].map(id=>({id,world:'math',type:'curriculum',unit:'a'}));
 const saved={date:'2026-01-01T12:00:00Z',answers:[{id:'y',ok:false},{id:'hidden',ok:false}]};
 const now=new Date('2026-01-02T10:00:00Z');
 const build=()=>roadmap(data,available,{units:{},topics:{},done:()=>false,results:assessment(data,available,saved,now)},now);
 assert.equal(build().next.id,'y');
 data.records.push({id:'y',date:'2026-01-02T09:00:00Z',firstTry:true});
 assert.equal(build().next.id,'x');
 assert.equal(assessment(data,available,saved,now).length,1);
});

test('a jornada prioriza retomada, revisão e a próxima habilidade sem repetir a revisão na semana',()=>{
 const {roadmap}=boot().context.MissaoAprenderJourney;
 const available=['pal-frase','pal-sons','pal-rimas','pal-vogais'].map(id=>({id,world:'words'}));
 const now=new Date(2026,0,7,15),date=new Date(2026,0,6).toISOString();
 const data={missions:{'pal-sons':{completedAt:date}},records:[0,1].map(()=>({id:'pal-vogais',date,firstTry:false}))};
 const build=active=>roadmap(data,available,{active,done:m=>!!data.missions[m.id],units:{},topics:{}},now);
 assert.equal(build('pal-frase').next.id,'pal-frase');
 assert.equal(build('hidden').next.id,'pal-vogais');
 data.missions['pal-vogais']={completedAt:date};
 assert.equal(build().next.id,'pal-rimas');
 assert.equal(build().tracks[1].count,2);
});

test('o mapa agrupa as missões dos seis anos sem duplicar nem omitir atividades',()=>{
 const app=boot(),api=app.context.MissaoAprenderTest;
 const all=new Set();
 for(let grade=1;grade<=6;grade++){
  api.getData().grade=String(grade);
  const missions=Object.keys(api.WORLDS).flatMap(w=>api.worldMissions(w));
  const {tracks}=app.context.MissaoAprenderJourney.roadmap(api.getData(),missions,{
   done:()=>false,units:app.context.MissaoAprenderCurriculo.UNITS,topics:{}
  });
  const ids=Array.from(tracks).flatMap(g=>Array.from(g.items,m=>m.id));
  assert.deepEqual(ids.sort(),missions.map(m=>m.id).sort());
  ids.forEach(id=>all.add(id));
 }
 assert.equal(all.size,143);
});

test('minha jornada abre a partida em andamento e reflete a meta do perfil ativo',()=>{
 const app=boot();
 assert.match(app.html(),/Meta da semana · 0 de 3/);
 app.click({start:'ing-cores'});
 app.click({nav:'journey'});
 assert.match(app.html(),/Continue de onde parou/);
 assert.match(app.html(),/Cores e números/);
 app.click({start:'ing-cores',resume:'1'});
 assert.match(app.html(),/Passo 1 de 4/);
 const state=emptyProgress();
 for(const id of ['m-contar','m-somar','m-comparar'])state.missions[id]={stars:2,completedAt:new Date().toISOString()};
 app.context.MissaoAprenderSyncBridge.selectScope('teste-jornada',state);
 app.click({nav:'journey'});
 assert.match(app.html(),/Meta da semana completa/);
 assert.doesNotMatch(app.html(),/Continue de onde parou/);
});

test('trilha diária respeita visibilidade, reforça dificuldade e mantém as etapas concluídas',()=>{
 const {today,weekly}=boot().context.MissaoAprenderJourney;
 const now=new Date(2026,11,11,12),data=emptyProgress();
 const visible=['math','science','words','money'].map((world,i)=>({id:'m'+i,world}));
 const answer=(day,id,firstTry)=>({id,date:new Date(2026,11,day,10).toISOString(),firstTry});
 data.records=[answer(4,'m3',true),answer(5,'m2',false),answer(9,'hidden',false),answer(10,'m1',true)];
 const path=today(data,visible,now);
 assert.equal(path.length,3);
 assert.equal(path[0].mission.id,'m2');
 assert.equal(path[0].label,'Praticar');
 assert.equal(new Set(path.map(s=>s.mission.world)).size,3);
 data.records.push(answer(11,'m2',true));
 data.missions.m2={completedAt:now.toISOString()};
 const after=today(data,visible,now);
 assert.deepEqual(after.map(s=>s.mission.id),path.map(s=>s.mission.id));
 assert.equal(after[0].done,true);
 const week=weekly(data,visible,now);
 assert.equal(week.days,3);
 assert.equal(week.count,3);
 assert.equal(week.accuracy,67);
 assert.equal(today(data,[],now).length,0);
 assert.equal(weekly(data,[],now).accuracy,null);
});

test('armazenamento ilegível é preservado antes de uma recuperação explícita',()=>{
 const key='missao-aprender-unificado-v1';
 const app=boot(new Map([[key,'{incompleto']]));
 app.click({start:'m-contar'});
 app.click({answer:app.context.MissaoAprenderTest.getCurrentAnswer()});
 assert.equal(app.storage.get(key),'{incompleto');
 assert.equal(app.element('storage-warning').hidden,false);
});

test('mapa e lista dão acesso aos mesmos mundos, com imagens locais e volta ao mapa',()=>{
 const app=boot();
 const keys=Object.keys(app.context.MissaoAprenderTest.WORLDS);
 app.click({nav:'adventures'});
 for(const mode of ['map','list']){
  app.click({atlas:mode});
  assert.match(app.html(),new RegExp('data-atlas="'+mode+'" aria-pressed="true"'));
  for(const key of keys){
   const path='public/assets/worlds/'+key+'.webp';
   assert.equal(readFileSync(new URL('../'+path,import.meta.url)).subarray(8,12).toString(),'WEBP');
   assert.ok(app.html().includes('data-nav="'+key+'"'));
   assert.ok(app.html().includes(path.slice(6)));
   app.click({nav:key});
   assert.ok(app.html().includes(path.slice(6)));
   assert.ok(app.html().includes('data-nav="adventures"'));
   assert.equal((app.html().match(/class="mission-card /g)||[]).length,app.context.MissaoAprenderTest.worldMissions(key).length);
   app.click({nav:'adventures'});
   assert.match(app.html(),new RegExp('data-atlas="'+mode+'" aria-pressed="true"'));
  }
 }
});

test('o mapa sinaliza mundos concluídos e não conta missões de outro ano',()=>{
 const app=boot(),state=emptyProgress();
 const api=app.context.MissaoAprenderTest;
 const available=api.worldMissions('math');
 const other=api.MISSIONS.find(m=>m.world==='math'&&!available.includes(m));
 state.missions[other.id]={stars:2};
 for(const m of api.worldMissions('logic'))state.missions[m.id]={stars:3};
 app.context.MissaoAprenderSyncBridge.selectScope('perfil-teste',state);
 app.click({nav:'adventures'});
 assert.match(app.html(),/id="progress-math">0 de 33 missões/);
 assert.match(app.html(),/id="progress-logic">8 de 8 missões.*Completo/);
 assert.equal((app.html().match(/planet-pin won/g)||[]).length,1);
 assert.match(app.html(),/Trilha de hoje ↓/);
 app.click({nav:'logic'});
 assert.match(app.html(),/aria-valuemax="8" aria-valuenow="8"/);
 assert.match(app.html(),/Jogar de novo/);
});

function completeCounting(app){
 app.click({start:'m-contar'});
 for(let step=0;step<4;step++){
  app.click({answer:app.context.MissaoAprenderTest.getCurrentAnswer()});
  app.click({next:'1'});
 }
}
test('álbum reconhece a primeira missão e não duplica recompensas na repetição',()=>{
 const app=boot();
 app.click({nav:'awards'});
 assert.match(app.html(),/0 de 20 medalhas/);
 app.click({outfit:'3'});
 assert.match(app.html(),/Traje Lunar<\/h2>/);
 completeCounting(app);
 assert.match(app.html(),/Traje Aurora liberado!/);
 assert.match(app.html(),/Amigo dos números/);
 assert.match(app.html(),/Primeira estrela/);
 completeCounting(app);
 assert.doesNotMatch(app.html(),/reward-notice/);
 const again=boot(app.storage);
 again.click({nav:'awards'});
 assert.match(again.html(),/2 de 20 medalhas/);
 assert.match(again.html(),/Nível 2/);
 again.click({collection:'skills'});
 assert.match(again.html(),/Números em ação/);
 assert.match(again.html(),/data-start="m-somar"/);
});
test('trajes acompanham o perfil, respeitam desbloqueios e não alteram o estado sincronizado',()=>{
 const app=boot(),bridge=app.context.MissaoAprenderSyncBridge;
 const data=emptyProgress();
 for(const m of app.context.MissaoAprenderTest.MISSIONS.slice(0,12))data.missions[m.id]={stars:1};
 const original=JSON.stringify(data);
 bridge.selectScope('perfil-um',data);
 app.click({nav:'awards'});
 assert.match(app.html(),/Todos os trajes liberados/);
 assert.match(app.html(),/Traje Solar<\/h2>/);
 app.click({outfit:'2'});
 app.click({nav:'home'});
 assert.match(app.html(),/cometa.webp/);
 app.click({nav:'adventures'});
 assert.match(app.html(),/cometa.webp/);
 bridge.selectScope('perfil-dois',emptyProgress());
 assert.match(app.html(),/capivara.webp/);
 bridge.selectScope('perfil-um',data);
 assert.match(app.html(),/cometa.webp/);
 assert.equal(JSON.stringify(data),original);
});
test('as 20 medalhas são alcançáveis e os atalhos respeitam o catálogo visível',()=>{
 const app=boot(),api=app.context.MissaoAprenderTest,all=api.MISSIONS;
 const r=app.context.MissaoAprenderRewards;
 const full=r.calculate(all,api.WORLDS,()=>true,all,143);
 assert.equal(full.items.length,20);
 assert.equal(new Set(full.items.map(m=>m.id)).size,20);
 assert.ok(full.items.every(m=>m.earned));
 for(const item of full.items){
  const file=(item.group==='skills'?'skill-':'')+item.art+'.webp';
  assert.equal(readFileSync(new URL('../public/assets/rewards/'+file,import.meta.url)).subarray(8,12).toString(),'WEBP');
 }
 const partial=r.calculate(all,api.WORLDS,m=>m.id==='pal-silabas',[],0);
 assert.ok(partial.items.find(m=>m.id==='world-words').earned);
 assert.ok(partial.items.every(m=>!m.mission));
 assert.equal(partial.items.find(m=>m.id==='skill-words').value,1);
 assert.deepEqual([0,1,4,5,11,12,143].map(n=>r.level(n)),[0,1,1,2,2,3,3]);
});

test('retomar resultado de programação sem tabuleiro mostra as recompensas',()=>{
 const app=boot();
 const mission=app.context.MissaoAprenderTest.MISSIONS.find(m=>m.id==='cod-final');
 assert.equal(mission.rounds.at(-1).kind,'program');
 app.storage.set('missao-aprender-unificado-v1::retomar',JSON.stringify({
  id:mission.id,step:mission.questions,firstTry:mission.questions,finished:true,at:new Date().toISOString()
 }));
 const again=boot(app.storage);
 again.click({start:mission.id,resume:'1'});
 assert.match(again.html(),/Missão concluída!/);
 assert.match(again.html(),/Piloto de robôs/);
 assert.match(again.html(),/Ver meu álbum/);
});
