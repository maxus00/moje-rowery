import test from "node:test";
import assert from "node:assert/strict";
import * as m from "./model.mjs";
import {parseDocument} from "./importer.mjs";
import {parseRideXML} from "./rides.mjs";
const bike=()=>m.addBike(m.empty(),{name:"TEST"});
const row=(slot,spec,note="synthetic")=>({slot,part:{spec},note});
test("batch import is atomic, normalizes duplicates and preserves catalog source",()=>{
 const b=bike();
 assert.throws(()=>m.importFactory(b.data,b.id,[row("saddle","one"),row("bad","bad")],"TEST"),/kategorię/);
 assert.equal(b.data.bikes[0].factory.length,0);
 const result=m.importFactory(b.data,b.id,[row("saddle","Test"),row("saddle"," Test  "),row("cassette","Other")],"TEST PDF");
 assert.equal(result.added,2);assert.equal(result.data.bikes[0].documents.length,1);
 assert.equal(result.data.bikes[0].factory[0].part.source.ref,"TEST PDF");
 assert.equal(result.data.bikes[0].factory[0].part.source.note,"synthetic");
 assert.equal(result.data.bikes[0].history.length,0);
 const duplicate=m.importFactory(result.data,b.id,[row("saddle","Test")],"TEST PDF");
 assert.equal(duplicate.added,0);assert.deepEqual(duplicate.data,result.data);
 assert.deepEqual(m.validate(JSON.parse(JSON.stringify(result.data))),result.data);
});
test("batch import performs all 300 synthetic proposals and retains old JSON shape",()=>{
 const b=bike();const n=m.importFactory(b.data,b.id,Array.from({length:300},(_,i)=>row("saddle","Test-"+i)),"TEST catalogue");
 assert.equal(n.added,300);assert.equal(n.data.schema,1);
 assert.deepEqual(m.factoryBaseline(n.data,b.id,"saddle"),n.data.bikes[0].factory);
 assert.deepEqual(m.validate(JSON.parse(JSON.stringify(n.data))),n.data);
});
test("identify bike plus source document is atomic on invalid document",()=>{
 const d=m.empty();
 assert.throws(()=>m.addBikeWithDocument(d,{name:"TEST"},{title:""}));assert.equal(d.bikes.length,0);
 const r=m.addBikeWithDocument(d,{name:"TEST"},{title:"TEST invoice",kind:"invoice"});
 assert.equal(r.data.bikes[0].id,r.id);assert.equal(r.data.bikes[0].documents.length,1);
});
test("dual provenance and tampered references rejected without redefining history",()=>{
 const b=bike(),f=m.addFactory(b.data,b.id,{slot:"saddle",state:"candidate",part:{spec:"Factory"}});
 const c=m.confirmFactory(f.data,b.id,f.id,{kind:"owner",ref:"Confirmed"});
 const p=m.addPurchase(c.data,{slot:"saddle",qty:1,state:"received",part:{spec:"Purchase"}});
 const i=m.install(p.data,b.id,"saddle",{factoryId:f.id});
 const malformed=structuredClone(i.data);malformed.bikes[0].history[0].purchaseId=p.id;
 assert.throws(()=>m.validate(malformed),/jedno źródło/);
 assert.equal(m.currentBySlot(i.data.bikes[0]).get("saddle").factoryId,f.id);
 assert.deepEqual(m.validate(i.data),i.data);
});
test("usage index counts historical purchases equally to reference implementation",()=>{
 const b=bike(),p=m.addPurchase(b.data,{slot:"cassette",qty:1,state:"received",part:{spec:"TEST"}});
 const i=m.install(p.data,b.id,"cassette",{purchaseId:p.id});
 const d=m.remove(i.data,b.id,"cassette");
 assert.equal(m.usedQuantities(d.data).get(p.id),1);assert.equal(m.usedQty(d.data,p.id),1);
 assert.equal(m.currentBySlot(d.data.bikes[0]).get("cassette").type,"remove");
});
test("real source line references survive blank rows",()=>{
 const rows=parseDocument("\n\nSiodło: TEST\n\nKoło przednie: TEST");
 assert.deepEqual(rows.map(x=>x.line),[3,5]);
});
test("Trek exact catalogue handles decimal comma",()=>{
 const b=bike();const r=m.editBike(b.data,b.id,{name:"TEST",brand:"Trek",model:"Rail 9,8 XT Gen 3",year:"2022"});
 assert.equal(m.catalogLookup(r.data.bikes[0]).exact.url.includes("/35579/"),true);
});
test("GPX missing coordinate does not become zero; track segments preserve gap semantics",()=>{
 // Minimal deterministic test tree intentionally mirrors browser DOMParser methods.
 const el=(localName,attrs={},children=[],textContent="")=>({localName,children,textContent,getAttribute:key=>attrs[key]??null});
 const pt=(lat,lon,t)=>el("trkpt",{lat,lon},[el("time",{},[],t)]);
 const points=[pt("50","20","2026-01-01T10:00:00Z"),pt("","20","2026-01-01T10:01:00Z"),pt("50","20.01","2026-01-01T10:02:00Z"),pt("50","20.02","2026-01-01T10:03:00Z")];
 const root=el("gpx",{},[el("trk",{},[el("trkseg",{},points)])]);
 class Parser{parseFromString(){return {documentElement:root,getElementsByTagName:()=>[]}}}
 const [r]=parseRideXML("<gpx/>","synthetic.gpx",Parser);
 assert.equal(r.km,0.71);assert.equal(r.minutes,3);assert.ok(!("coordinates" in r));
});
