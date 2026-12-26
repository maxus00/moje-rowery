const MAP=[
 ["front-wheel",/^(koło przednie|front wheel|wheel front|laufrad vorne)$/i],["rear-wheel",/^(koło tylne|rear wheel|wheel rear|laufrad hinten)$/i],
 ["frame",/^(rama|frame|frameset|rahmen)$/i],["fork",/^(widelec|front fork|fork|gabel)$/i],["shock",/^(damper|amortyzator tylny|tylny amortyzator|amortyzator|rear shock|shock|dämpfer)$/i],
 ["rear-derailleur",/^(przerzutka tylna|tylna przerzutka|rear derailleur|schaltwerk)$/i],["front-derailleur",/^(przerzutka przednia|front derailleur|umwerfer)$/i],["crank",/^(korba|ramiona korby|crank|crankset|kurbel)$/i],
 ["chainring",/^(zębatka przednia|zębatka korby|chainring|chain ring|kettenblatt)$/i],["cassette",/^(kaseta|cassette|kassette)$/i],["chain",/^(łańcuch|chain|kette)$/i],["shifter",/^(manetka|manetki|shifter|schalthebel)$/i],
 ["bottom-bracket",/^(suport|bottom bracket|tretlager)$/i],["headset",/^(stery|headset|steuersatz)$/i],["stem",/^(mostek|wspornik kierownicy|stem|vorbau)$/i],["handlebar",/^(kierownica|handlebar|lenker)$/i],
 ["grips",/^(chwyty|owijka|grips|griffe|bar tape)$/i],["saddle",/^(siodełko|siodło|saddle|sattel)$/i],["seatpost",/^(sztyca|sztyca regulowana|seatpost|dropper post|sattelstütze)$/i],["pedals",/^(pedał|pedały|pedal|pedals)$/i],
 ["front-tire",/^(opona przednia|front tire|front tyre|tire front|tyre front)$/i],["rear-tire",/^(opona tylna|rear tire|rear tyre|tire rear|tyre rear)$/i],
 ["front-brake",/^(hamulec przedni|front brake)$/i],["rear-brake",/^(hamulec tylny|rear brake)$/i],["front-rotor",/^(tarcza przednia|front rotor)$/i],["rear-rotor",/^(tarcza tylna|rear rotor)$/i],["front-pads",/^(klocki przednie|front pads)$/i],["rear-pads",/^(klocki tylne|rear pads)$/i],
 ["motor",/^(silnik|motor|drive unit)$/i],["battery",/^(akumulator|bateria|battery|akku)$/i],["charger",/^(ładowarka|charger|ladegerät)$/i],["ebike-display",/^(wyświetlacz|komputer|display|computer)$/i],["ebike-remote",/^(pilot|kontroler|controller|remote)$/i],["pulleys",/^(kółka przerzutki|pulley wheels)$/i],["hanger",/^(hak przerzutki|derailleur hanger)$/i]
];
const ambiguous=/^(opona|opony|tire|tyre|tires|tyres|hamulec|hamulce|brake|brakes|tarcza hamulcowa|brake rotor|klocki|wheels|koła)$/i;
const classify=x=>MAP.find(([,p])=>p.test(x.trim()))?.[0]??"";
export function parseDocument(text){if(typeof text!=="string"||text.length>150000)throw new Error("Tekst maksymalnie 150 000 znaków.");const lines=text.split(/\r?\n/).map((text,index)=>({text:text.trim(),number:index+1})).filter(row=>row.text);if(lines.length>1000)throw new Error("Dokument ma ponad 1000 niepustych wierszy. Podziel na fragmenty.");const out=[];for(let i=0;i<lines.length;i++){const {text:raw,number:sourceLine}=lines[i];let key="",value="",sid="";if(raw.length>1500){out.push({slot:"",maker:"",model:"",code:"",spec:raw.slice(0,1200),raw:raw.slice(0,1500),line:sourceLine,reason:"Długi wiersz; sprawdź oryginał"});continue}
 const m=raw.match(/^(.{1,55}?)(?:\s*[:：]\s*|\t+|\s+[–—]\s+|\s{2,})(.{1,1200})$/);
 if(m){key=m[1].trim();value=m[2].trim();sid=classify(key)}
 else if(classify(raw)||ambiguous.test(raw)){const nxt=lines[i+1]?.text;if(nxt&&!classify(nxt)&&!ambiguous.test(nxt)&&!nxt.match(/^.{1,40}[:：]/)){key=raw;value=nxt.slice(0,1200);sid=classify(key);i++}}
 if(sid&&value){out.push({slot:sid,maker:"",model:"",code:"",spec:value,raw:key+": "+value,line:sourceLine,reason:"Rozpoznano nazwę pola; zweryfikuj treść"});}
 else out.push({slot:"",maker:"",model:"",code:"",spec:(value||raw).slice(0,1200),raw:(key&&value?key+": "+value:raw).slice(0,1500),line:sourceLine,reason:ambiguous.test(key||raw)?"Nieustalona strona / niejednoznaczna kategoria":"Nie rozpoznano pola"});
 }return out;}
export function readProposals(json,slots){if(typeof json!=="string"||json.length>150000)throw new Error("Limit pliku propozycji 150 kB.");const raw=JSON.parse(json);if(raw?.schema!=="bike-proposals-1"||!Array.isArray(raw.items)||raw.items.length>300)throw new Error("Oczekiwano bike-proposals-1 i items (maks. 300).");const ok=new Set(slots.map(x=>x[0]));const v=(x,max)=>{if(x==null)return "";if(typeof x!=="string"||x.length>max)throw new Error("Zbyt długie lub niewłaściwe pole w propozycji");return x.trim()};return raw.items.map((row,i)=>{if(!row||typeof row!=="object")throw new Error("Nieprawidłowy wiersz");const slot=v(row.slot,100);const r={slot:ok.has(slot)?slot:"",maker:v(row.maker,200),model:v(row.model,200),code:v(row.code,200),spec:v(row.spec,1200),raw:v(row.raw,1500),line:i+1,reason:"Propozycja z AI lub zewnętrznego źródła; wymaga potwierdzenia"};if(!r.maker&&!r.model&&!r.code&&!r.spec)r.spec=r.raw.slice(0,1200);if(!r.maker&&!r.model&&!r.code&&!r.spec)throw new Error("Pusta propozycja");return r})}
export function parseBikeIdentity(text,brands=[]){
 if(typeof text!=="string"||text.length>150000)throw new Error("Za dużo tekstu.");
 const rows=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const result={brand:"",model:"",frameSize:"",serial:"",year:"",drive:"unknown",capacity:"",evidence:[]};
 const cap=(r,m)=>m?.[1]?.trim()??"";
 for(const line of rows){
  const serial=line.match(/(?:numer\s+(?:seryjny\s+ramy|ramy|seryjny)|nr\.?\s*ramy|frame\s+serial|serial\s+number)\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9-]{5,30})\b/i)??line.match(/\b(WTU[A-Z0-9]{7,16})\b/i);
  if(serial&&!result.serial){result.serial=cap(line,serial);result.evidence.push("Numer – "+line.slice(0,200))}
  const branded=brands.find(b=>line.toLowerCase().includes("rower "+b.toLowerCase())||line.toLowerCase().includes("rower używany "+b.toLowerCase())||new RegExp("^"+b.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\b","i").test(line));
  const size=line.match(/(?:rozmiar(?:\s+ramy)?|frame\s+size|size)\s*[:\-]?\s*(XXS|XS|S|M|L|XL|XXL|\d{2}(?:[.,]\d)?)(?=\s|$|["″])/i);
  if(size&&!result.frameSize){result.frameSize=cap(line,size);result.evidence.push("Rozmiar – "+line.slice(0,200))}
  const capacity=line.match(/\b(\d{3,4})\s*Wh\b/i);
  if(capacity&&!result.capacity){result.capacity=capacity[1]+" Wh";result.drive="electric";result.evidence.push("Pojemność – "+line.slice(0,200))}
  const y=line.match(/^(?:rocznik|model\s+year|rok\s+modelowy)\s*[:\-]?\s*(20\d{2}|19\d{2})\b/i);
  if(y&&!result.year){result.year=cap(line,y);result.evidence.push("Rocznik – "+line.slice(0,200))}
  if(branded&&!result.brand){result.brand=branded;const start=line.toLowerCase().indexOf(branded.toLowerCase())+branded.length;const tail=line.slice(start).split(/\b(?:rozmiar|frame size|size|WTU\w+|\d{3,4}\s*Wh)\b/i)[0].trim();if(tail&&tail.length<=100)result.model=tail;result.evidence.push("Nazwa – "+line.slice(0,200))}
  const explicit=line.match(/^(?:model(?:\s+roweru)?|bike\s+model)\s*[:\-]\s*(.{1,100})$/i);if(explicit&&!result.model){result.model=cap(line,explicit);result.evidence.push("Model – "+line.slice(0,200))}
  if(/\b(e-bike|electric bike|rower elektryczny|eMTB)\b/i.test(line))result.drive="electric";
 }return result;
}
