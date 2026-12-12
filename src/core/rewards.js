/* As recompensas são derivadas do progresso v2, sem alterar o estado sincronizado. */
window.MissaoAprenderRewards=(()=>{
 const outfits=[
  {goal:0,name:'Lunar',image:'/assets/capivara.webp'},
  {goal:1,name:'Aurora',image:'/assets/rewards/aurora.webp'},
  {goal:5,name:'Cometa',image:'/assets/rewards/cometa.webp'},
  {goal:12,name:'Solar',image:'/assets/rewards/solar.webp'}
 ];
 const skills={
  review:['Contagem','Conte objetos em duas missões.', ['p-contar','h01']],
  math:['Números em ação','Complete duas missões com números.',m=>m.unit==='numeros'||['m-contar','m-somar','m-comparar'].includes(m.id)],
  science:['Luz e sombra','Investigue a luz e as sombras.', ['c-sombras','c-luz-materiais','c-sombra-maior']],
  words:['Sons e sílabas','Junte e separe sílabas.', ['pal-silabas','pal-separar']],
  logic:['Padrões','Descubra o que vem a seguir.', ['log-sequencia','log-padroes']],
  code:['Rotas do robô','Guie o robô em dois caminhos.', ['cod-setas','cod-caminho']],
  english:['Primeiras palavras','Pratique cores e números em inglês.', ['ing-cores','ing-numeros']],
  money:['Dinheiro em mãos','Reconheça moedas e notas.', ['fin-moedas','fin-notas']]
 };
 const titles={review:'Revisão poderosa',math:'Amigo dos números',science:'Cientista curioso'};
 function level(count){
  return outfits.reduce((best,o,i)=>count>=o.goal?i:best,0);
 }
 function calculate(catalog,worlds,done,available,stars){
  const completed=catalog.filter(done);
  const visits=new Set(completed.map(m=>m.world));
  const items=[];
  for(const [key,[name,description,rule]] of Object.entries(skills)){
   const world=worlds[key];
   if(!world)continue;
   const matches=m=>m.world===key&&(Array.isArray(rule)?rule.includes(m.id):rule(m));
   const target=available.find(m=>matches(m)&&!done(m));
   items.push({id:'world-'+key,group:'worlds',art:key,title:titles[key]||world.medal,
    description:'Complete uma missão de '+({review:'pré-escola',math:'matemática',science:'ciências',words:'leitura',logic:'lógica',code:'programação',english:'inglês',money:'educação financeira'})[key]+'.',value:Number(visits.has(key)),goal:1,
    world:available.some(m=>m.world===key)?key:null});
   items.push({id:'skill-'+key,group:'skills',art:key,title:name,description,
    value:completed.filter(matches).length,goal:2,mission:target?.id});
  }
  const milestones=[
   ['star','Primeira estrela','Complete sua primeira missão.',completed.length,1],
   ['rocket','Explorador dedicado','Complete dez missões diferentes.',completed.length,10],
   ['cup','Colecionador','Junte 12 estrelas.',stars,12],
   ['orbit','Volta ao universo','Complete uma missão em cada mundo.',visits.size,Object.keys(worlds).length]
  ];
  for(const [art,title,description,value,goal] of milestones){
   items.push({id:art,art,title,description,value,goal,group:'milestones',world:'adventures'});
  }
  return {count:completed.length,level:level(completed.length),
   items:items.map(item=>({...item,earned:item.value>=item.goal,value:Math.min(item.value,item.goal)}))};
 }
 function unlocks(before,after){
  const owned=new Set(before.items.filter(item=>item.earned).map(item=>item.id));
  return {medals:after.items.filter(item=>item.earned&&!owned.has(item.id)),
   outfit:after.level>before.level?outfits[after.level]:null};
 }
 function equipped(scope,current,read){
  const selected=read(scope+'::traje');
  return Number.isInteger(selected)&&selected>=0&&selected<=current?selected:current;
 }
 return {outfits,level,calculate,unlocks,equipped};
})();
