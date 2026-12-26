import {readFile,mkdtemp,writeFile,rm,copyFile} from 'node:fs/promises';import {join,dirname,resolve} from 'node:path';import {tmpdir} from 'node:os';import {fileURLToPath,pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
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
const dir=await mkdtemp(join(tmpdir(),'bike-dom-'));try{
 const file=join(dir,'bundle.mjs');await writeFile(file,match[1]+'\nexport {data,empty,addBike,addFactory,install,render};');const module=await import(pathToFileURL(file));
 const $=id=>document.getElementById(id); const submit=()=>$( "form").onsubmit({preventDefault(){},target:$( "form")});
 const btn=(title,root=$('view'))=>{const b=root.desc().find(n=>n.tagName==='BUTTON'&&n.textContent===title);assert.ok(b,title);return b;};
 await $('demo').click();
 assert.match($('view').textContent,/Fabryczna – przyjęta domyślnie/);assert.match($('view').textContent,/TEST-A/);
 assert.equal(module.data.bikes[0].history.length,0);
 await btn("Potwierdź / popraw część").click();
 assert.equal($('field-maker').value,'Przykład');assert.equal($('field-model').value,'Wariant A');assert.equal($('field-code').value,'TEST-A');assert.match($('field-spec').value,/Przykładowy suport/);assert.equal($('field-ref').value,'');
 $('cancel').click();
 await btn("Wymień / wpisz rzeczywistą część").click();$('field-choice').value='f:'+module.data.bikes[0].factory[0].id;submit();await new Promise(r=>setImmediate(r));
 assert.equal($('field-code').value,'TEST-A');assert.equal($('field-model').value,'Wariant A');assert.equal($('field-kind').value,'owner');$('cancel').click();

 await btn("Usuń pozycję fabryczną").click();assert.match($('modalTitle').textContent,/Usuń jedną/);assert.match($('fields').textContent,/TEST-A/);
 $('cancel').click();assert.equal(module.data.bikes[0].factory.length,1);
 await btn("Usuń pozycję fabryczną").click();submit();
 assert.equal(module.data.bikes[0].factory.length,0);assert.equal(module.data.purchases.length,1);assert.equal(module.data.bikes[0].history.length,0);
 assert.doesNotMatch($('view').textContent,/TEST-A/);
 console.log('PASS actual bundle: automatic catalogue display, individual deletion, cancel, unchanged purchases and history');
}finally{await rm(dir,{recursive:true,force:true});}
