/* Rozpočtový model. Hrubé vzdálenosti nejsou fyzické kabelové trasy. */
const EstimateEngine=(()=>{
 const defaults=()=>({vertical:null,ends:1,panelReserve:20,overrides:{},prices:{}});
 const num=(v,max=1000000)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const text=(v,max)=>typeof v==='string'&&v.length<=max;
 const installTypes=['socket','socket2','socket3','socket400','outlet','data1','data2','tv','switch1','switch5','switch6','switch7','switch66','light','junction'];
 function validPointSpec(a){return (a.procurementState===undefined||installTypes.includes(a.type)&&['new','existing','remove'].includes(a.procurementState))&&(a.fitting===undefined||installTypes.includes(a.type)&&object(a.fitting)&&Object.keys(a.fitting).every(k=>['boxes','frames','posts','frameId'].includes(k))&&['boxes','frames','posts'].every(k=>a.fitting[k]===undefined||a.fitting[k]===null||Number.isInteger(a.fitting[k])&&num(a.fitting[k],1000))&&(a.fitting.frameId===undefined||text(a.fitting.frameId,80)));}
 function validExtras(s){
  if(!s)return false;
  if(s.manualRows!==undefined&&(!Array.isArray(s.manualRows)||s.manualRows.length>1000||new Set(s.manualRows.map(r=>r?.id)).size!==s.manualRows.length||!s.manualRows.every(r=>object(r)&&text(r.id,60)&&/^[a-zA-Z0-9_-]+$/.test(r.id)&&text(r.name,160)&&r.name.trim()&&['Materiál','Práce'].includes(r.category)&&['m','ks','soubor'].includes(r.unit)&&(r.qty===null||num(r.qty))&&text(r.note,1000))))return false;
  return s.adjustments===undefined||object(s.adjustments)&&Object.entries(s.adjustments).length<=10000&&Object.entries(s.adjustments).every(([key,v])=>key.length<=240&&object(v)&&Object.keys(v).every(k=>['qty','excluded','note'].includes(k))&&(v.qty===undefined||v.qty===null||num(v.qty))&&(v.excluded===undefined||typeof v.excluded==='boolean')&&(v.note===undefined||text(v.note,1000)));
 }
 const validPriceSource=v=>v&&typeof v==='object'&&typeof v.url==='string'&&v.url.length<=2000&&/^https:\/\/(www\.)?kvelektro\.cz\/[^\s]*$/i.test(v.url)&&typeof v.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.date)&&!Number.isNaN(Date.parse(v.date))&&new Date(v.date).toISOString().slice(0,10)===v.date&&['included','excluded','unknown'].includes(v.vat)&&['m','ks','soubor'].includes(v.unit);
 function valid(s){return validExtras(s)&&s&&num(s.ends,100)&&num(s.panelReserve,100)&&(s.vertical===null||num(s.vertical,10000))&&s.overrides&&typeof s.overrides==='object'&&!Array.isArray(s.overrides)&&Object.entries(s.overrides).every(([k,v])=>/^\d+$/.test(k)&&v&&Object.keys(v).every(k=>['horizontal','vertical'].includes(k))&&Object.values(v).every(x=>x===null||num(x)))&&s.prices&&typeof s.prices==='object'&&!Array.isArray(s.prices)&&Object.entries(s.prices).every(([k,v])=>k.length<=240&&num(v,1e9))&&(s.priceSources===undefined||s.priceSources&&typeof s.priceSources==='object'&&!Array.isArray(s.priceSources)&&Object.entries(s.priceSources).every(([key,v])=>Object.hasOwn(s.prices,key)&&validPriceSource(v)));}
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
 function panels(items,circuits,b,s,meters=null){const routes=PanelEngine.routeEvidence(items,meters);return items.filter(a=>a.type==='panel').map(p=>PanelEngine.evaluate(p,circuits,b,p.panelDesign,routes));}
 function bill(items,circuits,b,cables,panels,capacity,s){
  const rows=new Map();
  const add=(key,category,name,unit,qty,note='',complete=true)=>{if(qty===0&&complete&&!key.startsWith('manual:'))return;if(!rows.has(key))rows.set(key,{key,category,name,unit,qty:null,note,complete:true});const r=rows.get(key);r.complete=r.complete&&complete&&qty!==null;if(!complete&&!r.note.includes('neúpln'))r.note+=' · neúplný rozsah';if(qty!==null)r.qty=(r.qty??0)+qty;};
  for(const c of cables.rows){add('cable:'+c.cable,'Materiál',c.cable,'m',c.total,c.source+(c.complete?'':' · neúplná délka / zapojení'),c.complete);}
  const names={socket:'Zásuvkový mechanismus 230 V',socket400:'Zásuvka 400 V',outlet:'Kabelový vývod',junction:'Odbočná krabice',light:'Svítidlo / světelný bod',switch1:'Spínač řazení 1',switch5:'Spínač řazení 5',switch6:'Přepínač řazení 6',switch7:'Přepínač řazení 7',switch66:'Přepínač řazení 6+6',data1:'RJ45 1×',data2:'RJ45 2×',tv:'TV zásuvka'};
  let boxes=0,install=0,estimatedBoxes=false;const newItems=items.filter(a=>!a.procurementState||a.procurementState==='new'),frames=new Map();
  for(const a of newItems){let type=a.type,n=1;if(type==='socket2'){type='socket';n=a.mechanisms??2;}if(type==='socket3'){type='socket';n=3;}if(!names[type])continue;
   add('point:'+type,'Materiál',names[type],'ks',n,'Počet z plánu; konkrétní výrobek neurčen');install+=n;
   if(['socket','socket400','outlet','data1','data2','tv'].includes(type)||type.startsWith('switch')){boxes+=a.fitting?.boxes??n;if(a.fitting?.boxes==null)estimatedBoxes=true;const key=a.fitting?.frameId||'point:'+a.id,qty=a.fitting?.frames??null;if(!frames.has(key))frames.set(key,qty);else if(frames.get(key)!==qty)frames.set(key,null);}
  }
  add('boxes','Materiál','Přístrojové krabice','ks',boxes,estimatedBoxes?'Odhad 1 krabice na mechanismus tam, kde provedení chybí; ověřit':'Zadané počty krabic',!estimatedBoxes);
  for(const qty of frames.values())add('frames','Materiál','Montážní rámečky','ks',qty,'Počet podle zadaného provedení; shodné ID společného rámečku se počítá jednou. Neznámé nebo rozporné provedení doplňte.',qty!==null);
  const connectionNames={fixed:'pevné vývody',socket400:'zásuvky 400 V',socket230:'zásuvky 230 V'};
  for(const [kind,t] of Object.entries(capacity.total))if(t.missing){add('missing:'+kind,'Materiál',kind==='fixed'?'Doplnit pevný vývod':kind==='socket400'?'Doplnit zásuvku 400 V':'Doplnit zásuvku 230 V','ks',t.missing,'Odhad chybějící kapacity místností; umístění a okruh ověřit');add('missing-install:'+kind,'Práce','Instalace doplněných bodů – '+connectionNames[kind],'ks',t.missing,'Odhad; nezahrnuto ve stávajících bodech');add('missing-box:'+kind,'Materiál','Krabice pro doplněné body – '+connectionNames[kind],'ks',t.missing,'Odhad');}
  for(const p of panels){
   if(!p.saved){add('panel:missing:'+p.id,'Materiál','Rozvaděč R-'+p.id+' – přístroje zatím nezvoleny','soubor',null,'Otevřete konstruktor rozvaděče; automatický počet RCBO se nepředpokládá',false);continue;}
   for(const d of p.billDevices)add('panel:'+p.id+':'+d.id,'Materiál',PanelEngine.describe(d),'ks',1,'R-'+p.id+' / '+d.id+(d.product?' · Noark '+d.product.code+' · výrobek zadán '+d.product.date+' · '+d.product.url+' · technický podklad '+d.product.technicalUrl:'')+' · vybraný předběžný přístroj, nutné odborné ověření'+(d.din===null?' · šířka neznámá':' · '+d.din+' DIN'+(d.widthSource==='estimate'?' (odhad)':'')),false);
   const excluded=p.devices.length-p.billDevices.length;
   if(p.results.some(r=>r.status==='fail'))add('panel:issues:'+p.id,'Materiál','Rozvaděč R-'+p.id+' – návrh obsahuje závady','soubor',null,'Kompletní sestavu nelze převzít. Zkontrolujte diagnostiku, chybějící ochrany a přívod.',false);
   if(excluded)add('panel:excluded:'+p.id,'Materiál','Rozvaděč R-'+p.id+' – nevyhovující přístroje nezahrnuty','soubor',null,excluded+' přístrojů vyřazeno kvůli závadám. Opravte návrh v konstruktoru.',false);
   if(p.results.some(r=>r.ruleId==='assembly.loss'&&r.status==='fail'))add('panel:case:'+p.id,'Materiál','Skříň rozvaděče R-'+p.id+' – překročen ztrátový výkon','ks',null,'Zadaná sestava překračuje doloženou schopnost skříně odvádět teplo.',false);
   else if(p.packing.conflicts.length||p.packing.insufficient||p.packing.unknown)add('panel:case:'+p.id,'Materiál','Skříň rozvaděče R-'+p.id+' – rozměry nelze určit','ks',null,'Chybí šířky nebo je rozložení v konfliktu',false);
   else add('panel:case:'+p.id,'Materiál','Skříň rozvaděče R-'+p.id+' · '+p.packing.capacity+' DIN (předběžně)','ks',1,'Volné místo '+Math.round(p.design.reserveFraction*100)+' % · tepelné a konstrukční ověření, N/PE svorky a příslušenství chybí',false);
   if(p.results.some(r=>r.ruleId==='spd.assessment'))add('panel:spd-review:'+p.id,'Materiál','Přepěťová ochrana R-'+p.id+' – posouzení a koordinace','soubor',null,'Neznámá ochrana výše v síti neznamená, že SPD není potřebný',false);
   add('panel-work','Práce','Montáž a sestavení rozvaděče','ks',1,'Rozsah a cena ručně; návrh k ověření',false);
  }
  add('install','Práce','Instalace bodů z plánu','ks',install,'Mechanismy, vývody, svítidla a odbočné krabice');add('box-work','Práce','Osazení přístrojových krabic','ks',boxes,'Bez instalace mechanismů',!estimatedBoxes);
  const knownLengths=cables.rows.filter(c=>c.total!==null);const length=knownLengths.length?knownLengths.reduce((n,c)=>n+c.total,0):cables.rows.length?null:0;
  add('lay','Práce','Pokládka kabelů (včetně zadaných přídavků)','m',length,'Odhad; neúplné délky nejsou konečný rozsah',cables.rows.every(c=>c.complete));
  if(cables.rows.length)add('path','Práce','Příprava tras / drážky (odhad)','m',cables.unique===0&&cables.unrouted?null:cables.unique,'Pouze geometrická délka zakreslených tras; skutečné drážky, podklad a způsob uložení neověřeny',false);
  add('revision','Práce','Měření, dokumentace a revize','soubor',1,'Rozsah a cenu doplní elektrikář; práce nejsou provedeny');
  for(const r of s.manualRows||[])add('manual:'+r.id,r.category,r.name,r.unit,r.qty,'Ruční položka · '+r.note,r.qty!==null);
  const memberIds=c=>new Set([...c.pointIds,...c.applianceIds,...items.filter(a=>a.type==='appliance'&&c.pointIds.includes(a.connectionPointId)).map(a=>a.id)]);
  function origins(key){
   if(key.startsWith('panel:')){const parts=key.split(':'),id=Number(parts[1])||Number(parts[2]),deviceId=Number(parts[1])?parts.slice(2).join(':'):null;return [{objectId:id,deviceId:panels.find(p=>p.id===id)?.devices.find(d=>d.id===deviceId)?.id??null}];}
   if(key.startsWith('manual:')||key.startsWith('missing')||key==='revision')return [];
   if(key==='panel-work')return panels.map(p=>({objectId:p.id}));
   if(key.startsWith('cable:')||['lay','path'].includes(key))return cables.rows.filter(r=>!key.startsWith('cable:')||key==='cable:'+r.cable).map(r=>{const [kind,id]=r.key.split(':');return kind==='route'?{objectId:Number(id),qty:key==='path'?null:r.total}:{circuitId:Number(id),qty:key==='path'?null:r.total};});
   return newItems.filter(a=>{const type=['socket2','socket3'].includes(a.type)?'socket':a.type;return key.startsWith('point:')?key==='point:'+type:['boxes','box-work','frames'].includes(key)?['socket','socket400','outlet','data1','data2','tv'].includes(type)||type.startsWith('switch'):key==='install'?Object.hasOwn(names,type):false;}).map(a=>({objectId:a.id,qty:key==='frames'?a.fitting?.frames??null:key==='boxes'||key==='box-work'?a.fitting?.boxes??(['socket2','socket3'].includes(a.type)?a.type==='socket2'?a.mechanisms??2:3:1):a.type==='socket2'?a.mechanisms??2:a.type==='socket3'?3:1}));
  }
  const out=[...rows.values()].map(r=>{
   const sources=origins(r.key).map(o=>{const a=items.find(a=>a.id===o.objectId),cs=circuits.filter(c=>c.id===o.circuitId||c.panelId===a?.id||memberIds(c).has(a?.id)||a?.type==='route'&&CircuitEngine.routePlanId(a)===c.id);return {...o,circuitIds:cs.map(c=>c.id),panelIds:[...new Set(cs.map(c=>c.panelId).filter(id=>id!=null))],roomId:a?.roomId??null};});
   const adjustment=s.adjustments?.[r.key],autoQty=r.qty,manual=r.key.startsWith('manual:');
   r={...r,autoQty,sources,manual,excluded:adjustment?.excluded===true,adjusted:Object.hasOwn(adjustment||{},'qty')};
   if(r.adjusted){r.qty=adjustment.qty;r.complete=false;r.note+=' · Ruční oprava množství: '+(adjustment.note||'bez odůvodnění')+'; původní množství '+(autoQty??'?')+' '+r.unit;}
   if(r.excluded)r.note+=' · Vyloučeno z mezisoučtu: '+(adjustment.note||'bez odůvodnění');
   const source=s.priceSources?.[r.key],origin=r.sources.find(o=>o.deviceId);
   const product=origin&&panels.find(p=>p.id===origin.objectId)?.devices.find(d=>d.id===origin.deviceId)?.product;
   const kvId=url=>url?.match(/-p(\d+)\/?(?:[?#].*)?$/i)?.[1];
   const differentProduct=product&&source&&source.url!==product.url&&(!kvId(source.url)||kvId(source.url)!==kvId(product.url));
   if(differentProduct)r.note+=' · Uložená cena patří k jinému odkazu na výrobek. Aktualizujte podklad KV Elektro.';
   const priceSource=!differentProduct&&source?.unit===r.unit?source:null;
   const provenance=priceSource?' · Zadaná cena KV Elektro za 1 '+r.unit+'; '+priceSource.date+'; '+({included:'s DPH',excluded:'bez DPH',unknown:'DPH neurčeno'})[priceSource.vat]+'; '+priceSource.url:'';
   return {...r,note:r.note+provenance,priceSource,price:!differentProduct&&Object.hasOwn(s.prices,r.key)?s.prices[r.key]:null};
  });
  // Souhrn používá konečná množství jednotlivých přístrojů a nevstupuje znovu do ceny.
  const apparatus=new Map(), byKey=new Map(out.map(r=>[r.key,r]));
  for(const panel of panels)for(const d of panel.billDevices||[]){
   const row=byKey.get('panel:'+panel.id+':'+d.id);
   if(!row||row.excluded)continue;
   const parameters=[d.type,d.rating,d.poles,d.curve,d.breakingKA,d.deltaMA,d.rcdType,d.spdType,d.din,d.widthSource,d.commonTrip,d.switchesPen,d.product?.model,d.product?.code];
   const signature=JSON.stringify(parameters);
   if(!apparatus.has(signature)){
    const details=[PanelEngine.describe(d),d.curve!=='unknown'?'char. '+d.curve:null,d.breakingKA!=null?d.breakingKA+' kA':null,d.spdType!=='unknown'?d.spdType:null,d.din!=null?d.din+' DIN'+(d.widthSource==='estimate'?' (odhad)':''):null,d.product?.code,d.commonTrip===true?'společné vypnutí':d.commonTrip===false?'bez společného vypnutí':null].filter(Boolean);
    apparatus.set(signature,{name:details.join(' · '),knownQty:0,unknown:false,sources:[]});
   }
   const group=apparatus.get(signature);
   if(row.qty===null)group.unknown=true;else group.knownQty+=row.qty;
   group.sources.push('R-'+panel.id+' / '+PanelEngine.mark(d));
  }
  return {rows:out,apparatus:[...apparatus.values()],priced:out.filter(r=>!r.excluded&&r.price!==null&&r.qty!==null).reduce((n,r)=>n+r.price*r.qty,0),missingPrices:out.filter(r=>!r.excluded&&r.price===null).length,unknownQty:out.filter(r=>!r.excluded&&r.qty===null).length,orphanAdjustments:Object.keys(s.adjustments||{}).filter(key=>!rows.has(key))};
 }
 return {defaults,valid,validPriceSource,installTypes,validPointSpec,cables,panels,bill};
})();
