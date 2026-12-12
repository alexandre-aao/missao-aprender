window.MissaoAprenderAlbum=(()=>{
 const {outfits}=window.MissaoAprenderRewards;
 const groups={worlds:'Mundos',skills:'Habilidades',milestones:'Marcos'};
 const picture=item=>`<img src="/assets/rewards/${item.group==='skills'?'skill-':''}${item.art}.webp" alt="" width="220" height="220">`;
 const lock='<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>';
 const amount=n=>n===1?'1 missão':n+' missões';
 function wardrobe(state,selected){
  const {count,level}=state,next=outfits[level+1],current=outfits[selected];
  const remaining=next?next.goal-count:0;
  const message=next?`${remaining===1?'Falta':'Faltam'} ${amount(remaining)} ${remaining===1?'nova':'novas'} para o traje ${next.name}.`:'Todos os trajes liberados!';
  return `<section class="wardrobe" aria-label="Trajes da capivara">
   <img class="album-guide" src="${current.image}" alt="Capivara com traje ${current.name}" width="500" height="500">
   <div class="level-info"><span>Nível ${level+1}</span><h2>Traje ${current.name}</h2>
    <progress aria-label="Missões diferentes concluídas" max="${next?.goal??count}" value="${count}"></progress>
    <p>${message}</p>
   </div>
   <div class="outfits" role="group" aria-label="Escolha um traje">
    ${outfits.map((item,i)=>{
     const locked=i>level;
     return `<button type="button" data-outfit="${i}" aria-pressed="${selected===i}" ${locked?'disabled':''}
      aria-label="Traje ${item.name}${locked?', desbloqueie com '+amount(item.goal):''}">
      <img alt="" width="100" height="100" src="${item.image}">
      <span>${locked?lock+' '+item.goal:selected===i?'✓ ':''}${locked?'':item.name}</span>
     </button>`;
    }).join('')}
   </div>
  </section>`;
 }
 function medal(item){
  const action=item.mission?`data-start="${item.mission}" data-resume="1"`:item.world?`data-nav="${item.world}"`:'';
  const label=item.mission?'Praticar':item.world==='adventures'?'Ver aventuras':'Explorar';
  return `<article class="medal ${item.earned?'earned':'waiting'}">
   <span class="medal-state" aria-hidden="true">${item.earned?'✓':lock}</span>
   ${picture(item)}
   <h3>${item.title}</h3><p>${item.description}</p>
   ${item.earned?'<strong>Conquistada!</strong>':`<div class="medal-action"><span>${item.value} de ${item.goal}</span>
    ${action?`<button type="button" ${action} aria-label="${label} · ${item.title}">${label} →</button>`:'<small>Indisponível nesta trilha</small>'}</div>`}
  </article>`;
 }
 function render(state,selected,group){
  const count=state.items.filter(item=>item.earned).length;
  return `<section class="album" aria-labelledby="album-heading">
   <div class="album-heading"><h1 id="album-heading">Meu álbum</h1>
    <strong>${picture({art:'star'})}${count} de ${state.items.length} medalhas</strong></div>
   ${wardrobe(state,selected)}
   <div class="album-filters" role="group" aria-label="Tipos de medalha">
   ${Object.entries(groups).map(([id,name])=>`<button type="button" data-collection="${id}" aria-pressed="${group===id}">${name}</button>`).join('')}
   </div>
   <div class="medal-grid">${state.items.filter(item=>item.group===group).map(medal).join('')}</div>
  </section>`;
 }
 function celebration({medals,outfit}){
  if(!medals.length&&!outfit)return '';
  return `<button class="reward-notice" type="button" data-nav="awards" data-show="${medals[0]?.group||'worlds'}">
    <span class="reward-pics">${medals.map(picture).join('')}</span>
    <span>${medals.length?`<strong>${medals.length===1?'Nova medalha':'Novas medalhas'}</strong> ${medals.map(m=>m.title).join(' · ')}`:''}
    ${outfit?`<strong>Traje ${outfit.name} liberado!</strong>`:''}<b>Ver meu álbum →</b></span>
   </button>`;
 }
 return {render,celebration,groups};
})();
