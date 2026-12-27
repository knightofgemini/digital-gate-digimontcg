# Prova completa degli account sul sito costruito con sito/prove/account-prova.json e avviato con avvia.sh:
# python3 sito/prove/account_e2e.py INDIRIZZO CARTELLA_FOTO
import asyncio,json,sys,urllib.request
from playwright.async_api import async_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8788'; OUT=sys.argv[2] if len(sys.argv)>2 else '/tmp/acc'
import os; os.makedirs(OUT,exist_ok=True); bad=[]
def ok(c,m): print('OK  ' if c else 'NO  ',m); (None if c else bad.append(m))
async def ctx(b,**k):
  c=await b.new_context(locale='it-IT',viewport={'width':1440,'height':900},**k) if 'viewport' not in k else await b.new_context(locale='it-IT',**k)
  async def raw(r):
    u=r.request.url
    try: d=await asyncio.to_thread(lambda:urllib.request.urlopen(u,timeout=30).read()); await r.fulfill(body=d,headers={'access-control-allow-origin':'*'})
    except Exception: await r.abort()
  await c.route(lambda u:'raw.githubusercontent' in u,raw)
  c.errs=[]; c.ext=set(); c.on('request',lambda q:c.ext.add(q.url if '/api/' in q.url else q.url.split('/')[2]))
  c.on('weberror',lambda e:c.errs.append(str(e.error)[:200])); return c
PW='tre cavalli verdi'; ADA='Ada.Prova'; BOB='bob_prova'
async def form(b,n,p,tab=None):
  if tab: await b.get_by_role('tab',name=tab).click()
  await b.get_by_label('Nome utente').fill(n); await b.get_by_label('Password',exact=True).fill(p); await b.locator('form button[type=submit]').click()
async def code(p):
  await p.locator('.accd').wait_for(timeout=15000); c=await p.locator('.accd').inner_text(); return c
async def st(p,t,ms=12000):
  try: await p.get_by_text(t).first.wait_for(timeout=ms); return True
  except Exception: return False
SAVED='Dati salvati'
async def main():
  async with async_playwright() as pw:
    b=await pw.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--no-proxy-server'])
    c=await ctx(b); p=await c.new_page()
    await p.goto(U+'/prodotto/bt27'); await p.wait_for_timeout(5000)
    ok(not [x for x in c.ext if 'google' in x or '9099' in x or '/api/' in x],'chi non accede non contatta Google: '+str(sorted(c.ext)))
    plus=p.locator('article button[aria-label="Una in più"]')
    await plus.nth(0).click(); await p.wait_for_timeout(700); ok(await st(p,'Senza account le modifiche'),'invito alla prima modifica'); await p.screenshot(path=OUT+'/1-invito.png')
    await p.get_by_role('button',name='Chiudi').click(); await plus.nth(0).click(); await plus.nth(1).click(); await p.wait_for_timeout(500)
    ok(await st(p,'Modifiche non salvate',2000),'avviso modifiche non salvate'); await p.screenshot(path=OUT+'/2-non-salvate.png')
    ok(await p.evaluate("!localStorage.getItem('dgm-qty')"),'niente collezione nel browser')
    await p.locator('.acpill button').click(); d=p.get_by_role('dialog')
    await form(d,'a@b.it','corta','Registrati'); await p.wait_for_timeout(300); ok(await st(p,'Scegli un nome',1500) and await st(p,'Almeno 10 caratteri.',1500),'nome e password controllati prima di mandarli'); await p.screenshot(path=OUT+'/2b-errori.png')
    sent=[]; p.on('request',lambda q:sent.append(q.post_data or '') if '/api/' in q.url else None)
    await form(d,ADA,PW); C1=await code(p); await p.wait_for_timeout(500); await p.screenshot(path=OUT+'/2c-codice.png'); ok(len(C1)==24,'codice di recupero mostrato')
    ok(not any(PW in x or 'cavalli' in x for x in sent),'la password non parte dal browser')
    await p.mouse.click(5,5); ok(await p.locator('.accd').count()==1,'il codice non si chiude per sbaglio'); await p.get_by_role('button',name="L'ho salvato").click()
    ok(await p.locator('.acu').count()==1,'accesso riuscito'); 
    await p.locator('.acu').click(); ok(await st(p,SAVED),'salvato nell account'); await p.wait_for_timeout(500); await p.screenshot(path=OUT+'/3-account.png')
    ok((await p.locator('.acn b').first.inner_text())=='3','3 copie aggiunte prima di accedere conservate')
    # ricarica
    await p.goto(U+'/prodotto/bt27'); await p.wait_for_timeout(6000); ok((await p.locator('article .qty b').nth(0).inner_text())=='2','dopo aver ricaricato ci sono ancora')
    ok(await p.evaluate("!localStorage.getItem('dgm-qty')"),'ancora niente nel browser')
    # secondo dispositivo, telefono
    m=await ctx(b,viewport={'width':412,'height':880},is_mobile=True,has_touch=True,device_scale_factor=2); h=await m.new_page()
    await h.goto(U+'/account'); await h.wait_for_timeout(4000); await h.screenshot(path=OUT+'/4-telefono-accesso.png')
    await form(h,ADA.lower(),'sbagliata del tutto'); ok(await st(h,'non corretti'),'password sbagliata: avviso'); await h.screenshot(path=OUT+'/4b-telefono-errore.png'); await form(h,ADA.lower(),PW); ok(await st(h,SAVED),'accesso dal telefono'); await h.wait_for_timeout(500)
    ok((await h.locator('.acn b').first.inner_text())=='3','sul telefono le stesse 3 copie'); await h.screenshot(path=OUT+'/5-telefono-account.png')
    # modifiche contemporanee: +1 sulla stessa carta da due dispositivi
    await h.evaluate("history.pushState({},'','/')"); await h.goto(U+'/prodotto/bt27'); await h.wait_for_timeout(6000)
    hp=h.get_by_label('Aggiungi una copia'); n=await hp.count()
    if not n: hp=h.locator('[aria-label*="in più"],[aria-label*="ggiungi una"]'); n=await hp.count()
    ok(n>0,'pulsanti + sul telefono ('+str(n)+')')
    if n:
      await asyncio.gather(hp.nth(0).click(),plus.nth(0).click()); await p.wait_for_timeout(6000)
      await p.goto(U+'/prodotto/bt27'); await p.wait_for_timeout(6000); v=await p.locator('article .qty b').nth(0).inner_text(); ok(v=='3','+1 da due dispositivi insieme, vince il più recente: 2 → '+v)
    # mazzo
    await p.goto(U+'/mazzi'); await p.wait_for_timeout(4000)
    # senza rete e poi di nuovo
    await p.goto(U+'/prodotto/bt27'); await p.wait_for_timeout(6000); await c.set_offline(True); await plus.nth(2).click(); await p.wait_for_timeout(3500)
    ok(await st(p,'Connessione assente',3000),'avviso senza connessione'); await p.screenshot(path=OUT+'/6-senza-rete.png'); await c.set_offline(False); await p.wait_for_timeout(5000)
    ok(await p.locator('.acpill').count()==0,'salvato appena torna la rete')
    # menu e pagine
    await h.goto(U+'/'); await h.wait_for_timeout(7000); await h.get_by_label('Impostazioni').first.click(); await h.wait_for_timeout(1200); await h.screenshot(path=OUT+'/7-telefono-menu.png')
    await p.goto(U+'/privacy'); await p.wait_for_timeout(3000); await p.screenshot(path=OUT+'/8-privacy.png')
    # dati vecchi nel browser
    o=await ctx(b); q=await o.new_page(); await q.goto(U+'/account'); await q.evaluate("localStorage.setItem('dgm-qty',JSON.stringify({'bt27|BT27-001':1,'bt27|BT27-010':4}));localStorage.setItem('dgm-decks',JSON.stringify([{id:'dvecchio',name:'Vecchio',cards:{},upd:1}]))"); await q.reload(); await q.wait_for_timeout(3000)
    keys=await q.evaluate("Object.keys(localStorage)"); await form(q,ADA,PW); ok(await st(q,"Aggiungere i dati"),'propone di portare i dati del browser'); await q.screenshot(path=OUT+'/9-dati-browser.png')
    await q.get_by_role('button',name="Aggiungi all'account").click(); await q.wait_for_timeout(4000); ok(await q.evaluate("!localStorage.getItem('dgm-qty')&&!localStorage.getItem('dgm-decks')"),'tolti dal browser dopo averli salvati')
    print('   copie',await q.locator('.acn b').first.inner_text(),'mazzi',await q.locator('.acn b').nth(1).inner_text())
    # limite del giorno e poi di nuovo
    await p.goto(U+'/prodotto/bt27'); await p.wait_for_timeout(5000)
    async def full(r): await r.fulfill(status=429,body='{}')
    await c.route('**/api/dati',full); await plus.nth(3).click(); await p.wait_for_timeout(3000); ok(await st(p,'Limite giornaliero raggiunto',3000),'avviso limite del giorno'); await c.unroute('**/api/dati',full); await p.locator('.acpill button').click(); await p.wait_for_timeout(2500); ok(await p.locator('.acpill').count()==0,'riprova riuscita')
    # secondo account; sessione chiusa altrove con una modifica non salvata, poi stesso account
    e=await ctx(b); z=await e.new_page(); zp=z.locator('article button[aria-label="Una in più"]'); await z.goto(U+'/account'); await form(z,ADA,PW,'Registrati'); ok(await st(z,'non disponibile'),'nome non disponibile'); await form(z,BOB,PW); await code(z); await z.get_by_role('button',name="L'ho salvato").click(); ok(await st(z,SAVED),'secondo account'); ok((await z.locator('.acn b').first.inner_text())=='0','parte vuoto')
    await z.goto(U+'/prodotto/bt27'); await z.wait_for_timeout(5000); await zp.nth(5).click(); await z.wait_for_timeout(3000); await e.clear_cookies(); await zp.nth(5).click(); ok(await st(z,'Senza account le modifiche',6000),'sessione persa: invito ad accedere'); ok((await z.locator('article .qty b').nth(5).inner_text())=='2','la modifica resta nella pagina')
    await form(z.get_by_role('dialog'),BOB,PW,'Accedi'); await z.wait_for_timeout(4000); await z.goto(U+'/account'); await st(z,SAVED); ok((await z.locator('.acn b').first.inner_text())=='2','dopo il nuovo accesso 2 copie, non sommate due volte')
    # due schede, nella seconda entra un altro account: la prima non deve scrivere sui suoi dati
    y=await e.new_page(); await y.goto(U+'/prodotto/bt27'); await y.wait_for_timeout(5000); tot=(await (await e.request.get(U+'/api/dati')).json()); await e.clear_cookies(); g=await e.new_page(); await g.goto(U+'/account'); await g.evaluate("BroadcastChannel.prototype.postMessage=()=>{}"); await st(g,'Password dimenticata'); await form(g,ADA,PW); await st(g,SAVED); prima=(await (await e.request.get(U+'/api/dati')).json())['d']['qty']['j']
    await y.locator('article button[aria-label="Una in più"]').nth(7).click(); await y.wait_for_timeout(4000); dopo=(await (await e.request.get(U+'/api/dati')).json()); ok(dopo['u']['name']==ADA and dopo['d']['qty']['j']==prima,'due account in due schede: dati non mescolati')
    # uscita ed eliminazione
    await q.get_by_role('button',name='Esci').click(); await q.wait_for_timeout(2500); ok(await q.get_by_text('Password dimenticata?').count()==1,'uscita'); await q.goto(U+'/collezione'); await q.wait_for_timeout(3000); await q.screenshot(path=OUT+'/10-uscito.png')
    # password dimenticata, cambio password, codice nuovo
    await q.goto(U+'/account'); await q.get_by_text('Password dimenticata?').click(); await q.wait_for_timeout(300); await q.screenshot(path=OUT+'/10b-recupero.png'); await q.get_by_label('Nome utente').fill(ADA); await q.get_by_label('Codice di recupero').fill(C1.lower()); await q.get_by_label('Password nuova').fill('due gatti neri'); await q.locator('form button[type=submit]').click(); C2=await code(q); ok(C2!=C1,'recupero con il codice'); await q.get_by_role('button',name="L'ho salvato").click(); ok(await st(q,SAVED),'dentro con la password nuova')
    await p.goto(U+'/account'); ok(await st(p,'Password dimenticata'),'gli altri dispositivi sono usciti'); await form(p,ADA,'due gatti neri'); await st(p,SAVED)
    await p.get_by_role('button',name='Cambia password').click(); d=p.get_by_role('dialog'); await d.get_by_label('Password attuale').fill('no no no no'); await d.get_by_label('Password nuova').fill('sette mele rosse'); await d.locator('button[type=submit]').click(); ok(await st(p,'attuale non è corretta'),'cambio password: chiede quella giusta'); await p.screenshot(path=OUT+'/10c-cambio.png'); await d.get_by_label('Password attuale').fill('due gatti neri'); await d.locator('button[type=submit]').click(); ok(await st(p,'Password modificata'),'password cambiata')
    await p.get_by_role('button',name='Nuovo codice').click(); d=p.get_by_role('dialog'); await d.get_by_label('Password attuale').fill('sette mele rosse'); await d.locator('button[type=submit]').click(); ok(await code(p) not in (C1,C2),'codice nuovo'); await p.get_by_role('button',name="L'ho salvato").click()
    await p.get_by_text('Elimina account').click(); d=p.get_by_role('dialog'); await p.wait_for_timeout(300); await p.screenshot(path=OUT+'/11-elimina.png'); await d.get_by_label('Password attuale').fill('sette mele rosse'); await d.locator('button[type=submit]').click(); ok(await st(p,'Accesso gratuito'),'account eliminato'); await p.wait_for_timeout(500)
    ok((await c.request.get(U+'/api/dati')).status==401 and (await m.request.get(U+'/api/dati')).status==401,'chiuso su tutti i dispositivi')
    print('errori pagina',c.errs[:4],m.errs[:4],o.errs[:4],e.errs[:4]); print('ESITO',len(bad),bad); await b.close()
asyncio.run(main()); sys.exit(1 if bad else 0)
