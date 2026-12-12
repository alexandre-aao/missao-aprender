/* Apresentação do histórico do perfil ativo. Nenhuma consulta externa. */
window.MissaoAprenderFamily=(()=>{
 const date=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit'});
 const weekdays=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
 const escape=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const percent=value=>value===null?'—':value+'%';
 const countText=n=>n===1?'1 desafio':n+' desafios';
 const planet=key=>`<img alt="" src="/assets/worlds/${key}.webp" width="44" height="44">`;
 const range=b=>b.start===b.end?date.format(b.start):date.format(b.start)+' a '+date.format(b.end);
 const paths={
  answers:'M9 5H5v16h14V5h-4 M9 3h6v4H9z M9 14l2 2 4-5',
  calendar:'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16',
  target:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9m-4 0v4h4'
 };
 function metric(icon,value,label){
  return `<div><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[icon]}"/></svg>
   <div><strong>${value}</strong><span>${label}</span></div></div>`;
 }
 function chart(report){
  const {buckets,count,first,accuracy,days,span}=report;
  const max=Math.max(1,...buckets.map(b=>b.count));
  const selected=buckets.findLastIndex(b=>b.count>0);
  const description=b=>b.count?`${range(b)} · ${countText(b.count)} · ${b.first} de primeira · ${b.count-b.first} após tentar de novo`:`${range(b)} · Sem desafios registrados`;
  return `<section class="family-panel rhythm" aria-label="Resumo dos últimos ${span} dias">
   <div class="family-kpis">${metric('answers',count,'Desafios')}${metric('calendar',days,'Dias de prática')}${metric('target',percent(accuracy),'Acertos de primeira')}</div>
   <div class="rhythm-title"><h2>Ritmo de estudos</h2><span>${date.format(buckets[0].start)} a ${date.format(buckets.at(-1).end)}</span></div>
   ${!count?`<p class="family-blank">Ainda não há respostas nas trilhas disponíveis nos últimos ${span} dias. Cada desafio resolvido aparecerá aqui.</p>`:`
   <div class="rhythm-bars" role="group" aria-label="Selecione um período para ver os resultados" style="--columns:${buckets.length}">
   ${buckets.map((b,i)=>`<button type="button" data-bucket="${i}" aria-pressed="${i===selected}" aria-label="${description(b)}">
     <span class="rhythm-plot"><b>${b.count}</b><span class="rhythm-stack" style="height:${100*b.count/max}%"><i style="height:${100*b.first/(b.count||1)}%"></i></span></span>
     <span class="rhythm-label">${span===7?weekdays[new Date(b.start).getDay()]:date.format(b.start)}<small>${span===7?date.format(b.start):'a '+date.format(b.end)}</small></span>
   </button>`).join('')}</div>
   <div class="rhythm-key"><span>De primeira (${first})</span><span>Após tentar de novo (${count-first})</span></div>
   <p id="family-detail" role="status">${description(buckets[selected])}</p>`}
  </section>`;
 }
 function scoreRow(name,s,key){
  return `<li>${key?planet(key):''}<strong>${escape(name)}</strong>
   ${s.count?`<span class="family-meter"><i style="width:${s.accuracy}%"></i></span><b>${s.accuracy}%</b><small>${s.first} de ${s.count}</small>`:'<small class="no-scores">Sem respostas</small>'}</li>`;
 }
 function disciplines(report,worlds,units){
  return `<section class="family-panel performance"><h2>Desempenho por mundo</h2>
   <p>Acertos na primeira tentativa entre os desafios respondidos.</p>
   <ul>${Object.entries(report.worlds).map(([key,s])=>scoreRow(worlds[key].name,s,key)).join('')}</ul>
   ${Object.keys(report.units).length?`<details><summary>Assuntos de matemática e pré-escola</summary>
    <ul class="unit-scores">${Object.entries(report.units).map(([id,s])=>scoreRow(units[id].label,s)).join('')}</ul>
    <p>Somente missões com assunto cadastrado.</p></details>`:''}
  </section>`;
 }
 function practiceCard({mission:m,retries,sample,label},worlds,active){
  const resume=m.id===active;
  const reason=retries?`Precisou tentar de novo em ${retries} dos últimos ${sample} desafios desta missão.`:label;
  return `<article>${planet(m.world)}<div><small>${escape(worlds[m.world].name)}</small>
   <h3>${escape(m.title)}</h3><p>${escape(m.desc)}</p><p class="why-practice">${escape(reason)}</p>
   <button type="button" class="btn btn-primary" data-start="${m.id}" data-resume="1" aria-label="${resume?'Continuar':'Praticar'} · ${escape(m.title)}">${resume?'Continuar':'Praticar'} →</button>
   </div></article>`;
 }
 function practice(report,worlds,route,active){
  const focus=report.reinforcement;
  const picks=focus.slice(0,2);
  for(const step of route){
   if(picks.length>=2)break;
   if(step.done||step.label==='Praticar'||picks.some(p=>p.mission.id===step.mission.id))continue;
   picks.push({mission:step.mission,label:'Sugestão da trilha de hoje.'});
  }
  const card=p=>practiceCard(p,worlds,active);
  return `<section class="family-panel practice"><h2>Para praticar juntos</h2>
   <p>${focus.length?'Revisões sugeridas pelas tentativas recentes.':report.count?'Sem indicação de reforço neste período.':'Experimente uma missão da trilha de hoje.'}</p>
   ${picks.length?picks.map(card).join(''):'<button type="button" class="btn btn-outline" data-nav="adventures">Explorar aventuras</button>'}
   ${focus.length>2?`<details><summary>Outras revisões (${focus.length-2})</summary>${focus.slice(2).map(card).join('')}</details>`:''}
   <details><summary>Como escolhemos as revisões?</summary><p>Consideramos até cinco desafios recentes por missão no período. Sugerimos rever quando pelo menos dois exigiram nova tentativa. Dois acertos de primeira seguidos retiram a sugestão.</p></details>
   <details><summary>Como a ajuda se adapta?</summary><p>Se dois dos últimos quatro desafios da mesma missão exigirem nova tentativa, uma pista aparece mais cedo. Após dois acertos de primeira seguidos, a ajuda volta ao normal. Algumas atividades de matemática também ajustam os números conforme os últimos oito desafios. Esse ajuste independe do período do gráfico.</p></details>
  </section>`;
 }
 function render({report,worlds,units,route,grade,local,active}){
  return `<div class="family-dashboard">
   <header class="family-heading"><div><h1>Acompanhamento da família</h1>
    <p>${local?'Neste aparelho':'Perfil ativo'} · ${escape(grade)}º ano · Trilhas disponíveis</p></div>
    <div class="family-period" role="group" aria-label="Período do relatório">
    ${[7,28].map(span=>`<button type="button" data-period="${span}" aria-pressed="${report.span===span}">${span} dias</button>`).join('')}</div>
   </header>
   ${chart(report)}
   <div class="family-columns">${disciplines(report,worlds,units)}${practice(report,worlds,route,active)}</div>
   <p class="family-footnote">Os indicadores descrevem a prática registrada e não representam notas ou diagnósticos escolares.</p>
  </div>`;
 }
 return {render};
})();
