import {createRequire} from 'node:module'; const {chromium}=createRequire(import.meta.url)('playwright');
import {createServer} from 'node:http';
import {readFile,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {empty,addBike} from './model.mjs';
const here=dirname(fileURLToPath(import.meta.url)),release=resolve(here,'..');
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');const name=u.pathname==='/'?'index.html':u.pathname.slice(1);if(!['index.html','instrukcja.pdf','pdf.min.mjs','pdf.worker.min.mjs','accounts-config.mjs','accounts-client.mjs','accounts-panel.mjs','accounts-panel.css','tutorial-narration.mjs','tutorial.mp4'].includes(name)){res.writeHead(404);res.end();return;}const buffer=await readFile(join(release,name));res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.mjs')?'application/javascript':name.endsWith('.css')?'text/css':name.endsWith('.mp4')?'video/mp4':'application/pdf'});res.end(buffer);}catch{res.writeHead(500);res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
let browser;try{
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
 await page.goto(url);await page.locator('#tutorial-close').click();await page.getByText('Logowanie nie jest jeszcze dostępne.').waitFor();assert.equal(await page.getByRole('button',{name:'Zaloguj / utwórz konto przez Google'}).count(),0);assert.equal(await page.getByRole('button',{name:'Zapisz w chmurze'}).count(),0);

 // Layout and keyboard checks at phone, portrait tablet, and desktop sizes.
 const account=page.locator('.hobby-account-panel');
 const details=account.locator('details').filter({hasText:'Kopie i ustawienia'}),summary=details.locator('summary');
 assert.equal(await account.evaluate(n=>getComputedStyle(n).display),'grid','same-origin account stylesheet must be loaded');
 assert.equal(await details.evaluate(n=>n.open),false);
 for(const width of [390,768,1280]){
  await page.setViewportSize({width,height:844});
  const rect=await account.boundingBox();assert.ok(rect.x>=0&&rect.x+rect.width<=width+1);
  assert.ok((await summary.boundingBox()).height>=44);
  await summary.focus();assert.equal(await summary.evaluate(n=>n===document.activeElement),true);
  await page.keyboard.press('Enter');assert.equal(await details.evaluate(n=>n.open),true);
  const local=details.getByRole('button',{name:'Pobierz lokalną kopię JSON'});assert.ok((await local.boundingBox()).height>=44);
  await summary.focus();await page.keyboard.press('Enter');assert.equal(await details.evaluate(n=>n.open),false);
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('#bike-more summary').click(); await page.getByRole('button',{name:'Dane przykładowe'}).click();await page.getByRole('heading',{name:'TEST – rower przykładowy'}).waitFor();
 // Share preview opens a private, technical field chooser with no selected checkboxes.
 await page.locator('#account-preview').click();await page.locator('#submit').click();await page.getByRole('heading',{name:'Wybierz pola techniczne'}).waitFor();assert.equal(await page.locator('input[data-share-field]:checked').count(),0);assert.equal(await page.locator('#share-field-serial').count(),0);await page.locator('#share-field-brand').check();await page.locator('#submit').click();await page.getByRole('heading',{name:'Prywatny podgląd danych'}).waitFor();assert.equal(JSON.parse(await page.locator('#field-safe').inputValue()).brand,'Fikcyjna marka');await page.locator('#submit').click();
 // Existing guest export remains available with a complete ordinary JSON file.
 await page.locator('#export').click();let downloadPromise=page.waitForEvent('download');await page.locator('#submit').click();let download=await downloadPromise;const exported=JSON.parse(await readFile(await download.path(),'utf8'));assert.equal(exported.bikes.length,1);
 // Import of a separate synthetic copy defaults to merge. Download & confirm backup before applying.
 let incoming=addBike(empty(),{name:'Fikcyjny drugi rower',brand:'Fikcyjna 2'}).data;await page.locator('#file').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(incoming))});await page.getByRole('heading',{name:'Wczytać prywatną kopię?'}).waitFor();assert.equal(await page.locator('#field-mode').inputValue(),'merge');await page.locator('#submit').click();await page.getByRole('heading',{name:'Sprawdź połączenie kopii'}).waitFor();await page.locator('#submit').click();await page.getByText('Najpierw zapisz pełną kopię prywatną i potwierdź jej zapis.').waitFor();assert.equal(await page.locator('#bike option').count(),1);
 downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Zabezpiecz obecną kartotekę (JSON)'}).click();download=await downloadPromise;assert.equal(JSON.parse(await readFile(await download.path(),'utf8')).bikes.length,1);await page.locator('#import-backup-confirmed').check();await page.locator('#submit').click();assert.equal(await page.locator('#bike option').count(),2);await page.locator('#bike').selectOption({label:'Fikcyjny drugi rower'});await page.getByRole('heading',{name:'Fikcyjny drugi rower'}).waitFor();
 // On the same narrow viewport all existing navigation remains usable.
 await page.locator('#module-select').selectOption('rides');await page.getByRole('heading',{name:'Aktywności · Fikcyjny drugi rower'}).waitFor();await page.locator('#module-select').selectOption('service');await page.getByRole('heading',{name:'Przeglądy i serwis – Fikcyjny drugi rower'}).waitFor();
 assert.equal(errors.length,0,errors.join('\n'));assert.equal(requests.filter(r=>!r.startsWith(url)).length,0);console.log('PASS actual built guest UI: no external requests; login/sync visibly unavailable; existing export; selected-only private share preview; backup before merge; two bikes preserved; rides/service available; 390px.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
