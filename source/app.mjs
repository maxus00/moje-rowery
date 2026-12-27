import {createBikeAccountBridge} from './accounts-bike-bridge.mjs';
import {SLOTS,BIKE_TYPES,DRIVES,bikeSlots,empty,validate,addBike,editBike,addFactory,confirmFactory,factoryBaselineFrom,deleteFactory,importFactory,addBikeWithDocument,addPurchase,changePurchaseState,reviewPurchase,addCustomSlot,addDocument,addSpareFromHistory,usedQty,usedQuantities,current,currentBySlot,install,remove,rewindLast,label,publicPart,searchPlan,saveGroup,isWorkshop,saveService,addRide,rideTotals,possibleRideDuplicate,editRide,deleteRide,catalogLookup,geometryLabels,PARAMETER_HELP} from './model.mjs';
import {parseRideXML} from './rides.mjs';
import {parseDocument,readProposals,parseBikeIdentity} from './importer.mjs';
let data=empty(), bid="",tab="current",query="",showAll=false,workspaceMode="compact",privateUiLocked=false;
// Only presentation choices may persist; private bike data remain memory-only.
const UI_MODE_KEY="moje-rowery.ui.mode.v1",TUTORIAL_KEY="moje-rowery.ui.tutorial.v1";
function readUI(key){try{return globalThis.localStorage?.getItem(key)??null}catch{return null}}
function writeUI(key,value){try{globalThis.localStorage?.setItem(key,value)}catch{}}
workspaceMode=readUI(UI_MODE_KEY)==="full"?"full":"compact";
const WORKSPACE_SECTIONS=[
 ["current","Części roweru"],["purchases","Zakupy do weryfikacji"],["service","Przeglądy i serwis"],["rides","Aktywności"],["search","Dobór części"],["factory","Fabryczne"],["import","Wczytaj specyfikację"],["spares","Zapas"],["workshop","Warsztat i eksploatacja"],["docs","Dokumenty"],["history","Historia"],["ai","Moje AI"],["group","Grupy"]
];
const FILTER_TABS=new Set(["current","factory","purchases","workshop","spares","history","docs"]);
function syncWorkspace(){
 const compact=workspaceMode==="compact",componentView=["current","factory"].includes(tab);
 if(document.body?.dataset)document.body.dataset.mode=workspaceMode;
 $("mode-compact").setAttribute("aria-pressed",String(compact));
 $("mode-full").setAttribute("aria-pressed",String(!compact));
 $("compact-nav").hidden=!compact;
 $("full-tabs").hidden=compact;
 $("module-select").value=tab;
 $("component-tools").hidden=compact&&!componentView;
 $("search-tools").hidden=compact&&!FILTER_TABS.has(tab);
 $("section-tools").hidden=compact&&!componentView&&!FILTER_TABS.has(tab);
 $("show-all").textContent=compact?(showAll?"Pokaż zapisane pozycje":"Pokaż też puste pozycje"):(showAll?"Pokaż dopasowane kategorie":"Pokaż wszystkie kategorie");
 const more=$("bike-more");if(more)more.open=!compact;
}
function setMode(mode){
 if(mode!== "compact"&&mode!=="full"||mode===workspaceMode)return;
 workspaceMode=mode;writeUI(UI_MODE_KEY,mode);syncWorkspace();
 // Keep draft text, file previews and ongoing forms in non-component sections.
 // Rebuild only the parts cards when their presentation actually changes.
 if(["current","factory"].includes(tab))render();
 else {const b=active();renderIdentity(b,b?currentBySlot(b):new Map())}
}
function selectModule(next){
 if(!WORKSPACE_SECTIONS.some(([id])=>id===next))return;
 tab=next;query="";$("filter").value="";render();
}
function collapsed(label,...nodes){
 const d=el("details","","card-detail");d.append(el("summary",label),...nodes);return d;
}
// The Polish voice is encoded in the MP4; no browser TTS or microphone is involved.
// A fresh media URL avoids prior cached copies; the direct-link fallback uses the same file.
const TUTORIAL_MEDIA="./tutorial-v223.mp4";
let tutorialMediaActive=false,tutorialPlaybackEpoch=0;
function tutorialSoundOn(video){return !video.muted&&video.volume!==0}
function syncTutorialSound(){
 const video=$("tutorial-video"),toggle=$("tutorial-sound");
 const audible=tutorialSoundOn(video);
 toggle.setAttribute("aria-pressed",String(audible));
 toggle.textContent=audible?"Dźwięk lektora: włączony":"Dźwięk lektora: wyłączony";
}
function unlockTutorialAudio(video){
 // Invoke from a deliberate click before native play. iOS controls hardware volume;
 // preserve a non-zero media volume chosen by the user.
 video.defaultMuted=false;video.removeAttribute?.("muted");video.muted=false;
 if(video.volume===0){try{video.volume=1}catch{}}
 syncTutorialSound();
}
function openTutorial(first=false){
 const dialog=$("tutorial-modal");
 if(!dialog||dialog.open)return;
 $("tutorial-title").textContent=first?"Witaj w Moje rowery!":"Samouczek wideo";
 $("tutorial-cover").hidden=false;$("tutorial-recover").hidden=true;
 const video=$("tutorial-video");video.hidden=true;unlockTutorialAudio(video);
 $("tutorial-status").textContent="Film v2.2.3 zostanie pobrany dopiero po wybraniu odtwarzania.";
 try{dialog.showModal()}catch{return}
 // Mark the visit, not video completion, so skipping never interrupts again.
 writeUI(TUTORIAL_KEY,"seen");
}
function closeTutorial(){
 tutorialMediaActive=false;tutorialPlaybackEpoch++;
 const video=$("tutorial-video");if(video){try{video.pause?.();video.removeAttribute?.("src");video.load?.()}catch{}video.hidden=true}
 $("tutorial-cover").hidden=false;$("tutorial-recover").hidden=true;
}
function startTutorialMedia(video,epoch){
 const failed=()=>{if(!tutorialMediaActive||epoch!==tutorialPlaybackEpoch||!$("tutorial-modal").open)return;$("tutorial-status").textContent="Naciśnij Odtwórz z dźwiękiem lub otwórz film bezpośrednio w nowej karcie."};
 // Do not await before play(): Safari requires the user activation to still be current.
 try{const playing=video.play?.();playing?.catch(failed)}catch{failed()}
}
function playTutorial(){
 const video=$("tutorial-video");
 if(!$("tutorial-modal").open)return;
 const epoch=++tutorialPlaybackEpoch;tutorialMediaActive=true;
 $("tutorial-cover").hidden=true;video.hidden=false;$("tutorial-recover").hidden=false;
 $("tutorial-status").textContent="Możesz zatrzymać lub przewinąć film i wyłączyć dźwięk lektora.";
 // Keep a deliberate pre-play mute. Otherwise explicitly unlock sound within this click.
 const requestedMute=video.muted;
 video.src=TUTORIAL_MEDIA;
 if(requestedMute){video.muted=true;syncTutorialSound()}else unlockTutorialAudio(video);
 startTutorialMedia(video,epoch);
}
function initTutorial(){
 $("tutorial-play").onclick=playTutorial;
 $("tutorial-close").onclick=()=>{$("tutorial-modal").close();closeTutorial()};
 $("tutorial-modal").addEventListener?.("close",closeTutorial);
 $("tutorial-modal").addEventListener?.("cancel",closeTutorial);
 const video=$("tutorial-video");
 $("tutorial-sound").onclick=()=>{
  if(!$("tutorial-modal").open)return;
  if(tutorialSoundOn(video)){video.muted=true;syncTutorialSound()}
  else {unlockTutorialAudio(video);if(tutorialMediaActive&&!video.paused)startTutorialMedia(video,++tutorialPlaybackEpoch)}
 };
 $("tutorial-recover").onclick=()=>{
  if(!tutorialMediaActive||!$("tutorial-modal").open)return;
  unlockTutorialAudio(video);startTutorialMedia(video,++tutorialPlaybackEpoch);
 };
 video.addEventListener?.("volumechange",syncTutorialSound);
 video.onerror=()=>{if(!tutorialMediaActive||!$("tutorial-modal").open)return;closeTutorial();$("tutorial-status").textContent="Nie udało się odtworzyć filmu. Otwórz film bezpośrednio lub wybierz instrukcję PDF."};
 if(readUI(TUTORIAL_KEY)!=="seen")openTutorial(true);
}
// No automatic persistence: this is a memory-only guest session.
const BACKUP_LIMIT=16*1024*1024;
let dirty=false,viewEpoch=0,dialogEpoch=0,backupRead=0,activeRecognition=null;
function warnUnload(event){event.preventDefault();event.returnValue="";}
function setDirty(value,message){
 dirty=Boolean(value);
 if(typeof window!=="undefined"&&window.addEventListener){
  if(dirty)window.addEventListener("beforeunload",warnUnload);else window.removeEventListener("beforeunload",warnUnload);
 }
 const indicator=$("backup-state");if(indicator)indicator.textContent=message||(dirty?"Zmiany bez wygenerowanej kopii JSON. Zapisz przed zamknięciem.":"Brak zmian od wczytania lub wygenerowania kopii JSON.");
}
function stopRecognition(){
 const rec=activeRecognition;activeRecognition=null;
 if(rec){rec.onresult=null;rec.onerror=null;rec.onend=null;try{rec.abort()}catch{}}
}
function validDialog(epoch){return $("modal").open&&epoch===dialogEpoch}
function validView(epoch){return epoch===viewEpoch}

const {adapter:bikeAccounts,bridge:bikeAccountBridge}=createBikeAccountBridge({read:()=>data,write:(next,meta)=>{
 backupBlob(next);data=next;bid=data.bikes[0]?.id||"";
 if(meta.reason==="scope"){tab="current";query="";showAll=false;$("filter").value="";}
 setDirty(Boolean(data.bikes.length||data.purchases.length||data.groups.length),meta.reason==="scope"?"Oddzielna sesja. Zabezpiecz zmiany przed zamknięciem.":"Wczytano sprawdzoną kopię; zapisz zmiany.");
 status(meta.detached?"Dane wylogowanego konta odseparowano w tej karcie. Aby odzyskać niezapisany szkic przed zamknięciem karty, wróć na to samo konto.":meta.restoredDetached?"Przywrócono niezapisany szkic wyłącznie tego zweryfikowanego konta.":meta.reason==="scope"?"Załadowano oddzielną sesję; dane nie zostały automatycznie połączone.":"Wczytano sprawdzoną kopię do pamięci bieżącej sesji.");
 render();
},closeEntry:clearPrivateDrafts,lockUi:locked=>{
 privateUiLocked=locked;const box=$("private-ui");box.hidden=locked;box.inert=locked;
 const modal=$("modal");modal.hidden=locked;modal.inert=locked;
 if(locked)clearPrivateDrafts();else render();
}});
function clearPrivateDrafts(){
 viewEpoch++;dialogEpoch++;backupRead++;stopRecognition();
 const modal=$("modal");if(modal.open)modal.close();$("fields").replaceChildren();$("form").onsubmit=null;$("file").value="";
 $("error").textContent="";$("modalTitle").textContent="";$("status").textContent="";
}
function deferInScope(fn){const captured=bikeAccounts.currentScope();queueMicrotask(()=>{try{bikeAccounts.ensureActive(captured);if(!privateUiLocked)fn()}catch{}});}

const $=id=>document.getElementById(id);
const el=(tag,txt="",cls="")=>{const x=document.createElement(tag);if(txt)x.textContent=txt;if(cls)x.className=cls;return x};
const button=(txt,fn,cls="")=>{const x=el("button",txt,cls);x.type="button";x.onclick=fn;return x};
const name=id=>SLOTS.find(x=>x[0]===id)?.[1]??data.bikes.flatMap(b=>b.customSlots).find(x=>x.id===id)?.title??id;
const bikeBrands=["Trek","Specialized","Giant","Scott","Cannondale","Cube","Canyon","Merida","Orbea","Santa Cruz","BMC","KTM","Kross","Romet","Kellys","Superior","Marin","Rockrider","Focus","Haibike","Bulls","Ghost","Yeti","YT","Pivot","Norco","Commencal","Mondraker","Lapierre","Bianchi","Pinarello","Cervélo","Colnago","Ridley","Ribble","Felt","Fuji","GT","Polygon","Rose","Salsa","Surly","Bergamont","Raleigh","Gazelle","Riese & Müller"];
const commonMakers=["Shimano","SRAM","Bontrager","Trek","Race Face","FSA","e*thirteen","Hope","Wolf Tooth","OneUp Components","PRO","Ergon","BBB","Ritchey","Zipp","Syncros","DT Swiss","RockShox","FOX"];
function makers(sid){let list=commonMakers;if(["fork","shock"].includes(sid))list=["RockShox","FOX","SR Suntour","Marzocchi","Öhlins","DVO","Cane Creek","Manitou","X-Fusion","EXT","Formula","MRP","RST"];else if(sid?.includes("tire"))list=["Continental","Maxxis","Schwalbe","Bontrager","Michelin","Pirelli","Vittoria","WTB","Goodyear","Kenda","Panaracer","Specialized"];else if(sid?.includes("brake")||sid?.includes("pads")||sid?.includes("rotor"))list=["Shimano","SRAM","Magura","TRP","Tektro","Hope","Hayes","Formula","Galfer","SwissStop","Jagwire"];else if(["motor","battery","charger","ebike-display","ebike-remote","speed-sensor"].includes(sid))list=["Bosch","Shimano","Yamaha","Brose","Bafang","Mahle","TQ","Fazua","Specialized","Giant","Panasonic"];else if(sid==="saddle")list=["Bontrager","Fizik","Selle Royal","Selle Italia","Selle SMP","Ergon","WTB","Prologo","Brooks","SQlab","Specialized"];else if(sid==="pedals")list=["Shimano","Crankbrothers","Race Face","Look","Time","HT","DMR","OneUp Components","VP","XLC","BBB"];else if(sid?.includes("wheel")||sid?.includes("hub"))list=["Bontrager","DT Swiss","Mavic","Hope","Shimano","Race Face","Spank","WTB","Zipp","Fulcrum","ENVE","Industry Nine"];else if(sid==="seatpost")list=["Bontrager","RockShox","FOX","OneUp Components","BikeYoke","KS","PNW","Crankbrothers","X-Fusion","SR Suntour"];return [...new Set(list)]}
const attrText=fs=>(fs??[]).map(x=>[x.title,x.value,x.unit].join(" | ")).join("\n");
function attrs(s){return String(s??"").split("\n").map(x=>x.trim()).filter(Boolean).map(line=>{const [title,value="",unit=""]=line.split("|").map(x=>x.trim());if(!title||!value)throw new Error("Parametr wpisz: nazwa | wartość | jednostka");return {title,value,unit}})}
const status=t=>{$("status").textContent=t};
const active=()=>data.bikes.find(b=>b.id===bid);
const types=[["unknown","Nieustalone"],["catalogue","Katalog (wariant)"],["manufacturer","Producent dla konkretnego egzemplarza"],["invoice","Dokument zakupu roweru"],["order","Zamówienie części"],["label","Odczyt oznaczenia / zdjęcie"],["owner","Potwierdzenie właściciela"],["service","Potwierdzenie serwisu"]];
const dispositions=[["unreviewed","Do decyzji"],["spare","Część zapasowa"],["tool","Narzędzie"],["consumable","Materiał eksploatacyjny"],["other","Inny cel (nie montować)"],["not-used","Niezamontowana"]];
const pStates=[["unknown","Nieustalone"],["ordered","Zamówiono"],["shipped","Wysłano"],["received","Odebrano"],["claim","Reklamacja – do wyjaśnienia"],["returned","Zwrócono"],["cancelled","Anulowano"]];
function backupBlob(o){
 const blob=new Blob([JSON.stringify(o)],{type:"application/json"});
 if(blob.size>BACKUP_LIMIT)throw new Error("Kartoteka przekracza 16 MiB. Zmiany nie zapisano; zabezpiecz bieżącą kopię i skontaktuj się z Dokiem.");
 return blob;
}
function apply(r,msg="Zapisano w bieżącej sesji."){
 if(privateUiLocked)throw Error("Kartoteka zablokowana do czasu weryfikacji konta.");
 backupBlob(r.data);
 data=r.data;setDirty(true);status(msg);render();return r.id;
}
// Navigation/rendering orchestrator. Each view is built from the same
// validated snapshot, without storing or reinterpreting factory evidence.
function render(){
 viewEpoch++;
 stopRecognition();
 const b=active(),componentView=["current","factory"].includes(tab);
 syncWorkspace();
 $("filter").disabled=!["current","factory","purchases","workshop","spares","history","docs"].includes(tab);
 $("show-all").disabled=!componentView;
 const select=$("bike");
 select.replaceChildren();
 if(!b)select.append(new Option("Brak rowerów",""));
 for(const row of data.bikes)select.append(new Option(row.name,row.id));
 select.value=bid;
 $("edit-bike").disabled=!b;$("custom-slot").disabled=!b;
 $("show-all").setAttribute("aria-pressed",String(showAll));

 const latest=b?currentBySlot(b):new Map();
 renderIdentity(b,latest);
 for(const t of document.querySelectorAll("[data-tab]"))t.setAttribute("aria-pressed",String(t.dataset.tab===tab));
 $("view").replaceChildren();
 switch(tab){
 case "purchases":return renderPurchases();
 case "workshop":return renderPurchases(true);
 case "spares":return renderSpares();
 case "group":return renderGroups();
 }
 if(!b){
  if(["import","ai","docs","search"].includes(tab))$("view").append(el("p","Najpierw dodaj rower, do którego będą przypisane propozycje.","muted"));
  return;
 }
 switch(tab){
 case "history":return renderHistory(b);
 case "service":return renderService(b);
 case "rides":return renderRides(b);
 case "docs":return renderDocuments(b);
 case "import":return renderImport(b);
 case "ai":return renderAI(b);
 case "search":return renderSearch(b);
 default:return renderComponentCards(b,latest);
 }
}
function renderIdentity(b,latest){
 const identity=$("identity");identity.replaceChildren();
 if(!b){
  identity.append(el("h2","Dodaj pierwszy rower"),el("p","Możesz najpierw uruchomić fikcyjny przykład – bez modyfikowania prywatnych dokumentów."));
  return;
 }
 const top=el("div","","row");
 top.append(el("h2",b.name),el("span","Dane prywatne","tag"));
 identity.append(top,el("p",[b.brand,b.model,b.year,b.frameSize&&"rozm. "+b.frameSize,b.color,DRIVES.find(x=>x[0]===b.drive)?.[1],BIKE_TYPES.find(x=>x[0]===b.kind)?.[1]].filter(Boolean).join(" · ")||"Uzupełnij model i rocznik."));
 const identityDetail=workspaceMode==="compact"?el("details","","identity-details"):identity;
 if(workspaceMode==="compact")identityDetail.append(el("summary","Dane roweru, geometria i źródła"));
 if(b.serial){
  const d=el("details");d.append(el("summary","Pokaż numer seryjny (prywatny)"),el("p",b.serial));identityDetail.append(d);
 }
 if(b.catalogSku)identityDetail.append(el("small","Kod katalogowy (wg źródła): "+b.catalogSku));
 if(b.customFields.length){
  const d=el("details");d.append(el("summary","Parametry własne / geometria"),el("p",attrText(geometryLabels(b.customFields)),"details"));identityDetail.append(d);
 }
 const doc=el("details");
 doc.append(el("summary","Dokumenty i źródła ("+b.documents.length+")"));
 for(const row of b.documents)doc.append(el("p",[row.title,row.kind,row.on,row.ref,row.note].filter(Boolean).join(" · "),"muted details"));
 doc.append(button("＋ Dodaj odniesienie do dokumentu",()=>form("Dokument źródłowy",[
  {id:"title",title:"Tytuł",required:true},
  {id:"kind",title:"Rodzaj (np. PDF, instrukcja, faktura)"},
  {id:"on",title:"Data dokumentu",type:"date"},
  {id:"ref",title:"Prywatne odniesienie / nazwa pliku"},
  {id:"note",title:"Uwagi",type:"textarea"}
 ],v=>apply(addDocument(data,b.id,v)))));
 identityDetail.append(doc,button("Identyfikacja i katalog producenta",()=>identifySearch(b)));
 if(workspaceMode==="compact")identity.append(identityDetail);
 const counts=el("div","","summary"),usage=usedQuantities(data);
 counts.append(
  el("span","Zamontowane: "+bikeSlots(b,true).filter(([sid])=>latest.get(sid)?.type==="install").length),
  el("span","Fabryczne zapisane: "+b.factory.length),
  el("span","Zakupy nieprzypisane: "+data.purchases.filter(p=>p.state==="received"&&(usage.get(p.id)||0)<p.qty).length)
 );
 identity.append(counts);
}
function appendPartFacts(row,part){
 if(part.spec)row.append(el("p",part.spec,"muted details"));
 if(part.parameters.length)row.append(el("p",attrText(part.parameters),"muted details"));
}
function appendPartSource(row,part){
 row.append(el("small",sourceLabel(part.source)));
 if(part.source.note)row.append(el("p","Uwagi o źródle: "+part.source.note,"muted details"));
}
function renderFactoryRow(b,sid,f,referenced,defaultView=false){
 const row=el("div");
 row.append(el("p",label(f.part)));
 if(!defaultView)row.append(el("span",f.state==="confirmed"?"Fabryczne potwierdzone":"Fabryczna – z katalogu",f.state==="confirmed"?"tag":"tag pending"));
 const details=workspaceMode==="compact"?el("div"):row;
 appendPartFacts(details,f.part);
 appendPartSource(details,f.part);
 if(workspaceMode==="compact")row.append(collapsed("Parametry i źródło",details));
 const actions=el("div","","actions");
 if(f.state==="candidate")actions.append(button(defaultView?"Potwierdź / popraw część":"Potwierdź wariant (opcjonalnie)",()=>factoryConfirm(sid,f)));
 else if(!defaultView)actions.append(button("Potwierdź, że nadal zamontowany",()=>installForm(sid,{factoryId:f.id})));
 if(!referenced.has(f.id)){const remove=button("Usuń pozycję fabryczną",()=>factoryDeleteForm(b,sid,f));if(workspaceMode==="compact")actions.append(collapsed("Więcej",remove));else actions.append(remove);}
 if(actions.children.length)row.append(actions);
 return row;
}
function renderComponentCards(b,latest){
 const grid=el("div","","grid"),bySlot=new Map(),referenced=new Set(b.history.map(h=>h.factoryId).filter(Boolean));
 for(const f of b.factory){
  const rows=bySlot.get(f.slot)||[];rows.push(f);bySlot.set(f.slot,rows);
 }
 for(const [sid,title] of bikeSlots(b,showAll||(workspaceMode==="compact"&&!!query))){
  const opts=bySlot.get(sid)||[],h=latest.get(sid);
  if(workspaceMode==="compact"&&!showAll&&!query&&!opts.length&&!h)continue;
  const hay=[title,h?.part&&label(h.part),...opts.map(x=>label(x.part))].join(" ").toLowerCase();
  if(query&&!hay.includes(query))continue;
  const card=el("article","","card");card.append(el("h3",title));
  if(tab==="factory"&&opts.length>1)card.append(el("p","Katalog zawiera "+opts.length+" możliwe warianty. Nie oznacza to, że wszystkie pasują do tego egzemplarza; sprawdź opis i źródło.","muted"));
  const explanation=PARAMETER_HELP[sid];
  if(explanation&&workspaceMode==="full"){
   const help=el("details");help.append(el("summary","Co oznaczają parametry?"),el("p",explanation,"muted"));card.append(help);
  }
  if(tab==="factory"){
   if(!opts.length)card.append(el("span","Nieustalone","tag unknown"));
   for(const f of opts)card.append(renderFactoryRow(b,sid,f,referenced));
   card.append(button("＋ Dodaj wariant",()=>factoryForm(sid)));
  }else if(h?.type==="install"){
   card.append(el("span","Zamontowany – potwierdzony","tag"),el("p",label(h.part)));
   const info=workspaceMode==="compact"?el("div"):card;
   appendPartFacts(info,h.part);
   info.append(el("small",h.on?"Data montażu: "+h.on:"Data montażu nieustalona"));
   appendPartSource(info,h.part);
   if(h.note)info.append(el("p",h.note,"muted details"));
   if(workspaceMode==="compact")card.append(collapsed("Parametry, data i źródło",info));
   const actions=el("div","","actions");
   actions.append(button("Wymień część",()=>installForm(sid)));
   const secondary=[button("Zdemontuj",()=>removeForm(sid)),button("Specyfikacja do skopiowania",()=>shareForm(b.id,h.id))];
   if(workspaceMode==="compact")actions.append(collapsed("Więcej",...secondary));else actions.append(...secondary);
   card.append(actions);
  }else{
   const defaults=factoryBaselineFrom(h,opts);
   if(defaults.length){
    card.append(el("span",defaults.length>1?"Fabryczne – dostępne warianty":"Fabryczna – przyjęta domyślnie","tag pending"));
    for(const f of defaults)card.append(renderFactoryRow(b,sid,f,referenced,true));
    if(workspaceMode==="full"||defaults.length>1)card.append(el("p",defaults.length>1?"Kilka wariantów katalogowych – nie wybrano jednego automatycznie.":"Zapisana na podstawie specyfikacji, bez potwierdzenia fizycznego montażu.","muted"));
    card.append(button("Wymień / wpisz rzeczywistą część",()=>installForm(sid),"primary"));
   }else card.append(el("span",h?.type==="remove"?"Zdemontowana":"Nieustalona","tag unknown"),button("Potwierdź montaż",()=>installForm(sid),"primary"));
  }
  if(tab!=="factory"&&opts.length&&h){const details=el("small","Fabryczne: "+opts.map(f=>label(f.part)).join(" / "));card.append(workspaceMode==="compact"?collapsed("Wariant fabryczny",details):details);}
  if(explanation&&workspaceMode==="compact")card.append(collapsed("Co oznaczają parametry?",el("p",explanation,"muted")));
  grid.append(card);
 }
 if(!grid.children.length)grid.append(el("p",workspaceMode==="compact"&&!showAll&&!query?"Nie zapisano jeszcze części. Wybierz Pokaż też puste pozycje, aby dodać część, lub Wczytaj specyfikację.":"Nie ma pasujących pozycji.","muted"));
 if(workspaceMode==="compact"&&tab==="current"&&b.factory.length)$("view").append(el("p","Fabryczna – źródło katalogowe, nie potwierdzenie montażu.","muted"));
 $("view").append(grid);
}
function sourceLabel(s){return (types.find(x=>x[0]===s.kind)?.[1]||"Nieustalone")+(s.ref?" · "+s.ref:"")}
function renderPurchases(workshop=false){const usage=usedQuantities(data);const top=el("div","","panel");top.append(el("h2",workshop?"Warsztat i eksploatacja":"Zakup ≠ montaż"),el("p",workshop?"Narzędzia, materiały serwisowe i akcesoria niemontowane. Zachowaj źródło zakupu, by odnaleźć identyczny produkt.":"Pozycje oczekują na potwierdzenie, czy zostały odebrane i gdzie zamontowane. Nie wpływają automatycznie na rower."),button("＋ Dodaj zakup",()=>purchaseForm(false,workshop),"primary"));$("view").append(top);const grid=el("div","","grid");for(const p of data.purchases.filter(p=>isWorkshop(p)===workshop)){if(query&&!([name(p.slot),label(p.part),p.merchant].join(" ").toLowerCase().includes(query)))continue;const c=el("article","","card");const used=usage.get(p.id)||0;c.append(el("h3",label(p.part)),el("span",pStates.find(x=>x[0]===p.state)[1],"tag pending"),el("p",name(p.slot)+" · ilość "+p.qty+" · przypisano "+used),el("small",[p.merchant,p.orderedOn,p.orderRef].filter(Boolean).join(" · ")));if(p.part.spec)c.append(el("p",p.part.spec,"muted"));if(p.reviewNote)c.append(el("p",p.reviewNote,"muted"));if(p.part.source.note)c.append(el("p","Uwagi o źródle: "+p.part.source.note,"muted details"));c.append(el("small","Decyzja: "+dispositions.find(x=>x[0]===p.disposition)?.[1]));const a=el("div","","actions");a.append(button("Zmień status / decyzję",()=>form("Status zakupu",[{id:"state",title:"Status",options:pStates,value:p.state},{id:"disposition",title:"Decyzja",options:dispositions,value:p.disposition},{id:"reviewNote",title:"Uwagi",type:"textarea",value:p.reviewNote}],v=>apply(reviewPurchase(data,p.id,v)))));if(p.state==="received"&&used<p.qty&&active()&&["unreviewed","spare"].includes(p.disposition))a.append(button("Potwierdź montaż na wybranym rowerze",()=>choosePlacement(p),"primary"));c.append(a);grid.append(c)}if(!grid.children.length)grid.append(el("p","Nie ma pasujących zakupów.","muted"));$("view").append(grid)}
function renderHistory(b){const latest=currentBySlot(b);const spareKeys=new Set(data.purchases.map(p=>p.sourceKey));const panel=el("div","","panel");panel.append(el("h2","Historia: "+b.name));for(const h of [...b.history].reverse()){if(query&&!([name(h.slot),h.part&&label(h.part)].join(" ").toLowerCase().includes(query)))continue;const r=el("div","","history");r.append(el("h3",name(h.slot)+" · "+(h.type==="install"?label(h.part):"Demontaż")),el("p",h.on?"Data czynności: "+h.on:"Data czynności nieustalona","muted"),el("small","Zapis: "+new Date(h.recordedAt).toLocaleString("pl-PL")));if(h.note)r.append(el("p",h.note,"details"));if(h.type==="install"&&latest.get(h.slot)?.id!==h.id&&!spareKeys.has("spare-from:"+h.id))r.append(button("Potwierdź, że część jest dostępna w zapasie",()=>form("Przenieś do zapasu – "+label(h.part),[{info:"Użyj tylko jeśli fizycznie masz sprawną część do ponownego użycia. Nie zmieniamy obecnej specyfikacji."}],()=>apply(addSpareFromHistory(data,b.id,h.id)),{submit:"Dodaj do zapasu"})));if(latest.get(h.slot)?.id===h.id)r.append(button("Cofnij ten ostatni zapis",()=>form("Cofnięcie ostatniego zapisu – "+name(h.slot),[{id:"confirm",title:"Aby potwierdzić, wpisz COFNIJ",required:true}],v=>{if(v.confirm!=="COFNIJ")throw new Error("Wpisz COFNIJ");apply(rewindLast(data,b.id,h.slot,h.id),"Cofnięto tylko wskazany ostatni zapis.")}),"danger"));panel.append(r)}if(!b.history.length)panel.append(el("p","Brak zapisów montażu. Potwierdź pierwszą część.","muted"));$("view").append(panel)}
function form(title,fields,save,{submit="Zapisz w sesji"}={}){if(privateUiLocked)return;const captured=bikeAccounts.currentScope();dialogEpoch++;const d=$("modal");$("submit").disabled=false;$("modalTitle").textContent=title;$("fields").replaceChildren();$("error").textContent="";$("submit").textContent=submit;for(const f of fields){const wrap=el("div");if(f.info){wrap.append(el("p",f.info,"muted"));$("fields").append(wrap);continue}const l=el("label",f.title);l.htmlFor="field-"+f.id;let input;if(f.options){input=el("select");for(const [val,txt] of f.options)input.append(new Option(txt,val))}else if(f.type==="textarea")input=el("textarea");else{input=el("input");input.type=f.type||"text";if(f.type==="number"){input.min="1";input.max="1000"}input.maxLength=f.max||600;if(f.suggestions){const dl=el("datalist");dl.id="suggest-"+f.id;for(const opt of f.suggestions)dl.append(new Option(opt,opt));input.setAttribute("list",dl.id);wrap.append(dl)}}input.id="field-"+f.id;input.name=f.id;input.required=!!f.required;input.value=f.value??"";if(f.readOnly)input.readOnly=true;wrap.append(l,input);$("fields").append(wrap)}$("form").onsubmit=e=>{e.preventDefault();if($("submit").disabled)return;try{if(privateUiLocked)throw Error("Kartoteka zablokowana.");bikeAccounts.ensureActive(captured);save(Object.fromEntries(new FormData(e.target)));d.close()}catch(err){$("error").textContent=err.message}};if(d.open)d.close();d.showModal()}
const pf=(p={},sid="")=>[{id:"maker",title:"Producent (wybierz podpowiedź lub wpisz własny)",value:p.maker,suggestions:makers(sid)},{id:"model",title:"Model",value:p.model},{id:"code",title:"Numer katalogowy",value:p.code},{id:"spec",title:"Krótka specyfikacja / wymiary z jednostkami",type:"textarea",value:p.spec},{id:"parameters",title:"Dodatkowe parametry, każdy w osobnym wierszu: nazwa | wartość | jednostka",type:"textarea",value:attrText(p.parameters)},{id:"kind",title:"Rodzaj źródła",options:types,value:p.source?.kind||"unknown"},{id:"ref",title:"Źródło (prywatny tytuł, nazwa dokumentu lub odniesienie)",value:p.source?.ref},{id:"sourceNote",title:"Uwagi do źródła – prywatne",type:"textarea",value:p.source?.note}];
const toPart=v=>({maker:v.maker,model:v.model,code:v.code,spec:v.spec,parameters:attrs(v.parameters),source:{kind:v.kind,ref:v.ref,note:v.sourceNote}});
function bikeForm(edit=false){const b=edit?active():{};form(edit?"Edytuj wybrany rower":"Nowy rower",[{id:"name",title:"Twoja nazwa roweru",required:true,value:b.name},{id:"drive",title:"Elektryczny czy tradycyjny?",options:DRIVES,value:b.drive??"unknown"},{id:"kind",title:"Typ roweru",options:BIKE_TYPES,value:b.kind??"unknown"},{id:"brand",title:"Marka (możesz wpisać własną)",suggestions:bikeBrands,value:b.brand},{id:"model",title:"Model / wariant",value:b.model},{id:"year",title:"Rocznik (jeżeli potwierdzony)",value:b.year},{id:"frameSize",title:"Rozmiar ramy",value:b.frameSize},{id:"color",title:"Kolor",value:b.color},{id:"catalogSku",title:"Kod katalogowy / SKU (tylko ze źródłem)",value:b.catalogSku},{id:"customFields",title:"Własne parametry / geometria: nazwa | wartość | jednostka",type:"textarea",value:attrText(geometryLabels(b.customFields))},{id:"serial",title:"Numer ramy (prywatny, opcjonalny)",value:b.serial},{id:"notes",title:"Uwagi prywatne",type:"textarea",value:b.notes}],v=>{const values={...v,customFields:attrs(v.customFields)};const r=edit?editBike(data,b.id,values):addBike(data,values);backupBlob(r.data);bid=r.id;apply(r)})}
function factoryForm(sid){const b=active();form("Wariant fabryczny · "+name(sid),[{info:"Katalog może podawać kilka wariantów. Dodanie nie oznacza potwierdzenia dla numeru ramy."},...pf({source:{kind:"catalogue"}},sid)],v=>apply(addFactory(data,b.id,{slot:sid,state:"candidate",part:toPart(v)})))}
function factoryDeleteForm(b,sid,f){
 form("Usuń jedną pozycję fabryczną",[{info:"Rower: "+b.name+" / "+name(sid)+" — "+label(f.part)+". Usunięta zostanie tylko ta pozycja katalogowa. Zakupy, inne części i historia pozostaną bez zmian."}],
 ()=>apply(deleteFactory(data,b.id,f.id),"Usunięto jedną pozycję fabryczną. Zapisz aktualną kopię JSON."),{submit:"Usuń tę pozycję"});
}
function factoryConfirm(sid,f){
 const b=active();
 form("Potwierdź wyposażenie fabryczne · "+name(sid),[
 {info:label(f.part)+" — dane z katalogu są już uzupełnione. Możesz je skorygować; potwierdzenie dotyczy egzemplarza, nie aktualnego montażu."},
 ...pf(f.part,sid).filter(x=>!["kind","ref","sourceNote"].includes(x.id)),
 {id:"kind",title:"Dowód dla egzemplarza",options:types.filter(x=>["manufacturer","invoice","label","owner","service"].includes(x[0])),value:"owner"},
 {id:"ref",title:"Dowód / odniesienie",required:true},
 {id:"sourceNote",title:"Uzasadnienie / uwagi (opcjonalnie)",type:"textarea",value:f.part.source.note}
 ],v=>apply(confirmFactory(data,b.id,f.id,{kind:v.kind,ref:v.ref,note:v.sourceNote},toPart(v))),{submit:"Potwierdź tę część"});
}

function purchaseForm(spare=false,workshop=false){form(workshop?"Zakup wyposażenia warsztatowego":"Zakup części",[{id:"slot",title:"Pozycja",options:active()?bikeSlots(active(),true):SLOTS,value:"other"},...pf({source:{kind:"order"}}),{id:"qty",title:"Liczba sztuk",type:"number",value:1,required:true},{id:"state",title:"Stan zakupu",options:pStates,value:spare?"received":"unknown"},{id:"disposition",title:"Decyzja (opcjonalna)",options:dispositions,value:spare?"spare":workshop?"tool":"unreviewed"},{id:"reviewNote",title:"Uwagi / reklamacja / przeznaczenie",type:"textarea"},{id:"merchant",title:"Sklep (prywatnie)"},{id:"orderedOn",title:"Data zamówienia",type:"date"},{id:"orderRef",title:"Numer zamówienia (prywatnie)"},{id:"sourceKey",title:"Identyfikator pozycji źródłowej (opcjonalny, do deduplikacji)"}],v=>apply(addPurchase(data,{...v,part:toPart(v),qty:Number(v.qty)})))}
function choosePlacement(p){const b=active();form("Wybierz pozycję roweru: "+b.name,[{info:"Zakup: "+label(p.part)+". Najpierw wskaż właściwe miejsce; nie zakładamy strony ani kompatybilności."},{id:"slot",title:"Pozycja",options:bikeSlots(b,true),value:p.slot}],v=>deferInScope(()=>installForm(v.slot,{purchaseId:p.id})),{submit:"Dalej"})}
function installForm(sid,pre={}){const b=active();if(!b)return;const p=data.purchases.find(x=>x.id===pre.purchaseId),f=b.factory.find(x=>x.id===pre.factoryId);if(!p&&!f){const options=[["manual","Wpiszę oznaczenie części"],...b.factory.filter(x=>x.slot===sid).map(x=>["f:"+x.id,"Fabryczna: "+label(x.part)+(x.state==="candidate"?" (z katalogu)":"")]),...data.purchases.filter(x=>x.state==="received"&&x.slot===sid&&usedQty(data,x.id)<x.qty&&["unreviewed","spare"].includes(x.disposition)).map(x=>["p:"+x.id,"Zakup: "+label(x.part)])];return form("Źródło montażu · "+b.name+" / "+name(sid),[{id:"choice",title:"Wybierz część",options,value:"manual"}],v=>{deferInScope(()=>v.choice==="manual"?manualInstall(sid):installForm(sid,v.choice.startsWith("p:")?{purchaseId:v.choice.slice(2)}:{factoryId:v.choice.slice(2)}))},{submit:"Dalej"})}if(f?.state==="candidate")return manualInstall(sid,{...f.part,source:{kind:"owner",ref:"",note:"Podpowiedź z katalogu: "+label(f.part)}});const part=p?.part||f.part;form("Potwierdź montaż · "+b.name+" / "+name(sid),[{info:"Nowa część: "+label(part)+". Aktualna część pozostanie w historii. Dane pochodzą z wybranego źródła. Sprawdź dopasowanie do konkretnego roweru; ten zapis nie rozstrzyga kompatybilności."},...pf(part,sid).filter(x=>!["kind","ref","sourceNote"].includes(x.id)).map(x=>({...x,readOnly:true})),{id:"on",title:"Rzeczywista data montażu (opcjonalnie)",type:"date"},{id:"note",title:"Uwagi prywatne",type:"textarea"}],v=>apply(install(data,b.id,sid,{...pre,...v,part})),{submit:"Potwierdź montaż"})}
function manualInstall(sid,suggested={source:{kind:"owner"}}){const b=active();form("Zamontowana część · "+b.name+" / "+name(sid),[{info:"Poprzedni zapis zostanie zachowany. Sprawdź rzeczywiste oznaczenie na części; nie jest to rekomendacja kompatybilności."},...pf(suggested,sid),{id:"on",title:"Data montażu (jeżeli znana)",type:"date"},{id:"note",title:"Uwagi do wymiany – prywatne",type:"textarea"}],v=>apply(install(data,b.id,sid,{part:toPart(v),on:v.on,note:v.note})),{submit:"Potwierdź montaż"})}
function removeForm(sid){const b=active();form("Demontaż · "+b.name+" / "+name(sid),[{info:"Tylko ta pozycja zostanie oznaczona jako zdemontowana. Historia zostaje."},{id:"on",title:"Data demontażu (opcjonalna)",type:"date"},{id:"note",title:"Uwagi",type:"textarea"}],v=>apply(remove(data,b.id,sid,v)),{submit:"Potwierdź demontaż"})}
function technicalFieldChooser(r,after){
 const captured=bikeAccounts.currentScope();
 form('Wybierz pola techniczne',[{info:'Nic nie jest zaznaczone domyślnie. Numer ramy, dokumentacja, źródła, ceny, koszty serwisu i osobiste uwagi nie są dostępne do wyboru. Przejrzyj również treść pól wpisanych ręcznie.'}],()=>{
  const selected=Array.from($("fields").querySelectorAll('input[data-share-field]:checked')).map(x=>x.value);
  const payload=bikeAccounts.selectShare({kind:r.kind,id:r.id,fields:selected,visibility:'private'});
  deferInScope(()=>after(payload));
 },{submit:'Pokaż podgląd'});
 for(const field of r.fields){const check=el('input');check.type='checkbox';check.id='share-field-'+field;check.value=field;check.dataset.shareField='';check.style.cssText='width:24px;min-height:24px';const l=el('label',({brand:'Marka',model:'Model',maker:'Producent',year:'Rocznik',frameSize:'Rozmiar ramy',color:'Kolor',kind:'Typ',drive:'Napęd',catalogSku:'Kod katalogowy',code:'Numer katalogowy',spec:'Opis techniczny',parameters:'Parametry techniczne'})[field]||field);l.htmlFor=check.id;$("fields").append(check,l);}
}
function shareForm(bikeId,eventId){
 const captured=bikeAccounts.currentScope(),record=bikeAccounts.listRecords().find(r=>r.id===`installed:${bikeId}:${eventId}`);
 if(!record){status('Brak części do udostępnienia.');return;}
 technicalFieldChooser(record,payload=>{
  form("Specyfikacja do skopiowania",[{info:"Tylko wybrane przez Ciebie pola techniczne. Sprawdź treść przed ręcznym przekazaniem; niczego jeszcze nie wysłano."},{id:"copy",title:"Tekst do ręcznego skopiowania",type:"textarea",value:Object.values(payload.data).filter(Boolean).join("\n"),readOnly:true}],()=>status("Zamknięto podgląd; niczego nie wysłano."),{submit:"Zamknij"});
  const share=button("Udostępnij (np. WhatsApp)",()=>{bikeAccounts.ensureActive(captured);shareText($("field-copy").value)});share.type='button';$("fields").append(share);
 });
}
function demo(){if(data.bikes.length||data.purchases.length||data.groups.length){status("Przykład dostępny w pustej sesji; nie zastępuję obecnych danych.");return}let r=addBike(data,{name:"TEST – rower przykładowy",brand:"Fikcyjna marka",model:"Prototyp",year:""});const b=r.id;data=r.data;r=addFactory(data,b,{slot:"bottom-bracket",state:"candidate",part:{maker:"Przykład",model:"Wariant A",code:"TEST-A",spec:"Przykładowy suport; wymiar nieustalony",source:{kind:"catalogue",ref:"Fikcyjny katalog"}}});data=r.data;r=addPurchase(data,{slot:"bottom-bracket",qty:1,state:"received",part:{maker:"Przykład",model:"Wariant B",code:"TEST-B",spec:"Przykładowy zakup",source:{kind:"order",ref:"Fikcyjne zamówienie"}},sourceKey:"demo-one"});bid=b;apply(r,"Załadowano wyłącznie fikcyjne dane. Spróbuj potwierdzić montaż z zakupu.")}
function download(o){
 const blob=backupBlob(o);
 const url=URL.createObjectURL(blob),a=el("a");a.href=url;a.download="moje-rowery-kopia.json";
 document.body.append(a);
 try{a.click();setDirty(false,"Kopię JSON wygenerowano. Sprawdź, czy plik jest zapisany w Plikach.");}
 finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
}
$("bike").onchange=e=>{bid=e.target.value;render()};$("show-all").onclick=()=>{showAll=!showAll;render()};$("custom-slot").onclick=()=>{const b=active();if(!b)return;form("Własna pozycja – "+b.name,[{id:"title",title:"Nazwa elementu",required:true}],v=>apply(addCustomSlot(data,b.id,v.title)))};$("add-bike").onclick=()=>bikeForm();$("identify-bike").onclick=identifyBikeForm;$("edit-bike").onclick=()=>bikeForm(true);$("demo").onclick=demo;$("cancel").onclick=()=>$("modal").close();$("filter").oninput=e=>{query=e.target.value.toLowerCase().trim();render()};for(const t of document.querySelectorAll("[data-tab]"))t.onclick=()=>selectModule(t.dataset.tab);
for(const [id,title] of WORKSPACE_SECTIONS)$("module-select").append(new Option(title,id));
$("module-select").onchange=e=>selectModule(e.target.value);$("mode-compact").onclick=()=>setMode("compact");$("mode-full").onclick=()=>setMode("full");
function showLocalImportPreview(snapshot,mode){
 try{
  const plan=bikeAccounts.previewImport(snapshot,{mode});let backupId=null;
  const formatCounts=c=>c.bikes+" rower(y), "+c.purchases+" zakup(y), "+c.groups+" grup(y)";
  let confirmedBackup=null;
  form(mode==='merge'?"Sprawdź połączenie kopii":"Sprawdź zastąpienie kartoteki",[{info:"Przed: "+formatCounts(plan.before)+". Kopia: "+formatCounts(plan.incoming)+". Po operacji: "+formatCounts(plan.after)+"."},{info:mode==='merge'?"Dodamy wyłącznie rekordy o nowych identyfikatorach. Identyczne rekordy nie będą powielone; różne dane pod tym samym identyfikatorem nie są automatycznie nadpisywane.":"Zastąpienie dotyczy WYŁĄCZNIE całej kartoteki w tej sesji. Zapisany wcześniej plik nie zostanie zmieniony. Najpierw zabezpiecz dane."}],()=>{
   bikeAccounts.applyImportedSnapshot(snapshot,{mode,confirmed:true,backupConfirmed:!plan.needsBackup||!!confirmedBackup?.checked,planId:plan.planId,backupId,expectedScope:plan.scope});
  },{submit:mode==='merge'?"Połącz sprawdzone kopie":"Zastąp tylko bieżącą sesję"});
  if(plan.needsBackup){
    const save=button("Zabezpiecz obecną kartotekę (JSON)",()=>{try{const backup=bikeAccounts.backupForImport(plan);download(backup.data);backupId=backup.backupId;confirmedBackup.disabled=false;confirmedBackup.checked=false;}catch(e){$("error").textContent=e.message}});save.type='button';
    confirmedBackup=el('input');confirmedBackup.type='checkbox';confirmedBackup.id='import-backup-confirmed';confirmedBackup.style.cssText='width:24px;min-height:24px';confirmedBackup.disabled=true;
    const label=el('label','Potwierdzam, że zapisałem odrębną kopię obecnej kartoteki w bezpiecznym miejscu.');label.htmlFor=confirmedBackup.id;$("fields").append(save,confirmedBackup,label);
  }
 }catch(err){status("Nie wczytano: "+err.message);}
}

$("export").onclick=()=>form("Zapis prywatnej kopii",[{info:"Plik zawiera wszystkie rowery, numery ram, historię, źródła i zakupy w tej sesji. Nie publikuj go."}],()=>download(bikeAccounts.getPrivateBackup()),{submit:"Pobierz JSON"});
$("import").onclick=()=>{backupRead++;$("file").click()};
$("file").onchange=async e=>{
 const file=e.target.files[0];e.target.value="";const request=++backupRead;if(!file)return;
 const revision=dialogEpoch;
 try{
  if(file.size>BACKUP_LIMIT)throw new Error("Maksymalny rozmiar kopii: 16 MiB");
  const next=validate(JSON.parse(await file.text()));backupBlob(next);
  if(request!==backupRead||revision!==dialogEpoch)return;
  form("Wczytać prywatną kopię?",[{info:"Kopia: "+next.bikes.length+" rower(y), "+next.purchases.length+" zakup(y), "+next.groups.length+" grup(y). Nie wymazujemy istniejących danych bez osobnego potwierdzenia."},{id:"mode",title:"Sposób wczytania",options:[["merge","Połącz bez nadpisywania"],["replace","Zastąp tylko bieżącą sesję"]],value:"merge"}],v=>deferInScope(()=>showLocalImportPreview(next,v.mode)),{submit:"Sprawdź zakres"});
 }catch(err){if(request===backupRead&&revision===dialogEpoch)status("Nie wczytano: "+err.message);}
};

$("help").onclick=()=>{form("Jak działa kartoteka?",[{info:"1. Domyślny widok Kompaktowy pozwala wybrać jedno zadanie. Pokaż też puste pozycje, aby dopisać element. Pełny zachowuje wszystkie zakładki. Dodaj rower i jego identyfikację. 2. Fabryczne pozycje są zapisane domyślnie i widoczne w Częściach roweru. Możesz usunąć pojedynczą pozycję; potwierdzanie rzeczywistego wyposażenia jest opcjonalne. 3. W Zakupy zapisz znalezione zamówienia, a odbiór i montaż potwierdź osobno. 4. Części roweru pokazują ostatnią rzeczywistą wymianę, a wcześniej specyfikację fabryczną z oznaczeniem źródła. 5. Historia zachowuje wcześniejsze podzespoły. 6. Prywatną kopię zapiszesz w JSON (do 16 MiB). Wczytanie kopii domyślnie łączy różne rekordy bez nadpisywania; zastąpienie wymaga potwierdzenia i kopii. Sprawdź zapis w Plikach; samo wygenerowanie pliku nie potwierdza jego zapisania. Dane gościa są tylko w pamięci. Zalogowane konto ma oddzielną kartotekę; zapis i pobranie z chmury wymagają świadomego podglądu i potwierdzenia. Bez kopii lub potwierdzonego zapisu dane mogą zniknąć."}],()=>{}, {submit:"Rozumiem"});const manual=el("a","Pełna instrukcja PDF ↗");manual.href="./instrukcja.pdf";manual.target="_blank";manual.rel="noopener noreferrer";$("fields").append(button("▶ Obejrzyj samouczek",()=>{$("modal").close();openTutorial()}),manual);};
$("account-preview").onclick=()=>{
 const captured=bikeAccounts.currentScope(),records=bikeAccounts.listRecords();if(!records.length){status('Najpierw dodaj rower lub część w bieżącej sesji.');return;}
 form('Podgląd widoczności kartoteki',[{info:'Domyślnie: tylko ja. To lokalny prywatny podgląd, niczego nie wysyła. Właściwe udostępnianie przez wspólne konto jest osobną czynnością, po podglądzie pól i odbiorców.'},{id:'record',title:'Wybierz pozycję',options:records.map((r,i)=>[String(i),r.title+' · '+(r.kind==='bike'?'Rower':'Część')])}],v=>deferInScope(()=>{
  bikeAccounts.ensureActive(captured);const r=records[Number(v.record)];if(!r)return;
  technicalFieldChooser(r,payload=>form('Prywatny podgląd danych',[{id:'safe',title:'Wyłącznie wybrane pola',type:'textarea',readOnly:true,value:JSON.stringify(payload.data,null,2)},{info:'Nic nie zostało opublikowane. Po skonfigurowaniu logowania odbiorców można wybrać osobno w panelu Moje konto.'}],()=>{},{submit:'Zamknij'}));
 }),{submit:'Dalej'});
};
async function initializeAccounts(){
 const root=$("hobby-account-root");
 try{
  const [{mountAccountPanel},{accountsConfig}]=await Promise.all([import('./accounts-panel.mjs?v=be8d212696274f73'),import('./accounts-config.mjs?v=7f88b2aec68398e5')]);
  // SDK is local, pinned and loaded only if real configuration is enabled.
  if(accountsConfig.enabled&&!globalThis.supabase?.createClient){await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='./vendor/supabase-2.121.0.js';script.onload=resolve;script.onerror=()=>reject(Error('Nie udało się odczytać modułu logowania.'));document.head.append(script)});}
  mountAccountPanel({root,config:accountsConfig,app:'bikes',bridge:bikeAccountBridge,createClient:globalThis.supabase?.createClient});
 }catch(e){root.replaceChildren(el('p','Logowanie niedostępne. Tryb gościa i kopie JSON nadal działają.'));}
}

render();
initTutorial();
void initializeAccounts();

function renderSearch(b){
 const section=el("section","","panel");
 section.append(el("h2","Dobór części zamiennych"),el("p","Wybierz pozycję lub opisz, czego szukasz. Program przygotuje osobne zapytania o oryginał i zamienniki. Nie weryfikuje sam ofert w tej wersji, a wynik zgodności wymaga dokumentacji producenta.","muted"));
 const sel=el("select");sel.id="search-slot";for(const [id,title] of bikeSlots(b,true))sel.append(new Option(title,id));sel.value="front-wheel";
 const q=el("textarea");q.id="search-question";q.placeholder="Planuję wymienić przednie koło. Znajdź pasujące części…";
 const l1=el("label","Pozycja");l1.htmlFor=sel.id;const l2=el("label","Twoje pytanie");l2.htmlFor=q.id;
 const epoch=viewEpoch;const result=el("div");const voiceStatus=el("p","","muted");const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let rec=null;
 function infer(){const s=q.value.toLowerCase();const candidates=[["front-wheel",/przedni.*ko[łl]|ko[łl].*przedni/],["rear-wheel",/tyln.*ko[łl]|ko[łl].*tyln/],["rear-tire",/tyln.*opon|opon.*tyln/],["front-tire",/przedni.*opon|opon.*przedni/],["bottom-bracket",/suport/],["chain",/[łl]a[ńn]cuch/],["cassette",/kaset/],["shock",/damper|amortyzator tyln/],["fork",/widelec/],["seatpost",/sztyc/],["rear-derailleur",/przerzutk/],["pulleys",/k[óo][łl]k.*przerzut/],["pedals",/peda[łl]/],["saddle",/siode[łl]k|siod[łl]o/]];const found=candidates.find(x=>x[1].test(s));if(found&&[...sel.options].some(o=>o.value===found[0]))sel.value=found[0];}
 const mic=button("🎙 Podyktuj",()=>{if(!SR){voiceStatus.textContent="Ta przeglądarka nie obsługuje dyktowania na stronie. Użyj mikrofonu klawiatury systemowej.";q.focus();return}if(rec){rec.stop();return}try{rec=new SR();activeRecognition=rec;rec.lang="pl-PL";rec.continuous=false;rec.interimResults=false;rec.onresult=e=>{if(!validView(epoch))return;q.value=e.results[0][0].transcript;infer();voiceStatus.textContent="Odczytano pytanie. Sprawdź kategorię przed wyszukaniem."};rec.onerror=e=>{if(!validView(epoch))return;voiceStatus.textContent="Nie udało się rozpoznać mowy ("+e.error+"). Możesz wpisać pytanie.";};rec.onend=()=>{if(activeRecognition===rec)activeRecognition=null;rec=null;mic.textContent="🎙 Podyktuj"};rec.start();mic.textContent="■ Zatrzymaj";voiceStatus.textContent="Dyktowanie przez funkcję przeglądarki; może korzystać z jej usługi rozpoznawania."}catch(err){stopRecognition();rec=null;voiceStatus.textContent="Mikrofon niedostępny w tym trybie. Wpisz pytanie ręcznie."}});
 q.onchange=infer;
 const generate=button("Przygotuj wyszukiwanie",()=>{
 try{const p=searchPlan(data,b.id,sel.value,q.value);result.replaceChildren(el("h3",p.title),el("p","Do weryfikacji – nie jest to potwierdzenie zgodności.","tag pending"));
 if(p.fitted)result.append(el("p","Zamontowane (potwierdzone): "+label(p.fitted)));
 else result.append(el("p","Brak potwierdzonej części aktualnej.","muted"));
 for(const f of p.catalog)result.append(el("p",(f.state==="confirmed"?"Fabryczne potwierdzone: ":"Katalogowy wariant: ")+label(f.part),"muted"));
 const ul=el("ul");for(const check of p.checks)ul.append(el("li",check));result.append(el("h3","Co sprawdzić w dokumentacji"),ul);
 const prompt=el("textarea");prompt.value="Rower: "+p.bike+"\nPozycja: "+p.title+"\nPytanie: "+p.question+"\n"+(p.fitted?"Potwierdzona obecna część: "+JSON.stringify(p.fitted):"Brak potwierdzonej aktualnej części.")+"\nKatalog (warianty, nie przypisuj automatycznie): "+JSON.stringify(p.catalog)+"\nSprawdź oryginał/OEM i alternatywy oddzielnie. Zweryfikuj źródła producenta, numery katalogowe i kompatybilność, nie zgaduj. Parametry: "+p.checks.join("; ")+".";
 const lab=el("label","Zapytanie do Doka/ChatGPT — przejrzyj przed skopiowaniem");prompt.id="search-prompt";lab.htmlFor=prompt.id;result.append(lab,prompt,button("Kopiuj zapytanie",async()=>{try{await navigator.clipboard.writeText(prompt.value);status("Skopiowano zapytanie. Wklej je do rozmowy z Dokiem.")}catch{prompt.focus();prompt.select();status("Zaznaczono tekst. Użyj systemowego Kopiuj.")}}));
 for(const [caption,term] of [["Oryginalna część / OEM",p.oem],["Alternatywni producenci",p.alternative]]){const box=el("div","","card");box.append(el("h3",caption));const inp=el("input");inp.value=term;inp.setAttribute("aria-label",caption+" – treść wyszukiwania");const link=el("a","Otwórz wyszukiwanie ↗");link.target="_blank";link.rel="noopener noreferrer";const update=()=>{link.href="https://www.google.com/search?q="+encodeURIComponent(inp.value)};inp.oninput=update;update();box.append(inp,el("p","Link otworzy wyszukiwarkę z widoczną treścią. Nie dodawaj numeru ramy i innych prywatnych danych.","muted"),link);result.append(box)}
 }catch(e){status(e.message)}
 },"primary");
 section.append(l1,sel,l2,q,mic,voiceStatus,generate,result);$("view").append(section);
}

function renderSpares(){const usage=usedQuantities(data);const section=el("section","","panel");section.append(el("h2","Zapas dostępnych części"),el("p","Części do dyspozycji, także z roweru poza kartoteką. Przy montażu wybrana sztuka znika z dostępnego zapasu, ale historia zakupu pozostaje.","muted"),button("＋ Dodaj zapas",()=>purchaseForm(true),"primary"));const grid=el("div","","grid");for(const p of data.purchases.filter(x=>x.state==="received"&&x.disposition==="spare"&&(usage.get(x.id)||0)<x.qty)){if(query&&!([label(p.part),name(p.slot)].join(" ").toLowerCase().includes(query)))continue;const c=el("article","","card");c.append(el("h3",label(p.part)),el("span","Dostępne: "+(p.qty-(usage.get(p.id)||0)),"tag"),el("p",p.reviewNote||p.part.spec||"Bez dodatkowych uwag."));if(active())c.append(button("Zamontuj na "+active().name,()=>choosePlacement(p),"primary"));grid.append(c)}if(!grid.children.length)grid.append(el("p","Brak potwierdzonego zapasu. Możesz dodać część ręcznie lub ustawić decyzję Zapas w Zakupach.","muted"));section.append(grid);$("view").append(section)}
function renderDocuments(b){const section=el("section","","panel");section.append(el("h2","Dokumenty – "+b.name),el("p","Odnośniki do prywatnych oryginałów. Otworzenie wymaga Twojego dostępu do danego konta lub pliku. Żaden dokument nie jest automatycznie udostępniany.","muted"),button("＋ Dodaj dokument",()=>form("Dokument źródłowy",[{id:"title",title:"Tytuł",required:true},{id:"kind",title:"Rodzaj (np. faktura, instrukcja, reklamacja)"},{id:"on",title:"Data",type:"date"},{id:"ref",title:"Prywatny odnośnik (URL lub nazwa pliku)"},{id:"note",title:"Uwagi i powiązanie z zakupem",type:"textarea"}],v=>apply(addDocument(data,b.id,v))),"primary"));const grid=el("div","","grid");for(const doc of b.documents){if(query&&!([doc.title,doc.kind,doc.note].join(" ").toLowerCase().includes(query)))continue;const c=el("article","","card");c.append(el("h3",doc.title),el("span",doc.kind||"Dokument","tag"),el("p",doc.on||"Data nieustalona","muted"),el("p",doc.note,"details"));try{const u=new URL(doc.ref);if(u.protocol==="https:"&&["drive.google.com","docs.google.com","mail.google.com","www.trekbikes.com","trekbikes.com","electra.trekbikes.com","media.trekbikes.com"].includes(u.hostname)){const link=el("a","Otwórz oryginał ↗");link.href=u.href;link.target="_blank";link.rel="noopener noreferrer";c.append(link)}else if(doc.ref)c.append(el("small",doc.ref))}catch{if(doc.ref)c.append(el("small",doc.ref))}grid.append(c)}section.append(grid);$("view").append(section)}

async function shareText(t){try{if(navigator.share){await navigator.share({text:t});status("Przekazano do systemowego panelu udostępnienia.")}else{await navigator.clipboard.writeText(t);status("Skopiowano tekst. Wybierz odbiorcę w swojej aplikacji.")}}catch(e){if(e.name!=="AbortError")status("Skopiuj widoczny tekst ręcznie i wybierz odbiorcę.")}}
async function extractLocalDocument(file){
 if(file.size>15e6)throw new Error("Limit pliku: 15 MB");
 if(!file.name.toLowerCase().endsWith(".pdf")){
  const content=await file.text();if(content.length>150000)throw new Error("Tekst maksymalnie 150 000 znaków.");
  return {content,blank:0};
 }
 const pdfjs=await import("./pdf.min.mjs");
 pdfjs.GlobalWorkerOptions.workerSrc=new URL("./pdf.worker.min.mjs",location.href).href;
 const loading=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useSystemFonts:false,disableFontFace:true,verbosity:0});
 let content="",blank=0;
 try{
  const doc=await loading.promise;
  if(doc.numPages>50)throw new Error("Maksymalnie 50 stron na jeden import. Podziel dokument.");
  for(let page=1;page<=doc.numPages;page++){
   const pg=await doc.getPage(page),result=await pg.getTextContent();
   let line="",lastY=null;
   for(const item of result.items){
    if(typeof item.str!=="string")continue;
    const y=item.transform?.[5]??null;
    if(lastY!==null&&y!==null&&Math.abs(y-lastY)>2){content+=line.trim()+"\n";line="";}
    line+=(line?" ":"")+item.str;lastY=y;
    if(item.hasEOL){content+=line.trim()+"\n";line="";lastY=null;}
   }
   if(line)content+=line.trim()+"\n";
   if(!result.items.some(x=>x.str?.trim()))blank++;
   if(content.length>150000)throw new Error("Przekroczono limit tekstu; podziel plik.");
   pg.cleanup?.();
  }
 }finally{await loading.destroy();}
 return {content,blank};
}
function renderImport(b){
 const epoch=viewEpoch;let read=0,fileName="";
 const section=el("section","","panel");
 section.append(el("h2","Import specyfikacji bez AI"),el("p","Możesz wkleić tekst albo odczytać lokalny PDF lub TXT. Program nie wysyła treści dokumentu. Rozpoznane nazwy pól to propozycje; nie są dowodem montażu.","muted"));
 const file=el("input");file.type="file";file.accept=".pdf,.txt,application/pdf,text/plain";file.setAttribute("aria-label","Plik specyfikacji PDF lub TXT");
 const input=el("textarea");input.placeholder="np. Koło przednie: Bontrager Line Comp 30, 29″, Boost 110";input.id="importText";
 const labelText=el("label","Tekst specyfikacji");labelText.htmlFor=input.id;
 const msg=el("p","","muted"),target=el("div");
 const analyze=button("Rozpoznaj pozycje",()=>{
  target.replaceChildren();
  try{drawProposals(b,target,parseDocument(input.value),fileName||"Wklejony tekst");}
  catch(e){msg.textContent=e.message;}
 },"primary");
 input.oninput=()=>{target.replaceChildren();if(analyze.disabled){read++;fileName="";analyze.disabled=false;msg.textContent="Wprowadzono własny tekst; przerwano wczytywanie.";}};
 file.onchange=async()=>{
  const f=file.files[0];file.value="";if(!f)return;
  const version=++read;fileName="";input.value="";target.replaceChildren();analyze.disabled=true;
  msg.textContent="Odczytuję lokalny plik…";
  try{
   const {content,blank}=await extractLocalDocument(f);
   if(!validView(epoch)||version!==read)return;
   fileName=f.name;input.value=content;
   msg.textContent=blank?"Strony bez rozpoznanego tekstu: "+blank+". Mogą być skanami; wymagają OCR lub ręcznego odczytu. Nie zgadujemy ich treści.":content.trim()?"Tekst odczytany. Najpierw go przejrzyj, a następnie rozpoznaj pozycje.":"Brak czytelnej warstwy tekstowej. Użyj OCR, wpisz pola ręcznie albo wklej wynik z własnego AI.";
  }catch(e){if(validView(epoch)&&version===read)msg.textContent="Nie odczytano: "+e.message;}
  finally{if(validView(epoch)&&version===read)analyze.disabled=false;}
 };
 section.append(file,labelText,input,msg,analyze,target);$("view").append(section);
}
function drawProposals(b,target,items,source){target.replaceChildren();const summary=el("p",items.length+" pozycji; rozpoznane: "+items.filter(x=>x.slot).length+", do przypisania: "+items.filter(x=>!x.slot).length+". Rozpoznane pozycje są zaznaczone domyślnie. Odznacz niepotrzebne; nierozpoznane wymagają przypisania.","muted");target.append(summary);const controls=[];const grid=el("div","","grid");for(const [i,row] of items.entries()){const c=el("article","","card");c.append(el("h3",row.slot?"Propozycja: "+name(row.slot):"Nierozpoznane / wieloznaczne"),el("small",row.reason+" · "+row.line),el("p",row.raw,"details"));let check=el("input");check.type="checkbox";check.checked=!!row.slot;check.style.width="24px";check.style.minHeight="24px";check.id="import-check-"+i;const cl=el("label","Dodaj tę pozycję");cl.htmlFor=check.id;const pair=el("div","","actions");pair.append(check,cl);const sel=el("select");sel.append(new Option("Wybierz pozycję…",""));for(const [id,title] of bikeSlots(b,true))sel.append(new Option(title,id));sel.value=row.slot;sel.setAttribute("aria-label","Pozycja "+(i+1));const spec=el("textarea");spec.value=row.spec;spec.setAttribute("aria-label","Parametry "+(i+1));c.append(pair,sel,el("p",[row.maker,row.model,row.code].filter(Boolean).join(" · "),"muted"),spec);grid.append(c);controls.push({check,sel,spec,row})}target.append(grid,button("Dodaj zaznaczone jako propozycje fabryczne",()=>{try{const selected=controls.filter(x=>x.check.checked);if(!selected.length)throw new Error("Zaznacz pozycje, które chcesz dodać.");if(selected.some(x=>!x.sel.value))throw new Error("Każdej zaznaczonej pozycji przypisz kategorię.");const r=importFactory(data,b.id,selected.map(({sel,spec,row})=>({slot:sel.value,part:{maker:row.maker,model:row.model,code:row.code,spec:spec.value},note:"Import: wiersz "+row.line+"; "+row.reason})),source);tab="factory";if(r.added)apply(r,"Dodano "+r.added+" pozycji fabrycznych. Historia montażu nie została zmieniona.");else{status("Wszystkie wybrane pozycje istnieją. Nie zmieniono kartoteki.");render();}}catch(e){status(e.message)}},"primary"))}
function renderAI(b){const section=el("section","","panel");section.append(el("h2","Współpraca z własnym AI"),el("p","Zewnętrzny asystent może mieć dostęp do Twoich dokumentów i zakupów. Wklej mu instrukcję, a potem wczytaj jego odpowiedź JSON. Nie podawaj hasła ani klucza API. Dane są propozycjami, nie automatycznym dowodem zamontowania.","muted"));const prompt=el("textarea");prompt.value="Przeanalizuj dokumentację mojego roweru. Rozdziel katalogowe warianty od rzeczywiście potwierdzonych elementów. Zwróć dokładnie JSON {\"schema\":\"bike-proposals-1\",\"items\":[{\"slot\":\"front-wheel\",\"maker\":\"\",\"model\":\"\",\"code\":\"\",\"spec\":\"\",\"raw\":\"\"}]}. Dozwolone identyfikatory: "+bikeSlots(b,true).map(x=>x.join(" = ")).join(", ")+". Dla nierozpoznanego ustaw slot pusty. Nie wpisuj adresu, danych kontaktowych, numeru seryjnego ramy, prywatnych linków ani całej faktury. Nie twierdź, że to aktualnie zamontowane części bez potwierdzenia.";
 const response=el("textarea");response.placeholder="Wklej odpowiedź w formacie JSON…";response.setAttribute("aria-label","Propozycje JSON");const target=el("div");response.oninput=()=>target.replaceChildren();section.append(el("h3","Instrukcja do skopiowania"),prompt,button("Skopiuj instrukcję",async()=>{try{await navigator.clipboard.writeText(prompt.value);status("Skopiowano instrukcję.")}catch{prompt.focus();prompt.select()}}),el("h3","Wczytaj propozycje JSON"),response,button("Sprawdź i pokaż propozycje",()=>{target.replaceChildren();try{drawProposals(b,target,readProposals(response.value,bikeSlots(b,true)),"Propozycje z własnego AI")}catch(e){status(e.message)}},"primary"),target);$("view").append(section)}
function renderGroups(){const section=el("section","","panel");section.append(el("h2","Grupy rowerowe"),el("p","Karta grupy w tej sesji to podgląd. Rzeczywiste członkostwo i prywatne udostępnianie wymagają wspólnych kont. Żadna osoba nie jest automatycznie zapraszana.","muted"),button("＋ Utwórz kartę grupy",()=>groupForm(),"primary"));for(const g of data.groups){const c=el("article","","card");if(g.logo){const img=el("img");img.src=g.logo;img.alt="Logo grupy "+g.name;img.style.cssText="max-width:90px;max-height:90px;border-radius:12px;object-fit:contain;float:right";c.append(img)}c.append(el("h3",g.name),el("span","Podgląd prywatny","tag"),el("p",g.description),button("Edytuj kartę",()=>groupForm(g)),button("Udostępnij nazwę i opis",()=>{form("Udostępnianie – podgląd",[{id:"groupShare",title:"Tekst do udostępnienia",type:"textarea",value:g.name+"\n"+g.description,readOnly:true}],()=>{}, {submit:"Zamknij"});$("fields").append(button("Udostępnij przez panel systemowy",()=>shareText($("field-groupShare").value)))}));section.append(c)}$("view").append(section)}
function groupForm(g){form(g?"Edytuj kartę grupy":"Nowa karta grupy",[{id:"name",title:"Nazwa grupy",value:g?.name,required:true},{id:"description",title:"Opis do podglądu",type:"textarea",value:g?.description}],v=>apply(saveGroup(data,{...v,logo},g?.id??"")));let logo=g?.logo??"",version=0;const epoch=dialogEpoch;const chooser=el("input");chooser.type="file";chooser.accept="image/png,image/jpeg,image/webp";chooser.setAttribute("aria-label","Logo grupy");const msg=el("p","Logo opcjonalne: PNG, JPEG lub WebP do 250 KB.","muted");chooser.onchange=()=>{const f=chooser.files[0];const current=++version;if(!f)return;if(f.size>250000||!["image/png","image/jpeg","image/webp"].includes(f.type)){msg.textContent="Niedozwolony format lub duży plik.";return}const reader=new FileReader();reader.onload=()=>{if(!validDialog(epoch)||current!==version)return;logo=reader.result;msg.textContent="Logo wczytano lokalnie. Będzie widoczne po zapisie karty."};reader.onerror=()=>{if(validDialog(epoch)&&current===version)msg.textContent="Nie odczytano logo."};reader.readAsDataURL(f)};$("fields").append(msg,chooser)}

function identifyBikeForm(){let fileName="",readingVersion=0;form("Rozpoznaj rower z faktury lub opisu",[{info:"Program rozpozna typowe oznaczenia, np. model, rozmiar czy numer ramy. Wpisy zawsze wymagają Twojego zatwierdzenia. Rozpoznanie nazwy nie potwierdza jeszcze fabrycznych części."},{id:"sourceText",title:"Wklej tekst lub odczytaj plik lokalnie",type:"textarea",required:true}],v=>{const p=parseBikeIdentity(v.sourceText,bikeBrands);queueMicrotask(()=>form("Sprawdź rozpoznane dane",[{info:"Niepewne lub nierozpoznane pola są puste. Data faktury nie jest rokiem modelowym."},{id:"name",title:"Nazwa roweru",required:true,value:[p.brand,p.model].filter(Boolean).join(" ")},{id:"drive",title:"Elektryczny czy tradycyjny?",options:DRIVES,value:p.drive},{id:"kind",title:"Typ",options:BIKE_TYPES,value:"unknown"},{id:"brand",title:"Marka",suggestions:bikeBrands,value:p.brand},{id:"model",title:"Model",value:p.model},{id:"frameSize",title:"Rozmiar",value:p.frameSize},{id:"year",title:"Rocznik (modelowy)",value:p.year},{id:"serial",title:"Numer ramy — prywatnie",value:p.serial},{id:"capacity",title:"Pojemność, jeżeli podana",value:p.capacity}],v=>{const {capacity,...rest}=v;const r=addBikeWithDocument(data,{...rest,customFields:capacity?[{title:"Pojemność z dokumentu",value:capacity,unit:""}]:[]},{title:fileName||"Identyfikacja z wklejonego tekstu",kind:"Dokument identyfikacyjny",ref:"",note:"Użytkownik zweryfikował rozpoznane pola; dokument nie potwierdza samodzielnie wyposażenia fabrycznego."});backupBlob(r.data);bid=r.id;apply(r,"Utworzono rower z potwierdzonych pól. Dodaj specyfikację lub sprawdź katalog.")},{submit:"Zatwierdź i dodaj rower"}))},{submit:"Rozpoznaj i sprawdź"});
 const epoch=dialogEpoch;
 const sourceText=$("field-sourceText"),f=el("input");f.type="file";f.accept=".pdf,.txt,application/pdf,text/plain";f.setAttribute("aria-label","Plik faktury");
 const m=el("p","","muted");
 sourceText.oninput=()=>{if($("submit").disabled){readingVersion++;fileName="";$("submit").disabled=false;m.textContent="Wprowadzono własny tekst; przerwano wczytywanie.";}};
 f.onchange=async()=>{
  const doc=f.files[0];f.value="";if(!doc)return;
  const version=++readingVersion;fileName="";sourceText.value="";$("submit").disabled=true;
  try{
   m.textContent="Odczytuję lokalnie…";const {content:t}=await extractLocalDocument(doc);
   if(!validDialog(epoch)||version!==readingVersion)return;
   if(!t.trim())throw new Error("Brak czytelnej warstwy tekstowej — potrzebny OCR albo ręczny wpis.");
   fileName=doc.name;sourceText.value=t;m.textContent="Odczytano tekst. Przed rozpoznaniem możesz go ograniczyć do pozycji roweru.";
  }catch(e){if(validDialog(epoch)&&version===readingVersion)m.textContent=e.message;}
  finally{if(validDialog(epoch)&&version===readingVersion)$("submit").disabled=false;}
 };
 $("fields").append(f,m);
}
function identifySearch(b){const lookup=catalogLookup(b);form("Identyfikacja – "+b.name,[{info:"Numer ramy nie jest kluczem uniwersalnej publicznej bazy. Dane katalogowe to wariant modelu; dokładny egzemplarz może potwierdzić producent albo autoryzowany serwis. Nie rejestruj ponownie używanego roweru bez sprawdzenia właściciela."},{id:"serialLocal",title:"Numer ramy (tylko lokalnie; nie jest częścią zapytania)",value:b.serial,readOnly:true},{id:"publicQ",title:"Wyszukiwanie modelu – bez numeru ramy",value:lookup.query}],()=>{},{submit:"Zamknij"});const fields=$("fields");const ext=(label,url)=>{const a=el("a",label+" ↗");a.href=url;a.rel="noopener noreferrer";a.target="_blank";return a};if(lookup.exact){fields.append(el("h3","Katalog modelu"),ext(lookup.exact.label,lookup.exact.url),el("p","Oficjalna specyfikacja modelowa, nie potwierdzenie wyposażenia po numerze ramy.","muted"))}const a=ext("Szukaj katalogu producenta","https://www.google.com");const inp=$("field-publicQ");const update=()=>{a.href="https://www.google.com/search?q="+encodeURIComponent(inp.value)};inp.oninput=update;update();fields.append(a);if(lookup.contact){fields.append(el("h3","Weryfikacja egzemplarza po numerze ramy"),el("p","Kontakt z obsługą Treka to nie wyszukiwarka specyfikacji. Autoryzowany dealer może zweryfikować numer w systemie Trek Tech/B2B. Nie wysyłamy numeru automatycznie.","muted"),ext("Kontakt i wsparcie Trek – nie katalog modelu",lookup.contact))}else fields.append(el("p","Inne marki: sprawdź oficjalny portal wsparcia lub autoryzowanego sprzedawcę; nie przesyłaj numeru do przypadkowych witryn.","muted"))}

function renderService(b){
 const section=el("section","","panel");section.append(el("h2","Przeglądy i serwis – "+b.name),el("p","Zapisuj oddanie, odbiór i planowany następny przegląd. Termin jest informacją, nie automatycznym przypomnieniem.","muted"),button("＋ Dodaj przegląd",()=>serviceForm(b),"primary"));
 const grid=el("div","","grid");for(const r of [...b.services].sort((a,z)=>(z.sent||"").localeCompare(a.sent||""))){const card=el("article","","card");card.append(el("h3",r.title),el("span",r.returned?"Odebrano":r.sent?"Oddano / w serwisie":"Planowany","tag"),el("p",name(r.slot)+(r.provider?" · "+r.provider:"")),el("p",["Oddano: "+(r.sent||"—"),"Odebrano: "+(r.returned||"—"),"Następny przegląd: "+(r.next||"—"),r.cost&&"Koszt: "+r.cost].filter(Boolean).join(" · "),"details"),el("p",r.note,"muted"),el("small",r.ref),button("Popraw zapis / odbiór",()=>serviceForm(b,r)));grid.append(card)}
 if(!grid.children.length)grid.append(el("p","Brak zapisów serwisu. Dodaj pierwszy przegląd.","muted"));section.append(grid);$("view").append(section)
}
function serviceForm(b,r={}){form("Przegląd / serwis",[{id:"slot",title:"Podzespół",options:bikeSlots(b,true),value:r.slot||"shock"},{id:"title",title:"Zakres prac",required:true,value:r.title||""},{id:"provider",title:"Nazwa serwisu / miejsce",value:r.provider||""},{id:"sent",title:"Data oddania",type:"date",value:r.sent||""},{id:"returned",title:"Data odbioru",type:"date",value:r.returned||""},{id:"next",title:"Planowana data następnego przeglądu",type:"date",value:r.next||""},{id:"cost",title:"Koszt (z walutą)",value:r.cost||""},{id:"ref",title:"Numer zlecenia lub odniesienie do dokumentu",value:r.ref||""},{id:"note",title:"Uwagi i wykonane czynności",type:"textarea",value:r.note||""}],v=>apply(saveService(data,b.id,v,r.id||"")))}

const rideSources=["Ręcznie","Bosch eBike Flow","Strava","Komoot","Apple Watch / Trening","iPhone","Garmin","Wahoo","Suunto","Polar","GPX","TCX","Inne"];
function fmtRide(n){return n.toLocaleString("pl-PL",{minimumFractionDigits:1,maximumFractionDigits:1})}
function renderRides(b){
 const epoch=viewEpoch;let read=0;const section=el("section","","panel");const totals=rideTotals(b);
 section.append(el("h2","Aktywności · "+b.name),el("p","Zapisuj ukończone jazdy przypisane do tego roweru. Dystans i czas to suma zapisanych aktywności, nie oficjalny licznik roweru ani czas pracy silnika. Nie importujemy trasy GPS ani danych zdrowotnych do kartoteki.","muted"),el("p",totals.count+" "+(totals.count===1?"jazda":totals.count%10>=2&&totals.count%10<=4&&!(totals.count%100>=12&&totals.count%100<=14)?"jazdy":"jazd")+" · "+fmtRide(totals.km)+" km · "+fmtRide(totals.minutes/60)+" h"+(totals.missingTime?" · jazdy bez czasu: "+totals.missingTime:""),"em"),button("＋ Dodaj aktywność",()=>rideForm(b),"primary"));
 const input=el("input");input.type="file";input.accept=".gpx,.tcx,application/xml,text/xml";input.className="hidden";
 const proposals=el("div"),bImport=button("Wczytaj GPX lub TCX",()=>input.click());section.append(bImport,input,el("p","Bosch eBike Flow i inne aplikacje mogą eksportować GPX. Nie wszystkie eksporty zawierają czas. Na razie nie ma bezpośredniego połączenia z kontem, FIT ani Apple Health; z urządzenia możesz przepisać podsumowanie.","muted"));
 input.onchange=async()=>{let file=input.files[0];input.value="";if(!file)return;const version=++read;proposals.replaceChildren();try{if(file.size>8e6)throw Error("Maksymalny rozmiar: 8 MB");const rows=parseRideXML(await file.text(),file.name);if(validView(epoch)&&version===read)showRideProposals(b,rows,proposals)}catch(e){if(validView(epoch)&&version===read)status(e.message)}};
 const grid=el("div","","grid");for(const r of [...b.rides].sort((a,z)=>z.started.localeCompare(a.started))){const c=el("article","","card");c.append(el("h3",r.title),el("span",r.source,"tag"),el("p",new Date(r.started).toLocaleString("pl-PL")),el("p",fmtRide(r.km)+" km · "+(r.minutes==null?"czas nieustalony":fmtRide(r.minutes)+" min")),el("p",r.device||"","muted"),el("small",r.note));c.append(button("Popraw aktywność",()=>rideForm(b,r)),button("Usuń tę aktywność",()=>form("Usunąć pojedynczą jazdę?",[{info:r.title+" · "+fmtRide(r.km)+" km. Usunięty zostanie tylko ten jeden zapis z wybranego roweru. Możesz wcześniej zapisać kopię JSON."}],()=>apply(deleteRide(data,b.id,r.id)),{submit:"Usuń tylko tę jazdę"})));grid.append(c)}
 if(!grid.children.length)grid.append(el("p","Nie zapisano jeszcze aktywności.","muted"));section.append(grid,proposals);$("view").append(section)
}
function localStamp(iso){const d=iso?new Date(iso):new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function rideForm(b,p={}){form("Aktywność · "+b.name,[{info:"Sprawdź dane i wskazany rower. Czas GPX jest czasem od rozpoczęcia do końca, może obejmować postoje."},{id:"title",title:"Nazwa jazdy",value:p.title||""},{id:"source",title:"Źródło danych",options:rideSources.map(a=>[a,a]),value:p.source||"Ręcznie"},{id:"device",title:"Urządzenie (opcjonalnie)",value:p.device||""},{id:"started",title:"Data i godzina rozpoczęcia",type:"datetime-local",value:localStamp(p.started),required:true},{id:"km",title:"Dystans (km)",value:p.km??"",required:true},{id:"minutes",title:"Czas (minuty, opcjonalnie)",value:p.minutes??""},{id:"note",title:"Uwagi",type:"textarea",value:p.note||""},{id:"duplicate",title:"Jeżeli wykryto podobny zapis",options:[["no","Nie dodawaj duplikatu"],["yes","Potwierdzam, że to odrębna jazda"]],value:"no"}],v=>{const fields={...v,started:new Date(v.started).toISOString(),externalRef:p.externalRef||""};const options={confirmDuplicate:v.duplicate==="yes"};apply(p.id?editRide(data,b.id,p.id,fields,options):addRide(data,b.id,fields,options))})}
function showRideProposals(b,rows,target){const grid=el("div","","panel");grid.append(el("h3","Wykryte aktywności – wybierz do zapisania"),el("p","Nic nie zostanie zapisane bez potwierdzenia. Jeżeli ten sam przejazd jest w kilku aplikacjach, nie dodawaj go dwukrotnie.","muted"));for(const r of rows.slice(0,200)){const c=el("div","","card");c.append(el("p",r.title+" · "+r.km+" km · "+new Date(r.started).toLocaleString("pl-PL")),button("Sprawdź i dodaj",()=>rideForm(b,r),"primary"));if(possibleRideDuplicate(data,b.id,r).length)c.append(el("p","Możliwy duplikat!","err"));grid.append(c)}target.replaceChildren(grid)}
