import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as pdfjs from './pdf.min.mjs';
import {parseBikeIdentity,parseDocument} from './importer.mjs';
pdfjs.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',import.meta.url).href;
const document=await pdfjs.getDocument({data:new Uint8Array(fs.readFileSync('/tmp/moje-rowery-test-faktura.pdf')),isEvalSupported:false,useSystemFonts:false,disableFontFace:true,verbosity:0}).promise;
let source="",blank=0;
try{for(let i=1;i<=document.numPages;i++){const page=await document.getPage(i);const t=await page.getTextContent();let line="",y0=null;for(const x of t.items){if(typeof x.str!=="string")continue;let y=x.transform?.[5]??null;if(y0!==null&&y!==null&&Math.abs(y-y0)>2){source+=line.trim()+"\n";line=""}line+=(line?" ":"")+x.str;y0=y;if(x.hasEOL){source+=line.trim()+"\n";line="";y0=null}}source+=line.trim()+"\n";if(!t.items.some(x=>x.str?.trim()))blank++}}finally{await document.destroy()}
const p=parseBikeIdentity(source,["Trek"]);assert.equal(p.serial,"WTU123456789AB");assert.equal(p.frameSize,"L");assert.equal(p.year,"");const rows=parseDocument(source);assert(rows.some(x=>x.slot==="front-wheel"));assert(rows.some(x=>!x.slot&&x.raw.includes("niestandardowe")));assert.equal(blank,1);
console.log("PASS: synthetic two-page PDF, one text page + one no-text page; bike identity and recognized/unknown components confirmed.");
