/* Návrh přístrojů nad živými okruhy, bez změn členství / fází / kabelů. */
const PanelEngine=(()=>{
 const version=1;
 const types=['MCB','RCD','RCBO','SWITCH','SPD','AFDD','RELAY','CONTACTOR','PSU','TERMINAL'];
 const names={MCB:'Jistič',RCD:'Proudový chránič',RCBO:'Jističochránič',SWITCH:'Hlavní vypínač',SPD:'Svodič přepětí',AFDD:'Oblouková ochrana',RELAY:'Hlídací relé napětí',CONTACTOR:'Stykač',PSU:'Napájecí zdroj',TERMINAL:'Svorkovnice / rozdělovací blok'};
 const strategies={combined:'Kombinované řešení',grouped:'Skupinové chrániče a jističe',individual:'Samostatné jističochrániče'};
 const num=(v,min=0,max=1e9)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 const text=(v,max=300)=>typeof v==='string'&&v.length<=max;
 const optional=(v,min=0,max=1e9)=>v===null||num(v,min,max);
 const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const clone=x=>JSON.parse(JSON.stringify(x));
 const validSupply=s=>plain(s)&&Array.isArray(s.phases)&&[1,3].includes(s.phases.length)&&new Set(s.phases).size===s.phases.length&&s.phases.every(p=>Number.isInteger(p)&&p>=0&&p<3)&&(s.mainA===null||num(s.mainA,1,1000))&&['unknown','TN-C','TN-S','TN-C-S','TT','IT'].includes(s.earthing)&&typeof s.confirmed==='boolean';
 const validProduct=p=>plain(p)&&p.manufacturer==='Noark'&&text(p.model,160)&&p.model.trim().length>0&&text(p.code,80)&&p.code.trim().length>0&&text(p.url,2000)&&/^https:\/\/(www\.)?kvelektro\.cz\/[^\s]+$/i.test(p.url)&&text(p.technicalUrl,2000)&&/^https:\/\/(www\.)?(noark\.eu|noark-electric\.eu|noark-electric\.cz|kvelektro\.cz)\/[^\s]+$/i.test(p.technicalUrl)&&text(p.date,10)&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&!Number.isNaN(Date.parse(p.date))&&new Date(p.date).toISOString().slice(0,10)===p.date;
 const device=(id,type,circuitIds=[])=>({id,type,circuitIds,rcdId:null,rating:null,poles:'unknown',curve:'unknown',breakingKA:null,deltaMA:null,rcdType:'unknown',din:null,widthSource:'user',selected:true,manual:false,position:null,switchesPen:false,commonTrip:null,spdType:'unknown'});
 const defaults=()=>({version:1,strategy:'combined',projectDate:NormRegistry.checkedOn,scope:'dwelling-new',reserveFraction:.25,railWidth:12,railCount:null,network:{penSeparated:null,zs:null,ikKA:null,earthingNote:'',upstreamProtection:'',feedCable:''},spd:{assessment:'unknown',note:''},afdd:{assessment:'unknown',note:''},lines:{},devices:[]});
 function validDevice(d){return validEvidence(d?.evidence,'device')&&(d?.product===undefined||validProduct(d.product))&&plain(d)&&text(d.id,80)&&/^[a-zA-Z0-9:_-]+$/.test(d.id)&&types.includes(d.type)&&Array.isArray(d.circuitIds)&&d.circuitIds.length<=10000&&d.circuitIds.every(n=>Number.isSafeInteger(n)&&n>0)&&new Set(d.circuitIds).size===d.circuitIds.length&&(d.rcdId===null||text(d.rcdId,80))&&optional(d.rating,.01,10000)&&['unknown','1P','1P+N','2P','2P+N','3P','3P+N','4P'].includes(d.poles)&&['unknown','B','C','D','other'].includes(d.curve)&&optional(d.breakingKA,.001,1000)&&optional(d.deltaMA,.001,10000)&&['unknown','AC','A','F','B','B+','other'].includes(d.rcdType)&&optional(d.din,.5,100)&&['user','estimate'].includes(d.widthSource)&&typeof d.selected==='boolean'&&(d.contactorId==null||text(d.contactorId,80)&&d.type==='RELAY')&&typeof d.manual==='boolean'&&(d.switchesPE===undefined||typeof d.switchesPE==='boolean')&&typeof d.switchesPen==='boolean'&&(d.commonTrip===null||typeof d.commonTrip==='boolean')&&['unknown','T1','T2','T1+T2','T3'].includes(d.spdType)&&(d.position===null||plain(d.position)&&Number.isInteger(d.position.row)&&d.position.row>=0&&d.position.row<100&&num(d.position.col,0,100));}
 // Technické údaje pro konkrétní sestavu. Žádné výchozí koeficienty ani limity.
 const evidenceFields={
  device:{uc:'Nejvyšší trvalé provozní napětí Uc (V)',requiredUc:'Požadované Uc daného zapojení (V)',up:'Doložená ochranná hladina v místě zařízení včetně přívodů (kV)',withstand:'Impulzní výdrž chráněného zařízení (kV)',leadM:'Délka připojovacích vodičů (m)',maxLeadM:'Doložená přípustná délka zapojení (m)',dutyA:'Dovolený proud pro danou kategorii užití nebo výstup zdroje (A)',loadA:'Požadovaný spínaný proud v téže kategorii (A)',dcV:'Výstupní napětí zdroje (V DC)',requiredV:'Požadované napětí připojené zátěže (V DC)',lossW:'Ztrátový výkon celého přístroje při posuzovaném zatížení (W)',i2:'Smluvený vybavovací proud I₂ (A)',tripA:'Proud zaručující odpojení podle horní meze křivky (A)',tripS:'Čas horní meze při tomto proudu (s)',energy:'Maximální propuštěná energie při posuzovaném zkratu (A²s)',selectKA:'Mez selektivity konkrétní dvojice (kA)',backupA:'Nejvyšší dovolený předřazený jistící prvek pro tuto dvojici (A)',conditionalKA:'Podmíněný zkratový proud této kombinace (kA)'},
  line:{earthOhm:'Doložený odpor uzemnění a ochranného vodiče v TT (Ω)',touchLimit:'Doložená mez dotykového napětí pro podmínky TT (V)',rcdTestMA:'Reziduální proud při ověření doby vybavení (mA)',rcdTestS:'Naměřená doba vybavení chrániče při tomto proudu (s)',rcdLimitS:'Doložená mez doby pro stejný zkušební proud (s)',baseIz:'Tabulkový proud pro zadané vedení a uložení (A)',tempFactor:'Doložený teplotní součinitel',groupFactor:'Doložený součinitel seskupení',otherFactor:'Součin ostatních doložených korekcí',sourceV:'Napětí na začátku při posuzovaném zatížení (V)',endV:'Napětí na konci za stejných podmínek (V)',k:'Doložená konstanta k vodiče pro posuzovaný zkrat (A√s/mm²)',area:'Průřez posuzovaného vodiče (mm²)',i2Limit:'Doložený mezní proud kabelu pro porovnání s I₂ (A)',minA:'Minimální poruchový proud na konci okruhu (A)',minV:'Nejnižší posuzované napětí fáze proti zemi (V)',energyLimit:'Dovolená energie vodiče pro dobu poruchy (A²s)',startA:'Nejvyšší rozběhový proud pro danou dobu (A)',noTripA:'Doložená mez bez vybavení pro stejnou dobu rozběhu (A)'},
  enclosure:{limitW:'Dovolené výkonové ztráty skříně při daných podmínkách (W)',otherW:'Ztráty vodičů, spojů a dalšího vybavení (W)',ambient:'Teplota okolí posuzované skříně (°C)'}
 };
 const products=[
  {code:'100053',phases:3,model:'Ex9BN 3P B16',type:'MCB',rating:16,poles:'3P',curve:'B',breakingKA:6,din:3,lossW:6.9,slug:'jistic-noark-ex9bn-3p-b16-100053-p1162811'},
  {code:'111530',phases:3,model:'Ex9NL-N 3P+N B16 A 30mA EU',type:'RCBO',rating:16,poles:'3P+N',curve:'B',breakingKA:6,rcdType:'A',deltaMA:30,din:4,lossW:8.4,slug:'proudovy-chranic-s-jisticem-noark-ex9nl-n-3p-n-b16-a-30ma-eu-111530-p1757495'},
  {code:'108362',phases:3,model:'Ex9L-N 4P 40A A 30mA',type:'RCD',rating:40,poles:'4P',rcdType:'A',deltaMA:30,din:4,lossW:15.3,slug:'proudovy-chranic-noark-ex9l-n-4p-40a-a-30ma-108362-p1572158'},
  {code:'100008',model:'Ex9BN 1P B16',type:'MCB',rating:16,poles:'1P',curve:'B',breakingKA:6,din:1,lossW:1.8,slug:'jistic-noark-ex9bn-1p-b16-100008-p1162825'},
  {code:'107638',model:'Ex9BL-N 1P+N B16 A 30mA',type:'RCBO',rating:16,poles:'1P+N',curve:'B',breakingKA:6,rcdType:'A',deltaMA:30,din:2,lossW:4,slug:'proudovy-chranic-s-jisticem-noark-ex9bl-n-1p-n-b16-a-30ma-107638-p1571875'},
  {code:'108350',model:'Ex9L-N 2P 40A A 30mA',type:'RCD',rating:40,poles:'1P+N',rcdType:'A',deltaMA:30,din:2,lossW:7.2,slug:'proudovy-chranic-noark-ex9l-n-2p-40a-a-30ma-108350-p1572146'}
 ];
 function productCandidate(panel,cs,b,v,id,code,routes){
  const next=clone(v),d=next.devices.find(d=>d.id===id),p=products.find(p=>p.code===code&&p.type===d?.type);
  if(!p)return null;
  const phases=cs.filter(c=>c.panelId===panel.id&&(d.circuitIds.includes(c.id)||next.devices.some(child=>child.selected&&child.rcdId===id&&child.circuitIds.includes(c.id)))).flatMap(c=>b.groups.find(g=>g.circuitId===c.id)?.phases||[]);
  if(b.settings.ln!==230||new Set(phases).size!==(p.phases||1)||p.phases===3&&b.settings.ll!==400)return null;
  for(const key of ['rating','poles','din','curve','breakingKA','rcdType','deltaMA'])d[key]=p[key]??device(id,p.type)[key];
  d.product={manufacturer:'Noark',model:p.model,code:p.code,date:'2026-12-02',technicalUrl:'https://noark-electric.eu/en/product/'+p.code,url:'https://www.kvelektro.cz/'+p.slug};
  d.manual=true;d.widthSource='user';
  // Předchozí doklady jiné volby mají jinou platnost. Náhled se uloží pouze na výslovný pokyn.
  d.evidence={basis:deviceBasis(next,d,b),source:d.product.technicalUrl+' · katalogový ztrátový výkon výrobce',lossW:p.lossW};
  const evaluation=evaluate(panel,cs,b,next,routes);
  return {design:next,checks:evaluation.results.filter(r=>r.deviceId===id||d.rcdId&&r.deviceId===d.rcdId||d.circuitIds.includes(r.circuitId)||!r.deviceId&&!r.circuitId&&r.status==='fail'||['assembly.loss','din.reserve','din.collision','network','feed.availability'].includes(r.ruleId))};
 }
 function validEvidence(e,kind){
  if(e===undefined)return true;
  return plain(e)&&text(e.source,1000)&&text(e.basis,150000)&&Object.keys(e).every(k=>k==='source'||k==='basis'||kind==='enclosure'&&k==='wiringBasis'&&text(e[k],150000)||Object.hasOwn(evidenceFields[kind],k))&&Object.keys(evidenceFields[kind]).every(k=>e[k]==null||num(e[k],k==='ambient'?-100:['lossW','otherW','startA'].includes(k)?0:Number.MIN_VALUE,1e15));
 }
 function deviceIdentity(d){return d?[d.id,d.type,d.product?.code,d.product?.model,d.rating,d.poles,d.curve,d.breakingKA,d.deltaMA,d.rcdType,d.spdType,d.contactorId,d.din,d.commonTrip,d.rcdId,d.circuitIds]:null;}
 function deviceBasis(v,d,b){
  const linked=v.devices.filter(a=>a.selected&&(a.id===d.id||a.rcdId===d.id)).flatMap(a=>a.circuitIds);
  return JSON.stringify([linked.map(id=>[id,v.lines[id]?.ikKA,v.lines[id]?.installation,v.lines[id]?.temperature]),v.projectDate,v.scope,v.network.upstreamA,v.enclosure?.ambient,b.settings.mainA,b.settings.ln,b.settings.ll,b.settings.earthing,b.settings.phaseCount,b.groups.map(g=>[g.circuitId,g.phases,g.loads.map(l=>l.fullCurrents)]),deviceIdentity(d),v.network.upstreamProtection,v.network.ikKA,v.network.feedCable,v.supply||null,deviceIdentity(v.devices.find(p=>p.id===d.rcdId&&p.selected))]);
 }
 function wiringBasis(v,b){return JSON.stringify([v.network.feedCable,v.supply,v.devices.filter(d=>d.selected).map(d=>[deviceIdentity(d),d.position]),b.groups.map(g=>[g.circuitId,g.phases,g.loads.map(l=>l.fullCurrents)])]);}
 function enclosureBasis(v){return JSON.stringify([v.railWidth,v.railCount,v.reserveFraction]);}
 function lineBasis(v,c,b,routeData){
  const g=b.groups.find(g=>g.circuitId===c.id);
  return JSON.stringify([c.cable,c.panelId,c.pointIds,c.applianceIds,g?.phases,g?.loads.map(l=>[l.mode,l.fullCurrents]),v.supply||null,b.settings.ln,b.settings.ll,b.settings.earthing,v.network,Object.entries(v.lines[c.id]||{}).filter(([k])=>k!=='evidence').sort(),routeData||[],v.devices.filter(d=>d.selected&&d.circuitIds.includes(c.id)).map(d=>[deviceIdentity(d),deviceIdentity(v.devices.find(p=>p.selected&&p.id===d.rcdId))])]);
 }
 function field(e,k){return Number.isFinite(e?.[k])?e[k]:null;}
 function sourced(e,basis){return !!e?.source?.trim()&&e.basis===basis;}
 function routeEvidence(items,meters){
  const result={};
  for(const r of items.filter(a=>a.type==='route'&&a.circuit)){
   const id=CircuitEngine.routePlanId(r);
   (result[id]??=[]).push([r.id,r.cable,r.vertical,meters,r.points.map(p=>[p.x,p.y,p.componentId])]);
  }
  return result;
 }
 function engineeringRows(panels){
  return panels.filter(p=>p.saved).flatMap(p=>p.records.map(r=>['R-'+p.id,r.circuitId?p.circuitMarks[r.circuitId]||String(r.circuitId):'',r.deviceId?mark(p.devices.find(d=>d.id===r.deviceId)):'',NormRegistry.labels[r.status],r.msg,r.inputs.source||(r.clause?r.edition+' čl. '+r.clause:r.ruleId==='sources.date'?'Veřejný registr ČAS · '+NormRegistry.checkedOn:r.ruleId==='main.separate'?'Počet zvolených přístrojů v modelu':r.ruleId==='network'?'Zadaná síť a stav rozdělení PEN':'Podklad nedoložen')]));
 }
 const lineDefaults=()=>({iz:null,izNote:'',installation:'',temperature:null,grouping:'',zs:null,ikKA:null,disconnectS:null,maxDisconnectS:null,leakMA:null,leakBudgetMA:null,requiredRcdType:'unknown',neutralBar:'',cableNote:'',voltageDrop:null,maxVoltageDrop:null});
 function validLine(l){const def=lineDefaults();return plain(l)&&validEvidence(l.evidence,'line')&&Object.keys(l).every(k=>k==='evidence'||Object.hasOwn(def,k))&&['iz','temperature','zs','ikKA','disconnectS','maxDisconnectS','leakMA','leakBudgetMA','voltageDrop','maxVoltageDrop'].every(k=>l[k]===undefined||optional(l[k],k==='temperature'?-100:0))&&['izNote','installation','grouping','neutralBar','cableNote'].every(k=>l[k]===undefined||text(l[k]))&&(l.requiredRcdType===undefined||['unknown','AC','A','F','B','B+','other'].includes(l.requiredRcdType));}
 function valid(v){return validEvidence(v?.enclosure,'enclosure')&&(v?.supply===undefined||validSupply(v.supply))&&plain(v)&&v.version===1&&Object.hasOwn(strategies,v.strategy)&&text(v.projectDate,10)&&/^\d{4}-\d{2}-\d{2}$/.test(v.projectDate)&&['dwelling-new','existing','other'].includes(v.scope)&&num(v.reserveFraction,0,.9)&&Number.isInteger(v.railWidth)&&num(v.railWidth,1,100)&&(v.railCount===null||Number.isInteger(v.railCount)&&num(v.railCount,1,100))&&plain(v.network)&&(v.network.upstreamA===undefined||optional(v.network.upstreamA,.01))&&[v.network.penSeparated].every(x=>x===null||typeof x==='boolean')&&optional(v.network.zs,0)&&optional(v.network.ikKA,0)&&['earthingNote','upstreamProtection','feedCable'].every(k=>text(v.network[k]))&&(v.spd?.requiredType===undefined||['unknown','T1','T2','T1+T2','T3'].includes(v.spd.requiredType))&&['spd','afdd'].every(k=>plain(v[k])&&['unknown','required','upstream','notRequired'].includes(v[k].assessment)&&text(v[k].note,1000))&&plain(v.lines)&&Object.keys(v.lines).length<=10000&&Object.entries(v.lines).every(([id,l])=>/^\d+$/.test(id)&&validLine(l))&&Array.isArray(v.devices)&&v.devices.length<=10000&&v.devices.every(validDevice)&&new Set(v.devices.map(d=>d.id)).size===v.devices.length;}
 const poleMode=g=>{const modes=new Set(g?.loads.filter(l=>!l.reserve).map(l=>l.mode));if(modes.size>1)return 'unknown';const m=[...modes][0]||'1N';return ({'1N':'1P+N','2N':'2P+N','2L':'2P','3N':'3P+N','3L':'3P'})[m]||'unknown';};
 function propose(panel,cs,b,previous=null,strategy=previous?.strategy||'combined'){
  const v=previous?clone(previous):defaults();v.strategy=strategy;
  // Ruční elektrická rozhodnutí i polohy zůstávají; volná místa jen doplnit.
  const keep=v.devices.filter(d=>d.manual||d.position),covered=new Set(keep.filter(d=>['MCB','RCBO'].includes(d.type)).flatMap(d=>d.circuitIds));const out=[...keep];for(const d of keep){const parent=v.devices.find(x=>x.id===d.rcdId);if(parent&&!out.some(x=>x.id===parent.id))out.push(parent);}
  const add=d=>{if(!out.some(x=>x.id===d.id))out.push(d);};
  const sw=device('main','SWITCH');sw.din=(v.supply?.phases.length??b.settings.phaseCount)===3?4:2;sw.widthSource='estimate';add(sw);
  for(const c of cs.filter(c=>c.panelId===panel.id).sort((a,b)=>a.id-b.id)){
   if(covered.has(c.id))continue;
   const g=b.groups.find(g=>g.circuitId===c.id),grouped=c.kind==='socket'&&strategy!=='individual'||c.kind==='lighting'&&strategy==='grouped';
   const d=device('circuit:'+c.id,grouped?'MCB':'RCBO',[c.id]);d.poles=poleMode(g);d.din=d.type==='MCB'?(g?.n||1):g?.n>1?4:2;d.widthSource='estimate';
   if(grouped){const id=c.kind==='lighting'?'rcd:light:'+c.id:'rcd:'+((g?.phases||[]).join('-')||'unknown'),rcd=device(id,'RCD');rcd.poles=g?.n===1?'1P+N':'unknown';rcd.din=g?.n===1?2:4;rcd.widthSource='estimate';if(c.kind==='lighting'&&v.scope==='dwelling-new'&&NormRegistry.dateCovered(v.projectDate))rcd.deltaMA=30;add(rcd);d.rcdId=id;}
   // 30 mA doloženo jen pro světelný koncový obvod, typ / proud nezvoleny.
   if(c.kind==='lighting'&&v.scope==='dwelling-new'&&NormRegistry.dateCovered(v.projectDate))d.deltaMA=30;
   add(d);
  }
  // Kombinovaná strategie: pevné zátěže a světla individuálně; skupinová se týká jen zásuvek.
  v.devices=out;return v;
 }
 function layout(devices,v){
  const selected=devices.filter(d=>d.selected),known=selected.filter(d=>d.din!==null),modules=known.reduce((n,d)=>n+d.din,0),unknown=selected.length-known.length;
  const minimum=Math.ceil(modules/(1-v.reserveFraction)),placements=[],conflicts=[];
  let rows=v.railCount??Math.max(1,Math.ceil(minimum/v.railWidth));
  const fit=(d,row,col)=>col+d.din<=v.railWidth&&row>=0&&row<(v.railCount??100)&&!placements.some(p=>p.row===row&&col<p.col+p.din&&col+d.din>p.col);
  for(const d of known.filter(d=>d.position)){const {row,col}=d.position;if(!fit(d,row,col)){conflicts.push(d.id);continue;}placements.push({id:d.id,row,col,din:d.din,locked:true});rows=Math.max(rows,row+1);}
  for(const d of known.filter(d=>!d.position)){let found=false;for(let row=0;row<(v.railCount??100)&&!found;row++)for(let col=0;col+d.din<=v.railWidth;col+=.5)if(fit(d,row,col)){placements.push({id:d.id,row,col,din:d.din,locked:false});rows=Math.max(rows,row+1);found=true;break}if(!found)conflicts.push(d.id);}
  const capacity=(v.railCount??rows)*v.railWidth;return {modules,unknown,minimum,rows:v.railCount??rows,capacity,reserve:capacity-modules,preliminary:selected.some(d=>d.widthSource==='estimate'),placements,conflicts,insufficient:capacity<minimum};
 }
 function evaluate(panel,cs,b,design=panel.panelDesign,routes={}){
  const saved=!!design,v=design||defaults(),localMainA=v.supply?v.supply.mainA:b.settings.mainA,localPhaseCount=v.supply?.phases.length??b.settings.phaseCount,results=[],devices=v.devices.filter(d=>d.selected),relevant=cs.filter(c=>c.panelId===panel.id),groups=b.groups.filter(g=>relevant.some(c=>c.id===g.circuitId));
  const add=(id,source,status,msg,inputs={},context={})=>results.push(NormRegistry.result(id,source,status,msg,inputs,context));

  // Výsledek porovnání dvou doložených vstupů není potvrzením celé ochrany.
  function check(id,title,actual,limit,unit,basis,ctx={},direction='max',detail=''){
   const known=Number.isFinite(actual)&&Number.isFinite(limit);
   const ok=known&&(direction==='min'?actual>=limit:actual<=limit);
   const status=!known?'unknown':!ok?'fail':basis?'pass':'unknown';
   const format=n=>Number.isFinite(n)?Number(n.toPrecision(6)).toLocaleString('cs-CZ')+' '+unit:'?';
   const msg=title+' · '+format(actual)+(direction==='min'?' ≥ ':' ≤ ')+format(limit)+(detail?' · '+detail:'');
   const r=NormRegistry.result(id,null,status,msg,{actual,limit,unit,source:basis||null},ctx);
   r.edition='Porovnání projektových a výrobkových údajů';r.evidence='engineering';
   results.push(r);
  }
  const fail=(id,msg,d,c)=>add(id,'switchgear','fail',msg,{}, {deviceId:d?.id,circuitId:c?.id});
  if(v.supply){
   if(v.supply.phases.some(p=>p>=b.settings.phaseCount))add('feed.availability','switchgear','fail','Přívod rozvaděče požaduje fáze, které společný přívod nemá.',v.supply);
   if(!v.supply.confirmed||v.supply.mainA===null)add('feed.supply','overcurrent','unknown','Samostatný přívod rozvaděče není potvrzen nebo nemá známý limit.',v.supply);
   for(const g of groups)if(g.phases.some(p=>!v.supply.phases.includes(p)))add('feed.phases','switchgear','fail','Okruh používá fázi, která není dostupná v přívodu tohoto rozvaděče.',{available:v.supply.phases,used:g.phases},{circuitId:g.circuitId});
  }else if(new Set(cs.map(c=>c.panelId).filter(id=>id!=null)).size>1)add('feed.supply','overcurrent','unknown','Samostatné fáze, limit a síť tohoto rozvaděče nejsou zadány; společný model přívodu nenahrazuje údaje jeho napájecí linky.');
  add('sources.full-text','internal','unknown','Úplné licencované texty a odborná revize pravidel nejsou ověřeny. Výsledek není potvrzení souladu s ČSN.');
  add('sources.date','internal',NormRegistry.dateCovered(v.projectDate)?'pass':'unknown',NormRegistry.dateCovered(v.projectDate)?'Metadata ověřena k datu projektu.':'Datum projektu vyžaduje novou kontrolu platnosti a změn norem.',{projectDate:v.projectDate,checkedOn:NormRegistry.checkedOn});
  if(v.scope!=='dwelling-new')add('scope','internal','unknown','Existující instalace nebo jiný objekt: použitelnost pravidel musí posoudit odborník.');
  const lightingApplicable=v.scope==='dwelling-new'&&NormRegistry.dateCovered(v.projectDate);
  const earthing=v.supply?.earthing??b.settings.earthing;
  add('network','earthing',earthing==='TN-C'?'fail':['TN-S','TN-C-S','TT'].includes(earthing)&&((earthing!=='TN-C-S')||v.network.penSeparated===true)&&(v.supply?.confirmed??b.settings.confirmed)?'pass':earthing==='TN-C-S'&&v.network.penSeparated===false?'fail':'unknown',earthing==='TN-C'?'Navržené chrániče nelze použít v části TN-C. PEN nesmí být spínán.':earthing==='TN-C-S'&&v.network.penSeparated===false?'Rozdělení PEN před chrániči není provedeno.':'Dílčí kontrola zadané sítě a rozdělení PEN. Uzemnění a kontinuita ochranných vodičů se ověřují samostatně.',{earthing,penSeparated:v.network.penSeparated});
  if(!v.network.feedCable||!v.network.upstreamProtection)add('feed.inputs','overcurrent','unknown','Chybí parametry přívodního kabelu / nadřazené ochrany.');
  for(const d of devices){
   if(['MCB','RCBO'].includes(d.type)&&d.circuitIds.length!==1)fail('device.members','Jistič nebo jističochránič musí patřit právě jednomu okruhu.',d);
   const catalog=products.find(p=>p.code===d.product?.code);
   if(catalog){
    const conflict=['type','rating','breakingKA','deltaMA','rcdType','curve'].some(k=>catalog[k]!=null&&d[k]!=null&&d[k]!=='unknown'&&catalog[k]!==d[k])||d.widthSource==='user'&&d.din!=null&&catalog.din!==d.din||d.widthSource==='user'&&d.poles!=='unknown'&&catalog.poles!==d.poles;
    if(conflict)fail('product.parameters','Ruční parametry neodpovídají údajům výrobce pro vybraný kód Noark. Zkontrolujte výrobek nebo zrušte jeho přiřazení.',d);
   }
   const ctx={deviceId:d.id},e=d.evidence&&sourced(d.evidence,deviceBasis(v,d,b))?d.evidence:null;
   if(d.type==='SPD'){
    check('spd.voltage','Nejvyšší trvalé provozní napětí SPD / požadované Uc',field(e,'uc'),field(e,'requiredUc'),'V',e?.source,ctx,'min');
    check('spd.protection','Ochranná hladina v místě zařízení / jeho impulzní výdrž',field(e,'up'),field(e,'withstand'),'kV',e?.source,ctx);
    check('spd.leads','Délka připojení SPD / doložená mez',field(e,'leadM'),field(e,'maxLeadM'),'m',e?.source,ctx);
    if(v.spd.requiredType&&v.spd.requiredType!=='unknown'&&!devices.some(x=>x.type==='SPD'&&x.spdType===v.spd.requiredType))add('spd.type','surge',d.spdType==='unknown'||devices.filter(x=>x.type==='SPD').length>1||d.spdType==='T1+T2'?'unknown':'fail','Zvolený typ neodpovídá zadanému požadavku pro tuto sestavu. Ověřte kombinaci stupňů.',{required:v.spd.requiredType,selected:d.spdType},ctx);
   }
   if(d.type==='AFDD'&&!d.circuitIds.length)add('afdd.circuit','thermal','unknown','Určete chráněný okruh obloukové ochrany a ověřte výrobcem povolenou kombinaci.',{},ctx);
   if(d.type==='RELAY'&&d.contactorId&&!devices.some(x=>x.type==='CONTACTOR'&&x.id===d.contactorId))fail('relay.contactor','Ovládaný stykač chybí nebo není vybrán.',d);
   if(['RELAY','CONTACTOR','PSU'].includes(d.type))check('aux.current',d.type==='PSU'?'Zatížení DC zdroje / dovolený výstupní proud':'Spínaný proud / mez v doložené kategorii užití',field(e,'loadA'),field(e,'dutyA'),'A',e?.source,ctx);
   if(d.type==='PSU')add('dc.voltage','switchgear',e?.dcV>0&&e?.requiredV>0?(e.dcV===e.requiredV?'pass':'fail'):'unknown','Shoda jmenovitého napětí zdroje a DC zátěže. Ověřte jištění výstupních větví.',{actual:e?.dcV,required:e?.requiredV,source:e?.source},ctx);
   if(d.switchesPE===undefined)add('pe.data','earthing','unknown','Průchod a kontinuita ochranného vodiče PE vyžadují doložení.',{},{deviceId:d.id});
   if(d.switchesPE===true)fail('pe.switch','Ochranný vodič PE nesmí být vypínán.',d);
   if(d.switchesPen)fail('pen.switch','Vodič PEN nesmí být vypínán.',d);
   for(const id of d.circuitIds)if(!relevant.some(c=>c.id===id))fail('device.orphan','Přístroj odkazuje na odstraněný okruh nebo jiný rozvaděč. Ruční volba zachována.',d,{id});
  }
  const main=devices.filter(d=>d.type==='SWITCH');
  add('main.separate','switchgear',main.length===1?'pass':main.length>1?'fail':'unknown','Hlavní vypínač je samostatný přístroj; nenahrazuje hlavní jistič přívodu.');
  for(const d of main){const count={'1P':1,'1P+N':2,'2P':2,'2P+N':3,'3P':3,'3P+N':4,'4P':4}[d.poles];if(count&&({'1P':1,'1P+N':1,'2P':2,'2P+N':2,'3P':3,'3P+N':3,'4P':3}[d.poles])<localPhaseCount)fail('main.poles','Hlavní vypínač nepokrývá všechny fáze přívodu.',d);if(d.rating===null||d.poles==='unknown')add('main.parameters','switchgear','unknown','Hlavní vypínač: chybí proud / zapojení a podmínky použití.',{}, {deviceId:d.id});else if(localMainA!==null&&d.rating<localMainA)fail('main.rating','Proud hlavního vypínače je menší než zadaný limit přívodu.',d);}
  const neutral=new Map(),branches=new Map();
  for(const c of relevant){
   const ctx={circuitId:c.id},g=groups.find(g=>g.circuitId===c.id),l={...lineDefaults(),...v.lines[c.id]},protect=devices.filter(d=>['MCB','RCBO'].includes(d.type)&&d.circuitIds.includes(c.id)),d=protect[0];
   if(protect.length!==1){add('line.protection','overcurrent',protect.length>1?'fail':'unknown','Okruh musí mít jednoznačnou zvolenou ochrannou větev.',{count:protect.length},ctx);continue;}
   const rcd=d.type==='RCBO'?d:devices.find(x=>x.id===d.rcdId&&x.type==='RCD'),branch=rcd?.id;
   if(branch){if(!branches.has(branch))branches.set(branch,[]);branches.get(branch).push(c);}
   if(d.rcdId&&(!rcd||d.type==='RCBO'))fail('rcd.link','Neplatné přiřazení nadřazeného skupinového chrániče. Ověřte uložené zapojení.',d,c);
   if(!rcd)add('rcd.missing','switchgear','unknown','Chybí proudový chránič nebo platná vazba na něj.',{}, {...ctx,deviceId:d.id});
   const modes=g?.loads.filter(x=>!x.reserve).map(x=>x.mode)||[];
   const n=g?.n||1,needsN=!modes.length||modes.some(m=>m.endsWith('N'));
   const poleCheck=(dev)=>{if(!dev)return;const count={'1P':1,'1P+N':2,'2P':2,'2P+N':3,'3P':3,'3P+N':4,'4P':4}[dev.poles];const phasePoles={'1P':1,'1P+N':1,'2P':2,'2P+N':2,'3P':3,'3P+N':3,'4P':3}[dev.poles],required=n+(needsN&&dev.type!=='MCB'?1:0);if(!count)add('poles','switchgear','unknown','Chybí ověřené zapojení pólů.',{required}, {...ctx,deviceId:dev.id});else if(count<required||phasePoles<n||(needsN&&['RCD','RCBO'].includes(dev.type)&&!['1P+N','2P+N','3P+N','4P'].includes(dev.poles)))fail('poles','Počet pólů nebo vedení N neodpovídá živým vodičům okruhu.',dev,c);if(n>1&&dev.commonTrip!==true)add('common-trip','switchgear',dev.commonTrip===false?'fail':'unknown','Vícefázová větev vyžaduje ověření společného odpojení.',{}, {...ctx,deviceId:dev.id});};
   poleCheck(d);if(rcd!==d)poleCheck(rcd);
   if(!g?.phases.length||g.diagnostics.some(x=>x.level==='error'))add('line.load','overcurrent','fail','Rozpor fází nebo vstupních údajů z bilance.',{},ctx);
   const loads=g?.loads.filter(x=>!x.reserve)||[],currents=loads.some(x=>!x.fullCurrents)?null:Array.from({length:n},(_,i)=>loads.reduce((sum,x)=>sum+(x.fullCurrents?.[i]||0),0)),ib=currents?.length?Math.max(...currents):null;
   const completeLoad=ib!==null&&loads.every(l=>l.source===undefined||l.source==='nameplate'&&l.connectionPointId!=null&&(l.pf>0||l.nameplateA?.length))&&!g?.diagnostics.some(x=>x.level==='error')&&loads.length>0&&!g?.free&&!g?.unplannedFree;
   const ik=l.ikKA==null?v.network.ikKA:Math.max(l.ikKA,v.network.ikKA??0);
   const de=sourced(d.evidence,deviceBasis(v,d,b))?d.evidence:null;
   const le=sourced(l.evidence,lineBasis(v,c,b,routes[c.id]))?l.evidence:null;
   const factors=[le?.baseIz,le?.tempFactor,le?.groupFactor,le?.otherFactor];
   const corrected=factors.every(n=>n>0)?factors.reduce((a,n)=>a*n,1):null;
   const iz=l.iz===null?corrected:corrected===null?l.iz:Math.min(l.iz,corrected);
   const documentedIz=(corrected!==null||l.izNote)&&l.installation&&l.grouping&&l.temperature!==null;
   add('ib-in-iz','overcurrent',d.rating!==null&&ib!==null&&ib>d.rating||d.rating!==null&&iz!==null&&d.rating>iz?'fail':completeLoad&&d.rating!==null&&iz!==null&&documentedIz?'pass':'unknown','Porovnání Ib ≤ In ≤ Iz: '+[ib,d.rating,iz].map(n=>n==null?'?':Number(n.toPrecision(5)).toLocaleString('cs-CZ')).join(' / ')+' A. '+(corrected!==null?'Iz po zadaných korekcích: '+corrected+' A. ':'')+'Úplná nadproudová ochrana vyžaduje další ověření.',{ib,in:d.rating,iz,corrected,factors,source:le?.source||l.izNote},{...ctx,deviceId:d.id});
   const both=de&&le?de.source+' / '+le.source:'';
   const branchCtx={...ctx,deviceId:d.id};
   const loopFault=(earthing==='TN-S'||earthing==='TN-C-S'&&v.network.penSeparated===true)&&l.zs>0&&le?.minV>0?le.minV/l.zs:null;
   const endFault=le?.minA==null?loopFault:loopFault===null?le.minA:Math.min(le.minA,loopFault);
   const time=de?.tripA>0&&de?.tripS>0&&endFault>=de.tripA?de.tripS:null;
   check('trip.current','Minimální poruchový proud na konci okruhu / proud z horní meze křivky',endFault,de?.tripA>0?de.tripA:null,'A',both,branchCtx,'min');
   const worstTime=l.disconnectS>0&&time!==null?Math.max(time,l.disconnectS):l.disconnectS>0?l.disconnectS:time;
   check('disconnection','Doba odpojení pro posuzovaný okruh',worstTime,l.maxDisconnectS>0?l.maxDisconnectS:null,'s',time!==null?both:le?.source&&endFault>0&&d.rating>0?le.source:'',branchCtx);
   check('overload.i2','Smluvený vybavovací proud / mez vedení',de?.i2>0?de.i2:null,le?.i2Limit>0?le.i2Limit:null,'A',both,branchCtx);
   check('short.energy','Propuštěná energie / odolnost vodiče',field(de,'energy'),field(le,'energyLimit')??(le?.k>0&&le?.area>0?(le.k*le.area)**2:null),'A²s',ik>0&&both,branchCtx);
   check('motor.start','Rozběh / mez bez vybavení pro stejnou dobu',field(le,'startA'),field(le,'noTripA'),'A',le?.source,branchCtx);
   check('selectivity.limit','Předpokládaný zkrat / mez selektivity podle tabulky dvojice',ik>0?ik:null,field(de,'selectKA'),'kA',de?.source&&v.network.upstreamProtection.trim()&&de.source,branchCtx);

   add('breaking-capacity','overcurrent',ik>0&&d.breakingKA!==null?(d.breakingKA<ik?'fail':le?.source&&(de?.source||d.product?.technicalUrl)?'pass':'unknown'):'unknown','Porovnání zadané vypínací schopnosti a proudu zkratu; nutno ověřit koordinaci a parametry přístroje.',{ikKA:ik,breakingKA:d.breakingKA,source:[le?.source,de?.source||d.product?.technicalUrl].filter(Boolean).join(' / ')},{...ctx,deviceId:d.id});
   add('line.full-verification','overcurrent','unknown','Nutné odborné ověření I₂, tepelné odolnosti, rozběhu, selektivity, N/PE, kabelu a vnějších vlivů; článek plného textu neověřen.',{cable:c.cable,cableNote:l.cableNote},ctx);
   const measuredDrop=le?.sourceV>0&&le?.endV>0?100*(le.sourceV-le.endV)/le.sourceV:null;
   check('voltage-drop','Úbytek napětí / zadaná mez',l.voltageDrop==null?measuredDrop:Math.max(l.voltageDrop,measuredDrop??0),l.maxVoltageDrop,'%',le?.source,ctx);
   if(rcd){
    const rctx={...ctx,deviceId:rcd.id};
    if(earthing==='TT')check('tt.touch','Součin RA a IΔn / zadaná mez dotykového napětí',le?.earthOhm>0&&rcd.deltaMA>0?le.earthOhm*rcd.deltaMA/1000:null,field(le,'touchLimit'),'V',le?.source,rctx);
    check('rcd.test','Doba vybavení při zadaném zkušebním proudu / mez pro tentýž test',field(le,'rcdTestS'),field(le,'rcdLimitS'),'s',le?.rcdTestMA>0&&le?.source,rctx,'max','zkušební proud '+(le?.rcdTestMA??'?')+' mA');
    if(rcd.deltaMA===null||rcd.rcdType==='unknown')add('rcd.parameters','switchgear','unknown','Chybí citlivost / typ chrániče a požadavky spotřebičů.',{}, {...ctx,deviceId:rcd.id});
    if(l.requiredRcdType!=='unknown'&&rcd.rcdType!==l.requiredRcdType)add('rcd.type','switchgear',rcd.rcdType==='unknown'?'unknown':'fail','Typ chrániče neodpovídá zadanému požadavku; náhradu musí potvrdit odborník.',{required:l.requiredRcdType,selected:rcd.rcdType},{...ctx,deviceId:rcd.id});
    if(l.neutralBar){if(!neutral.has(l.neutralBar))neutral.set(l.neutralBar,[]);neutral.get(l.neutralBar).push({branch,c,d:rcd});}else add('neutral.data','switchgear','unknown','Ověřte samostatnou svorkovnici N za chráničem '+branch+'.',{},ctx);
   }
  }
  for(const [id,cs] of branches){const d=devices.find(d=>d.id===id),phaseSet=new Set(cs.flatMap(c=>groups.find(g=>g.circuitId===c.id)?.phases||[])),poleCounts={'1P':1,'1P+N':2,'2P':2,'2P+N':3,'3P':3,'3P+N':4,'4P':4};const needsNeutral=cs.some(c=>{const loads=groups.find(g=>g.circuitId===c.id)?.loads.filter(l=>!l.reserve)||[];return !loads.length||loads.some(l=>l.mode.endsWith('N'));});if(poleCounts[d.poles]&&poleCounts[d.poles]<phaseSet.size+Number(needsNeutral))fail('rcd.phase-poles','Chránič nemá dost pólů pro všechny fáze skupiny a N.',d);const perPhase=Array.from({length:b.settings.phaseCount},(_,i)=>cs.reduce((sum,c)=>{const g=groups.find(g=>g.circuitId===c.id),index=g?.phases.indexOf(i)??-1;return sum+(index<0?0:g.loads.filter(l=>!l.reserve).reduce((n,l)=>n+(l.fullCurrents?.[index]||0),0))},0));if(d.rating!==null&&Math.max(...perPhase)>d.rating)fail('rcd.rating','Známý proud skupiny překračuje jmenovitý proud chrániče.',d);const ls=cs.filter(c=>c.kind==='lighting');
   for(const c of ls)add('lighting.individual','lighting-rcd',!lightingApplicable?'unknown':cs.length!==1||d.deltaMA!==null&&d.deltaMA>30?'fail':d.deltaMA!==null&&v.scope==='dwelling-new'&&NormRegistry.dateCovered(v.projectDate)?'pass':'unknown','Světelný koncový okruh: vlastní chránič do 30 mA bez dalšího světelného či zásuvkového okruhu. Ověřena jen tato podmínka dle veřejného výkladu TNK 22.',{circuits:cs.map(x=>x.id),deltaMA:d.deltaMA},{deviceId:id,circuitId:c.id});
   if(!ls.length&&cs.every(c=>c.kind==='socket'))add('socket.grouping','socket-rcd',v.scope==='dwelling-new'&&NormRegistry.dateCovered(v.projectDate)?'pass':'unknown','Více zásuvkových okruhů může sdílet chránič. Počet není normová konstanta; další technické podmínky zůstávají k ověření.',{circuits:cs.map(x=>x.id)},{deviceId:id});
   const lines=cs.map(c=>({...lineDefaults(),...v.lines[c.id]})),leak=lines.every(l=>l.leakMA!==null)?lines.reduce((n,l)=>n+l.leakMA,0):null,budgets=lines.map(l=>l.leakBudgetMA).filter(x=>x!==null),budget=budgets.length?Math.min(...budgets):null;
   const proofs=cs.map((c,i)=>sourced(lines[i].evidence,lineBasis(v,c,b,routes[c.id]))?lines[i].evidence.source:'');
   check('rcd.leakage','Součet unikajících proudů / projektový limit skupiny',leak,budget,'mA',proofs.every(Boolean)?proofs.join(' / '):'',{deviceId:id});
   if(d.type==='RCD'){
    const e=sourced(d.evidence,deviceBasis(v,d,b))?d.evidence:null,ik=v.network.ikKA;
    const source=v.network.upstreamProtection.trim()&&e?.source;
    check('rccb.backup','Jmenovitý proud předřazené ochrany / mez pro uvedený typ',v.network.upstreamA,field(e,'backupA'),'A',source,{deviceId:id});
    check('rccb.conditional','Zkrat v místě chrániče / podmíněná odolnost kombinace',ik>0?ik:null,field(e,'conditionalKA'),'kA',source&&v.network.upstreamA>0&&e?.backupA>=v.network.upstreamA&&source,{deviceId:id});
   }
   add('rcd.coordination','switchgear','unknown','Ověřte proud chrániče po fázích, jeho nadproudovou ochranu, selektivitu a vliv výpadku.',{}, {deviceId:id});
  }
  for(const entries of neutral.values())if(new Set(entries.map(e=>e.branch)).size>1)for(const e of entries)fail('neutral.mixed','Společný N za různými chrániči: oddělte neutrální vodiče skupin.',e.d,e.c);
  for(const c of relevant.filter(c=>c.kind==='lighting'&&!([...branches.values()].some(cs=>cs.includes(c)))))add('lighting.individual','lighting-rcd',lightingApplicable?'fail':'unknown','Světelný okruh nemá vlastní proudový chránič.',{}, {circuitId:c.id});
  for(const kind of ['spd','afdd'])add(kind+'.assessment',kind==='spd'?'surge':'thermal','unknown',(kind==='spd'?'Přepěťová ochrana':'Oblouková ochrana')+': '+({unknown:'chybí posouzení použitelnosti.',upstream:'ochrana výše v síti nenahrazuje ověření koordinace a účinnosti.',required:'požadována; ověřte vybraný přístroj a zapojení.',notRequired:'odůvodnění nepoužití vyžaduje odborné ověření.'})[v[kind].assessment],v[kind]);
  if(v.afdd.assessment==='required'&&!devices.some(d=>d.type==='AFDD'))add('afdd.missing','internal','fail','Požadovaná oblouková ochrana není vybrána.');
  if(v.spd.assessment==='required'&&!devices.some(d=>d.type==='SPD'))add('spd.missing','surge','fail','Požadovaný svodič přepětí není vybrán.');
  const phaseA=Array.from({length:b.settings.phaseCount},(_,i)=>groups.reduce((sum,g)=>sum+g.loads.filter(l=>!l.reserve).reduce((n,l)=>n+(g.phases.includes(i)?l.fullCurrents?.[g.phases.indexOf(i)]||0:0),0),0));if(localMainA!==null&&phaseA.some(a=>a>localMainA))add('supply.overload','overcurrent','fail',v.supply?'Známé zatížení rozvaděče překračuje jeho samostatně zadaný limit přívodu.':'Známé zatížení rozvaděče překračuje zadaný limit společného přívodu.',{phaseA,mainA:localMainA});
  const packing=layout(devices,v);for(const id of packing.conflicts)add('din.collision','assembly','fail','Přístroj přesahuje řadu nebo koliduje s ruční polohou.',{}, {deviceId:id});
  if(packing.insufficient)add('din.reserve','assembly','fail','Kapacita skříně nestačí na zvolený podíl volného místa.',{minimum:packing.minimum,capacity:packing.capacity});
  const enclosure=sourced(v.enclosure,enclosureBasis(v))?v.enclosure:null;
  const losses=devices.map(d=>sourced(d.evidence,deviceBasis(v,d,b))?field(d.evidence,'lossW'):null);
  const otherLoss=enclosure?.wiringBasis===wiringBasis(v,b)?field(enclosure,'otherW'):null;
  const knownLoss=losses.reduce((sum,w)=>sum+(w??0),otherLoss??0);
  const missingLoss=losses.filter(w=>w===null).length+(otherLoss===null?1:0);
  check('assembly.loss','Ztráty přístrojů a vodičů / ztrátový výkon skříně',knownLoss||!missingLoss?knownLoss:null,field(enclosure,'limitW'),'W',devices.length&&missingLoss===0&&field(enclosure,'ambient')!==null&&enclosure.source,{},'max',missingLoss?'známý mezisoučet, chybí '+missingLoss+' údajů':'zadaná teplota '+(enclosure?.ambient??'?')+' °C');
  add('assembly.verification','assembly','unknown','DIN je pouze prostorová kontrola. Porovnejte ztrátový výkon se skříní. Rozložení teplot, oteplení svorek, vodiče, N/PE a ověření konkrétní sestavy zůstávají k odbornému ověření.',{unknownWidths:packing.unknown,estimatedWidths:packing.preliminary});
  add('special.conditions','verification','unknown','Nutná výchozí revize a ověření zvláštních podmínek: koupelna (část 7-701), EV, fotovoltaika, uzemnění, vnější vlivy. Použitelné články nejsou ověřeny.');
  if(groups.some(g=>g.free||g.unknown)||b.diagnostics.some(r=>r.level==='error'&&r.group===null))add('supply.incomplete','overcurrent','unknown','Bilance obsahuje neznámé zátěže, rezervy nebo společné přívodní omezení; celkovou dostatečnost nelze potvrdit.');
  const bad=results.filter(r=>r.status==='fail'),invalidIds=new Set(bad.map(r=>r.deviceId).filter(Boolean)),billDevices=devices.filter(d=>!invalidIds.has(d.id)&&!invalidIds.has(d.rcdId)&&!bad.some(r=>d.circuitIds.includes(r.circuitId))&&!bad.some(r=>['network','pe.switch','pen.switch','main.poles','main.rating','feed.availability'].includes(r.ruleId)));
  return {version,records:results,circuitMarks:Object.fromEntries(relevant.map(c=>[c.id,CircuitEngine.mark(c)])),registryVersion:NormRegistry.version,id:panel.id,saved,design:v,devices,results,status:bad.length?'fail':'unknown',packing,billDevices,counts:Object.fromEntries(types.map(t=>[t,devices.filter(d=>d.type===t).length])),phaseA:Array.from({length:b.settings.phaseCount},(_,i)=>groups.reduce((n,g)=>n+g.loads.filter(l=>!l.reserve).reduce((s,l)=>s+(g.phases.includes(i)?l.fullCurrents?.[g.phases.indexOf(i)]||0:0),0),0))};
 }
 function mark(d){if(!d)return 'Neurčeno';if(d.id==='main')return 'QS1';if(d.id.startsWith('circuit:'))return 'QF'+d.circuitIds[0];if(d.id.startsWith('rcd:light:'))return 'FI-S'+d.id.split(':').at(-1);if(d.id.startsWith('rcd:'))return 'FI-'+d.id.slice(4).split('-').map(x=>x==='unknown'?'?':'L'+(Number(x)+1)).join('+');return ({SWITCH:'QS',RCD:'FI',SPD:'FV',TERMINAL:'X'}[d.type]||'Q')+'-'+d.id.split(':').at(-1);}
 function describe(d){return (d.product?'Noark '+d.product.model+' · ':'')+names[d.type]+' ('+({SWITCH:'QS',MCB:'MCB',RCD:'RCD',RCBO:'RCBO',SPD:'SPD',AFDD:'AFDD'}[d.type]||d.type)+') · '+(d.rating===null?'proud neurčen':d.rating+' A')+' · '+(d.poles==='unknown'?'póly neurčeny':d.poles)+(d.deltaMA===null?'':' · '+d.deltaMA+' mA')+(d.rcdType==='unknown'?'':' · typ '+d.rcdType);}
 return {version,products,productCandidate,engineeringRows,evidenceFields,routeEvidence,deviceBasis,lineBasis,enclosureBasis,wiringBasis,mark,types,names,strategies,defaults,device,lineDefaults,valid,validDevice,validProduct,validSupply,propose,evaluate,layout,describe,poleMode};
})();
