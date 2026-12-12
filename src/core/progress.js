// Mesmo contrato de carregamento dos demais módulos do jogo e do simulador offline.
window.MissaoAprenderProgress = (() => {
 const failed = new Set();
 const pending = new Map();
 const unreadable = new Set();
 function status(scope) {
  const warning = document.getElementById('storage-warning');
  if (warning) warning.hidden = !failed.has(scope) && !failed.has(scope+'::retomar') && !failed.has(scope+'::traje') && !failed.has(scope+'::sondagem');
 }
 function read(key) {
  if (pending.has(key)) return pending.get(key);
  try {
   const raw = localStorage.getItem(key);
   return raw ? JSON.parse(raw) : null;
  } catch {
   failed.add(key);
   unreadable.add(key);
   return null;
  }
 }
 function write(scope, state, checkpoint=false) {
  const key = checkpoint ? scope+'::retomar' : scope;
  try {
   // Uma leitura corrompida não deve substituir o progresso anterior por um perfil vazio.
   if (unreadable.has(key) && !checkpoint) throw Error('Dados locais indisponíveis');
   if (state === null) localStorage.removeItem(key);
   else localStorage.setItem(key, JSON.stringify(state));
   failed.delete(key);
   pending.delete(key);
   return true;
  } catch {
   failed.add(key);
   pending.set(key,state);
   return false;
  } finally {
   status(scope);
  }
 }
 function resume(scope,mission,completedAt) {
  const marker = read(scope+'::retomar');
  status(scope);
  if (!mission || marker?.id !== mission.id || !Number.isFinite(Date.parse(marker.at))) return null;
  if (completedAt && Date.parse(completedAt) >= Date.parse(marker.at)) return null;
  if (!Number.isInteger(marker.step) || marker.step < 0 || marker.step > mission.questions) return null;
  if (marker.step === mission.questions && marker.finished !== true) return null;
  const firstTry = Number.isInteger(marker.firstTry) ? Math.max(0,Math.min(marker.step,marker.firstTry)) : 0;
  const wrongCount = Number.isInteger(marker.wrongCount) ? Math.max(0,Math.min(200,marker.wrongCount)) : 0;
  const seed=Number.isInteger(marker.seed)&&marker.seed>=0&&marker.seed<4294967296?marker.seed:undefined;
  const level=[1,2,3].includes(marker.level)?marker.level:undefined;
  // Antes da adaptação, as quatro atividades ilustradas sempre usavam o intervalo completo.
  const legacyRange=seed!==undefined&&typeof marker.support!=='boolean'&&
   ['count','sum','compare','preschool'].includes(mission.type);
  const support=typeof marker.support==='boolean'?marker.support:undefined;
  return {step:marker.step,firstTry,wrongCount,seed,level:legacyRange?3:level,support};
 }
 function checkpoint(scope,session) {
  const {mission,step,firstTry,resolved,wrongCount}=session;
  const next = step + Number(resolved);
  return write(scope,{
   id:mission.id,step:next,firstTry,wrongCount:resolved?0:wrongCount,
   seed:resolved?undefined:session.seed,level:resolved?undefined:session.level,
   support:resolved?undefined:session.support,
   finished:next===mission.questions,at:new Date().toISOString()
  },true);
 }
 // Mulberry32 reproduz o sorteio sem guardar HTML nem respostas no marcador.
 function randomSource(seed) {
  return () => {
   seed=(seed+0x6D2B79F5)>>>0;
   let n=Math.imul(seed^(seed>>>15),1|seed);
   n^=n+Math.imul(n^(n>>>7),61|n);
   return ((n^(n>>>14))>>>0)/4294967296;
  };
 }
 function reset(scope,state){
  unreadable.delete(scope);
  write(scope,null,true);
  write(scope+'::traje',null);
  write(scope+'::sondagem',null);
  return write(scope,state);
 }
 return {read,write,resume,checkpoint,status,randomSource,reset};
})();
