// As sugestões usam apenas as missões disponíveis ao perfil e o calendário do aparelho.
window.MissaoAprenderJourney=(()=>{
 function midnight(now,offset=0){
  return new Date(now.getFullYear(),now.getMonth(),now.getDate()+offset).getTime();
 }
 function tally(){
  return {count:0,first:0,accuracy:null};
 }
 function addAnswer(stats,answer){
  stats.count++;
  if(answer.firstTry)stats.first++;
  stats.accuracy=Math.round(100*stats.first/stats.count);
 }
 // Calendário local, incluindo hoje. Em 28 dias cada coluna representa 7 dias.
 function report(data,available,period=7,now=new Date()){
  const span=period===28?28:7;
  const size=span===28?7:1;
  const byId=new Map(available.map(m=>[m.id,m]));
  const days=new Map(),buckets=[];
  for(let i=0;i<span;i++){
   const day=midnight(now,i-span+1);
   if(i%size===0)buckets.push({...tally(),start:day});
   const bucket=buckets[buckets.length-1];
   bucket.end=day;
   days.set(day,bucket);
  }
  const worlds={},units={},total=tally(),history=tally(),active=new Set(),attempts=new Map();
  for(const m of available){
   worlds[m.world]??=tally();
   if(m.unit)units[m.unit]??=tally();
  }
  for(const answer of data.records){
   const mission=byId.get(answer.id),time=Date.parse(answer.date);
   if(!mission||!Number.isFinite(time)||time>now.getTime()||typeof answer.firstTry!=='boolean')continue;
   addAnswer(history,answer);
   const date=midnight(new Date(time)),bucket=days.get(date);
   if(!bucket)continue;
   active.add(date);
   addAnswer(bucket,answer);
   addAnswer(total,answer);
   addAnswer(worlds[mission.world],answer);
   if(mission.unit)addAnswer(units[mission.unit],answer);
   if(!attempts.has(mission.id))attempts.set(mission.id,[]);
   attempts.get(mission.id).push({time,first:answer.firstTry});
  }
  const reinforcement=[];
  for(const [id,entries] of attempts){
   const recent=entries.sort((a,b)=>b.time-a.time).slice(0,5);
   const retries=recent.filter(item=>!item.first).length;
   if(retries<2||recent.slice(0,2).every(item=>item.first))continue;
   reinforcement.push({mission:byId.get(id),retries,sample:recent.length,time:recent[0].time});
  }
  reinforcement.sort((a,b)=>b.retries/b.sample-a.retries/a.sample||b.time-a.time);
  return {...total,days:active.size,span,buckets,worlds,units,history,reinforcement};
 }
 function weekly(data,available,now=new Date()){
  const {count,days,accuracy}=report(data,available,7,now);
  return {count,days,accuracy};
 }
 // Cada dia de prática conta uma vez, mesmo que a criança repita a missão.
 function schedule(data,available,now=new Date(),beforeToday=false){
  const start=midnight(now),limit=beforeToday?start-1:now.getTime();
  const history=new Map();
  for(const r of data.records){
   const t=Date.parse(r?.date);
   if(!Number.isFinite(t)||t>limit||typeof r.firstTry!=='boolean')continue;
   if(!history.has(r.id))history.set(r.id,new Map());
   const days=history.get(r.id),day=midnight(new Date(t));
   days.set(day,r.firstTry&&days.get(day)!==false);
  }
  const agenda=[];
  for(const mission of available){
   const days=history.get(mission.id);
   if(!days)continue;
   let streak=0,last=0;
   for(const [date,first] of [...days].sort(([a],[b])=>a-b)){
    streak=first?streak+1:0;
    last=date;
   }
   const completed=Date.parse(data.missions[mission.id]?.completedAt);
   if(completed<=limit&&completed>last)last=midnight(new Date(completed));
   const interval=[1,3,7,14,30][Math.min(streak,4)];
   const due=midnight(new Date(last),interval);
   agenda.push({mission,last,due,interval,ready:due<=start,practice:!streak});
  }
  return agenda.sort((a,b)=>Number(b.ready)-Number(a.ready)||
   (a.ready?Number(b.practice)-Number(a.practice):0)||a.due-b.due);
 }
 function today(data,available,now=new Date()){
  const start=midnight(now);
  const byId=new Map(available.map(m=>[m.id,m]));
  const earlier=data.records.filter(r=>byId.has(r.id)&&Date.parse(r.date)<start);
  const last=new Map();
  for(const r of earlier){
   if(!last.has(r.id)||Date.parse(r.date)>Date.parse(last.get(r.id).date))last.set(r.id,r);
  }
  const agenda=schedule(data,available,now,true);
  const route=[];
  const add=(mission,label)=>{
   if(!mission||route.some(stop=>stop.mission.id===mission.id))return;
   const when=Date.parse(data.missions[mission.id]?.completedAt);
   route.push({mission,label,done:when>=start&&when<=now.getTime()});
  };
  const due=agenda.find(item=>item.ready);
  if(due)add(due.mission,due.practice?'Praticar':'Revisar');
  const worlds=[...new Set(available.map(m=>m.world))];
  const offset=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
  for(let i=0;i<worlds.length&&route.length<3;i++){
   const world=worlds[(i+offset)%worlds.length];
   if(route.some(stop=>stop.mission.world===world))continue;
   const choices=available.filter(m=>m.world===world);
   const fresh=choices.find(m=>!last.has(m.id)&&!(Date.parse(data.missions[m.id]?.completedAt)<start));
   if(fresh)add(fresh,'Descobrir');
   else add(agenda.find(item=>item.ready&&item.mission.world===world)?.mission,'Revisar');
  }
  for(const m of available){
   if(route.length===3)break;
   add(m,'Explorar');
  }
  return route;
 }
 // Uma resposta por desafio concluído. O histórico pode chegar fora de ordem após sincronizar.
 function adaptation(data,id,now=new Date()){
  const recent=data.records
   .filter(r=>r?.id===id&&typeof r.firstTry==='boolean'&&Date.parse(r.date)<=now.getTime())
   .reverse().sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,8);
  const correct=n=>recent.slice(0,n).filter(r=>r.firstTry).length;
  const lastFour=correct(4);
  const support=Math.min(4,recent.length)-lastFour>=2&&correct(2)<2;
  if(support)return {level:1,support};
  if(recent.length<3){
   // Preserva o ponto de partida de perfis antigos com apenas totais por habilidade.
   const p=data.skills?.[id];
   const accuracy=p?.tries?p.correct/p.tries:0;
   const level=accuracy>=.8&&p.correct>=10?3:accuracy>=.7&&p.correct>=4?2:1;
   return {level,support};
  }
  const advanced=recent.length===8&&correct(8)>=7;
  return {level:advanced?3:lastFour>=3?2:1,support};
 }
 function goal(data,available,now=new Date()){
  const offset=(now.getDay()+6)%7;
  const start=midnight(now,-offset),end=midnight(now,6-offset);
  const completed=available.filter(m=>{
   const time=Date.parse(data.missions[m.id]?.completedAt);
   return time>=start&&time<=now.getTime();
  });
  return {start,end,completed,target:Math.min(3,available.length)};
 }
 const skills=[
  ['Letras e sons','pal-letras pal-vogais pal-sons pal-rimas'],
  ['Sílabas e palavras','pal-imagem pal-silabas pal-montar pal-completar pal-separar'],
  ['Leitura e compreensão','pal-frase pal-leitura pal-historia'],
  ['Padrões e classificação','log-sequencia log-padroes log-diferente log-classificar'],
  ['Memória e raciocínio espacial','log-labirinto log-memoria log-puzzle log-pistas'],
  ['Sequências de comandos','cod-setas cod-caminho cod-ordem'],
  ['Correção e repetição','cod-corrigir cod-repetir cod-limite'],
  ['Planejamento de rotas','cod-foguete cod-final'],
  ['Cores e números','ing-cores ing-numeros'],
  ['Vocabulário do dia a dia','ing-animais ing-frutas ing-escola ing-corpo'],
  ['Escuta e comunicação','ing-saudacoes ing-revisao'],
  ['Moedas e valores','fin-moedas fin-notas fin-soma'],
  ['Compras e troco','fin-loja fin-troco'],
  ['Planejamento financeiro','fin-orcamento fin-prioridades fin-poupar'],
  ['Contagem e comparação','m-contar m-comparar p-contar'],
  ['Adição','m-somar']
 ];
 const bySkill=new Map(skills.flatMap(([name,ids])=>ids.split(' ').map(id=>[id,name])));
 function diagnosticItems(available,previous=[],rng=Math.random){
  const groups=new Map();
  for(const m of available){
   if(m.world!=='math'||m.type!=='curriculum'||!m.unit)continue;
   if(!groups.has(m.unit))groups.set(m.unit,[]);
   groups.get(m.unit).push(m);
  }
  return [...groups.values()].slice(0,5).map(items=>{
   const fresh=items.filter(m=>!previous.some(r=>r.id===m.id));
   const pool=fresh.length?fresh:items;
   return pool[Math.floor(rng()*pool.length)];
  });
 }
 function assessment(data,available,saved,now=new Date()){
  const time=Date.parse(saved?.date);
  if(!Number.isFinite(time)||time>now.getTime()||!Array.isArray(saved?.answers))return [];
  const results=[];
  for(const mission of available){
   if(mission.world!=='math'||mission.type!=='curriculum')continue;
   const answer=saved.answers.find(a=>a?.id===mission.id);
   if(typeof answer?.ok!=='boolean')continue;
   const practiced=data.records.some(r=>r?.id===mission.id&&Date.parse(r.date)>time&&Date.parse(r.date)<=now.getTime());
   results.push({mission,ok:answer.ok,practiced});
  }
  return results;
 }
 function roadmap(data,available,{active,done,units,topics,results=[]},now=new Date()){
  const week=goal(data,available,now);
  const played=new Set(week.completed);
  const groups=new Map();
  for(const m of available){
   const name=m.trail||bySkill.get(m.id)||units[m.unit]?.label||topics[m.topic]||m.title;
   const key=m.world+'/'+name;
   if(!groups.has(key))groups.set(key,{name,world:m.world,items:[],count:0});
   const group=groups.get(key);
   group.items.push(m);
   if(done(m))group.count++;
  }
  const tracks=[...groups.values()];
  const agenda=schedule(data,available,now);
  const review=agenda.find(item=>item.ready&&!played.has(item.mission))?.mission;
  const practice=results.find(r=>!r.ok&&!r.practiced&&available.includes(r.mission))?.mission;
  const resume=available.find(m=>m.id===active);
  const latest=available.filter(m=>data.missions[m.id]?.completedAt)
   .sort((a,b)=>Date.parse(data.missions[b.id].completedAt)-Date.parse(data.missions[a.id].completedAt))[0];
  const fresh=m=>!done(m);
  const next=resume||practice||review||tracks.find(g=>g.items.includes(latest))?.items.find(fresh)
   ||available.find(fresh)||available.find(m=>!played.has(m))||available[0];
  const reason=resume?'Continue de onde parou':practice?'Para praticar após a sondagem':review?'Hora de relembrar':
   next&&done(next)?'Que tal jogar de novo?':'Sua próxima descoberta';
  return {week,tracks,next,reason,agenda};
 }
 return {weekly,today,report,adaptation,goal,roadmap,schedule,diagnosticItems,assessment};
})();
