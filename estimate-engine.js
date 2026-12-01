/* Rozpočtový model. Hrubé vzdálenosti nejsou fyzické kabelové trasy. */
const EstimateEngine=(()=>{
 const defaults=()=>({vertical:null,ends:1,panelReserve:20,overrides:{},prices:{}});
 const num=(v,max=1000000)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
 const validPriceSource=v=>v&&typeof v==='object'&&typeof v.url==='string'&&v.url.length<=2000&&/^https:\/\/(www\.)?kvelektro\.cz\/[^\s]*$/i.test(v.url)&&typeof v.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.date)&&!Number.isNaN(Date.parse(v.date))&&new Date(v.date).toISOString().slice(0,10)===v.date&&['included','excluded','unknown'].includes(v.vat)&&['m','ks','soubor'].includes(v.unit);
 function valid(s){return s&&num(s.ends,100)&&num(s.panelReserve,100)&&(s.vertical===null||num(s.vertical,10000))&&s.overrides&&typeof s.overrides==='object'&&!Array.isArray(s.overrides)&&Object.entries(s.overrides).every(([k,v])=>/^\d+$/.test(k)&&v&&Object.keys(v).every(k=>['horizontal','vertical'].includes(k))&&Object.values(v).every(x=>x===null||num(x)))&&s.prices&&typeof s.prices==='object'&&!Array.isArray(s.prices)&&Object.entries(s.prices).every(([k,v])=>k.length<=240&&num(v,1e9))&&(s.priceSources===undefined||s.priceSources&&typeof s.priceSources==='object'&&!Array.isArray(s.priceSources)&&Object.entries(s.priceSources).every(([key,v])=>Object.hasOwn(s.prices,key)&&validPriceSource(v)));}
 const distance=points=>points.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-points[i].x,p.y-points[i].y),0);
 function cables(items,circuits,meters,reserve,s,routeStatus=()=>[]){
  const map=new Map(items.map(a=>[a.id,a])),routes=items.filter(a=>a.type==='route'),rows=[];
  const add=(key,name,cable,horizontal,vertical,ends,source,complete=true)=>{const base=horizontal==null?null:horizontal+(vertical??0)+ends;rows.push({key,name,cable,horizontal,vertical,ends,reserve,total:base==null?null:base*(1+reserve/100),source,complete:complete&&horizontal!=null&&vertical!=null});};
  for(const r of routes){const stale=routeStatus(r).length>0;add('route:'+r.id,'K-'+r.id,r.cable,meters?distance(r.points)*meters:null,r.vertical,0,stale?'Původní kabel – k ověření':'Zakreslený kabel',!stale);}
  for(const c of circuits){
   const cov=CircuitEngine.coverage(c,items);
   if(cov.routes.length){
    // Částečně zakreslený okruh není kompletní množství. Zachovat známé kabely a přiznat chybějící část.
    const unconnected=c.applianceIds.filter(id=>!cov.done.includes(map.get(id)?.connectionPointId));
    if(cov.remaining.length||unconnected.length)add('missing-route:'+c.id,CircuitEngine.mark(c)+' · '+c.name,c.cable,null,null,0,'Chybějící trasa: '+cov.remaining.length+' bodů, '+unconnected.length+' spotřebičů',false);
    continue;
   }
   const controls=c.pointIds.some(id=>map.get(id)?.type.startsWith('switch'));
   const panel=map.get(c.panelId),targets=[...c.pointIds,...c.applianceIds].map(id=>map.get(id)).filter(a=>a?.p&&!(a.type.startsWith('switch'))),o=s.overrides[c.id]||{};
   let horizontal=null;
   if(meters&&panel?.p&&targets.length===c.pointIds.filter(id=>!map.get(id)?.type?.startsWith('switch')).length+c.applianceIds.length&&targets.length){let last=panel.p,remaining=[...targets];horizontal=0;while(remaining.length){remaining.sort((a,b)=>(Math.abs(a.p.x-last.x)+Math.abs(a.p.y-last.y))-(Math.abs(b.p.x-last.x)+Math.abs(b.p.y-last.y))||a.id-b.id);const a=remaining.shift();horizontal+=(Math.abs(a.p.x-last.x)+Math.abs(a.p.y-last.y))*meters;last=a.p;}}
   if(Object.hasOwn(o,'horizontal'))horizontal=o.horizontal;
   const vertical=Object.hasOwn(o,'vertical')?o.vertical:s.vertical;
   // Ovládání světel nemá automaticky známou topologii ani počet žil.
   add('circuit:'+c.id,CircuitEngine.mark(c)+' · '+c.name,controls?'Neurčený – světelné zapojení':c.cable,horizontal,vertical,s.ends,controls?'Odhad přívodu; ovládání chybí':'Hrubý odhad vzdáleností značek',!controls);
  }
  const shared=CircuitEngine.sharedSegments(routes);
  for(const part of shared.parts){
   const types=new Map();
   for(const id of part.ids){const cable=map.get(id)?.cable??'Neurčený kabel';types.set(cable,(types.get(cable)||0)+1);}
   part.cables=[...types].map(([cable,count])=>({cable,count}));
  }
  const horizontalCable=meters?routes.reduce((n,r)=>n+distance(r.points)*meters,0):null;
  const unrouted=circuits.filter(c=>{const cov=CircuitEngine.coverage(c,items);return !cov.routes.length||cov.remaining.length||c.applianceIds.some(id=>!cov.done.includes(map.get(id)?.connectionPointId));}).length;
  return {rows,shared,horizontalCable,unique:meters?shared.unique*meters:null,common:meters?shared.shared*meters:null,unrouted,staleRoutes:routes.filter(r=>routeStatus(r).length>0).length};
 }
 function panels(items,circuits,b,s){return items.filter(a=>a.type==='panel').map(p=>PanelEngine.evaluate(p,circuits,b));}
 function bill(items,circuits,b,cables,panels,capacity,s){
  const rows=new Map();
  const add=(key,category,name,unit,qty,note='',complete=true)=>{if(qty===0&&complete)return;if(!rows.has(key))rows.set(key,{key,category,name,unit,qty:null,note,complete:true});const r=rows.get(key);r.complete=r.complete&&complete&&qty!==null;if(!complete&&!r.note.includes('neúpln'))r.note+=' · neúplný rozsah';if(qty!==null)r.qty=(r.qty??0)+qty;};
  for(const c of cables.rows){add('cable:'+c.cable,'Materiál',c.cable,'m',c.total,c.source+(c.complete?'':' · neúplná délka / zapojení'),c.complete);}
  const names={socket:'Zásuvkový mechanismus 230 V',socket400:'Zásuvka 400 V',outlet:'Kabelový vývod',junction:'Odbočná krabice',light:'Svítidlo / světelný bod',switch1:'Spínač řazení 1',switch5:'Spínač řazení 5',switch6:'Přepínač řazení 6',switch7:'Přepínač řazení 7',switch66:'Přepínač řazení 6+6',data1:'RJ45 1×',data2:'RJ45 2×',tv:'TV zásuvka'};
  let boxes=0,install=0;
  for(const a of items){let type=a.type,n=1;if(type==='socket2'){type='socket';n=a.mechanisms??2;}if(type==='socket3'){type='socket';n=3;}if(!names[type])continue;
   add('point:'+type,'Materiál',names[type],'ks',n,'Počet z plánu; konkrétní výrobek neurčen');install+=n;
   if(['socket','socket400','outlet','data1','data2','tv'].includes(type)||type.startsWith('switch'))boxes+=n;
  }
  add('boxes','Materiál','Přístrojové krabice','ks',boxes,'Odhad 1 krabice na mechanismus; provedení a rámečky ověřit');
  const connectionNames={fixed:'pevné vývody',socket400:'zásuvky 400 V',socket230:'zásuvky 230 V'};
  for(const [kind,t] of Object.entries(capacity.total))if(t.missing){add('missing:'+kind,'Materiál',kind==='fixed'?'Doplnit pevný vývod':kind==='socket400'?'Doplnit zásuvku 400 V':'Doplnit zásuvku 230 V','ks',t.missing,'Odhad chybějící kapacity místností; umístění a okruh ověřit');add('missing-install:'+kind,'Práce','Instalace doplněných bodů – '+connectionNames[kind],'ks',t.missing,'Odhad; nezahrnuto ve stávajících bodech');add('missing-box:'+kind,'Materiál','Krabice pro doplněné body – '+connectionNames[kind],'ks',t.missing,'Odhad');}
  for(const p of panels){
   if(!p.saved){add('panel:missing:'+p.id,'Materiál','Rozvaděč R-'+p.id+' – přístroje zatím nezvoleny','soubor',null,'Otevřete konstruktor rozvaděče; automatický počet RCBO se nepředpokládá',false);continue;}
   for(const d of p.billDevices)add('panel:'+p.id+':'+d.id,'Materiál',PanelEngine.describe(d),'ks',1,'R-'+p.id+' / '+d.id+' · vybraný předběžný přístroj, nutné odborné ověření'+(d.din===null?' · šířka neznámá':' · '+d.din+' DIN'+(d.widthSource==='estimate'?' (odhad)':'')),false);
   const excluded=p.devices.length-p.billDevices.length;
   if(p.results.some(r=>r.status==='fail'))add('panel:issues:'+p.id,'Materiál','Rozvaděč R-'+p.id+' – návrh obsahuje závady','soubor',null,'Kompletní sestavu nelze převzít. Zkontrolujte diagnostiku, chybějící ochrany a přívod.',false);
   if(excluded)add('panel:excluded:'+p.id,'Materiál','Rozvaděč R-'+p.id+' – nevyhovující přístroje nezahrnuty','soubor',null,excluded+' přístrojů vyřazeno kvůli závadám. Opravte návrh v konstruktoru.',false);
   if(p.packing.conflicts.length||p.packing.insufficient||p.packing.unknown)add('panel:case:'+p.id,'Materiál','Skříň rozvaděče R-'+p.id+' – rozměry nelze určit','ks',null,'Chybí šířky nebo je rozložení v konfliktu',false);
   else add('panel:case:'+p.id,'Materiál','Skříň rozvaděče R-'+p.id+' · '+p.packing.capacity+' DIN (předběžně)','ks',1,'Volné místo '+Math.round(p.design.reserveFraction*100)+' % · tepelné a konstrukční ověření, N/PE svorky a příslušenství chybí',false);
   if(p.results.some(r=>r.ruleId==='spd.assessment'))add('panel:spd-review:'+p.id,'Materiál','Přepěťová ochrana R-'+p.id+' – posouzení a koordinace','soubor',null,'Neznámá ochrana výše v síti neznamená, že SPD není potřebný',false);
   add('panel-work','Práce','Montáž a sestavení rozvaděče','ks',1,'Rozsah a cena ručně; návrh k ověření',false);
  }
  add('install','Práce','Instalace bodů z plánu','ks',install,'Mechanismy, vývody, svítidla a odbočné krabice');add('box-work','Práce','Osazení přístrojových krabic','ks',boxes,'Bez instalace mechanismů');
  const knownLengths=cables.rows.filter(c=>c.total!==null);const length=knownLengths.length?knownLengths.reduce((n,c)=>n+c.total,0):cables.rows.length?null:0;
  add('lay','Práce','Pokládka kabelů (včetně zadaných přídavků)','m',length,'Odhad; neúplné délky nejsou konečný rozsah',cables.rows.every(c=>c.complete));
  if(cables.rows.length)add('path','Práce','Příprava tras / drážky (odhad)','m',cables.unique===0&&cables.unrouted?null:cables.unique,'Pouze geometrická délka zakreslených tras; skutečné drážky, podklad a způsob uložení neověřeny',false);
  add('revision','Práce','Měření, dokumentace a revize','soubor',1,'Rozsah a cenu doplní elektrikář; práce nejsou provedeny');
  const out=[...rows.values()].map(r=>{
   const source=s.priceSources?.[r.key],priceSource=source?.unit===r.unit?source:null;
   const provenance=priceSource?' · Zadaná cena KV Elektro za 1 '+r.unit+'; '+priceSource.date+'; '+({included:'s DPH',excluded:'bez DPH',unknown:'DPH neurčeno'})[priceSource.vat]+'; '+priceSource.url:'';
   return {...r,note:r.note+provenance,priceSource,price:Object.hasOwn(s.prices,r.key)?s.prices[r.key]:null};
  });
  return {rows:out,priced:out.filter(r=>r.price!==null&&r.qty!==null).reduce((n,r)=>n+r.price*r.qty,0),missingPrices:out.filter(r=>r.price===null).length,unknownQty:out.filter(r=>r.qty===null).length};
 }
 return {defaults,valid,validPriceSource,cables,panels,bill};
})();
