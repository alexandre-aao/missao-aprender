from pathlib import Path
from playwright.sync_api import sync_playwright
import json
import re
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from test_unificado import SCRIPTS, launch_chromium, go_world, start_mission

root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
for entry in (*SCRIPTS,'sync-ui.js'):
    html=html.replace(f'<script type="module" src="./{entry}"></script>','')
html=html.replace('<link rel="stylesheet" href="./style.css">','<style>'+(root/'style.css').read_text()+(root/'infantil.css').read_text()+(root/'src/ui/atlas.css').read_text()+(root/'src/ui/album.css').read_text()+(root/'src/ui/family.css').read_text()+'</style>')
html=html.replace('<link rel="stylesheet" href="./infantil.css">','')
html=html.replace('<link rel="stylesheet" href="./src/ui/atlas.css">','')
html=html.replace('<link rel="stylesheet" href="./src/ui/album.css">','')
html=html.replace('<link rel="stylesheet" href="./src/ui/family.css">','')
ids=json.loads((root/'api/catalogo.js').read_text().split('Object.freeze(')[1].split(');')[0])
core=(root/'sync-core.js').read_text().replace("import { IDS_MISSOES } from './api/catalogo.js';",f"const IDS_MISSOES={json.dumps(ids)};")
core=core.replace('export const ','const ').replace('export function ','function ')
ui=(root/'sync-ui.js').read_text().replace("import { createAuthClient } from '@neondatabase/auth';",'const createAuthClient = () => window.mockAuth;')
ui=ui.replace("import { emptyProgress,normalizarEstado,mesclarProgressos,hasProgress,profileStorageKey } from './sync-core.js';",'')
ui=ui.replace('import.meta.env.VITE_NEON_AUTH_URL','"https://neon.test/auth"')
profiles=[{'id':'11111111-1111-4111-8111-111111111111','apelido':'Foguete','avatar':'robo','ano_escolar':1},
          {'id':'22222222-2222-4222-8222-222222222222','apelido':'Estrela','avatar':'robo','ano_escolar':1}]

def page_for(browser,cloud,viewport,remembered=None,role='responsavel',available_profiles=profiles):
    page=browser.new_page(viewport=viewport)
    page.set_content(html)
    page.evaluate("""({cloud,profiles,remembered,role})=>{
      const store=new Map();
      if(remembered)store.set('missao-aprender:last-profile:416f19ef-9599-4465-b4ce-7345094a307a',JSON.stringify(remembered));
      Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}});
      window.mockCloud=cloud;window.mockProfiles=profiles;window.adminChecks=0;
      window.mockAuth={getSession:async()=>({data:{user:role?{id:'416f19ef-9599-4465-b4ce-7345094a307a'}:null}}),token:async()=>({data:{token:'aaaa.bbbb.cccc'}})};
      window.fetch=async(path,opts={})=>{
        if(opts.headers?.Authorization!=='Bearer aaaa.bbbb.cccc')return{ok:false,status:401,json:async()=>({erro:'Sem JWT'})};
        if(path==='/api/admin'){
          window.adminChecks++;
          if(role==='administrador')return{ok:true,status:200,json:async()=>({papel:role})};
          return{ok:false,status:403,json:async()=>({erro:'Acesso exclusivo do administrador.'})};
        }
        if(path.includes('/api/perfis'))return{ok:true,status:200,json:async()=>({perfis:window.mockProfiles})};
        let profile;
        if(opts.method==='PUT'){
          const d=JSON.parse(opts.body);profile=d.perfil_id;
          const previous=window.mockCloud[profile];const revision=previous?.revisao||0;
          if(revision!==d.revisao_esperada)return{ok:false,status:409,json:async()=>({erro:'Revisão antiga'})};
          window.mockCloud[profile]={revisao:revision+1,estado:d.estado};
          return{ok:true,status:200,json:async()=>({revisao:revision+1,perfil_id:profile})};
        }
        profile=new URL(path,'https://example.invalid').searchParams.get('perfil_id');
        const data=window.mockCloud[profile]||{estado:null,revisao:0};
        return{ok:true,status:200,json:async()=>({...data,perfil_id:profile})};
      }
    }""", {'cloud':cloud,'profiles':available_profiles,'remembered':remembered,'role':role})
    errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
    for path in SCRIPTS:
        page.add_script_tag(content=(root/path).read_text())
    page.add_script_tag(content=core+'\n'+ui)
    if role is None:
        selector=page.get_by_text('Modo local')
    elif not available_profiles:
        selector=page.get_by_text('Nenhum perfil infantil cadastrado')
    else:
        selector=page.get_by_role('button',name='Continuar como Foguete') if remembered else page.locator('#sync-profile')
    selector.wait_for(timeout=8000)
    assert not errors,errors
    return page,errors

with sync_playwright() as pl:
    browser=launch_chromium(pl)
    page,errors=page_for(browser,{}, {'width':390,'height':844})
    page.wait_for_function('window.adminChecks === 1')
    assert page.locator('#admin-menu-link').is_hidden()
    page.locator('#sync-profile').select_option(profiles[0]['id'])
    page.get_by_role('button',name='Usar perfil').click()
    page.get_by_text('Progresso de Foguete').wait_for()
    page.locator('[data-start="m-contar"]').first.click()
    answer=page.evaluate('window.MissaoAprenderTest.getCurrentAnswer()')
    page.locator('[data-answer]').filter(has_not_text=re.compile('^'+answer+'$')).first.click()
    page.get_by_text('Toque em cada desenho uma vez enquanto conta.').wait_for()
    for step in range(4):
        answer=page.evaluate('window.MissaoAprenderTest.getCurrentAnswer()')
        page.locator('[data-answer="%s"]'%answer).first.click()
        page.locator('[data-next]').first.click()
    page.get_by_text('Sincronizado com segurança.').wait_for(timeout=8000)
    page.get_by_role('heading',name='Missão concluída!').wait_for()
    page.get_by_text('+3 estrelas novas',exact=True).wait_for()
    page.get_by_role('button',name='Voltar ao início',exact=True).wait_for()
    go_world(page,'words')
    start_mission(page,'pal-frase')
    for word in ('O','sapo','pula.'):
        page.locator('[data-game="select"][data-value="%s"]'%word).first.click()
    page.locator('[data-game="check"]').click()
    page.locator('[data-next]').click()
    page.get_by_text('Sincronizado com segurança.').wait_for()
    page.get_by_role('heading',name='Missão concluída!').wait_for()
    cloud=page.evaluate('window.mockCloud')
    assert cloud[profiles[0]['id']]['estado']['missions']['pal-frase']['stars']==3
    assert any(record['world']=='words' for record in cloud[profiles[0]['id']]['estado']['records'])
    assert cloud[profiles[0]['id']]['estado']['missions']['m-contar']['stars']>=1
    assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth+2')
    assert not errors,errors
    print('PASS A: conclusão, sincronização e layout mobile')

    second,errors2=page_for(browser,cloud,{'width':1280,'height':900},remembered=profiles[0]['id'],role='administrador')
    second.get_by_role('link',name='Painel de gestão').wait_for()
    second.get_by_role('button',name='Continuar como Foguete').click()
    second.get_by_text('Progresso de Foguete').wait_for()
    assert second.evaluate("window.MissaoAprenderTest.getData().missions['m-contar'].stars")>=1
    assert second.evaluate("window.MissaoAprenderTest.getData().missions['pal-frase'].stars")==3
    print('PASS B: novo navegador recuperou progresso do mesmo perfil')
    second.get_by_role('button',name='Trocar perfil').click()
    second.locator('#sync-profile').select_option(profiles[1]['id'])
    second.get_by_role('button',name='Usar perfil').click()
    second.get_by_text('Progresso de Estrela').wait_for()
    assert not second.evaluate('Object.keys(window.MissaoAprenderTest.getData().missions).length')
    assert not errors2,errors2
    print('PASS C: alternância de irmãos sem misturar resultados')
    second.evaluate("""()=>{
      const original=window.fetch;
      window.writes=0;
      window.fetch=async(path,options)=>{
        if(path==='/api/progresso'&&options.method==='PUT'){
          window.writes++;
          if(window.writes===1)throw new TypeError('offline');
          if(window.writes===2){
            const {perfil_id}=JSON.parse(options.body);
            const estado=window.MissaoAprenderTest.fresh();
            estado.missions['m-somar']={stars:2,completedAt:'2025-02-01T10:00:00Z'};
            window.mockCloud[perfil_id]={revisao:1,estado};
          }
        }
        return original(path,options);
      };
    }""")
    second.locator('[data-start="m-contar"]').first.click()
    for step in range(4):
        answer=second.evaluate('window.MissaoAprenderTest.getCurrentAnswer()')
        second.locator('[data-answer="%s"]'%answer).click()
        second.locator('[data-next]').click()
    second.get_by_text('Sincronização pendente.',exact=False).wait_for(timeout=5000)
    assert second.evaluate("window.MissaoAprenderTest.getData().missions['m-contar'].stars")==3
    second.evaluate("window.dispatchEvent(new Event('online'))")
    second.get_by_text('Sincronizado com segurança.').wait_for(timeout=5000)
    merged=second.evaluate('window.mockCloud')[profiles[1]['id']]
    assert merged['revisao']==2
    assert second.evaluate('window.writes')==3
    assert len(merged['estado']['records'])==4
    assert set(merged['estado']['missions'])=={'m-contar','m-somar'}
    assert second.evaluate('window.mockCloud')[profiles[0]['id']]==cloud[profiles[0]['id']]
    print('PASS: queda de conexão, retomada e conflito com alteração em outro aparelho')
    second.evaluate("window.mockAuth.getSession=async()=>({data:{user:null}})")
    second.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
    second.get_by_text('Modo local').wait_for(timeout=5000)
    assert second.locator('#admin-menu-link').is_hidden()
    assert not second.get_by_text('Progresso de Estrela').count()
    print('PASS: sessão expirada ao restaurar uma aba')

    stale,stale_errors=page_for(browser,cloud,{'width':900,'height':800})
    stale.evaluate("""()=>{
      const original=window.fetch;
      window.fetch=async(path,opts)=>{
        if(!path.startsWith('/api/progresso'))return original(path,opts);
        const response=await original(path,opts);
        await new Promise(resolve=>{window.releaseProgress=resolve});
        return response;
      };
    }""")
    stale.get_by_role('button',name='Usar perfil').click()
    stale.wait_for_function("typeof window.releaseProgress==='function'")
    stale.evaluate("""async()=>{
      window.dispatchEvent(new StorageEvent('storage',{key:'missao-aprender:logout',newValue:'1'}));
      window.releaseProgress();
      await new Promise(requestAnimationFrame);
    }""")
    stale.get_by_text('Modo local').wait_for(timeout=5000)
    assert not stale.evaluate("Object.keys(window.MissaoAprenderTest.getData().missions).length")
    assert not stale_errors,stale_errors
    print('PASS: saída em outra aba descarta retorno tardio do perfil')

    invalid,invalid_errors=page_for(browser,cloud,{'width':900,'height':800})
    invalid.evaluate("""()=>{
      const original=window.fetch;
      window.fetch=async(path,opts)=>{
        const result=await original(path,opts);
        if(!path.startsWith('/api/progresso'))return result;
        const data=await result.json();
        return {...result,json:async()=>({...data,perfil_id:window.mockProfiles[1].id})};
      };
    }""")
    invalid.get_by_role('button',name='Usar perfil').click()
    invalid.get_by_text('A confirmação do progresso',exact=False).wait_for(timeout=5000)
    assert invalid.get_by_role('button',name='Usar perfil').is_enabled()
    assert not invalid.evaluate("Object.keys(window.MissaoAprenderTest.getData().missions).length")
    assert not invalid_errors,invalid_errors
    print('PASS: resposta de outro perfil não substitui o estado local')

    visitor,_=page_for(browser,{}, {'width':390,'height':844},role=None)
    assert visitor.locator('#admin-menu-link').is_hidden()
    assert visitor.evaluate('window.adminChecks === 0')
    admin,_=page_for(browser,{}, {'width':320,'height':740},role='administrador',available_profiles=[])
    link=admin.get_by_role('link',name='Painel de gestão')
    link.wait_for()
    assert admin.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    assert admin.evaluate("""[...document.querySelectorAll('.side-nav .nav-button')].every(button =>
      [...button.querySelectorAll('.nav-label')].every(label => label.offsetWidth <= button.clientWidth)
    )""")
    admin.evaluate("""() => {
      const base = document.createElement('base');
      base.href = 'https://missao.example/';
      document.head.append(base);
    }""")
    admin.route('https://missao.example/admin.html',lambda route:route.fulfill(body='<title>Painel de gestão</title>'))
    link.click()
    admin.wait_for_url('https://missao.example/admin.html')
    print('PASS D: menu de gestão oculto para visitante e responsável, disponível ao administrador sem perfil infantil')
    browser.close()
