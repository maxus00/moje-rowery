import {readFile,mkdtemp,writeFile,rm,copyFile} from 'node:fs/promises';import {join,dirname,resolve} from 'node:path';import {tmpdir} from 'node:os';import {fileURLToPath,pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const originalTimer=globalThis.setTimeout;
globalThis.setTimeout=(fn,ms,...args)=>{const t=originalTimer(fn,ms,...args);if(ms>=30000)t.unref?.();return t;};
const base=dirname(fileURLToPath(import.meta.url));const h=await readFile(resolve(base,'../index.html'),'utf8');const match=h.match(/<script type="module">\n([\s\S]+)\n<\/script>/);assert.ok(match);
// Minimal DOM test harness executes the actual distributed bundle and simulates
// user-triggered form/change callbacks. This is not a layout or browser test.
class Node{constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.attributes={};this._text='';this.value='';this.checked=false;this.disabled=false;this.open=false;this.parent=null;this.files=[];this.type='';this.listeners={};this.hidden=false;this.inert=false;}get ownerDocument(){return globalThis.document}get isConnected(){return true}addEventListener(k,fn){this.listeners[k]=fn}appendChild(child){this.append(child);return child}append(...xs){for(const x of xs){if(typeof x==='string'){const n=new Node('#text');n._text=x;this.append(n);continue;}x.parent=this;this.children.push(x);if(this.tagName==='SELECT'&&x.tagName==='OPTION'&&this.children.length===1)this.value=x.value;}}replaceChildren(...v){this.children=[];this._text='';this.append(...v);}set textContent(v){this._text=String(v??'');this.children=[];}get textContent(){return this._text+this.children.map(x=>x.textContent).join('');}setAttribute(k,v){this.attributes[k]=String(v)}querySelectorAll(sel){const nodes=this.desc();if(sel==='input[data-share-field]:checked')return nodes.filter(n=>n.tagName==='INPUT'&&Object.hasOwn(n.dataset,'shareField')&&n.checked);if(sel==='[data-tab]')return nodes.filter(n=>Object.hasOwn(n.dataset,'tab'));return [];}desc(){return this.children.flatMap(n=>[n,...n.desc()]);}showModal(){this.open=true}close(){this.open=false}remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)}async click(){if(this.disabled)return;await this.onclick?.({target:this});await this.listeners.click?.({target:this});}focus(){}select(){}}
const root=new Node('body');const initial=new Map();for(const m of h.slice(0,match.index).matchAll(/<([\w-]+)[^>]*\sid="([\w-]+)"[^>]*>/g)){const n=new Node(m[1]);n.id=m[2];n.disabled=/\bdisabled(?:\s|>|=)/.test(m[0]);initial.set(n.id,n);root.append(n);}
// Dialog fields are nested dynamically; their children aren't duplicated.
for(const m of h.matchAll(/<button[^>]*data-tab="([\w-]+)"[^>]*>/g)){const n=new Node('button');n.dataset.tab=m[1];root.append(n);}
globalThis.document={body:root,head:new Node('head'),createTextNode:t=>{const n=new Node('#text');n._text=String(t);return n;},createElement:t=>new Node(t),getElementById:id=>initial.get(id)||root.desc().find(n=>n.id===id)||null,querySelectorAll:s=>root.querySelectorAll(s)};
globalThis.Option=class extends Node{constructor(text,value){super('option');this.textContent=text;this.value=value;}};
globalThis.FormData=class {constructor(){this.entries=initial.get('fields').desc().filter(n=>n.name&&['INPUT','SELECT','TEXTAREA'].includes(n.tagName)).map(n=>[n.name,n.value]);}[Symbol.iterator](){return this.entries[Symbol.iterator]();}};
const listeners=new Map();
globalThis.window={addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name)}};
globalThis.localStorage=new Proxy({}, {get(){throw Error("No local persistence permitted");},set(){throw Error("No local persistence permitted");}});
globalThis.sessionStorage=globalThis.localStorage;
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {resolve,promise}};
const dir=await mkdtemp(join(tmpdir(),"bike-audit-dom-"));
try{
 const file=join(dir,"bundle.mjs");
 for(const asset of ["pdf.min.mjs","pdf.worker.min.mjs"])await copyFile(resolve(base,"../"+asset),join(dir,asset));
 globalThis.location={href:pathToFileURL(file).href};
 await writeFile(file,match[1]+"\nexport {data,empty,addBike,extractLocalDocument,backupBlob};");
 const m=await import(pathToFileURL(file));
 const $=id=>document.getElementById(id);
 const submit=()=>$("form").onsubmit({preventDefault(){},target:$("form")});
 const btn=(title,root=$("view"))=>{const b=root.desc().find(n=>n.tagName==="BUTTON"&&n.textContent===title);assert.ok(b,title);return b;};
 const tab=name=>document.querySelectorAll("[data-tab]").find(n=>n.dataset.tab===name);
 assert.equal(listeners.has("beforeunload"),false);
 await $("demo").click();assert.equal(listeners.has("beforeunload"),true);assert.match($("backup-state").textContent,/Zmiany/);
 // Explicit import replacement required; old data remain intact if refused.
 const replacement=m.addBike(m.empty(),{name:"SYNTHETIC REPLACEMENT"}).data;
 const event={target:$("file")};event.target.files=[{size:1024,text:async()=>JSON.stringify(replacement)}];
 await $("file").onchange(event);assert.equal($("field-mode").value,"merge");
 $("field-mode").value="replace";submit();await new Promise(r=>setImmediate(r));
 assert.equal($("modalTitle").textContent,"Sprawdź zastąpienie kartoteki");
 assert.equal(btn("Zabezpiecz obecną kartotekę (JSON)",$("fields")).type,"button");
 submit();assert.match($("error").textContent,/Potwierdź|kopię/);assert.match(m.data.bikes[0].name,/TEST/);
 await btn("Zabezpiecz obecną kartotekę (JSON)",$("fields")).click();$("import-backup-confirmed").checked=true;submit();assert.equal(m.data.bikes[0].name,"SYNTHETIC REPLACEMENT");
 assert.equal(listeners.has("beforeunload"),true); // explicit sync or backup still needed for new session
 // Invalid JSON must never clear/replace the current memory session.
 event.target.files=[{size:15,text:async()=>"{not json"}];await $("file").onchange(event);
 assert.match($("status").textContent,/Nie wczytano/);assert.equal(m.data.bikes.length,1);
 // A canceled invoice read may not populate or re-enable a completely different modal.
 await $("identify-bike").click();
 const f=$("fields").desc().find(n=>n.type==="file"),pending=deferred();
 f.files=[{name:"old.txt",size:5,text:()=>pending.promise}];
 const reading=f.onchange();assert.equal($("submit").disabled,true);
 await $("cancel").click();await $("add-bike").click();
 assert.equal($("submit").disabled,false);$("field-name").value="NEW BIKE FORM";
 pending.resolve("Rower Trek WRONG");await reading;
 assert.equal($("field-name").value,"NEW BIKE FORM");assert.equal($("modalTitle").textContent,"Nowy rower");await $("cancel").click();
 // Two overlapping reads in specification view: last requested file wins, with its source.
 await tab("import").click();assert.equal($("filter").disabled,true);
 const specFile=$("view").desc().find(n=>n.type==="file"),older=deferred(),newer=deferred();
 specFile.files=[{name:"old.txt",size:200,text:()=>older.promise}];const oldRead=specFile.onchange();
 specFile.files=[{name:"new.txt",size:200,text:()=>newer.promise}];const newRead=specFile.onchange();
 newer.resolve("Siodło: NEW PART");await newRead;older.resolve("Siodło: OLD PART");await oldRead;
 assert.equal($("importText").value,"Siodło: NEW PART");
 await btn("Rozpoznaj pozycje").click();assert.ok($("view").textContent.includes("NEW PART"));
 $("importText").value="Siodło: edited";$("importText").oninput();assert.ok(!$("view").textContent.includes("NEW PART"));
 await btn("Rozpoznaj pozycje").click();
 await btn("Dodaj zaznaczone jako propozycje fabryczne").click();
 assert.equal(m.data.bikes[0].factory[0].part.spec,"edited");assert.equal(m.data.bikes[0].factory[0].part.source.ref,"new.txt");
 assert.equal(m.data.bikes[0].history.length,0);
 assert.equal(listeners.has("beforeunload"),true);
 // Both local text and actual PDF paths use the shared extractor. Build a small ASCII PDF
 // in-memory, not from any real invoice.
 const stream="BT /F1 14 Tf 50 700 Td (Saddle: TEST) Tj ET";
 const objs=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> >>"];
 let pdf="%PDF-1.4\n";const offsets=[];
 for(let i=0;i<objs.length;i++){offsets.push(pdf.length);pdf+=(i+1)+" 0 obj\n"+objs[i]+"\nendobj\n";}
 const xref=pdf.length;pdf+="xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n"+offsets.map(x=>String(x).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+(objs.length+1)+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
 const bytes=new TextEncoder().encode(pdf);const got=await m.extractLocalDocument({name:"synthetic.pdf",size:bytes.length,arrayBuffer:async()=>bytes.buffer});
 assert.match(got.content,/Saddle: TEST/);assert.equal(got.blank,1);
 await assert.rejects(m.extractLocalDocument({name:"oversize.txt",size:15e6+1}),/Limit/);
 await assert.rejects(m.extractLocalDocument({name:"oversize.txt",size:100,text:async()=>"x".repeat(150001)}),/maksymalnie/);
 assert.throws(()=>m.backupBlob({x:"x".repeat(16*1024*1024)}),/16 MiB/);
 console.log("PASS actual bundle: backup replacement confirmation, dirty warning without storage, atomic import, stale file and modal guards, true shared PDF extraction + blank-page detection and bounds.");
}finally{await rm(dir,{recursive:true,force:true})}
