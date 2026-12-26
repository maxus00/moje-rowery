import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from './model.mjs';
import {parseDocument,readProposals,parseBikeIdentity} from './importer.mjs';
test('new user: synthetic invoice -> review -> add bike, no previous user records',()=>{
 const data=m.empty();assert.equal(data.bikes.length,0);assert.equal(data.groups.length,0);
 const p=parseBikeIdentity("Faktura 12.06.2026\nRower używany Trek Rail TEST rozmiar L 750Wh WTU123456789AB\n",["Trek","Giant"]);
 assert.equal(p.model,"Rail TEST");assert.equal(p.frameSize,"L");assert.equal(p.serial,"WTU123456789AB");assert.equal(p.year,"");assert.equal(p.drive,"electric");
 const r=m.addBike(data,{name:"TEST bike",brand:p.brand,model:p.model,frameSize:p.frameSize,serial:p.serial,drive:p.drive,kind:"mtb"});
 assert.equal(r.data.bikes.length,1);assert.equal(r.data.bikes[0].factory.length,0);assert.equal(r.data.bikes[0].history.length,0);
});
test('recognized lines, unknown rows and ambiguous pair are not lost',()=>{
 const rows=parseDocument("Frame: TEST carbon\nKoło przednie: TEST RW 29 15x110\nTarcza hamulcowa: 203 mm\nWłasny czujnik: Model ABC\nSeatpost\nTEST dropper 170 mm");
 assert.equal(rows.length,5);assert.equal(rows[1].slot,"front-wheel");assert.equal(rows[2].slot,"");assert.equal(rows[3].slot,"");assert.equal(rows[4].slot,"seatpost");
});
test('blank card -> import proposals -> explicitly confirm current part -> replace -> spare -> backup restore',()=>{
 let r=m.addBike(m.empty(),{name:"Giant TEST",brand:"Giant",model:"TEST",drive:"classic",kind:"gravel"}),d=r.data,bid=r.id;
 const rows=parseDocument("Front wheel: TEST 700C\nSiodło: TEST 145 mm\nDziwny element: test");
 for(const row of rows.filter(x=>x.slot))d=m.addFactory(d,bid,{slot:row.slot,state:"candidate",part:{spec:row.spec,source:{kind:"catalogue",ref:"synthetic spec"}}}).data;
 assert.equal(d.bikes[0].factory.length,2);assert.equal(m.current(d,bid,"front-wheel"),null);
 const f=d.bikes[0].factory.find(x=>x.slot==="saddle");
 d=m.confirmFactory(d,bid,f.id,{kind:"owner",ref:"physical confirmation"}).data;
 let first=m.install(d,bid,"saddle",{factoryId:f.id,data:""});const replaced=m.install(first.data,bid,"saddle",{part:{model:"TEST new saddle",source:{kind:"owner"}}});
 const spare=m.addSpareFromHistory(replaced.data,bid,first.id);assert.equal(spare.data.purchases[0].disposition,"spare");
 assert.deepEqual(m.validate(JSON.parse(JSON.stringify(spare.data))),spare.data);
});
test('AI imports are only proposals; unknown categories and invalid input checked',()=>{
 let p=readProposals(JSON.stringify({schema:"bike-proposals-1",items:[{slot:"front-wheel",model:"TEST"},{slot:"hacked",raw:"Manual review"}]}),m.SLOTS);
 assert.equal(p[0].slot,"front-wheel");assert.equal(p[1].slot,"");assert.equal(p[1].spec,"Manual review");
 assert.throws(()=>readProposals('{"schema":"bad","items":[]}',m.SLOTS));
 assert.throws(()=>parseDocument("x".repeat(150001)));
});
test("private group card retained with safe logo, not real members",()=>{
 let g=m.saveGroup(m.empty(),{name:"TEST CLUB",description:"demo",logo:"data:image/png;base64,AAAA"});assert.equal(g.data.groups.length,1);assert.throws(()=>m.saveGroup(g.data,{name:"bad",logo:"data:image/svg+xml;base64,AAAA"}));
});
test("rewind cannot restore a part also in reserve",()=>{
 let r=m.addBike(m.empty(),{name:"test"}),b=r.id;let a=m.install(r.data,b,"saddle",{part:{model:"old",source:{kind:"owner"}}});let x=m.install(a.data,b,"saddle",{part:{model:"new",source:{kind:"owner"}}});let y=m.addSpareFromHistory(x.data,b,a.id);assert.throws(()=>m.rewindLast(y.data,b,"saddle",x.id));
});
