# "Continua con Google" nelle pagine, con il Google finto (avvia.sh): python3 sito/prove/google_e2e.py INDIRIZZO CARTELLA_FOTO
import asyncio,re,sys,os
from playwright.async_api import async_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8788'; OUT=sys.argv[2] if len(sys.argv)>2 else '/tmp/goo'; os.makedirs(OUT,exist_ok=True); bad=[]
def ok(c,m): print('OK  ' if c else 'NO  ',m); (None if c else bad.append(m))
import time; T=str(int(time.time()))[-6:]; PW='tre cavalli verdi'; SAVED='Dati salvati'
async def st(p,t,ms=12000):
  try: await p.get_by_text(t).first.wait_for(timeout=ms); return True
  except Exception: return False
async def goo(p,btn,chi):
  async with p.expect_popup() as i: await btn.click()
  w=await i.value; await w.wait_for_url(re.compile('9099'),timeout=15000)
  if chi is None: await w.close(); return
  await w.goto(w.url+'&chi='+chi); 
async def main():
  async with async_playwright() as pw:
    b=await pw.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--no-proxy-server']); errs=[]
    async def _s(q): await q.add_locator_handler(q.get_by_role('button',name='Chiudi').and_(q.locator('[aria-label="Scegli il nome pubblico"] button')),lambda l:l.click())
    def salta(q): return asyncio.ensure_future(_s(q))
    async def ctx(**k):
      c=await b.new_context(locale='it-IT',**({'viewport':{'width':1440,'height':900}}|k)); c.on('weberror',lambda e:errs.append(str(e.error)[:200])); k and c.on('page',salta); return c
    c=await ctx(); p=await c.new_page(); G=lambda x:x.get_by_role('button',name='Continua con Google')
    await p.goto(U+'/account'); await st(p,'Password dimenticata'); await p.wait_for_timeout(700); await p.screenshot(path=OUT+'/1-accesso.png')
    # modifica prima di accedere, poi Google
    await p.goto(U+'/product/bt27'); await p.wait_for_timeout(5000); await p.locator('article button[aria-label="Una in più"]').nth(0).click(); ok(await st(p,'Senza account le modifiche'),'invito'); await p.wait_for_timeout(400); await p.screenshot(path=OUT+'/2-invito.png')
    await goo(p,G(p),'no'); await p.wait_for_timeout(1500); ok(await p.locator('.acu').count()==0 and await G(p).count()==1,'accesso annullato: resta tutto com era')
    await goo(p,G(p),None); await p.wait_for_timeout(800); ok(await G(p).count()==1,'finestra chiusa')
    await goo(p,G(p),'ada'+T); await p.locator('.acu').wait_for(timeout=15000); ok(await p.locator('.accd').count()==0,'dentro, senza codice di recupero')
    D=p.get_by_role('dialog',name='Scegli il nome pubblico'); await D.wait_for(timeout=15000); ok(await D.locator('input').first.input_value()=='','nome pubblico da scegliere, quello di Google non è proposto'); await p.wait_for_timeout(400); await p.screenshot(path=OUT+'/2b-nome.png')
    await D.locator('input').first.fill('Ada.'+T); await D.get_by_role('button',name='Salva').click(); await D.wait_for(state='detached'); ok((await p.evaluate("fetch('/api/dati').then(r=>r.json()).then(x=>x.u.pub+' '+x.u.auto)"))=='Ada.'+T+' true','nome pubblico salvato')
    c.on('page',salta); await salta(p)
    await p.locator('.acu').click(); ok(await st(p,SAVED),'salvato'); await p.wait_for_timeout(500); await p.screenshot(path=OUT+'/3-account-google.png')
    ok((await p.locator('.acn b').first.inner_text())=='1','la copia aggiunta prima resta'); ok(await st(p,'ada'+T+'@example.com',2000) and await p.get_by_role('button',name='Cambia password').count()==0,'mostra quale Google, niente password')
    # telefono, sito sulla schermata Home (niente finestre): si passa dalla stessa pagina
    m=await ctx(viewport={'width':412,'height':880},is_mobile=True,has_touch=True,device_scale_factor=2); h=await m.new_page(); await h.add_init_script("window.open=()=>null")
    await h.goto(U+'/account'); await st(h,'Password dimenticata'); await h.wait_for_timeout(700); await h.screenshot(path=OUT+'/4-telefono.png')
    await h.goto(U+'/product/bt27'); await h.wait_for_timeout(6000); await h.locator('[aria-label*="in più"],[aria-label*="ggiungi una"]').first.click(); await st(h,'Senza account le modifiche')
    await G(h).click(); await h.wait_for_url(re.compile('9099')); await h.goto(h.url+'&chi=ada'+T); ok(await st(h,SAVED),'telefono senza finestre: dentro'); await h.wait_for_timeout(4000); ok((await h.locator('.acn b').first.inner_text())=='2','1 copia nell account + 1 aggiunta prima di accedere'); ok('accesso=' not in h.url,'indirizzo pulito'); await h.screenshot(path=OUT+'/5-telefono-account.png')
    # nome utente, poi collega Google
    d=await ctx(); d.on('page',salta); q=await d.new_page(); await q.goto(U+'/account'); await q.get_by_role('tab',name='Registrati').click(); await q.get_by_label('Nome utente').fill('lea'+T); await q.get_by_label('Password',exact=True).fill(PW); await q.locator('form button[type=submit]').click(); await q.locator('.accd').wait_for(); await q.get_by_role('button',name="L'ho salvato").click(); await st(q,SAVED); await q.wait_for_timeout(500); await q.screenshot(path=OUT+'/6-account-nome.png')
    async def conf(btn,pas):
      await q.get_by_role('button',name=btn).click(); x=q.get_by_role('dialog'); await x.get_by_label('Password attuale').fill(pas); await q.wait_for_timeout(300); return x
    x=await conf('Collega Google','sbagliata sbagliata'); await q.screenshot(path=OUT+'/7-collega.png'); await x.locator('button[type=submit]').click(); ok(await st(q,'attuale non è corretta'),'collega: chiede la password giusta'); ok(len(d.pages)==1,'finestra richiusa')
    await x.get_by_label('Password attuale').fill(PW); await goo(q,x.locator('button[type=submit]'),'ada'+T); ok(await st(q,'già usato da un altro profilo'),'Google di un altro account rifiutato')
    await goo(q,x.locator('button[type=submit]'),'lea'+T); ok(await st(q,'Account Google collegato'),'collegato'); ok(await st(q,'lea'+T+'@example.com'),'mostrato nella pagina'); await q.wait_for_timeout(400); await q.screenshot(path=OUT+'/8-collegato.png')
    await q.get_by_role('button',name='Esci').click(); await st(q,'Password dimenticata'); await goo(q,G(q),'lea'+T); ok(await st(q,SAVED) and await q.get_by_role('heading',name='lea'+T).count()==1,'rientra con Google nello stesso account')
    x=await conf('Scollega Google',PW); await x.locator('button[type=submit]').click(); ok(await st(q,'Account Google scollegato'),'scollegato'); ok(await q.get_by_role('button',name='Collega Google').count()==1,'si può ricollegare')
    # pagina aperta dall'app (rn/src/sync.ts): dentro si tocca Continua nell'app, fuori si accede prima
    s,stt='s'*43,'t'*43; h2=await m.new_page(); await h2.goto(U+'/account?app='+s+'&stato='+stt); ok(await st(h2,"Continua nell'app"),'dall app: pulsante per tornare'); await h2.wait_for_timeout(600); await h2.screenshot(path=OUT+'/12-dall-app.png')
    async with h2.expect_response(lambda r:'/api/consegna' in r.url) as rr: await h2.get_by_role('button',name="Continua nell'app").click()
    ok(len((await (await rr.value).json())['c'])==43,'codice consegnato'); await h2.close()
    n=await ctx(viewport={'width':412,'height':880},is_mobile=True,has_touch=True,device_scale_factor=2); k=await n.new_page(); await k.goto(U+'/account?app='+s+'&stato='+stt); await st(k,'Password dimenticata'); await G(k).click(); await k.wait_for_url(re.compile('9099')); ok('scopo' not in k.url and len(n.pages)==1,'Google nella stessa pagina'); await k.goto(k.url+'&chi=ada'+T,wait_until='commit'); ok(await k.locator('a.b').get_attribute('href',timeout=8000) is not None,'pagina di ritorno'); await k.wait_for_timeout(300); await k.screenshot(path=OUT+'/13-ritorno.png'); ok((await k.locator('a.b').get_attribute('href')).startswith('digitalgate://accesso?codice='),'torna nell app con il codice'); k=await n.new_page(); await k.goto(U+'/account'); ok(await st(k,'Dati salvati'),'dentro anche sul sito, in quel browser'); await n.close()
    # eliminazione senza password: conferma Google
    await p.get_by_text('Elimina account').click(); x=p.get_by_role('dialog'); await p.wait_for_timeout(300); await p.screenshot(path=OUT+'/9-elimina.png')
    await goo(p,x.locator('button[type=submit]'),'bob'+T); ok(await st(p,'non corrisponde'),'conferma con un altro Google: non elimina')
    await goo(p,x.locator('button[type=submit]'),'ada'+T); ok(await st(p,'Account e dati eliminati'),'eliminato'); ok((await m.request.get(U+'/api/dati')).status==401,'chiuso anche sul telefono')
    # tema chiaro, privacy
    await p.goto(U+'/privacy'); await p.wait_for_timeout(2500); await p.screenshot(path=OUT+'/10-privacy.png',full_page=True)
    print('errori pagina',errs[:4]); print('ESITO',len(bad),bad); await b.close()
asyncio.run(main()); sys.exit(1 if bad else 0)
