import {createBikeAccountsAdapter} from './accounts-bike.mjs';
const validUid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const snapshotLocalId='garage:v1';
async function recordBackendId(id){
 if(id.length<=160)return id;
 const bytes=new TextEncoder().encode(id),hash=await globalThis.crypto.subtle.digest('SHA-256',bytes);
 return 'bike-record:'+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
// Derive the preview from the exact selected payload, never the current working
// state. A title alone cannot disclose identifiers, history or private notes.
export function describeBikeSnapshot(snapshot){
 if(snapshot?.version!==1||snapshot?.app!=='bikes'||snapshot?.kind!=='snapshot')return ['Nieznany format kopii; rozwiń dokładną zawartość przed zatwierdzeniem.'];
 const d=snapshot.data;
 if(!d||!Array.isArray(d.bikes)||!Array.isArray(d.purchases)||!Array.isArray(d.groups))return ['Nieznany zakres danych; rozwiń dokładną zawartość przed zatwierdzeniem.'];
 const bikes=d.bikes,parts=bikes.flatMap(b=>[...b.factory.map(f=>f.part),...b.history.filter(h=>h.type==='install').map(h=>h.part)]);
 const documents=bikes.flatMap(b=>b.documents),services=bikes.flatMap(b=>b.services),rides=bikes.flatMap(b=>b.rides),changes=bikes.flatMap(b=>b.history);
 const allParts=[...parts,...d.purchases.map(p=>p.part)];
 const noteCount=bikes.filter(b=>b.notes).length+documents.filter(x=>x.note).length+services.filter(x=>x.note).length+rides.filter(x=>x.note).length+changes.filter(x=>x.note).length+d.purchases.filter(x=>x.reviewNote).length+allParts.filter(x=>x.source?.note).length+d.groups.filter(x=>x.description).length;
 return [
  'Kartoteki rowerów: '+bikes.length+' (nazwy, dane techniczne, własne pola i pozycje). Numery ramy: '+bikes.filter(b=>b.serial).length+'.',
  'Części fabryczne: '+bikes.reduce((n,b)=>n+b.factory.length,0)+'; wpisy historii montażu i demontażu: '+changes.length+' (specyfikacje, parametry, źródła i odnośniki).',
  'Dokumenty: '+documents.length+' (tytuły, daty, odnośniki i opisy, bez plików PDF). Serwisy: '+services.length+' (terminy, wykonawcy, koszty, odnośniki). Aktywności: '+rides.length+' (daty, dystans, czas, źródło, urządzenie i odnośnik).',
  'Zakupy: '+d.purchases.length+' (części, ilości, decyzje, sprzedawcy, numery zamówień i daty). Grupy: '+d.groups.length+' (nazwy i opisy; logo nie jest wysyłane).',
  'Wypełnione pola uwag i opisów prywatnych: '+noteCount+'. Zapis obejmuje również ich treść. Rozwiń dokładną zawartość, jeżeli chcesz sprawdzić poszczególne wartości.'
 ];
}
export function createBikeAccountBridge({read,write,closeEntry=()=>{},lockUi=()=>{}}){
 let challenge=null,locked=false;
 const adapter=createBikeAccountsAdapter({read,write,closeEntry,authorizeSession:async supplied=>{
  if(!challenge||supplied!==challenge)return null;
  const verified=await supplied.verify();
  if(challenge!==supplied||!verified?.verified||verified.uid!==supplied.uid||!validUid(verified.uid))return null;
  return {userId:verified.uid};
 }});
 const readable=()=>{if(locked)throw Error('Dostęp do kartoteki wstrzymany na czas weryfikacji konta.');};
 const account=()=>{readable();if(adapter.currentScope().isGuest)throw Error('Ta operacja wymaga zweryfikowanego konta.');};
 function isAccountScope(uid){return validUid(uid)&&adapter.currentScope().scope===`account:${uid}`;}
 function setPrivateUiLocked(value){locked=!!value;lockUi(locked);}
 async function enterAccount(session,{authorizeSession,confirmed=false,backupConfirmed=false}={}){
  if(!confirmed||!backupConfirmed||!session?.verified||!validUid(session.uid)||typeof authorizeSession!=='function')throw Error('Zabezpiecz dane i potwierdź zweryfikowane konto.');
  if(!adapter.currentScope().isGuest&&!isAccountScope(session.uid))throw Error('Najpierw wyjdź z poprzedniego konta.');
  const ownChallenge={uid:session.uid,verify:authorizeSession};challenge=ownChallenge;
  try{const plan=await adapter.prepareScopeSwitch(ownChallenge);if(challenge!==ownChallenge)throw Error('Przełączanie anulowane.');const backup=plan.needsBackup?adapter.backupForScopeSwitch(plan):null;
   return adapter.switchScope(plan,{confirmed:true,backupConfirmed:true,backupId:backup?.backupId});
  }finally{if(challenge===ownChallenge)challenge=null;}
 }
 function exitAccount({forced=false,uid}={}){
  challenge=null;if(adapter.currentScope().isGuest)return adapter.currentScope();
  if(!forced||!isAccountScope(uid))throw Error('Poprzednie konto nie zostało jednoznacznie zweryfikowane do wyjścia.');
  return adapter.forceExitAccount(uid);
 }
 async function listRecords(){account();const start=adapter.currentScope();const rows=adapter.listRecords();const result=await Promise.all(rows.map(async row=>({...row,localId:await recordBackendId(row.id)})));account();adapter.ensureActive(start);return result;}
 async function getRecordPayload(localId){account();const start=adapter.currentScope();const row=(await listRecords()).find(r=>r.localId===localId);account();adapter.ensureActive(start);if(!row)throw Error('Rekord już nie jest dostępny.');return adapter.getRecordPayload(row.id);}
 function getLocalSnapshot(){readable();return adapter.getLocalSnapshot();}
 function getPrivateBackup(){readable();return adapter.getPrivateBackup();}
 function getSnapshotRecord(){account();return {localId:snapshotLocalId,kind:'snapshot',payload:getLocalSnapshot()};}
 function previewImport(snapshot,opts){account();return adapter.previewImport(snapshot,opts);}
 function makeImportBackup(plan){account();const backup=adapter.backupForImport(plan);return {...backup,snapshot:backup.data};}
 function applyImport(snapshot,{mode,plan,backup,confirmed=false,backupConfirmed=false}={}){account();return adapter.applyImportedSnapshot(snapshot,{mode,planId:plan?.planId,backupId:backup?.backupId,confirmed,backupConfirmed,expectedScope:plan?.scope});}
 const bridge=Object.freeze({snapshotLocalId,enterAccount,exitAccount,isAccountScope,setPrivateUiLocked,listRecords,getRecordPayload,getLocalSnapshot,getPrivateBackup,getSnapshotRecord,describeSnapshot:describeBikeSnapshot,previewImport,makeImportBackup,applyImport});
 return {adapter,bridge};
}
