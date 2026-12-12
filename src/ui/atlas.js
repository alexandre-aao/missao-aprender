/* O mapa e a lista recebem os mesmos totais filtrados pelo perfil. */
window.MissaoAprenderAtlas=(()=>{
 const labels={review:'Pré-escola',math:'Matemática',science:'Ciências',words:'Palavras',
  logic:'Lógica',code:'Programação',english:'Inglês',money:'Finanças'};
 const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const image=key=>`<img class="planet-art" alt="" src="/assets/worlds/${key}.webp" width="368" height="368">`;
 const summary=({total,done})=>total?`${done} de ${total} ${total===1?'missão':'missões'}`:'Em breve';
 function meter(info){
  const pct=info.total?100*info.done/info.total:0;
  return `<span class="orbit-meter" aria-hidden="true"><span style="width:${pct}%"></span></span>`;
 }
 function card(info,featured=false){
  const {key,name,description}=info;
  return `<button type="button" class="world ${key} atlas-card${featured?' home-review':''}" data-nav="${key}" aria-label="Abrir ${escape(name)}">
   ${image(key)}<strong>${escape(name)}</strong><p>${escape(description)}</p>
   <span class="world-link"><small>${summary(info)}</small> ${featured?'Abrir revisão':'Explorar'} →</span>
  </button>`;
 }
 function planet(info,next){
  const {key,done,total}=info;
  const status=done&&done===total?'Completo':key===next?'Próxima missão':'';
  return `<button class="world planet" type="button" data-nav="${key}" aria-label="Abrir ${info.name.toLowerCase().includes(labels[key].toLowerCase())?'':labels[key]+' · '}${escape(info.name)}" aria-describedby="progress-${key}">
   <span class="satellite">${image(key)}${status?`<span class="planet-pin ${done===total?'won':''}" aria-hidden="true">${done===total?'✓':'★'}</span>`:''}</span>
   <strong>${labels[key]}</strong>
   ${meter(info)}<small id="progress-${key}">${summary(info)}${status?`<span class="atlas-sr"> · ${status}</span>`:''}</small>
  </button>`;
 }
 function route(){
  return `<svg class="flight wide" aria-hidden="true" viewBox="0 0 800 400" preserveAspectRatio="none">
   <path d="M100 80 Q200 12 300 80 T500 80 T700 80 C820 80 820 272 700 272 Q600 202 500 272 T300 272 T100 272"/>
  </svg><svg class="flight narrow" aria-hidden="true" viewBox="0 0 400 800" preserveAspectRatio="none">
   <path d="M100 70 Q200 8 300 70 C413 70 413 270 300 270 Q200 205 100 270 C-10 270 -10 470 100 470 Q200 410 300 470 C413 470 413 670 300 670 Q200 610 100 670"/>
  </svg>`;
 }
 function overview(worlds,mode,next,stars,hasDaily,guide){
  const map=mode==='map';
  return `<section class="atlas" aria-labelledby="atlas-title">
   <div class="atlas-heading"><h1 id="atlas-title">${map?'Mapa das aventuras':'Todos os mundos'}</h1>
   ${hasDaily?'<button class="daily-jump" data-daily="1" type="button">Trilha de hoje ↓</button>':''}
   <div class="atlas-switch" role="group" aria-label="Como mostrar os mundos">
    <button type="button" data-atlas="map" aria-pressed="${map}">Mapa</button>
    <button type="button" data-atlas="list" aria-pressed="${!map}">Lista</button>
   </div></div>
   ${map?`<div class="galaxy">
    <div class="atlas-guide"><img src="${guide}" alt="" width="600" height="600">
     <strong>Escolha um planeta para jogar!</strong>
     <span class="atlas-stars">⭐ ${stars} ${stars===1?'estrela':'estrelas'}</span>
    </div>
    <div class="adventures-grid planets">${worlds.length===8?route():''}${worlds.map(w=>planet(w,next)).join('')}</div>
   </div>`:`<div class="adventures-grid atlas-list">${worlds.map(w=>card(w)).join('')}</div>`}
  </section>`;
 }
 function header(info,detail,mode){
  const {key,name}=info;
  return `<button class="atlas-back" type="button" data-nav="adventures">← ${mode==='map'?'Voltar ao mapa':'Todos os mundos'}</button>
   <section class="destination" data-world="${key}">
    <div><h1>${escape(name)}</h1><p>${escape(detail)}</p>
     <strong>${summary(info)}</strong>
     ${info.total?`<div role="progressbar" aria-label="Missões concluídas nesta trilha" aria-valuemin="0" aria-valuemax="${info.total}" aria-valuenow="${info.done}">${meter(info)}</div>`:''}</div>${image(key)}
   </section>`;
 }
 function spotlight(m,marker,done){
  const finished=marker?.step===m.questions;
  const label=finished?'Missão completa':marker?`Passo ${marker.step+1} de ${m.questions}`:done?'Jogue outra vez':'Sua próxima missão';
  const action=finished?'Ver resultado':marker?'Continuar':done?'Jogar de novo':'Jogar agora';
  return `<div class="featured-mission atlas-next">
   <div class="featured-symbol" aria-hidden="true">${escape(m.icon)}</div>
   <div class="featured-copy"><span class="eyebrow">${label}</span><strong>${escape(m.title)}</strong>
   <p>${escape(m.desc)}</p></div>
   <button type="button" class="btn btn-primary" data-start="${m.id}" data-resume="1">${action} →</button>
  </div>`;
 }
 function goalTitle({completed,target}){
  return completed.length>=target?'Meta da semana completa!':`Meta da semana · ${completed.length} de ${target}`;
 }
 function goalLink(week){
  if(!week.target)return '';
  return `<button type="button" class="journey-link" data-nav="journey">
   <span aria-hidden="true">🏁</span><strong>Minha jornada</strong>
   <small>${goalTitle(week)}</small><b aria-hidden="true">→</b></button>`;
 }
 function journey({week,tracks,next,reason},selected,done,resume,learning=''){
  const back='<button class="atlas-back" type="button" data-nav="home">← Início</button>';
  if(!next)return back+'<h1>Novas trilhas em breve</h1>';
  const date=t=>new Date(t).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
  const worlds=[...new Set(tracks.map(g=>g.world))];
  const current=worlds.includes(selected)?selected:next.world;
  const groups=tracks.filter(g=>g.world===current);
  const focus=groups.find(g=>g.items.includes(next))||groups.find(g=>g.count<g.items.length)||groups[0];
  const action=m=>m===next&&resume?(resume.step===m.questions?'Ver resultado':'Continuar'):done(m)?'Jogar de novo':'Jogar';
  const milestone=(g,i)=>`<details class="skill-stop" ${g===focus?'open':''}>
   <summary><span class="skill-number ${g.count===g.items.length?'won':''}">${g.count===g.items.length?'✓':i+1}</span>
   <strong>${escape(g.name)}</strong><small>${g.count} de ${g.items.length}</small></summary>
   ${g.items.map(m=>`<button type="button" data-start="${m.id}" data-resume="1" class="${m===next?'suggested':''}">
    <span aria-hidden="true">${done(m)?'✅':escape(m.icon)}</span>
    <span><small>${done(m)?'Concluída':m===next?'Próxima missão':'Para descobrir'}</small>${escape(m.title)}</span>
    <b>${action(m)} →</b></button>`).join('')}</details>`;
  return `<section class="journey-page">${back}
   <h1>Minha jornada</h1>
   <section class="week-sky">
    <div><small>${date(week.start)} a ${date(week.end)}</small>
    <h2>${goalTitle(week)}</h2>
    <p>${week.completed.length>=week.target?'Você chegou lá! Continue explorando no seu ritmo.':week.target===1?'Complete uma missão.':`Complete ${week.target} missões diferentes até domingo.`}</p></div>
    <ol aria-label="Progresso da meta">${Array.from({length:week.target},(_,i)=>{
     const m=week.completed[i];
     return m?`<li>${image(m.world)}<span class="atlas-sr">${escape(m.title)} concluída</span><b aria-hidden="true">✓</b></li>`:
      `<li class="empty-stop"><span class="atlas-sr">Missão ${i+1} por completar</span><span aria-hidden="true">★</span></li>`;
    }).join('')}</ol>
   </section>
   <div class="journey-next">${image(next.world)}
    <div><small>${reason} · ${labels[next.world]}</small><h2>${escape(next.title)}</h2>
    <p>${escape(next.desc)}</p></div>
    <button type="button" class="btn btn-primary" data-start="${next.id}" data-resume="1">${action(next)} →</button>
   </div>
   ${learning}
   <div class="skill-heading"><h2>Mapa de habilidades</h2>
    <select id="journey-world" aria-label="Escolha o mundo da trilha">${worlds.map(key=>`<option value="${key}" ${key===current?'selected':''}>${labels[key]}</option>`).join('')}</select>
   </div>
   <div class="skill-path">${groups.map(milestone).join('')}</div>
  </section>`;
 }
 return {overview,card,header,spotlight,goalLink,journey};
})();
