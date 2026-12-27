import {test} from 'node:test';import assert from 'node:assert/strict';
import {empty,addBike,addFactory,addPurchase,install,addDocument,saveService,addRide,saveGroup} from './model.mjs';import {createBikeAccountBridge} from './accounts-bike-bridge.mjs';
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';const verified=uid=>({id:uid,uid,userId:uid,verified:true});
function fixture(name,serial='PRIVATE-SERIAL-TEST'){let r=addBike(empty(),{name,brand:'Marka A',model:'Model X',serial,notes:'PRIVATE-NOTE',drive:'classic',kind:'mtb'}),id=r.id,d=r.data;
 r=addPurchase(d,{slot:'cassette',qty:1,state:'received',part:{maker:'Marka B',model:'Kaseta C',code:'KAT-1',spec:'cena 123 PLN',parameters:[{title:'zębatki',value:'10–51',unit:'T'}],source:{kind:'owner',ref:'PRIVATE-RECEIPT'}},merchant:'PRIVATE-STORE',orderRef:'PRIVATE-ORDER'});d=install(r.data,id,'cassette',{purchaseId:r.id,note:'PRIVATE-MONT'}).data;d=addFactory(d,id,{slot:'cassette',state:'candidate',part:{maker:'Marka B',model:serial,code:'CAT-1',source:{kind:'catalogue',ref:'PRIVATE-CATALOG'}}}).data;
 d=addDocument(d,id,{title:'Prywatna faktura',ref:'PRIVATE-URL',note:'PRIVATE-DOC'}).data;d=saveService(d,id,{title:'Serwis testowy',slot:'cassette',cost:'123 zł',note:'PRIVATE-SERVICE'}).data;d=addRide(d,id,{started:'2026-01-01T10:00:00Z',km:15,minutes:60,note:'PRIVATE-RIDE'}).data;d=saveGroup(d,{name:'TEST',description:'opis grupy',logo:'data:image/png;base64,AAAA'}).data;return d;}
function make(data=fixture('Guest')){let local=data,locks=[],writes=[];const {bridge,adapter}=createBikeAccountBridge({read:()=>local,write:(d,meta)=>{local=d;writes.push(meta)},lockUi:x=>locks.push(x)});return {bridge,adapter,local:()=>local,locks,writes,getScope:()=>adapter.currentScope()};}
const enter=(bridge,id,auth=async()=>verified(id))=>bridge.enterAccount(verified(id),{authorizeSession:auth,confirmed:true,backupConfirmed:true});
function imp(bridge,snapshot,mode='merge'){const plan=bridge.previewImport(snapshot,{mode});const backup=bridge.makeImportBackup(plan);bridge.applyImport(snapshot,{mode,plan,backup,confirmed:true,backupConfirmed:true});return backup;}
test('Configured bridge requires actual provider verified uid and confirmation, guest snapshot remains private local',async()=>{const x=make();await assert.rejects(enter(x.bridge,A,async()=>verified(B)),/Nie zweryfikowano/);await assert.rejects(x.bridge.enterAccount(verified(A),{confirmed:true,backupConfirmed:true}),/zweryfikowane/);assert.equal(x.adapter.currentScope().isGuest,true);assert.equal(x.local().bikes[0].name,'Guest');await assert.rejects(x.bridge.listRecords(),/zweryfikowanego/);});
test('Verified import is separate, backup explicit, full local logo preserved',async()=>{const x=make();await enter(x.bridge,A);assert.equal(x.local().bikes.length,0);const incoming=fixture('A');const p=x.bridge.previewImport(incoming,{mode:'merge'});const saved=x.bridge.makeImportBackup(p);assert.equal(saved.snapshot.bikes.length,0);assert.throws(()=>x.bridge.applyImport(incoming,{mode:'merge',plan:p,backup:saved}),/Potwierdź/);x.bridge.applyImport(incoming,{mode:'merge',plan:p,backup:saved,confirmed:true,backupConfirmed:true});assert.equal(x.local().bikes[0].name,'A');assert.match(x.bridge.getPrivateBackup().groups[0].logo,/^data:image/);assert.equal(x.bridge.getSnapshotRecord().payload.data.groups[0].logo,'');assert.equal(x.bridge.getSnapshotRecord().localId,'garage:v1');});
test('Force exit immediately restores guest; locked API cannot expose private records; detached same-account draft only',async()=>{const x=make();await enter(x.bridge,A);imp(x.bridge,fixture('A'));x.bridge.setPrivateUiLocked(true);assert.throws(()=>x.bridge.getLocalSnapshot(),/wstrzymany/);await assert.rejects(x.bridge.listRecords(),/wstrzymany/);x.bridge.exitAccount({forced:true,uid:A});assert.equal(x.local().bikes[0].name,'Guest');x.bridge.setPrivateUiLocked(false);assert.equal(x.bridge.getPrivateBackup().bikes[0].name,'Guest');await enter(x.bridge,B);assert.equal(x.local().bikes.length,0);imp(x.bridge,fixture('B'));x.bridge.exitAccount({forced:true,uid:B});await enter(x.bridge,A);assert.equal(x.local().bikes[0].name,'A');assert.equal(x.writes.at(-1).restoredDetached,true);x.bridge.exitAccount({forced:true,uid:A});await enter(x.bridge,B);assert.equal(x.local().bikes[0].name,'B');});
test('Safe technical records use canonical SQL fields and never include private owner data',async()=>{const x=make();await enter(x.bridge,A);imp(x.bridge,fixture('PRIVATE-OWNER-NAME'));const records=await x.bridge.listRecords();assert.equal(records.length,3);for(const r of records){const p=await x.bridge.getRecordPayload(r.localId);const raw=JSON.stringify(p);assert.doesNotMatch(raw,/PRIVATE|123 PLN|123 zł/);assert.ok(!('serial' in p));assert.ok(!('source' in p));if(r.kind==='bike')assert.ok(Array.isArray(p.components));if(r.provenance==='installed'){assert.equal(p.partNumber,'KAT-1');assert.equal(p.specification,undefined);assert.equal(p.dimensions,'zębatki: 10–51: T');}if(r.provenance==='catalogue-candidate')assert.equal(p.model,undefined);}});
test('Stale plan or auth transition prevents import into another account; signout can occur mid-verification',async()=>{const x=make();await enter(x.bridge,A);const snap=fixture('A'),p=x.bridge.previewImport(snap,{mode:'merge'}),backup=x.bridge.makeImportBackup(p);x.bridge.exitAccount({forced:true,uid:A});await enter(x.bridge,B);assert.throws(()=>x.bridge.applyImport(snap,{mode:'merge',plan:p,backup,confirmed:true,backupConfirmed:true}),/zmieniona/);x.bridge.exitAccount({forced:true,uid:B});let go;const deferred=new Promise(r=>go=r);const pending=enter(x.bridge,A,()=>deferred);x.bridge.exitAccount({forced:true,uid:A});go(verified(A));await assert.rejects(pending,/zweryfikowano|anulowane/);assert.equal(x.getScope().isGuest,true);});

test('Full snapshot preview describes private content, not merely matching visible title',async()=>{
 const x=make();await enter(x.bridge,A);
 const initial=addBike(empty(),{name:'Taka sama nazwa'}).data;imp(x.bridge,initial);
 const before=x.bridge.getSnapshotRecord().payload;
 const beforeSummary=x.bridge.describeSnapshot(before).join(' ');
 // The same visible title now covers a serial, note and unrelated private data.
 const edited=fixture('Taka sama nazwa');imp(x.bridge,edited,'replace');
 const after=x.bridge.getSnapshotRecord().payload;
 const afterSummary=x.bridge.describeSnapshot(after).join(' ');
 assert.match(beforeSummary,/Numery ramy: 0/);
 assert.match(afterSummary,/Numery ramy: 1/);
 assert.match(afterSummary,/Dokumenty: 1/);
 assert.match(afterSummary,/Serwisy: 1/);
 assert.match(afterSummary,/Aktywności: 1/);
 assert.match(afterSummary,/Zakupy: 1/);
 assert.match(afterSummary,/Grupy: 1/);
 assert.match(afterSummary,/Wypełnione pola uwag i opisów prywatnych: [1-9]/);
 assert.match(afterSummary,/logo nie jest wysyłane/);
 assert.equal(after.data.groups[0].logo,'');
 assert.equal(after.data.bikes[0].notes,'PRIVATE-NOTE');
 assert.equal(x.bridge.describeSnapshot(before).join(' '),beforeSummary,'must describe frozen previous payload, not current local data');
});
