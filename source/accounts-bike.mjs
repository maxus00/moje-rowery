import {empty,validate,bikeSlots,current} from './model.mjs';

/* The adapter never contacts a provider. Backend authentication and access control
   must be verified outside this code; a user ID supplied by the UI is not proof. */
export const APP_ID='bikes';
const copy=v=>JSON.parse(JSON.stringify(v));
const string=v=>JSON.stringify(v);
const guest='guest';
const hasRows=d=>Boolean(d.bikes.length||d.purchases.length||d.groups.length);
const count=d=>({bikes:d.bikes.length,purchases:d.purchases.length,groups:d.groups.length});
const requireText=v=>typeof v==='string'&&v.length>0&&v.length<=200;
const token=()=>globalThis.crypto.randomUUID();
const scopeName=id=>`account:${id}`;
const SNAPSHOT_VERSION=1;
function asLocal(value){
 if(value?.app===APP_ID&&value?.kind==='snapshot'&&value?.version===SNAPSHOT_VERSION){const d=validate(value.data);d.groups=d.groups.map(g=>({...g,logo:''}));return d;}
 if(value?.app!==undefined)throw Error('Kopia należy do innej aplikacji lub wersji.');
 return validate(value);
}
function cloudSnapshot(local){
 const d=validate(local); // cloned and positively validated by domain model
 // Group logos are local, base64-encoded binary; all references are text, no PDFs.
 d.groups=d.groups.map(g=>({...g,logo:''}));
 return {version:SNAPSHOT_VERSION,app:APP_ID,kind:'snapshot',data:d};
}
function mergeData(oldData,newData,{remote=false}={}){
 const old=validate(oldData),incoming=asLocal(newData);
 const conflicts=[],added={bikes:0,purchases:0,groups:0};
 for(const field of Object.keys(added)){
  const map=new Map(old[field].map(item=>[item.id,item]));
  for(const item of incoming[field]){
   if(!map.has(item.id)){old[field].push(item);map.set(item.id,item);added[field]++;continue;}
   const local=map.get(item.id);
   // A cloud snapshot deliberately omits binary logo. Keep the local original.
   const equal=remote&&field==='groups'?string({...local,logo:''})===string({...item,logo:''}):string(local)===string(item);
   if(!equal)conflicts.push({collection:field,id:item.id});
  }
 }
 if(conflicts.length)throw Error('Konflikt identyfikatorów ('+conflicts.map(c=>c.collection).join(', ')+'). Nie nadpisano żadnego rekordu; wybierz lokalną lub chmurową wersję po zapisaniu kopii.');
 // This catches purchase references, over-allocation, identical source keys and slot/factory links.
 return {data:validate(old),added};
}
const BIKE_FIELDS=['brand','model','year','frameSize','color','kind','drive','catalogSku'];
const PART_FIELDS=['maker','model','code','spec','parameters'];
// Freeform data can contain private text accidentally. Deny high-risk labels/values
// and always require a separate visible per-field review before a share can be confirmed.
const sensitive=/(?:\b(?:serial|sn|imei|vin|gps|lat|lon|latitude|longitude|wsp[oó]łrz[eę]dne|trasa|e-?mail|adres|invoice|faktura|faktury|koszt|cena|price|paragon|receipt|zam[oó]wieni|order|password|token|nr\s*ramy|numer\s*(?:ramy|seryjn))\b|(?:https?:\/\/|file:\/\/|@[a-z\d.-]+\.[a-z]{2,}|\b\d+[,.]?\d*\s*(?:z[łl]|pln|eur|usd)\b))/iu;
function safeTechnical(value){
 if(typeof value==='string')return sensitive.test(value)?null:value;
 if(Array.isArray(value))return value.filter(x=>x&&typeof x==='object'&&['title','value','unit'].every(k=>typeof x[k]==='string'&&!sensitive.test(x[k]))).map(({title,value,unit})=>({title,value,unit}));
 return null;
}
function selectFields(record,allowed,fields){
 if(!Array.isArray(fields)||!fields.length||fields.some(f=>!allowed.includes(f)))throw Error('Wybierz jawnie co najmniej jedno dozwolone pole.');
 const out={};for(const k of new Set(fields)){
  const safe=safeTechnical(record[k]);
  if(safe===null)throw Error('Pole '+k+' może zawierać dane prywatne. Nie można go dołączyć bez oczyszczenia.');
  if(Array.isArray(record[k])&&safe.length!==record[k].length)throw Error('Pole '+k+' zawiera parametry prywatne. Usuń je z wyboru lub popraw specyfikację.');
  out[k]=copy(safe);
 }
 return out;
}
function canonicalPayload(values,kind){
 const out={};
 for(const [key,value] of Object.entries(values)){
  const name=({kind:'type',drive:'electric',catalogSku:'specification',code:'partNumber',spec:'specification',parameters:'dimensions'})[key]||key;
  if(key==='drive')out[name]=value==='unknown'?null:value==='electric';
  else if(key==='parameters')out[name]=value.map(x=>[x.title,x.value,x.unit].filter(Boolean).join(': ')).join('; ');
  else if(key==='catalogSku')out[name]='Kod katalogowy: '+value;
  else out[name]=value;
  if(string(out[name]).length>4000)throw Error('Pole '+key+' jest zbyt długie do bezpiecznego udostępnienia.');
 }
 return out;
}
function rejectKnownSerial(data,serial){
 if(typeof serial==='string'&&serial.length>=4&&string(data).toLowerCase().includes(serial.toLowerCase()))throw Error('Wybrane pole zawiera prywatny numer ramy.');
 return data;
}
function partRows(d){
 const rows=[];
 for(const b of d.bikes){
  const slots=bikeSlots(b,true);
  for(const [sid,title] of slots){
   const h=current(d,b.id,sid);
   if(h?.type==='install')rows.push({id:`installed:${b.id}:${h.id}`,bikeId:b.id,kind:'bike_part',title,provenance:'installed',part:h.part});
  }
  for(const f of b.factory){
   rows.push({id:`factory:${b.id}:${f.id}`,bikeId:b.id,kind:'bike_part',title:slots.find(s=>s[0]===f.slot)?.[1]||'Część roweru',provenance:f.state==='confirmed'?'factory-confirmed':'catalogue-candidate',part:f.part});
  }
 }
 return rows;
}
export function bikeSharePreview(data,selection){
 const d=validate(data);const s=selection??{};
 const visibility=s.visibility??'private'; if(!['private','selected','all'].includes(visibility))throw Error('Nieznana widoczność.');
 if(visibility==='all'&&!s.confirmAll)throw Error('Potwierdź udostępnienie wszystkim zalogowanym użytkownikom.');
 if(visibility==='selected'&&(!Array.isArray(s.recipients)||!s.recipients.length||s.recipients.length>100||s.recipients.some(x=>!requireText(x))||new Set(s.recipients).size!==s.recipients.length))throw Error('Wskaż konkretne konta odbiorców.');
 const access={visibility,recipients:visibility==='selected'?copy(s.recipients):[]};
 if(s.kind==='bike_part'){
  const p=partRows(d).find(r=>r.id===s.id);if(!p)throw Error('Brak wybranej części.');
  // Custom slot name is potentially private. Use a generic, nonidentifying title.
  const data=canonicalPayload(selectFields(p.part,PART_FIELDS,s.fields),'bike_part');rejectKnownSerial(data,d.bikes.find(b=>b.id===p.bikeId)?.serial);return {kind:'bike_part',title:'Specyfikacja części roweru',data,...access};
 }
 if(s.kind==='bike'){
  const b=d.bikes.find(row=>row.id===s.id);if(!b)throw Error('Brak wybranego roweru.');
  const values=canonicalPayload(selectFields(b,BIKE_FIELDS,s.fields),'bike');
  if(s.parts!==undefined){
   if(!Array.isArray(s.parts)||s.parts.length>100)throw Error('Nieprawidłowy wybór części.');
   const parts=partRows(d).filter(p=>p.bikeId===b.id),ids=new Set();
   values.components=s.parts.map(row=>{if(!row||ids.has(row.id))throw Error('Powtórzona część.');ids.add(row.id);const p=parts.find(x=>x.id===row.id);if(!p)throw Error('Część nie należy do wybranego roweru.');const selected=canonicalPayload(selectFields(p.part,PART_FIELDS,row.fields),'bike_part');return {type:p.provenance,...selected};});
  }
  rejectKnownSerial(values,b.serial);return {kind:'bike',title:'Specyfikacja roweru',data:values,...access};
 }
 throw Error('Nieobsługiwany typ udostępnienia.');
}

export function createBikeAccountsAdapter({read,write,closeEntry=()=>{},authorizeSession=async()=>null}={}){
 if(typeof read!=='function'||typeof write!=='function')throw Error('Brak adaptera danych.');
 const scopes=new Map(),detached=new Map();let scope=guest,generation=0;let pending=null,scopePlan=null;
 const local=()=>validate(read());
 const currentScope=()=>({scope,epoch:generation,isGuest:scope===guest});
 const ensureActive=expected=>{if(!expected||expected.scope!==scope||expected.epoch!==generation)throw Error('Konto lub sesja została zmieniona. Ponów operację.');};
 function getLocalSnapshot(){return cloudSnapshot(local());}
 function getPrivateBackup(){return copy(local());}
 function listRecords(){
  const d=local();return [...d.bikes.map(row=>({id:row.id,kind:'bike',title:row.name,fields:[...BIKE_FIELDS]})),...partRows(d).map(({id,kind,title,bikeId,provenance})=>({id,kind,title,bikeId,provenance,fields:[...PART_FIELDS]}))];
 }
 function getRecordPayload(localId){
  const d=local();
  function safeCanonical(source,keys,serial,kind){
   const payload={};
   for(const k of keys){try{const one=canonicalPayload(selectFields(source,keys,[k]),kind);rejectKnownSerial(one,serial);for(const [name,value] of Object.entries(one))if(value!==''&&value!==null)payload[name]=value;}catch{/* unsafe/too long free text stays only in private full snapshot */}}
   return payload;
  }
  const b=d.bikes.find(row=>row.id===localId);
  if(b){const payload=safeCanonical(b,BIKE_FIELDS,b.serial,'bike');
   // A model-based name avoids sending personal rower names or frame numbers in shareable fields.
   payload.name=[payload.brand,payload.model].filter(Boolean).join(' ')||'Specyfikacja roweru';
   const candidates=partRows(d).filter(p=>p.bikeId===b.id),components=[];
   if(candidates.length<=200){for(const p of candidates){const tech=safeCanonical(p.part,PART_FIELDS,b.serial,'bike_part');delete tech.specification; // backend nested whitelist excludes free description
    if(Object.keys(tech).length)components.push({type:p.provenance,...tech});}
    if(components.length)payload.components=components;
   } // longer garages can upload parts individually; never silently truncate a shared composition.
   return payload;
  }
  const p=partRows(d).find(r=>r.id===localId);if(!p)throw Error('Nie znaleziono lokalnego rekordu. Odśwież podgląd.');
  const payload=safeCanonical(p.part,PART_FIELDS,d.bikes.find(x=>x.id===p.bikeId)?.serial,'bike_part');
  payload.name=[payload.maker,payload.model,payload.partNumber].filter(Boolean).join(' ')||'Specyfikacja części roweru';
  payload.type=p.provenance; // catalogue candidate vs installed state at the time of upload, not a compatibility guarantee.
  return payload;
 }
 function previewImport(snapshot,{mode='merge'}={}){
  if(!['merge','replace'].includes(mode))throw Error('Nieobsługiwany tryb wczytania.');
  const old=local(),incoming=asLocal(snapshot),remote=snapshot?.app===APP_ID;
  const candidate=mode==='merge'?mergeData(old,snapshot,{remote}):{data:incoming,added:count(incoming)};
  if(new TextEncoder().encode(JSON.stringify(candidate.data)).length>16*1024*1024)throw Error("Kartoteka po połączeniu przekracza 16 MiB. Nie zmieniono danych.");
  // The downloaded backup includes everything, even locally stored logos.
  pending={planId:token(),scope,epoch:generation,baseline:string(old),incoming:string(incoming),remote,mode,backup:old,backupId:null,result:candidate.data,needsBackup:hasRows(old)};
  return {planId:pending.planId,mode,scope:currentScope(),before:count(old),incoming:count(incoming),after:count(candidate.data),added:candidate.added,needsBackup:pending.needsBackup};
 }
 function backupForImport(plan){
  if(!pending||plan?.planId!==pending.planId)throw Error('Nieaktualny podgląd wczytania.');
  ensureActive(plan.scope);if(string(local())!==pending.baseline)throw Error('Dane zmieniły się od podglądu; przygotuj nową kopię.');
  pending.backupId=token();return {backupId:pending.backupId,planId:pending.planId,data:copy(pending.backup)};
 }
 function applyImportedSnapshot(snapshot,{mode='merge',confirmed=false,backupConfirmed=false,planId,backupId,expectedScope}={}){
  if(!confirmed)throw Error('Potwierdź zakres wczytywania.');ensureActive(expectedScope);
  if(!pending||pending.planId!==planId||pending.mode!==mode||pending.scope!==scope||pending.epoch!==generation)throw Error('Wymagany aktualny podgląd.');
  if(pending.remote!==(snapshot?.app===APP_ID)||string(asLocal(snapshot))!==pending.incoming||string(local())!==pending.baseline)throw Error('Dane zmieniły się od podglądu. Przygotuj operację ponownie.');
  if(pending.needsBackup&&(!backupConfirmed||!backupId||backupId!==pending.backupId))throw Error('Najpierw zapisz pełną kopię prywatną i potwierdź jej zapis.');
  const next=copy(pending.result);pending=null;write(next,{reason:'import',scope:currentScope()});return count(next);
 }
 const prepareScopeSwitch=async(session)=>{
  // Verified identity must be derived by the real provider e.g. getVerifiedSession(),
  // not from an arbitrary client-side user ID or session object.
  const started=currentScope(); const verified=session===null?null:await authorizeSession(session);
  ensureActive(started);
  if(session!==null&&(!verified||!requireText(verified.userId)))throw Error('Nie zweryfikowano konta; logowanie nie jest skonfigurowane.');
  const target=verified?scopeName(verified.userId):guest;
  const old=local(); const planId=token();
  scopePlan={planId,from:scope,to:target,epoch:generation,baseline:string(old),needsBackup:target!==scope&&hasRows(old),backupId:null};
  return {planId,scope:currentScope(),target:target===guest?'guest':'account',needsBackup:scopePlan.needsBackup,counts:count(old)};
 };
 function backupForScopeSwitch(plan){
  if(!scopePlan||plan?.planId!==scopePlan.planId)throw Error('Nieaktualne przełączenie.');ensureActive(plan.scope);
  const data=local();if(string(data)!==scopePlan.baseline)throw Error('Dane zmieniły się od podglądu.');scopePlan.backupId=token();return {backupId:scopePlan.backupId,planId:scopePlan.planId,data:copy(data)};
 }
 function switchScope(plan,{confirmed=false,backupConfirmed=false,backupId}={}){
  if(!confirmed||!scopePlan||scopePlan.planId!==plan?.planId)throw Error('Potwierdź przełączenie sesji.');ensureActive(plan.scope);
  const old=local();if(string(old)!==scopePlan.baseline)throw Error('Dane zmieniły się od podglądu.');
  if(scopePlan.needsBackup&&(!backupConfirmed||!backupId||backupId!==scopePlan.backupId))throw Error('Brak potwierdzonej kopii danych obecnej sesji.');
  const target=scopePlan.to;scopePlan=null;if(target===scope)return currentScope();
  // Preserve the guest working copy on this tab only. Authenticated data is not
  // retained after leaving an account; restore it only from the verified account backend.
  if(scope===guest)scopes.set(guest,copy(old));
  else scopes.delete(scope);
  pending=null;scope=target;generation++;closeEntry();
  const recovered=scope!==guest?detached.get(scope):null;if(recovered)detached.delete(scope);
  write(scope===guest?(scopes.get(guest)||empty()):(recovered||empty()),{reason:'scope',scope:currentScope(),restoredDetached:!!recovered});
  return currentScope();
 }
 function forceExitAccount(uid){
  if(scope===guest)return currentScope();
  if(scope!==scopeName(uid))throw Error('Nie można wyczyścić innego zakresu konta.');
  // Auth loss/logout: never keep account records visible. Keep a detached in-memory
  // draft only, accessible again after verification of this same account in this tab.
  const old=local();if(hasRows(old))detached.set(scope,copy(old));
  pending=null;scopePlan=null;scope=guest;generation++;closeEntry();
  write(scopes.get(guest)||empty(),{reason:'scope',scope:currentScope(),detached:hasRows(old)});return currentScope();
 }
 return Object.freeze({app:APP_ID,getLocalSnapshot,getPrivateBackup,listRecords,getRecordPayload,forceExitAccount,previewImport,backupForImport,applyImportedSnapshot,currentScope,ensureActive,prepareScopeSwitch,backupForScopeSwitch,switchScope,selectShare:selection=>bikeSharePreview(local(),selection)});
}
