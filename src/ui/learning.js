// Sondagem independente do jogo. O enunciado visual vem do gerador curricular local.
window.MissaoAprenderLearning=(()=>{
 const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const date=t=>new Date(t).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
 const row=(m,label,play=true)=>`<li><div><small>${esc(label)}</small><strong>${esc(m.title)}</strong></div>
  ${play?`<button class="btn btn-ghost" type="button" aria-label="Praticar · ${esc(m.title)}" data-start="${m.id}" data-resume="1">Praticar →</button>`:''}</li>`;
 function reviews(agenda,worlds){
  if(!agenda.length)return '';
  const due=agenda.filter(item=>item.ready),later=agenda.filter(item=>!item.ready);
  const item=({mission:m,ready,due})=>row(m,worlds[m.world].name+' · '+(ready?'Revisão disponível':date(due)),ready);
  return `<details class="study-panel" ${due.length?'open':''}><summary>Revisões ${due.length?'para hoje · '+due.length:'agendadas · '+date(later[0].due)}</summary>
   <p>Depois de uma nova tentativa, a missão volta no dia seguinte. Com acertos de primeira, ela volta em 3, 7, 14 ou 30 dias.</p>
   <ul>${due.slice(0,3).map(item).join('')}</ul>
   ${due.length>3?`<details><summary>Mais revisões para hoje (${due.length-3})</summary><ul>${due.slice(3).map(item).join('')}</ul></details>`:''}
   ${later.length?`<h3>Próximas revisões</h3><ul>${later.slice(0,3).map(item).join('')}</ul>`:''}</details>`;
 }
 function summary({results,units,count,saved,grade},finished=false,compact=false){
  if(!count)return '';
  const practice=results.filter(r=>!r.ok&&!r.practiced);
  const label=r=>units[r.mission.unit].label+' · '+(r.ok?'Acertou na sondagem':r.practiced?'Já praticou depois':'Para praticar');
  const title=finished?'Você terminou a sondagem!':'Sondagem de matemática';
  const fold=compact&&results.length>0;
  return `${fold?'<details class="study-panel"><summary>'+title+' · '+date(saved.date)+'</summary>':'<section class="study-panel">'}
   ${fold?'':finished?'<h1>'+title+'</h1>':'<h2>'+title+'</h2>'}
   <p>${esc(grade)}º ano · ${count===1?'Uma pergunta':count+' perguntas'}, sem nota. A sondagem não altera estrelas, metas ou a missão salva.</p>
   ${results.length?`<h3>Resultado de ${date(saved.date)}</h3>
    <p>${practice.length?'Experimente estas atividades para praticar.':'Nenhuma prática pendente desta sondagem.'}</p>
    <ul>${practice.map(r=>row(r.mission,label(r))).join('')}</ul>
    ${practice.length<results.length?`<details><summary>Demais habilidades</summary><ul>${results.filter(r=>!practice.includes(r)).map(r=>row(r.mission,label(r))).join('')}</ul></details>`:''}`:''}
   <p>Uma pergunta por assunto é uma amostra. O último resultado fica só neste aparelho, por perfil e ano.</p>
   <button type="button" class="btn btn-primary" data-check="start">${results.length?'Refazer sondagem':'Começar sondagem'} →</button>
  ${fold?'</details>':'</section>'}`;
 }
 function question(state,units){
  const {items,index,answers}=state;
  const {mission,q}=items[index],selected=answers[index],total=items.length;
  return `<div class="activity-shell playing assessment-quiz">
   <button class="breadcrumbs" type="button" data-nav="journey">← Sair da sondagem</button>
   <header class="mission-heading"><img src="/assets/worlds/math.webp" width="80" height="80" alt="">
    <div class="activity-meta"><h1>Sondagem de matemática</h1><small>${index+1} de ${total}</small></div>
    <div class="activity-bar" role="progressbar" aria-label="Perguntas respondidas" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${answers.length}"><span style="width:${100*answers.length/total}%"></span></div>
   </header>
   <section class="activity-card">
    <div class="question-lead"><span>${esc(units[mission.unit].label)}</span><button type="button" class="listen" data-check="listen">🔊 Ouvir pergunta</button></div>
    <h2 tabindex="-1">${esc(q.prompt)}</h2><div class="curriculum-visual">${q.visual}</div>
    <div class="choice-grid" role="group" aria-label="Escolha sua resposta">${q.options.map((value,i)=>`<button type="button" class="choice ${selected?(value===q.answer?'correct':selected.value===value?'wrong':''):''}" data-option="${i}" ${selected?'disabled':''}>${esc(value)}</button>`).join('')}</div>
    <p id="exp-message" role="status"></p>
    ${selected?`<div class="feedback ${selected.ok?'':'try-again'}" tabindex="-1" role="status">
     <img class="feedback-guide" src="/assets/capivara.webp" alt="">
     <div><strong>${selected.ok?'Muito bem!':'Vamos aprender juntos!'}</strong><p>${esc(q.explain)}</p>
     <button type="button" class="listen-feedback" data-check="explain">🔊 Ouvir explicação</button></div>
     <button type="button" class="btn btn-primary" data-check="next">${index+1===total?'Ver resultado':'Próxima pergunta'} →</button></div>`:
     '<p class="question-sub check-instruction">Escolha uma alternativa. Só a primeira resposta conta.</p>'}
   </section></div>`;
 }
 return {reviews,summary,question};
})();
