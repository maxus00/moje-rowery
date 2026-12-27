import {readFile,mkdtemp,writeFile,rm,copyFile} from 'node:fs/promises';import {join,dirname,resolve} from 'node:path';import {tmpdir} from 'node:os';import {fileURLToPath,pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const base=dirname(fileURLToPath(import.meta.url));const h=await readFile(resolve(base,'../index.html'),'utf8');const match=h.match(/<script type="module">\n([\s\S]+)\n<\/script>/);assert.ok(match);
// Minimal DOM test harness executes the actual distributed bundle and simulates
// user-triggered form/change callbacks. This is not a layout or browser test.
class Node{constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.attributes={};this._text='';this.value='';this.checked=false;this.disabled=false;this.open=false;this.parent=null;this.files=[];this.type='';this.listeners={};this.hidden=false;this.paused=true;this.currentTime=0;this.ended=false;this.seeking=false;this.playbackRate=1;this.inert=false;this.src="";this.playCalls=0;this.pauseCalls=0;this.loadCalls=0;}get ownerDocument(){return globalThis.document}get isConnected(){return true}addEventListener(k,fn){(this.listeners[k]??=[]).push(fn)}removeEventListener(k,fn){this.listeners[k]=this.listeners[k]?.filter(x=>x!==fn)}emit(k){for(const f of this.listeners[k]??[])f({type:k,currentTarget:this})}appendChild(child){this.append(child);return child}append(...xs){for(const x of xs){if(typeof x==='string'){const n=new Node('#text');n._text=x;this.append(n);continue;}x.parent=this;this.children.push(x);if(this.tagName==='SELECT'&&x.tagName==='OPTION'&&this.children.length===1)this.value=x.value;}}replaceChildren(...v){this.children=[];this._text='';this.append(...v);}set textContent(v){this._text=String(v??'');this.children=[];}get textContent(){return this._text+this.children.map(x=>x.textContent).join('');}setAttribute(k,v){this.attributes[k]=String(v)}querySelectorAll(sel){const nodes=this.desc();if(sel==='input[data-share-field]:checked')return nodes.filter(n=>n.tagName==='INPUT'&&Object.hasOwn(n.dataset,'shareField')&&n.checked);if(sel==='[data-tab]')return nodes.filter(n=>Object.hasOwn(n.dataset,'tab'));return [];}desc(){return this.children.flatMap(n=>[n,...n.desc()]);}showModal(){this.open=true}close(){this.open=false;this.emit('close')}removeAttribute(key){if(key==="src")this.src="";delete this.attributes[key]}play(){this.playCalls++;this.paused=false;queueMicrotask(()=>this.emit('playing'));return Promise.resolve()}pause(){this.pauseCalls++;this.paused=true;this.emit('pause')}load(){this.loadCalls++;this.currentTime=0;this.emit('emptied')}remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)}async click(){if(this.disabled)return;const p=this.onclick?.({target:this});this.emit('click');await p;}focus(){}select(){}}
const root=new Node('body');const initial=new Map();for(const m of h.slice(0,match.index).matchAll(/<([\w-]+)[^>]*\sid="([\w-]+)"[^>]*>/g)){const n=new Node(m[1]);n.id=m[2];n.disabled=/\bdisabled(?:\s|>|=)/.test(m[0]);initial.set(n.id,n);root.append(n);}
// Dialog fields are nested dynamically; their children aren't duplicated.
for(const m of h.matchAll(/<button[^>]*data-tab="([\w-]+)"[^>]*>/g)){const n=new Node('button');n.dataset.tab=m[1];root.append(n);}
globalThis.document={body:root,head:new Node('head'),createTextNode:t=>{const n=new Node('#text');n._text=String(t);return n;},createElement:t=>new Node(t),getElementById:id=>initial.get(id)||root.desc().find(n=>n.id===id)||null,querySelectorAll:s=>root.querySelectorAll(s)};
globalThis.Option=class extends Node{constructor(text,value){super('option');this.textContent=text;this.value=value;}};
globalThis.FormData=class {constructor(){this.entries=initial.get('fields').desc().filter(n=>n.name&&['INPUT','SELECT','TEXTAREA'].includes(n.tagName)).map(n=>[n.name,n.value]);}[Symbol.iterator](){return this.entries[Symbol.iterator]();}};

const stored=new Map();
globalThis.localStorage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)};
const $=id=>document.getElementById(id);
const dir=await mkdtemp(join(tmpdir(),"bike-compact-dom-"));
try {
 const file=join(dir,"bundle.mjs");
 await writeFile(file,match[1]+"\nexport {data,empty,workspaceMode,tab,initTutorial,render};");
 const m=await import(pathToFileURL(file));
 const v=$("tutorial-video"),modal=$("tutorial-modal");
 // Enter through actual distributed markup, then import the actual external narration script.
 const nsrc=h.match(/<script type="module" src="(\.\/tutorial-narration\.mjs\?v=[a-f0-9]+)"><\/script>/);
 assert.ok(nsrc);assert.match(h,/data-tutorial-narration="bike"/);assert.match(h,/data-tutorial-play/);
 assert.match(h,/data-tutorial-voice-toggle/);assert.match(h,/data-tutorial-voice-status/);assert.match(h,/role="status" aria-live="polite"/);
 const toggle=new Node('button'),status=new Node('p');modal.dataset.tutorialNarration='bike';
 modal.querySelector=sel=>({'video':v,'[data-tutorial-play]':$('tutorial-play'),'[data-tutorial-voice-toggle]':toggle,'[data-tutorial-voice-status]':status})[sel]??null;
 globalThis.document.querySelector=sel=>sel==='[data-tutorial-narration]'?modal:null;
 let spoken=[],canceled=0,active=null;
 globalThis.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
 globalThis.speechSynthesis={speaking:false,pending:false,getVoices:()=>[{lang:'pl-PL',localService:true,name:'Fikcyjny polski lokalny'}],speak(u){spoken.push(u);active=u;this.speaking=true;u.onstart?.()},cancel(){canceled++;const old=active;active=null;this.speaking=false;old?.onerror?.({error:'canceled'})}};
 const narration=await import(pathToFileURL(resolve(base,'../tutorial-narration.mjs')));
 assert.equal(spoken.length,0);assert.equal(toggle.attributes['aria-pressed'],'true');

 assert.equal(m.workspaceMode,"compact");assert.equal($("full-tabs").hidden,true);
 assert.equal($("module-select").children.length,13);
 assert.equal(modal.open,true);assert.equal(v.src,"");assert.equal(v.playCalls,0);
 assert.equal(stored.get("moje-rowery.ui.tutorial.v1"),"seen");
 await $("tutorial-play").click();assert.equal(v.src,"./tutorial.mp4");assert.equal(v.playCalls,1);assert.equal(spoken.length,1);assert.equal(spoken[0].text,narration.tutorialCueSets.bike[0].text);assert.match(status.textContent,/Polski lektor/);await toggle.click();assert.equal(active,null);assert.equal(toggle.attributes['aria-pressed'],'false');await toggle.click();assert.equal(spoken.length,2);
 await $("tutorial-close").click();assert.equal(modal.open,false);assert.equal(v.src,"");assert.ok(v.pauseCalls);assert.equal(active,null);assert.ok(canceled>=2);const closed=spoken.length;v.emit('playing');assert.equal(spoken.length,closed);
 m.initTutorial();assert.equal(modal.open,false); // persisted once-only marker
 $("help").click();assert.equal($("modal").open,true);
 const replay=$("fields").desc().find(n=>n.tagName==="BUTTON"&&n.textContent==="▶ Obejrzyj samouczek");
 assert.ok(replay);await replay.click();assert.equal(modal.open,true);assert.equal(v.src,"");
 await $("tutorial-play").click();assert.equal(spoken.length,closed+1);v.onerror();v.emit('error');assert.equal(active,null);assert.match($("tutorial-status").textContent,/Nie udało/);assert.equal($("tutorial-cover").hidden,false);
 $("tutorial-close").click();
 $("demo").click();const snapshot=JSON.stringify(m.data);
 let cards=$("view").desc().filter(n=>n.tagName==="ARTICLE").length;assert.equal(cards,1);
 assert.match($("view").textContent,/Fabryczna – przyjęta domyślnie/);
 assert.equal($("view").desc().filter(n=>n.tagName==="DETAILS").every(n=>!n.open),true);
 $("show-all").click();const more=$("view").desc().filter(n=>n.tagName==="ARTICLE").length;assert.ok(more>cards);$("show-all").click();
 $("mode-full").click();assert.equal($("compact-nav").hidden,true);assert.equal($("full-tabs").hidden,false);assert.ok($("view").desc().filter(n=>n.tagName==="ARTICLE").length>cards);
 $("mode-compact").click();assert.equal($("full-tabs").hidden,true);assert.equal($("view").desc().filter(n=>n.tagName==="ARTICLE").length,cards);
 $("module-select").onchange({target:{value:"import"}});assert.equal(m.tab,"import");assert.equal($("section-tools").hidden,true);
 const entry=$("importText");entry.value="Koło przednie: SYNTHETIC";
 $("mode-full").click();assert.equal($("importText"),entry);assert.equal(entry.value,"Koło przednie: SYNTHETIC");
 $("mode-compact").click();assert.equal($("importText"),entry);
 $("module-select").onchange({target:{value:"current"}});assert.equal(m.tab,"current");
 $("filter").value="koło przednie";$("filter").oninput({target:$("filter")});assert.match($("view").textContent,/Koło przednie/i);
 assert.equal(JSON.stringify(m.data),snapshot);
 assert.deepEqual([...stored.keys()].sort(),["moje-rowery.ui.mode.v1","moje-rowery.ui.tutorial.v1"]);
 globalThis.localStorage=new Proxy({}, {get(){throw Error("blocked storage")}});m.initTutorial();assert.equal(modal.open,true);$("tutorial-close").click();assert.equal(modal.open,false);assert.equal(JSON.stringify(m.data),snapshot);
 console.log("PASS actual bundle: first-run, dismiss/reopen, load-on-play, optional narration and close/error stop, video error, storage denied, 13 sections, content disclosure, mode switch and no draft/cartoteka mutation");
}finally{await rm(dir,{recursive:true,force:true})}
