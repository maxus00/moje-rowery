export const SCHEMA = 1;
export const SLOTS = [
 ["frame","Rama"],["fork","Widelec"],["shock","Amortyzator tylny"],
 ["headset","Stery"],["stem","Mostek"],["handlebar","Kierownica"],
 ["grips","Chwyty / owijka"],["front-wheel","Koło przednie"],["rear-wheel","Koło tylne"],
 ["front-tire","Opona przednia"],["rear-tire","Opona tylna"],
 ["front-insert","Wkładka opony przedniej"],["rear-insert","Wkładka opony tylnej"],["front-valve","Wentyl przedni"],["rear-valve","Wentyl tylny"],["front-rimstrip","Taśma obręczy przedniej"],["rear-rimstrip","Taśma obręczy tylnej"],["front-axle","Oś przednia"],["rear-axle","Oś tylna"],["front-hub","Piasta przednia"],["rear-hub","Piasta tylna"],["freehub","Bębenek piasty tylnej"],
 ["front-brake","Hamulec przedni"],["rear-brake","Hamulec tylny"],
 ["front-rotor","Tarcza przednia"],["rear-rotor","Tarcza tylna"],["front-pads","Klocki przednie"],["rear-pads","Klocki tylne"],
 ["crank","Korba"],["bottom-bracket","Suport"],["chainring","Zębatka korby"],
 ["cassette","Kaseta / wolnobieg"],["chain","Łańcuch"],["front-derailleur","Przerzutka przednia"],
 ["rear-derailleur","Przerzutka tylna"],["pulleys","Kółka przerzutki"],["shifter","Manetki"],["pedals","Pedały"],["chain-guide","Prowadnica łańcucha"],["hanger","Hak przerzutki"],
 ["saddle","Siodło"],["seatpost","Sztyca"],["seatpost-remote","Manetka sztycy"],["motor","Silnik"],["battery","Akumulator"],["charger","Ładowarka"],["ebike-display","Komputer / wyświetlacz"],["ebike-remote","Pilot sterowania e-bike"],["battery-cover","Osłona akumulatora"],["motor-cover","Osłona silnika"],["speed-sensor","Czujnik prędkości"],["front-fender","Błotnik przedni"],["rear-fender","Błotnik tylny"],["phone-mount","Uchwyt telefonu"],["bottle-cage","Koszyk bidonu"],["front-light","Oświetlenie przednie"],["rear-light","Oświetlenie tylne"],["rack","Bagażnik"],["kickstand","Podpórka"],["other","Inne / do ustalenia"]
];
const SLOT_SET = new Set(SLOTS.map(([id])=>id));
const SOURCES = new Set(["catalogue","manufacturer","invoice","order","label","owner","service","unknown"]);
const PURCHASE = new Set(["ordered","shipped","received","claim","returned","cancelled","unknown"]);
export const BIKE_TYPES=[["unknown","Nieustalony"],["mtb","MTB"],["gravel","Gravel"],["road","Szosowy"],["trekking","Trekkingowy / cross"],["city","Miejski"],["bmx","BMX"],["cargo","Cargo"],["folding","Składany"],["other","Inny"]];
export const DRIVES=[["unknown","Nieustalony"],["electric","Elektryczny"],["classic","Tradycyjny"]];
const DISPOSITIONS=new Set(["unreviewed","spare","tool","consumable","other","not-used"]);
const EBIKE_SET=new Set(["motor","battery","charger","ebike-display","ebike-remote","battery-cover","motor-cover","speed-sensor"]);
const text = (v, max=200) => {if(v==null)return "";if(typeof v!=="string"||v.length>max)throw new Error("Nieprawidłowe pole tekstowe");return v.trim()};
const uid = () => globalThis.crypto.randomUUID();
const unique = (list) => {if(new Set(list.map(x=>x.id)).size!==list.length)throw new Error("Powtórzony identyfikator");return list};
const arr = (v,max=10000) => {if(!Array.isArray(v)||v.length>max)throw new Error("Nieprawidłowa lista");return v};
const key = (v) => {const a=text(v,120);if(!a||!/^[a-zA-Z0-9._:-]+$/.test(a))throw new Error("Nieprawidłowy identyfikator");return a};
const date = v => {const a=text(v,10); if(a&&(!/^\d{4}-\d{2}-\d{2}$/.test(a)||Number.isNaN(Date.parse(a))||new Date(a).toISOString().slice(0,10)!==a))throw new Error("Nieprawidłowa data");return a};
function slot(v){if(!SLOT_SET.has(v)&&!(typeof v==="string"&&/^custom-[a-zA-Z0-9-]{1,90}$/.test(v)))throw new Error("Wybierz pozycję");return v}
function fields(v=[]){return arr(v,100).map(f=>{const title=text(f.title,100);if(!title)throw new Error("Podaj nazwę parametru");return {title,value:text(f.value,600),unit:text(f.unit,50)}})}
function records(v=[]){return unique(arr(v,200).map(d=>{const title=text(d.title,200);if(!title)throw new Error("Podaj tytuł dokumentu");return {id:key(d.id),title,kind:text(d.kind,60),on:date(d.on),ref:text(d.ref,600),note:text(d.note,1200)}}))}
export const isWorkshop=p=>["tool","consumable","other"].includes(p.disposition);
function serviceRecord(r){const title=text(r.title,200);if(!title)throw new Error("Podaj zakres przeglądu");const sent=date(r.sent),returned=date(r.returned),next=date(r.next);if(sent&&returned&&returned<sent)throw new Error("Data odbioru nie może poprzedzać oddania");return {id:key(r.id),slot:slot(r.slot),title,provider:text(r.provider,200),sent,returned,next,cost:text(r.cost,100),note:text(r.note,1200),ref:text(r.ref,600)}}
function rideNumber(v,max,required=false){if(v===null||v===""||v===undefined){if(required)throw new Error("Podaj dystans");return null}const n=typeof v==="string"?Number(v.replace(",",".")):v;if(!Number.isFinite(n)||n<0||n>max||required&&n<=0)throw new Error("Nieprawidłowa wartość aktywności");return n}
function rideRecord(r){const stamp=text(r.started,40);if(!stamp||!Number.isFinite(Date.parse(stamp)))throw new Error("Podaj datę i godzinę aktywności");const source=text(r.source,60)||"Ręcznie";return {id:key(r.id),title:text(r.title,160)||"Jazda rowerem",started:new Date(stamp).toISOString(),source,device:text(r.device,120),km:rideNumber(r.km,2000,true),minutes:rideNumber(r.minutes,10080),externalRef:text(r.externalRef,200),note:text(r.note,600)}}
export function possibleRideDuplicate(d,bid,fields,excludeId=""){const r=rideRecord({...fields,id:"candidate"});return findBike(d,bid).rides.filter(x=>x.id!==excludeId&&Math.abs(Date.parse(x.started)-Date.parse(r.started))<=120000&&Math.abs(x.km-r.km)<=Math.max(0.3,r.km*.03))}
export function addRide(d,bid,fields,{confirmDuplicate=false}={}){return mutate(d,n=>{const b=findBike(n,bid);if(possibleRideDuplicate(n,bid,fields).length&&!confirmDuplicate)throw new Error("Możliwy duplikat: sprawdź wcześniejszą jazdę z tą samą godziną i dystansem.");const id=uid();b.rides.push(rideRecord({...fields,id}));return id})}
export function editRide(d,bid,id,fields,{confirmDuplicate=false}={}){return mutate(d,n=>{const b=findBike(n,bid),i=b.rides.findIndex(x=>x.id===id);if(i<0)throw new Error("Nie znaleziono aktywności");const next=rideRecord({...b.rides[i],...fields,id});if(possibleRideDuplicate(n,bid,next,id).length&&!confirmDuplicate)throw new Error("Możliwy duplikat innej aktywności.");b.rides[i]=next;return id})}
export function deleteRide(d,bid,id){return mutate(d,n=>{const b=findBike(n,bid);if(!b.rides.some(x=>x.id===id))throw new Error("Nie znaleziono aktywności");b.rides=b.rides.filter(x=>x.id!==id);return id})}
export function rideTotals(b){return b.rides.reduce((a,r)=>({km:a.km+r.km,minutes:a.minutes+(r.minutes??0),count:a.count+1,missingTime:a.missingTime+(r.minutes===null?1:0)}),{km:0,minutes:0,count:0,missingTime:0})}
export function bikeSlots(b,showAll=false){const custom=b?.customSlots??[];const stored=new Set([...(b?.factory??[]),...(b?.history??[])].map(h=>h.slot));return [...SLOTS.filter(([id])=>{if(showAll||stored.has(id))return true;if(b?.drive==="classic"&&EBIKE_SET.has(id))return false;if(b?.drive==="electric"&&id==="bottom-bracket")return false;if(["road","gravel","bmx","city","folding"].includes(b?.kind)&&["shock","seatpost-remote","chain-guide"].includes(id))return false;if(b?.kind==="road"&&["front-insert","rear-insert","fork"].includes(id))return id==="fork";return id!=="other";}),...custom.map(x=>[x.id,x.title])] }
function source(s={}){if(!s||typeof s!=="object"||!SOURCES.has(s.kind??"unknown"))throw new Error("Niewłaściwe źródło");return {kind:s.kind??"unknown",ref:text(s.ref,600),note:text(s.note,1200)}}
function part(p={}){if(!p||typeof p!=="object")throw new Error("Nieprawidłowa część");const o={maker:text(p.maker),model:text(p.model),code:text(p.code),spec:text(p.spec,1200),parameters:fields(p.parameters),source:source(p.source)};if(!o.maker&&!o.model&&!o.code&&!o.spec)throw new Error("Podaj oznaczenie lub opis części");return o}
const now=()=>new Date().toISOString();
export const empty=()=>({schema:SCHEMA,bikes:[],purchases:[],groups:[]});
function groupRecord(g){const name=text(g.name,80);if(!name)throw new Error("Podaj nazwę grupy");const logo=text(g.logo,350000);if(logo&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logo))throw new Error("Logo musi być małym obrazem PNG/JPEG/WebP");return {id:key(g.id),name,description:text(g.description,600),logo}}
function bikeRecord(b){const name=text(b.name);if(!name)throw new Error("Podaj nazwę roweru");return {id:key(b.id),name,brand:text(b.brand),model:text(b.model),year:text(b.year,20),drive:DRIVES.some(x=>x[0]===(b.drive??"unknown"))?(b.drive??"unknown"):(()=>{throw new Error("Nieprawidłowy napęd")})(),kind:BIKE_TYPES.some(x=>x[0]===(b.kind??"unknown"))?(b.kind??"unknown"):(()=>{throw new Error("Nieprawidłowy typ")})(),frameSize:text(b.frameSize,60),color:text(b.color,100),catalogSku:text(b.catalogSku,100),serial:text(b.serial,160),notes:text(b.notes,1600),customFields:fields(b.customFields),documents:records(b.documents),services:unique(arr(b.services??[],500).map(serviceRecord)),rides:unique(arr(b.rides??[],5000).map(rideRecord)),customSlots:unique(arr(b.customSlots??[],100).map(x=>{const id=slot(x.id),title=text(x.title,100);if(!id.startsWith("custom-")||!title)throw new Error("Nieprawidłowy własny element");return {id,title}})),factory:unique(arr(b.factory??[]).map(x=>{const state=x.state;if(!["candidate","confirmed"].includes(state))throw new Error("Nieznany status fabryczny");const p=part(x.part);if(state==="confirmed"&&(!p.source.ref||!["manufacturer","invoice","label","owner","service"].includes(p.source.kind)))throw new Error("Potwierdzenie wymaga źródła dla konkretnego roweru");return {id:key(x.id),slot:slot(x.slot),state,part:p}})),history:unique(arr(b.history??[]).map(x=>{const type=x.type;if(!["install","remove"].includes(type))throw new Error("Nieznana czynność");const tp=text(x.recordedAt,40);if(!tp||Number.isNaN(Date.parse(tp)))throw new Error("Brak czasu zapisu");const base={id:key(x.id),slot:slot(x.slot),type,on:date(x.on),recordedAt:tp};return type==="install"?{...base,part:part(x.part),purchaseId:x.purchaseId?key(x.purchaseId):"",factoryId:x.factoryId?key(x.factoryId):"",note:text(x.note,1200)}:{...base,note:text(x.note,1200)}}))}}
function purchaseRecord(p){const state=p.state;if(!PURCHASE.has(state))throw new Error("Nieprawidłowy stan zakupu");const qty=Number(p.qty);if(!Number.isSafeInteger(qty)||qty<1||qty>1000)throw new Error("Ilość musi wynosić 1–1000");return {id:key(p.id),slot:slot(p.slot),part:part(p.part),qty,state,disposition:DISPOSITIONS.has(p.disposition??"unreviewed")?(p.disposition??"unreviewed"):(()=>{throw new Error("Nieprawidłowa decyzja")})(),reviewNote:text(p.reviewNote,1200),orderedOn:date(p.orderedOn),merchant:text(p.merchant),orderRef:text(p.orderRef,300),sourceKey:text(p.sourceKey,500)}}
// Validate the schema once, then check foreign keys and counts with indexes.
export function validate(data){
 if(!data||typeof data!=="object"||data.schema!==SCHEMA)throw new Error("Nieobsługiwany format");
 const d={schema:SCHEMA,bikes:unique(arr(data.bikes,100).map(bikeRecord)),purchases:unique(arr(data.purchases,3000).map(purchaseRecord)),groups:unique(arr(data.groups??[],20).map(groupRecord))};
 const purchases=new Map(d.purchases.map(p=>[p.id,p]));
 const keys=d.purchases.filter(p=>p.sourceKey).map(p=>p.sourceKey);
 if(new Set(keys).size!==keys.length)throw new Error("Powtórzone źródło zakupu");
 const used=new Map();
 for(const b of d.bikes){
  const available=new Set([...SLOT_SET,...b.customSlots.map(x=>x.id)]),factory=new Map(),confirmedSlots=new Set();
  for(const f of b.factory){
   if(!available.has(f.slot))throw new Error("Własna pozycja nie należy do roweru");
   factory.set(f.id,f);
   if(f.state==="confirmed"){
    if(confirmedSlots.has(f.slot))throw new Error("Dwie potwierdzone części fabryczne w jednej pozycji");
    confirmedSlots.add(f.slot);
   }
  }
  for(const service of b.services)if(!available.has(service.slot))throw new Error("Własna pozycja nie należy do roweru");
  for(const h of b.history){
   if(!available.has(h.slot))throw new Error("Własna pozycja nie należy do roweru");
   if(h.type!=="install")continue;
   if(h.purchaseId&&h.factoryId)throw new Error("Wybierz jedno źródło montażu");
   if(h.purchaseId){
    if(!purchases.has(h.purchaseId))throw new Error("Brak powiązanego zakupu");
    used.set(h.purchaseId,(used.get(h.purchaseId)||0)+1);
   }
   if(h.factoryId){
    const f=factory.get(h.factoryId);
    if(!f||f.slot!==h.slot||f.state!=="confirmed")throw new Error("Brak potwierdzonej części fabrycznej");
   }
  }
 }
 for(const p of d.purchases)if((used.get(p.id)||0)>p.qty)throw new Error("Za dużo przypisań zakupu");
 return d;
}
function mutate(d,fn){const n=validate(d);const out=fn(n);return {data:validate(n),id:out}}
function findBike(d,id){const b=d.bikes.find(x=>x.id===id);if(!b)throw new Error("Nie znaleziono roweru");return b}
export function addBike(d,fields){return mutate(d,n=>{const id=uid();n.bikes.push(bikeRecord({...fields,id,factory:[],history:[],customSlots:fields.customSlots??[]}));return id})}
export function editBike(d,id,fields){return mutate(d,n=>{const b=findBike(n,id);Object.assign(b,bikeRecord({...b,...fields,id:b.id,factory:b.factory,history:b.history,customSlots:b.customSlots,documents:b.documents,services:b.services,rides:b.rides}));return id})}
export function addFactory(d,bid,fields){return mutate(d,n=>{const b=findBike(n,bid),id=uid();b.factory.push({...fields,id});return id})}
// A catalogue baseline is displayed by default, never recorded as a verified installation.
export function factoryBaseline(d,bid,sid){
 const b=findBike(d,bid);return factoryBaselineFrom(current(d,bid,sid),b.factory.filter(x=>x.slot===sid));
}
export function factoryBaselineFrom(event,options){
 if(event)return [];
 const confirmed=options.filter(x=>x.state==="confirmed");
 return confirmed.length?confirmed:options;
}
export function deleteFactory(d,bid,fid){
 return mutate(d,n=>{const b=findBike(n,bid);
 if(!b.factory.some(x=>x.id===fid))throw new Error("Nie znaleziono części fabrycznej");
 if(b.history.some(h=>h.factoryId===fid))throw new Error("Część jest powiązana z historią montażu; pozostaje w dokumentacji.");
 b.factory=b.factory.filter(x=>x.id!==fid);return fid;
 });
}
// Apply the selected catalogue proposals and provenance as one transaction.
// Normalization comes before deduplication (same rule as validate()).
export function importFactory(d,bid,rows,sourceName){
 if(!Array.isArray(rows)||!rows.length||rows.length>1000)throw new Error("Wybierz od 1 do 1000 pozycji.");
 const name=text(sourceName,600);if(!name)throw new Error("Brak źródła importu");
 const k=(slot,p)=>JSON.stringify([slot,p.maker,p.model,p.code,p.spec,p.parameters]);
 let added=0;
 const r=mutate(d,n=>{
  const b=findBike(n,bid),allowed=new Set(bikeSlots(b,true).map(x=>x[0]));
  const known=new Set(b.factory.map(f=>k(f.slot,f.part)));
  for(const row of rows){
   if(!row||!allowed.has(row.slot))throw new Error("Każdej zaznaczonej pozycji przypisz kategorię.");
   const p=part({...row.part,source:{kind:"catalogue",ref:name,note:text(row.note,1200)}});
   const signature=k(row.slot,p);if(known.has(signature))continue;
   known.add(signature);b.factory.push({id:uid(),slot:row.slot,state:"candidate",part:p});added++;
  }
  // An all-duplicate import does not add another meaningless reference.
  if(added)b.documents.push({id:uid(),title:name.slice(0,200),kind:"Import specyfikacji – propozycje",ref:name.length>200?name:"",note:added+" nowych pozycji; oryginalny plik pozostaje u użytkownika."});
  return bid;
 });
 return {...r,added};
}
export function addBikeWithDocument(d,bike,document){
 const r=addBike(d,bike);
 const result=addDocument(r.data,r.id,document);
 return {data:result.data,id:r.id};
}
export function confirmFactory(d,bid,fid,evidence,details=null){return mutate(d,n=>{const b=findBike(n,bid),f=b.factory.find(x=>x.id===fid);if(!f)throw new Error("Brak wariantu");if(b.factory.some(x=>x.id!==fid&&x.slot===f.slot&&x.state==="confirmed"))throw new Error("Pozycja ma już potwierdzony wariant; nie nadpisuj historii");f.state="confirmed";f.part={...f.part,...(details?part({...details,source:evidence}):{}),source:source(evidence)};return fid})}
export function addPurchase(d,fields){return mutate(d,n=>{if(fields.sourceKey&&n.purchases.some(p=>p.sourceKey===fields.sourceKey))throw new Error("Ten zakup został już dodany");const id=uid();n.purchases.push(purchaseRecord({...fields,id}));return id})}
export function addCustomSlot(d,bid,title){return mutate(d,n=>{const b=findBike(n,bid),id="custom-"+uid();if(!text(title,100))throw new Error("Podaj nazwę własnego elementu");b.customSlots.push({id,title});return id})}
export function saveService(d,bid,fields,id=""){return mutate(d,n=>{const b=findBike(n,bid);if(id){const i=b.services.findIndex(x=>x.id===id);if(i<0)throw new Error("Nie znaleziono przeglądu");b.services[i]=serviceRecord({...b.services[i],...fields,id});return id}const sid=uid();b.services.push(serviceRecord({...fields,id:sid}));return sid})}
export function addDocument(d,bid,fields){return mutate(d,n=>{const b=findBike(n,bid),id=uid();b.documents.push({...fields,id});return id})}
export function reviewPurchase(d,id,{state,disposition="unreviewed",reviewNote=""}){return mutate(d,n=>{const p=n.purchases.find(x=>x.id===id);if(!p)throw new Error("Nie znaleziono zakupu");if(["returned","cancelled"].includes(state)&&usedQty(n,id)>0)throw new Error("Zakup ma historię montażu; nie zmieniaj go na zwrócony bez korekty");p.state=state;p.disposition=disposition;p.reviewNote=reviewNote;return id})}
export function changePurchaseState(d,id,state){const p=d.purchases.find(x=>x.id===id);return reviewPurchase(d,id,{state,disposition:p?.disposition??"unreviewed",reviewNote:p?.reviewNote??""})}
export function usedQuantities(d){
 const counts=new Map();
 for(const b of d.bikes)for(const h of b.history){
  if(h.type==="install"&&h.purchaseId)counts.set(h.purchaseId,(counts.get(h.purchaseId)||0)+1);
 }
 return counts;
}
export function usedQty(d,pid){
 let count=0;for(const b of d.bikes)for(const h of b.history)if(h.type==="install"&&h.purchaseId===pid)count++;
 return count;
}
export function currentBySlot(b){
 const result=new Map();for(const h of b.history)result.set(h.slot,h);
 return result;
}
export function current(d,bid,sid){
 const history=findBike(d,bid).history;
 for(let i=history.length-1;i>=0;i--)if(history[i].slot===sid)return history[i];
 return null;
}
export function install(d,bid,sid,{part:p,purchaseId="",factoryId="",on="",note=""}){return mutate(d,n=>{const b=findBike(n,bid);if(purchaseId&&factoryId)throw new Error("Wybierz jedno źródło");if(purchaseId){const q=n.purchases.find(x=>x.id===purchaseId);if(!q||q.state!=="received"||usedQty(n,purchaseId)>=q.qty)throw new Error("Zakup nie jest odebrany lub brak niewykorzystanej sztuki");if(["tool","consumable","not-used","other"].includes(q.disposition))throw new Error("Zakup oznaczony jako niezdatny do przypisania jako zamontowana część");p=q.part}if(factoryId){const f=b.factory.find(x=>x.id===factoryId&&x.slot===sid&&x.state==="confirmed");if(!f)throw new Error("Potwierdź wariant fabryczny");p=f.part}const id=uid();b.history.push({id,type:"install",slot:sid,on,recordedAt:now(),part:part(p),purchaseId,factoryId,note});return id})}
export function remove(d,bid,sid,{on="",note=""}={}){return mutate(d,n=>{if(current(n,bid,sid)?.type!=="install")throw new Error("Nie ma potwierdzonej części do zdjęcia");const id=uid();findBike(n,bid).history.push({id,type:"remove",slot:sid,on,note,recordedAt:now()});return id})}
export function rewindLast(d,bid,sid,eventId){return mutate(d,n=>{const b=findBike(n,bid);const x=current(n,bid,sid);if(!x||x.id!==eventId)throw new Error("Można cofnąć tylko ostatni zapis tej pozycji");const prev=[...b.history].reverse().find(h=>h.slot===sid&&h.id!==eventId);if(prev?.type==="install"&&n.purchases.some(p=>p.sourceKey==="spare-from:"+prev.id))throw new Error("Poprzednia część jest już w zapasie; nie można jej przywrócić przez cofnięcie.");b.history=b.history.filter(h=>h.id!==eventId);return eventId})}
export const label=p=>[p?.maker,p?.model,p?.code].filter(Boolean).join(" · ")||p?.spec||"Brak oznaczenia";
export function publicPart(p){const q=part(p);return {maker:q.maker,model:q.model,code:q.code,spec:q.spec,parameters:q.parameters}}

export const CHECKS = {
 "front-wheel":["średnica ETRTO/koła","standard osi i szerokość piasty (np. 15 × 110 Boost)","mocowanie tarczy (6 śrub lub Center Lock)","szerokość wewnętrzna obręczy i zakres opon","dopuszczalne obciążenie i przeznaczenie e-MTB, jeśli dotyczy"],
 "rear-wheel":["średnica ETRTO/koła","standard osi i szerokość piasty","bębenek (Micro Spline / XD / HG / inny)","mocowanie tarczy","szerokość obręczy i dopuszczalne obciążenie"],
 "front-tire":["ETRTO i średnica","szerokość obręczy, prześwit widelca","mieszanka/oplot","TLR i zalecane ciśnienie"],
 "rear-tire":["ETRTO i średnica","szerokość, prześwit ramy","mieszanka/oplot","TLR i zalecane ciśnienie"],
 "bottom-bracket":["typ mufy, szerokość i gwint / press-fit","średnica osi korby","standard silnika jeśli e-bike"],
 "crank":["interfejs osi lub silnika (dokładny model)","długość ramion","offset / Q-factor","linia łańcucha, prześwit i zalecenia producenta"],
 "chain":["liczba rzędów","kompatybilność grupy i zębatek","długość dobrana do napędu","spinka / typ połączenia"],
 "freehub":["dokładny model i generacja piasty","standard kasety: Micro Spline / XD / XDR / HG","zgodność końcówki osi, zapadek, sprężynek i łożysk"],
 "cassette":["liczba rzędów i zakres","bębenek","kompatybilna przerzutka i manetka","długość łańcucha"],
 "rear-derailleur":["marka/rodzina i liczba rzędów","standard manetki / transmisji","hak / UDH / direct mount","maksymalna zębatka, pojemność"],
 "pulleys":["dokładny model przerzutki","numer zestawu, liczba zębów","górne / dolne kółko, typ łożysk"],
 "fork":["skok, offset i długość axle-to-crown","średnica koła i oś","rura sterowa oraz dolne łożysko","maksymalna tarcza i prześwit opony"],
 "shock":["długość i skok","typ mocowania, szerokość/średnica tulei","tune i geometria ramy, dopuszczony amortyzator"],
 "front-brake":["klamka i zacisk zgodnej rodziny","płyn i przewód","mocowanie oraz średnica tarczy","klocki i zalecenia producenta"],
 "rear-brake":["klamka i zacisk zgodnej rodziny","płyn i przewód","mocowanie oraz średnica tarczy","klocki i zalecenia producenta"],
 "front-pads":["dokładny model zacisku","kształt, okładzina i radiator","dopuszczona tarcza","zalecenia producenta"],
 "rear-pads":["dokładny model zacisku","kształt, okładzina i radiator","dopuszczona tarcza","zalecenia producenta"],
 "front-rotor":["średnica i grubość","mocowanie 6 śrub / Center Lock","kompatybilność zacisku, adaptera i materiału okładziny"],
 "rear-rotor":["średnica i grubość","mocowanie 6 śrub / Center Lock","kompatybilność zacisku, adaptera i materiału okładziny"],
 "seatpost":["średnica rury podsiodłowej","dopuszczalna głębokość wsunięcia, długość i skok","prowadzenie/manetka","mocowanie siodła"],
 "saddle":["szerokość muszli i dopasowanie do użytkownika","typ i wymiary prętów / zacisk","przeznaczenie"],
 "pedals":["gwint korby (np. 9/16″ – potwierdź)","platforma / system bloków, rozmiar i przeznaczenie"],
 "motor":["dokładna generacja systemu","zgodność z ramą, akumulatorem, instalacją oraz oprogramowaniem; weryfikacja producenta/serwisu"],
 "battery":["generacja, napięcie i typ systemu","wymiary/mocowanie, orientacja, pojemność","dopuszczenie producenta i bezpieczna ładowarka"],
};
export function searchPlan(d,bid,sid,question=""){const b=findBike(d,bid);if(!bikeSlots(b,true).some(x=>x[0]===sid))throw new Error("Nieznana pozycja");const title=bikeSlots(b,true).find(x=>x[0]===sid)[1];const h=current(d,bid,sid);const factory=b.factory.filter(x=>x.slot===sid);const fitted=h?.type==="install"?publicPart(h.part):null;const catalog=factory.map(x=>({state:x.state,part:publicPart(x.part)}));const checks=CHECKS[sid]??["dokładny model i numer części","wymiary, standard mocowania, przeznaczenie","zweryfikowana kompatybilność w dokumentacji producentów"];const bike=[b.brand,b.model,b.year,b.frameSize].filter(Boolean).join(" ");const defaults=factoryBaseline(d,bid,sid);const assumed=defaults.length===1?defaults[0].part:null;const base=[bike,title,(fitted||assumed)?.maker,(fitted||assumed)?.model,(fitted||assumed)?.code].filter(Boolean).join(" ");return {title,checks,bike,fitted,catalog,question:text(question,1000),oem:base+" oryginalna część OEM numer katalogowy",alternative:base+" kompatybilne zamienniki zamiennik specyfikacja"}}

export function addSpareFromHistory(d,bid,eventId){return mutate(d,n=>{const b=findBike(n,bid),h=b.history.find(x=>x.id===eventId);if(h?.type!=="install"||current(n,bid,h.slot)?.id===h.id)throw new Error("Ten element jest nadal zamontowany lub brak zapisu");const sourceKey="spare-from:"+h.id;if(n.purchases.some(p=>p.sourceKey===sourceKey))throw new Error("Część została już przeniesiona do zapasu");const id=uid();n.purchases.push(purchaseRecord({id,slot:h.slot,part:h.part,state:"received",qty:1,disposition:"spare",reviewNote:"Odzyskana po wymianie/demontażu; stan potwierdza użytkownik.",sourceKey}));return id})}

export function saveGroup(d,fields,id=""){return mutate(d,n=>{if(id){const old=n.groups.find(x=>x.id===id);if(!old)throw new Error("Nie znaleziono grupy");Object.assign(old,groupRecord({...old,...fields,id}));return id}const gid=uid();n.groups.push(groupRecord({...fields,id:gid}));return gid})}

export function catalogLookup(b){
 const brand=(b.brand||"").trim().toLowerCase(),model=(b.model||"").trim().toLowerCase().replace(/(\d),(\d)/g,"$1.$2").replace(/[,–—]/g," ").replace(/\s+/g," "),year=(b.year||"").trim();
 const domains={trek:"trekbikes.com",specialized:"specialized.com",giant:"giant-bicycles.com",scott:"scott-sports.com",cannondale:"cannondale.com",cube:"cube.eu",canyon:"canyon.com",merida:"merida-bikes.com",orbea:"orbea.com"};
 const domain=domains[brand]||"";
 const query=[domain?"site:"+domain:"",b.brand,b.model,b.year,b.frameSize,"specyfikacja katalog archiwum"].filter(Boolean).join(" ");
 const modelExact=brand==="trek"&&/^rail 9[.,]8 xt gen 3$/.test(model)&&(!year||/^2022(\b|$)/.test(year));
 return {query,exact:modelExact?{url:"https://www.trekbikes.com/pl/pl_PL/rowery/rowery-g%C3%B3rskie/rowery-elektryczne-mtb/rail/rail-9-8-xt-gen-3/p/35579/?clear=true",label:"Trek Rail 9.8 XT Gen 3 – archiwum katalogowe (2022)"}:null,contact:brand==="trek"?"https://www.trekbikes.com/emea/en_EM_DS/contactUs/":null};
}

export function geometryLabels(list){
 return (list??[]).flatMap(f=>{
   const m=/^Geometria katalogowa ([^,]+), High \/ Low:\s*(.+)$/i.exec(f.title);
   const v=f.value.split(/\s*\/\s*/);
   if(!m||v.length!==2||v.some(x=>!/^\d+(?:[.,]\d+)?$/.test(x)))return [f];
   const param=m[2].charAt(0).toUpperCase()+m[2].slice(1);
   return ["High","Low"].map((pos,i)=>({title:param+" (rama "+m[1]+", Mino Link "+pos+", katalog)",value:v[i],unit:f.unit}));
 });
}

export const PARAMETER_HELP={
 frame:"Skok tylnego zawieszenia nie jest skokiem przedniego widelca. Rozmiar ramy, pozycja regulacji geometrii i średnica rury podsiodłowej to odrębne parametry.",
 fork:"Skok oznacza drogę pracy widelca, offset przesunięcie osi koła. Wymiary osi Boost podają średnicę osi i szerokość piasty; nie są zakresem.",
 shock:"Wymiar np. 230 × 57,5 mm to długość amortyzatora między osiami mocowań i skok tłoczyska, nie zakres. Skok tylnego koła jest inną wartością.",
 headset:"Rozmiary górnego i dolnego łożyska mogą się różnić. Wartość nominalna rury sterowej nie jest pełnym oznaczeniem łożyska.",
 stem:"Średnica zacisku kierownicy, długość mostka i kąt nachylenia to trzy różne parametry.",
 handlebar:"Średnica mocowania, szerokość i wznios kierownicy to odrębne wymiary.",
 "front-wheel":"Średnica koła, szerokość piasty, średnica osi i standard tarczy to odrębne parametry; szerokość wewnętrzna obręczy wymaga osobnego sprawdzenia.",
 "rear-wheel":"Średnica koła, szerokość piasty, średnica osi, mocowanie tarczy i standard bębenka są odrębne.",
 "front-hub":"Rozróżnij szerokość piasty, średnicę osi oraz typ mocowania tarczy.",
 "rear-hub":"Rozróżnij szerokość piasty, średnicę osi, typ bębenka i mocowanie tarczy.",
 "front-tire":"Oznaczenie 29 × 2,50″ podaje nominalną średnicę i szerokość opony; TPI oznacza gęstość oplotu. Model i strona montażu wymagają potwierdzenia.",
 "rear-tire":"Oznaczenie 29 × 2,50″ podaje nominalną średnicę i szerokość opony; TPI oznacza gęstość oplotu. Model i strona montażu wymagają potwierdzenia.",
 "front-valve":"Długość wentyla zależy od profilu obręczy; wartość katalogowa może różnić się od zamontowanej.",
 "rear-valve":"Długość wentyla zależy od profilu obręczy; wartość katalogowa może różnić się od zamontowanej.",
 "front-axle":"Średnica osi i szerokość piasty to nie długość gwintowanej osi; sprawdź całkowitą długość, gwint i standard producenta.",
 "rear-axle":"Średnica osi i szerokość piasty to nie długość gwintowanej osi; sprawdź całkowitą długość, gwint i standard producenta.",
 "front-rotor":"Wartość w milimetrach zwykle oznacza średnicę tarczy; grubość, mocowanie i typ okładziny trzeba potwierdzić osobno.",
 "rear-rotor":"Wartość w milimetrach zwykle oznacza średnicę tarczy; grubość, mocowanie i typ okładziny trzeba potwierdzić osobno.",
 crank:"Długość ramienia korby nie jest średnicą osi ani liczbą zębów zębatki. W e-bike liczy się także interfejs silnika.",
 chainring:"T oznacza liczbę zębów; nie opisuje interfejsu mocowania ani linii łańcucha.",
 cassette:"Przykład 10–51T opisuje najmniejszą i największą zębatkę, a nie zakres niepewności. Liczba rzędów i bębenek to osobne wymagania.",
 freehub:"Micro Spline, XD, XDR i HG oznaczają odmienne standardy mocowania kasety. Model piasty i numer zestawu serwisowego wymagają osobnego sprawdzenia.",
 chain:"Liczba rzędów opisuje zgodność z napędem; liczba ogniw w opakowaniu nie jest automatycznie długością zamontowanego łańcucha.",
 pulleys:"Kółko górne i dolne mogą mieć odrębny profil, kierunek pracy i oznaczenia.",
 saddle:"Wartość w milimetrach może oznaczać szerokość lub długość; sprawdź opis. Szerokość siodła nie określa mocowania prętów.",
 seatpost:"Średnica, całkowita długość oraz skok sztycy mają odrębne znaczenie. W katalogach rozmiary ram mogą mieć różne sztyce.",
 motor:"Nm to maksymalny deklarowany moment napędowy, a nie moc w watach.",
 battery:"Wh oznacza pojemność energetyczną; nie jest aktualną kondycją akumulatora. Typ i generację systemu trzeba rozróżnić.",
 charger:"A to prąd ładowania, V napięcie. Typ systemu musi być zgodny z akumulatorem."
};
