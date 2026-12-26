import assert from 'node:assert/strict';
import * as pdfjs from '../pdf.min.mjs';
import {parseBikeIdentity,parseDocument} from './importer.mjs';
pdfjs.GlobalWorkerOptions.workerSrc=new URL('../pdf.worker.min.mjs',import.meta.url).href;
// Synthetic two-page PDF constructed here so the test is reproducible anywhere.
const stream="BT /F1 14 Tf 50 700 Td (Trek TEST) Tj 0 -24 Td (Frame size: L) Tj 0 -24 Td (Serial number: WTU123456789AB) Tj 0 -24 Td (Front wheel: TEST) Tj 0 -24 Td (niestandardowe) Tj ET";
const objs=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> >>"];
let pdf="%PDF-1.4\n";const offsets=[];
for(const [i,obj] of objs.entries()){offsets.push(pdf.length);pdf+=(i+1)+" 0 obj\n"+obj+"\nendobj\n";}
const xref=pdf.length;pdf+="xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n"+offsets.map(x=>String(x).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+(objs.length+1)+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
const document=await pdfjs.getDocument({data:new TextEncoder().encode(pdf),isEvalSupported:false,useSystemFonts:false,disableFontFace:true,verbosity:0}).promise;
let source="",blank=0;
try{for(let i=1;i<=document.numPages;i++){const page=await document.getPage(i);const t=await page.getTextContent();let line="",y0=null;for(const x of t.items){if(typeof x.str!=="string")continue;let y=x.transform?.[5]??null;if(y0!==null&&y!==null&&Math.abs(y-y0)>2){source+=line.trim()+"\n";line=""}line+=(line?" ":"")+x.str;y0=y;if(x.hasEOL){source+=line.trim()+"\n";line="";y0=null}}source+=line.trim()+"\n";if(!t.items.some(x=>x.str?.trim()))blank++}}finally{await document.destroy()}
const p=parseBikeIdentity(source,["Trek"]);assert.equal(p.serial,"WTU123456789AB");assert.equal(p.frameSize,"L");assert.equal(p.year,"");const rows=parseDocument(source);assert(rows.some(x=>x.slot==="front-wheel"));assert(rows.some(x=>!x.slot&&x.raw.includes("niestandardowe")));assert.equal(blank,1);
console.log("PASS: synthetic two-page PDF, one text page + one no-text page; bike identity and recognized/unknown components confirmed.");
