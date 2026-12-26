export function distanceKm(points) {
  let total=0;
  for(let i=1;i<points.length;i++){
    const [lat1,lon1]=points[i-1],[lat2,lon2]=points[i];
    if(![lat1,lon1,lat2,lon2].every(Number.isFinite)||Math.abs(lat1)>90||Math.abs(lat2)>90||Math.abs(lon1)>180||Math.abs(lon2)>180)continue;
    const r=Math.PI/180;
    const v=Math.sin((lat2-lat1)*r/2)**2+Math.cos(lat1*r)*Math.cos(lat2*r)*Math.sin((lon2-lon1)*r/2)**2;
    total+=6371.0088*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,v))));
  }
  return total;
}
const rideRound=(v,n=2)=>Number(v.toFixed(n));
function safeTime(v){const x=Date.parse(v);return Number.isFinite(x)?x:null}
function childrenLocal(e,name){return [...e.children].filter(x=>x.localName===name)}
function nestedLocal(e,name){return [...e.getElementsByTagNameNS("*",name)]}
function firstText(e,name){return childrenLocal(e,name)[0]?.textContent?.trim()||""}
function elapsed(times){let n=0,lo=Infinity,hi=-Infinity;for(const t of times){const v=safeTime(t);if(v!==null){n++;lo=Math.min(lo,v);hi=Math.max(hi,v)}}return n<2?null:Math.max(0,(hi-lo)/60000)}
export function parseRideXML(xml,filename,Parser=globalThis.DOMParser) {
  if(typeof xml!=="string"||xml.length>8e6||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error("Nieobsługiwany lub zbyt duży plik XML.");
  if(typeof Parser!=="function")throw Error("Brak lokalnego parsera XML.");
  const doc=new Parser().parseFromString(xml,"application/xml");
  if(doc.getElementsByTagName("parsererror").length)throw Error("Niepoprawny plik XML.");
  const root=doc.documentElement;
  if(root.localName==="gpx"){
    const rows=[];let totalPoints=0;
    for(const trk of childrenLocal(root,"trk")){
      let km=0,allTimes=[];
      for(const seg of childrenLocal(trk,"trkseg")){
        const points=childrenLocal(seg,"trkpt");totalPoints+=points.length;if(totalPoints>200000)throw Error("Zbyt wiele punktów trasy (limit całego pliku).");
        const coordinate=(pt,key)=>{const v=pt.getAttribute(key);return v===null||!v.trim()?NaN:Number(v);};
        km+=distanceKm(points.map(x=>[coordinate(x,"lat"),coordinate(x,"lon")]));
        for(const pt of points){const t=firstText(pt,"time");if(t)allTimes.push(t)}
      }
      const start=allTimes.find(x=>safeTime(x)!==null); if(!start)continue;
      if(km>0)rows.push({source:"GPX",device:"",title:firstText(trk,"name")||"Aktywność z GPX",started:new Date(safeTime(start)).toISOString(),km:rideRound(km),minutes:elapsed(allTimes)==null?null:rideRound(elapsed(allTimes),1),externalRef:filename});
    }
    if(!rows.length)throw Error("Brak aktywności z czasem i zarejestrowaną trasą. Planowanych tras nie doliczamy do przebiegu.");
    return rows;
  }
  if(root.localName==="TrainingCenterDatabase"){
    const rows=[];
    for(const ac of nestedLocal(root,"Activity")){
      const sport=ac.getAttribute("Sport");if(sport&&sport!=="Biking")continue;
      const start=firstText(ac,"Id")||childrenLocal(ac,"Lap")[0]?.getAttribute("StartTime")||"";
      if(safeTime(start)===null)continue;
      let metres=0,secs=0;for(const lap of childrenLocal(ac,"Lap")){
        const d=Number(firstText(lap,"DistanceMeters")),t=Number(firstText(lap,"TotalTimeSeconds"));
        if(Number.isFinite(d)&&d>=0)metres+=d;if(Number.isFinite(t)&&t>=0)secs+=t;
      }
      if(metres>0)rows.push({source:"TCX",device:"",title:"Aktywność z TCX",started:new Date(safeTime(start)).toISOString(),km:rideRound(metres/1000),minutes:secs>0?rideRound(secs/60,1):null,externalRef:filename})
    }
    if(!rows.length)throw Error("Brak ukończonej aktywności rowerowej z odległością w pliku TCX.");
    return rows;
  }
  throw Error("Obsługiwane formaty: GPX i TCX. FIT oraz XML Apple Health nie są jeszcze importowane.");
}
