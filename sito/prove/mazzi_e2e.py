# Prova di condivisione e mazzi degli utenti sul sito avviato con avvia.sh: python3 sito/prove/mazzi_e2e.py INDIRIZZO CARTELLA_FOTO
import asyncio,json,sys,os,re,base64,hashlib,http.client,urllib.request,urllib.parse,pathlib,time
from playwright.async_api import async_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8788'; OUT=sys.argv[2] if len(sys.argv)>2 else '/tmp/mazzi'
os.makedirs(OUT,exist_ok=True); bad=[]
def ok(c,m): print('OK  ' if c else 'NO  ',m); (None if c else bad.append(m))
D=json.loads((pathlib.Path(__file__).parents[2]/'src/data.json').read_text()); C=D['cards']; lim=set(D['ban']['banned'])|set(D['ban']['restricted'])|set(re.findall(r'[A-Z]+\d*-\d+',json.dumps(D['ban']['pairs'])))
def lista(st,col):
  l=[c for c in C if c[0].startswith(st+'-') and col in c[3].split('/') and c[4]!='Digi-Egg' and c[0] not in lim][:13]
  e=[c for c in C if c[4]=='Digi-Egg' and c[3]==col and c[0] not in lim][-1][0]
  return '.'.join([l[0][0]+'x2']+[c[0]+'x4' for c in l[1:]]+[e+'x4'])
K=lambda x:base64.urlsafe_b64encode(hashlib.sha256(x.encode()).digest()).decode().rstrip('=')
g=re.sub(r'\D','',str(time.time()))[-5:]; ip=0
def post(path,body,ck=''):
  global ip; ip+=1; h=http.client.HTTPConnection('localhost',urllib.parse.urlparse(U).port); h.request('POST','/api/'+path,json.dumps(body),{'Content-Type':'application/json','Origin':U,'Cookie':ck,'CF-Connecting-IP':'10.9.0.%d'%ip}); r=h.getresponse(); t=r.read().decode(); return r.status,json.loads(t),(r.getheader('Set-Cookie') or '').split(';')[0]
SEME=[('Dual Revolution Rush','Takuya','BT25','Red'),('SkullGreymon Control','Kari_88','BT24','Purple'),('Imperialdramon','V-tamer','EX13','Blue'),('Yellow Security','Mimi.T','BT23','Yellow')]
IMG={}
def img(code):
  if code not in IMG:
    f=pathlib.Path(os.environ.get('IMMAGINI','/nessuna'))/(code+'.webp')
    if f.exists(): IMG[code]=f.read_bytes(); return IMG[code]
    try: IMG[code]=urllib.request.urlopen('https://raw.githubusercontent.com/TakaOtaku/Digimon-Card-App/main/src/assets/images/cards/eng/%s.webp'%code,timeout=30).read()
    except Exception: IMG[code]=None
  return IMG[code]
async def ctx(b,**k):
  c=await b.new_context(**{'locale':'it-IT','color_scheme':os.environ.get('TEMA','dark'),'viewport':{'width':1440,'height':900},'permissions':['clipboard-read','clipboard-write'],**k})
  async def im(r):
    m=re.search(r'/img/[tf]/([^./?]+)',r.request.url); d=await asyncio.to_thread(img,urllib.parse.unquote(m[1])); await (r.fulfill(body=d,content_type='image/webp') if d else r.abort())
  async def raw(r):
    try: d=await asyncio.to_thread(lambda:urllib.request.urlopen(r.request.url,timeout=30).read()); await r.fulfill(body=d,headers={'access-control-allow-origin':'*'})
    except Exception: await r.abort()
  await c.route(re.compile(r'/img/[tf]/'),im); await c.route(lambda u:'raw.githubusercontent' in u,raw)
  await c.add_init_script("try{localStorage.setItem('dg-apktip',Date.now())}catch{}")
  c.errs=[]; c.on('weberror',lambda e:c.errs.append(str(e.error)[:300])); return c
async def see(p,t,ms=12000):
  try: await p.get_by_text(t).first.wait_for(timeout=ms); return True
  except Exception: return False
async def foto(p,n,w=2500): await p.wait_for_timeout(w); await p.screenshot(path=OUT+'/'+n+'.png')
async def main():
  async with async_playwright() as pw:
    b=await pw.chromium.launch(executable_path=os.environ.get('CHROME') or '/usr/bin/google-chrome',args=['--no-sandbox','--no-proxy-server'])
    c=await ctx(b); p=await c.new_page()
    await p.goto(U+'/'); await p.wait_for_timeout(3000); ok(not await see(p,'Ultimi mazzi degli utenti',500),'Home senza mazzi pubblicati: niente sezione')
    await p.goto(U+'/decks'); await p.get_by_role('tab',name='Utenti').click(); ok(await see(p,'Nessun mazzo pubblicato.'),'elenco vuoto')
    for i,(n,a,st,col) in enumerate(SEME):
      s,_,ck=post('registra',{'n':'seme%d%s'%(i,g),'p':K('x')}); assert s==200,s
      s,r,_=post('pubblica',{'m':'d1','n':n,'a':a,'l':lista(st,col),'c':lista(st,col).split('.')[-2][:-2]},ck); assert s==200,(s,r)
    # computer: link di una lista, copia, condivisione, pubblicazione
    q='?n='+urllib.parse.quote('Àgumon & "amici"')+'&l='+lista('BT26','Green')+'&c='+lista('BT26','Green').split('.')[5][:-2]
    await p.goto(U+'/shared/list'+q); ok(await see(p,'Àgumon & "amici"') and await see(p,'Valido'),'mazzo dentro il link'); await foto(p,'d1-link')
    await p.get_by_role('button',name='Copia nei mazzi').click(); await p.wait_for_url('**/deck/*'); ok(await p.get_by_label('Nome del mazzo').input_value()=='Àgumon & "amici"','copiato tra i mazzi')
    x=p.get_by_role('button',name='Chiudi'); 
    if await see(p,'Senza account le modifiche',2500): await x.click()
    await p.locator('.dh').get_by_role('button',name='Condividi').click(); ok(await see(p,'Accedi per pubblicare'),'senza account: invito ad accedere'); await p.get_by_role('button',name='Condividi il link').click(); await p.wait_for_timeout(500)
    l=await p.evaluate('navigator.clipboard.readText()'); ok(l==U+'/shared/list'+'?n='+urllib.parse.quote('Àgumon & "amici"',safe="!~*'()")+'&l='+'.'.join(sorted(lista('BT26','Green').split('.')))+'&c='+lista('BT26','Green').split('.')[5][:-2],'link negli appunti: '+l[:90])
    await p.get_by_role('button',name='Accedi per pubblicare').click(); await p.get_by_role('tab',name='Registrati').click(); await p.get_by_label('Nome utente').fill('tai'+g); await p.get_by_label('Password',exact=True).fill('tre cavalli verdi'); await p.locator('form button[type=submit]').click()
    await p.get_by_role('button',name="L'ho salvato").click(timeout=20000); await p.wait_for_timeout(1500)
    await p.get_by_role('button',name='Mazzi',exact=True).first.click(); await p.get_by_role('tab',name='Personali').click(); await p.locator('.dkc').first.click(); await p.wait_for_url('**/deck/*')
    await p.locator('.dh').get_by_role('button',name='Condividi').click(); f=p.locator('.pubx input'); await p.wait_for_timeout(1500); ok(await f.input_value()=='tai'+g,'nome pubblico proposto'); await foto(p,'d2-condividi',500)
    await f.fill('Takuya'); await p.get_by_role('button',name='Pubblica',exact=True).click(); ok(await see(p,'Nome pubblico non disponibile'),'nome pubblico già preso')
    await f.fill('Tai.Kamiya'); await p.get_by_role('button',name='Pubblica',exact=True).click(); ok(await see(p,'Mazzo pubblicato.') and await p.get_by_role('button',name='Aggiorna',exact=True).is_visible(),'pubblicato'); await p.get_by_role('button',name='Chiudi').click()
    await p.get_by_role('button',name='Home',exact=True).click(); ok(await see(p,'Ultimi mazzi degli utenti'),'sezione nella Home'); s=p.locator('.s-users'); await s.scroll_into_view_if_needed(); await p.mouse.wheel(0,250); await foto(p,'d3-home',4000)
    ok(await s.locator('.dkc b').first.inner_text()=='Àgumon & "amici"','il più recente per primo'); await s.get_by_role('button',name='Tutti →').click(); await p.wait_for_url('**/decks*'); ok(await p.locator('.dkc').count()==5,'cinque mazzi nella scheda Utenti'); await foto(p,'d4-utenti')
    await p.locator('.dkc').nth(1).click(); await p.wait_for_url('**/shared/*'); ok(await see(p,'di Mimi.T') and await see(p,'Segnala'),'pagina di un mazzo pubblicato'); await foto(p,'d5-mazzo'); await p.locator('.ph').get_by_role('button',name='Condividi').click(); await p.wait_for_timeout(400); ok(re.fullmatch(re.escape(U)+r'/shared/[\w-]{12}',await p.evaluate('navigator.clipboard.readText()')),'link corto')
    await p.locator('.rep').click(); await p.get_by_role('dialog').get_by_role('button',name='Segnala').click(); ok(await see(p,'Segnalazione inviata.'),'segnalato')
    await p.locator('.pile').nth(2).click(); await p.wait_for_url('**/card/*'); await foto(p,'d6-carta'); await p.locator('.ch').get_by_role('button',name='Condividi').click(); await p.wait_for_timeout(400); l=await p.evaluate('navigator.clipboard.readText()'); ok('/card/' in l,'link della carta: '+l)
    p2=await c.new_page(); await p2.goto(l); ok(await see(p2,(await p.locator('.pg-card h1').inner_text()).strip()),'il link della carta si apre'); await p2.close()
    await p.go_back(); await p.go_back(); await p.wait_for_timeout(800); ok(await p.locator('.dkc').count()==5,'indietro si torna su Utenti')
    await p.locator('.dkc').first.click(); await p.locator('.rep').click(timeout=8000); await p.get_by_role('dialog').get_by_role('button',name='Togli').click(); ok(await see(p,'Mazzo tolto'),'tolto dalla sua pagina'); await p.wait_for_timeout(1200); ok(await p.locator('.dkc').count()==4,'ne restano quattro')
    ok(not c.errs,'nessun errore (computer): '+str(c.errs))
    # telefono
    m=await ctx(b,viewport={'width':412,'height':892},device_scale_factor=2,is_mobile=True,has_touch=True); t=await m.new_page(); await m.add_init_script("window.__sh=[];navigator.share=async(x)=>{window.__sh.push(x)}")
    await t.goto(U+'/'); await t.wait_for_timeout(7000); h=t.get_by_text('Ultimi mazzi degli utenti').first
    for _ in range(25):
      if await h.count() and await h.is_visible() and (await h.bounding_box() or {'y':9999})['y']<420: break
      await t.mouse.move(200,500); await t.mouse.wheel(0,250); await t.wait_for_timeout(250)
    ok(await h.is_visible(),'telefono: sezione nella Home'); await foto(t,'t1-home',4000)
    await t.goto(U+'/decks?v=utenti'); ok(await see(t,'Yellow Security'),'telefono: scheda Utenti'); await foto(t,'t2-utenti',7000)
    await t.get_by_text('Yellow Security').first.click(); ok(await see(t,'Copia nei mazzi'),'telefono: mazzo'); await foto(t,'t3-mazzo',3000); await t.get_by_role('button',name='Condividi').last.click(); await t.wait_for_timeout(400); ok('/shared/' in str(await t.evaluate('window.__sh')),'telefono: foglio di condivisione')
    await t.get_by_text('Copia nei mazzi').click(); await t.wait_for_url('**/deck/*'); await t.wait_for_timeout(1500); x=t.get_by_role('dialog').get_by_role('button',name='Chiudi')
    if await x.count(): await x.first.click()
    await foto(t,'t4-editor'); await t.get_by_label('Condividi',exact=True).last.click(); ok(await see(t,'Accedi per pubblicare'),'telefono: riquadro Condividi'); await foto(t,'t5-condividi',1500)
    k=[c for c in C if c[0]=='BT25-020'][0]; await t.goto(U+'/card/bt25%7CBT25-020'); await foto(t,'t6-carta',7000); await t.get_by_label('Condividi',exact=True).last.click(); await t.wait_for_timeout(400); ok('/card/bt25%7CBT25-020' in str(await t.evaluate('window.__sh')),'telefono: carta condivisa')
    ok(not m.errs,'nessun errore (telefono): '+str(m.errs)); await b.close()
asyncio.run(main()); print('FALLITE',bad) if bad else print('TUTTO OK'); sys.exit(1 if bad else 0)
