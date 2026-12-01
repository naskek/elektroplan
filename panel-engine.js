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
 function validDevice(d){return (d?.product===undefined||validProduct(d.product))&&plain(d)&&text(d.id,80)&&/^[a-zA-Z0-9:_-]+$/.test(d.id)&&types.includes(d.type)&&Array.isArray(d.circuitIds)&&d.circuitIds.length<=10000&&d.circuitIds.every(n=>Number.isSafeInteger(n)&&n>0)&&new Set(d.circuitIds).size===d.circuitIds.length&&(d.rcdId===null||text(d.rcdId,80))&&optional(d.rating,.01,10000)&&['unknown','1P','1P+N','2P','2P+N','3P','3P+N','4P'].includes(d.poles)&&['unknown','B','C','D','other'].includes(d.curve)&&optional(d.breakingKA,.001,1000)&&optional(d.deltaMA,.001,10000)&&['unknown','AC','A','F','B','B+','other'].includes(d.rcdType)&&optional(d.din,.5,100)&&['user','estimate'].includes(d.widthSource)&&typeof d.selected==='boolean'&&typeof d.manual==='boolean'&&typeof d.switchesPen==='boolean'&&(d.commonTrip===null||typeof d.commonTrip==='boolean')&&['unknown','T1','T2','T1+T2','T3'].includes(d.spdType)&&(d.position===null||plain(d.position)&&Number.isInteger(d.position.row)&&d.position.row>=0&&d.position.row<100&&num(d.position.col,0,100));}
 const lineDefaults=()=>({iz:null,izNote:'',installation:'',temperature:null,grouping:'',zs:null,ikKA:null,disconnectS:null,maxDisconnectS:null,leakMA:null,leakBudgetMA:null,requiredRcdType:'unknown',neutralBar:'',cableNote:'',voltageDrop:null,maxVoltageDrop:null});
 function validLine(l){const def=lineDefaults();return plain(l)&&Object.keys(l).every(k=>Object.hasOwn(def,k))&&['iz','temperature','zs','ikKA','disconnectS','maxDisconnectS','leakMA','leakBudgetMA','voltageDrop','maxVoltageDrop'].every(k=>l[k]===undefined||optional(l[k],k==='temperature'?-100:0))&&['izNote','installation','grouping','neutralBar','cableNote'].every(k=>l[k]===undefined||text(l[k]))&&(l.requiredRcdType===undefined||['unknown','AC','A','F','B','B+','other'].includes(l.requiredRcdType));}
 function valid(v){return (v?.supply===undefined||validSupply(v.supply))&&plain(v)&&v.version===1&&Object.hasOwn(strategies,v.strategy)&&text(v.projectDate,10)&&/^\d{4}-\d{2}-\d{2}$/.test(v.projectDate)&&['dwelling-new','existing','other'].includes(v.scope)&&num(v.reserveFraction,0,.9)&&Number.isInteger(v.railWidth)&&num(v.railWidth,1,100)&&(v.railCount===null||Number.isInteger(v.railCount)&&num(v.railCount,1,100))&&plain(v.network)&&[v.network.penSeparated].every(x=>x===null||typeof x==='boolean')&&optional(v.network.zs,0)&&optional(v.network.ikKA,0)&&['earthingNote','upstreamProtection','feedCable'].every(k=>text(v.network[k]))&&['spd','afdd'].every(k=>plain(v[k])&&['unknown','required','upstream','notRequired'].includes(v[k].assessment)&&text(v[k].note,1000))&&plain(v.lines)&&Object.keys(v.lines).length<=10000&&Object.entries(v.lines).every(([id,l])=>/^\d+$/.test(id)&&validLine(l))&&Array.isArray(v.devices)&&v.devices.length<=10000&&v.devices.every(validDevice)&&new Set(v.devices.map(d=>d.id)).size===v.devices.length;}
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
   if(grouped){const id=c.kind==='lighting'?'rcd:light:'+c.id:'rcd:'+((g?.phases||[]).join('-')||'unknown'),rcd=device(id,'RCD');rcd.poles=g?.n===1?'1P+N':'unknown';rcd.din=g?.n===1?2:4;rcd.widthSource='estimate';if(c.kind==='lighting')rcd.deltaMA=30;add(rcd);d.rcdId=id;}
   // 30 mA doloženo jen pro světelný koncový obvod, typ / proud nezvoleny.
   if(c.kind==='lighting')d.deltaMA=30;
   add(d);
  }
  // Kombinovaná strategie: pevné zátěže a světla individuálně; skupinová se týká jen zásuvek.
  v.devices=out;return v;
 }
 function layout(devices,v){
  const selected=devices.filter(d=>d.selected),known=selected.filter(d=>d.din!==null),modules=known.reduce((n,d)=>n+d.din,0),unknown=selected.length-known.length;
  const minimum=Math.ceil(modules/(1-v.reserveFraction)),slots=new Map(),placements=[],conflicts=[];
  let rows=v.railCount??Math.max(1,Math.ceil(minimum/v.railWidth));
  const fit=(d,row,col)=>col+d.din<=v.railWidth&&row>=0&&row<(v.railCount??100)&&!placements.some(p=>p.row===row&&col<p.col+p.din&&col+d.din>p.col);
  for(const d of known.filter(d=>d.position)){const {row,col}=d.position;if(!fit(d,row,col))conflicts.push(d.id);placements.push({id:d.id,row,col,din:d.din,locked:true});rows=Math.max(rows,row+1);}
  for(const d of known.filter(d=>!d.position)){let found=false;for(let row=0;row<(v.railCount??100)&&!found;row++)for(let col=0;col+d.din<=v.railWidth;col+=.5)if(fit(d,row,col)){placements.push({id:d.id,row,col,din:d.din,locked:false});rows=Math.max(rows,row+1);found=true;break}if(!found)conflicts.push(d.id);}
  const capacity=(v.railCount??rows)*v.railWidth;return {modules,unknown,minimum,rows:v.railCount??rows,capacity,reserve:capacity-modules,preliminary:selected.some(d=>d.widthSource==='estimate'),placements,conflicts,insufficient:capacity<minimum};
 }
 function evaluate(panel,cs,b,design=panel.panelDesign){
  const saved=!!design,v=design||defaults(),localMainA=v.supply?v.supply.mainA:b.settings.mainA,localPhaseCount=v.supply?.phases.length??b.settings.phaseCount,results=[],devices=v.devices.filter(d=>d.selected),relevant=cs.filter(c=>c.panelId===panel.id),groups=b.groups.filter(g=>relevant.some(c=>c.id===g.circuitId));
  const add=(id,source,status,msg,inputs={},context={})=>results.push(NormRegistry.result(id,source,status,msg,inputs,context));
  const fail=(id,msg,d,c)=>add(id,'switchgear','fail',msg,{}, {deviceId:d?.id,circuitId:c?.id});
  if(v.supply){
   if(v.supply.phases.some(p=>p>=b.settings.phaseCount))add('feed.availability','switchgear','fail','Přívod rozvaděče požaduje fáze, které společný přívod nemá.',v.supply);
   if(!v.supply.confirmed||v.supply.mainA===null)add('feed.supply','overcurrent','unknown','Samostatný přívod rozvaděče není potvrzen nebo nemá známý limit.',v.supply);
   for(const g of groups)if(g.phases.some(p=>!v.supply.phases.includes(p)))add('feed.phases','switchgear','fail','Okruh používá fázi, která není dostupná v přívodu tohoto rozvaděče.',{available:v.supply.phases,used:g.phases},{circuitId:g.circuitId});
  }else if(new Set(cs.map(c=>c.panelId).filter(id=>id!=null)).size>1)add('feed.supply','overcurrent','unknown','Samostatné fáze, limit a síť tohoto rozvaděče nejsou zadány; společný model přívodu nenahrazuje údaje jeho napájecí linky.');
  add('sources.full-text','internal','unknown','Úplné licencované texty a odborná revize pravidel nejsou ověřeny. Výsledek není potvrzení souladu s ČSN.');
  add('sources.date','internal',NormRegistry.dateCovered(v.projectDate)?'pass':'unknown',NormRegistry.dateCovered(v.projectDate)?'Metadata ověřena k datu projektu.':'Datum projektu vyžaduje novou kontrolu platnosti a změn norem.',{projectDate:v.projectDate,checkedOn:NormRegistry.checkedOn});
  if(v.scope!=='dwelling-new')add('scope','internal','unknown','Existující instalace nebo jiný objekt: použitelnost pravidel musí posoudit odborník.');
  const earthing=v.supply?.earthing??b.settings.earthing;
  add('network','earthing',earthing==='TN-C'?'fail':['TN-S','TN-C-S','TT'].includes(earthing)&&((earthing!=='TN-C-S')||v.network.penSeparated===true)?'pass':earthing==='TN-C-S'&&v.network.penSeparated===false?'fail':'unknown',earthing==='TN-C'?'Navržené chrániče nelze použít v části TN-C. PEN nesmí být spínán.':earthing==='TN-C-S'&&v.network.penSeparated===false?'Rozdělení PEN před chrániči není provedeno.':'Ověřte síť, místo rozdělení PEN, uzemnění a ochranné vodiče.',{earthing,penSeparated:v.network.penSeparated});
  if(!v.network.feedCable||!v.network.upstreamProtection)add('feed.inputs','overcurrent','unknown','Chybí parametry přívodního kabelu / nadřazené ochrany.');
  for(const d of devices){
   if(['MCB','RCBO'].includes(d.type)&&d.circuitIds.length!==1)fail('device.members','Jistič nebo jističochránič musí patřit právě jednomu okruhu.',d);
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
   if(!rcd)add('rcd.missing','switchgear','unknown','Chybí proudový chránič nebo platná vazba na něj.',{}, {...ctx,deviceId:d.id});
   const modes=g?.loads.filter(x=>!x.reserve).map(x=>x.mode)||[];
   const n=g?.n||1,needsN=!modes.length||modes.some(m=>m.endsWith('N'));
   const poleCheck=(dev)=>{if(!dev)return;const count={'1P':1,'1P+N':2,'2P':2,'2P+N':3,'3P':3,'3P+N':4,'4P':4}[dev.poles];const phasePoles={'1P':1,'1P+N':1,'2P':2,'2P+N':2,'3P':3,'3P+N':3,'4P':3}[dev.poles],required=n+(needsN&&dev.type!=='MCB'?1:0);if(!count)add('poles','switchgear','unknown','Chybí ověřené zapojení pólů.',{required}, {...ctx,deviceId:dev.id});else if(count<required||phasePoles<n||(needsN&&['RCD','RCBO'].includes(dev.type)&&!['1P+N','2P+N','3P+N','4P'].includes(dev.poles)))fail('poles','Počet pólů nebo vedení N neodpovídá živým vodičům okruhu.',dev,c);if(n>1&&dev.commonTrip!==true)add('common-trip','switchgear',dev.commonTrip===false?'fail':'unknown','Vícefázová větev vyžaduje ověření společného odpojení.',{}, {...ctx,deviceId:dev.id});};
   poleCheck(d);if(rcd!==d)poleCheck(rcd);
   if(!g?.phases.length||g.diagnostics.some(x=>x.level==='error'))add('line.load','overcurrent','fail','Rozpor fází nebo vstupních údajů z bilance.',{},ctx);
   const loads=g?.loads.filter(x=>!x.reserve)||[],currents=loads.some(x=>!x.fullCurrents)?null:Array.from({length:n},(_,i)=>loads.reduce((sum,x)=>sum+(x.fullCurrents?.[i]||0),0)),ib=currents?.length?Math.max(...currents):null;
   const completeLoad=ib!==null&&loads.length>0&&!g?.free&&!g?.unplannedFree;
   add('ib-in-iz','overcurrent',d.rating!==null&&ib!==null&&ib>d.rating?'fail':d.rating!==null&&l.iz!==null&&d.rating>l.iz?'fail':completeLoad&&d.rating!==null&&l.iz!==null&&l.izNote&&l.installation&&l.grouping&&l.temperature!==null?'pass':'unknown','Inženýrské porovnání Ib ≤ In ≤ Iz; Iz musí být doloženo pro skutečné podmínky. Úplná nadproudová ochrana tím není ověřena.',{ib,in:d.rating,iz:l.iz,izNote:l.izNote,installation:l.installation,grouping:l.grouping,temperature:l.temperature},{...ctx,deviceId:d.id});
   const ik=l.ikKA??v.network.ikKA,zs=l.zs??v.network.zs;
   add('breaking-capacity','overcurrent',ik!==null&&d.breakingKA!==null?(d.breakingKA>=ik?'pass':'fail'):'unknown','Porovnání zadané vypínací schopnosti a proudu zkratu; nutno ověřit koordinaci a parametry přístroje.',{ikKA:ik,breakingKA:d.breakingKA},{...ctx,deviceId:d.id});
   add('disconnection','shock',l.disconnectS!==null&&l.maxDisconnectS!==null&&l.disconnectS>l.maxDisconnectS?'fail':'unknown','Automatické odpojení: nutné Zs, charakteristika, odvození času a ověřená přípustná doba podle použitelného článku.',{zs,curve:d.curve,disconnectS:l.disconnectS,maxDisconnectS:l.maxDisconnectS},ctx);
   add('line.full-verification','overcurrent','unknown','Nutné odborné ověření I₂, tepelné odolnosti, rozběhu, selektivity, N/PE, kabelu a vnějších vlivů; článek plného textu neověřen.',{cable:c.cable,cableNote:l.cableNote},ctx);
   add('voltage-drop','wiring',l.voltageDrop!==null&&l.maxVoltageDrop!==null&&l.voltageDrop>l.maxVoltageDrop?'fail':'unknown','Úbytek napětí: zadané hodnoty a přípustný limit vyžadují doložený výpočet.',{voltageDrop:l.voltageDrop,maxVoltageDrop:l.maxVoltageDrop},ctx);
   if(rcd){
    if(rcd.deltaMA===null||rcd.rcdType==='unknown')add('rcd.parameters','switchgear','unknown','Chybí citlivost / typ chrániče a požadavky spotřebičů.',{}, {...ctx,deviceId:rcd.id});
    if(l.requiredRcdType!=='unknown'&&rcd.rcdType!==l.requiredRcdType)add('rcd.type','switchgear',rcd.rcdType==='unknown'?'unknown':'fail','Typ chrániče neodpovídá zadanému požadavku; náhradu musí potvrdit odborník.',{required:l.requiredRcdType,selected:rcd.rcdType},{...ctx,deviceId:rcd.id});
    if(l.neutralBar){if(!neutral.has(l.neutralBar))neutral.set(l.neutralBar,[]);neutral.get(l.neutralBar).push({branch,c,d:rcd});}else add('neutral.data','switchgear','unknown','Ověřte samostatnou svorkovnici N za chráničem '+branch+'.',{},ctx);
   }
  }
  for(const [id,cs] of branches){const d=devices.find(d=>d.id===id),phaseSet=new Set(cs.flatMap(c=>groups.find(g=>g.circuitId===c.id)?.phases||[])),poleCounts={'1P':1,'1P+N':2,'2P':2,'2P+N':3,'3P':3,'3P+N':4,'4P':4};if(poleCounts[d.poles]&&poleCounts[d.poles]<phaseSet.size+1)fail('rcd.phase-poles','Chránič nemá dost pólů pro všechny fáze skupiny a N.',d);const perPhase=Array.from({length:b.settings.phaseCount},(_,i)=>cs.reduce((sum,c)=>{const g=groups.find(g=>g.circuitId===c.id),index=g?.phases.indexOf(i)??-1;return sum+(index<0?0:g.loads.filter(l=>!l.reserve).reduce((n,l)=>n+(l.fullCurrents?.[index]||0),0))},0));if(d.rating!==null&&Math.max(...perPhase)>d.rating)fail('rcd.rating','Známý proud skupiny překračuje jmenovitý proud chrániče.',d);const ls=cs.filter(c=>c.kind==='lighting');
   for(const c of ls)add('lighting.individual','lighting-rcd',cs.length!==1||d.deltaMA!==null&&d.deltaMA>30?'fail':d.deltaMA!==null&&v.scope==='dwelling-new'&&NormRegistry.dateCovered(v.projectDate)?'pass':'unknown','Světelný koncový okruh: vlastní chránič do 30 mA bez dalšího světelného či zásuvkového okruhu. Ověřena jen tato podmínka dle veřejného výkladu TNK 22.',{circuits:cs.map(x=>x.id),deltaMA:d.deltaMA},{deviceId:id,circuitId:c.id});
   if(!ls.length&&cs.every(c=>c.kind==='socket'))add('socket.grouping','socket-rcd',v.scope==='dwelling-new'&&NormRegistry.dateCovered(v.projectDate)?'pass':'unknown','Více zásuvkových okruhů může sdílet chránič. Počet není normová konstanta; další technické podmínky zůstávají k ověření.',{circuits:cs.map(x=>x.id)},{deviceId:id});
   const lines=cs.map(c=>({...lineDefaults(),...v.lines[c.id]})),leak=lines.every(l=>l.leakMA!==null)?lines.reduce((n,l)=>n+l.leakMA,0):null,budgets=lines.map(l=>l.leakBudgetMA).filter(x=>x!==null),budget=budgets.length?Math.min(...budgets):null;
   add('rcd.leakage','switchgear',leak!==null&&budget!==null&&leak>budget?'fail':'unknown','Součet unikajících proudů a projektový limit musí být odborně doloženy. Normový poměr není dosazen.',{leakMA:leak,budgetMA:budget},{deviceId:id});
   add('rcd.coordination','switchgear','unknown','Ověřte proud chrániče po fázích, jeho nadproudovou ochranu, selektivitu a vliv výpadku.',{}, {deviceId:id});
  }
  for(const entries of neutral.values())if(new Set(entries.map(e=>e.branch)).size>1)for(const e of entries)fail('neutral.mixed','Společný N za různými chrániči: oddělte neutrální vodiče skupin.',e.d,e.c);
  for(const c of relevant.filter(c=>c.kind==='lighting'&&!([...branches.values()].some(cs=>cs.includes(c)))))add('lighting.individual','lighting-rcd','fail','Světelný okruh nemá vlastní proudový chránič.',{}, {circuitId:c.id});
  for(const kind of ['spd','afdd'])add(kind+'.assessment',kind==='spd'?'surge':'thermal','unknown',(kind==='spd'?'Přepěťová ochrana':'Oblouková ochrana')+': '+({unknown:'chybí posouzení použitelnosti.',upstream:'ochrana výše v síti nenahrazuje ověření koordinace a účinnosti.',required:'požadována; ověřte vybraný přístroj a zapojení.',notRequired:'odůvodnění nepoužití vyžaduje odborné ověření.'})[v[kind].assessment],v[kind]);
  if(v.afdd.assessment==='required'&&!devices.some(d=>d.type==='AFDD'))add('afdd.missing','internal','fail','Požadovaná oblouková ochrana není vybrána.');
  if(v.spd.assessment==='required'&&!devices.some(d=>d.type==='SPD'))add('spd.missing','surge','fail','Požadovaný svodič přepětí není vybrán.');
  const phaseA=Array.from({length:b.settings.phaseCount},(_,i)=>groups.reduce((sum,g)=>sum+g.loads.filter(l=>!l.reserve).reduce((n,l)=>n+(g.phases.includes(i)?l.fullCurrents?.[g.phases.indexOf(i)]||0:0),0),0));if(localMainA!==null&&phaseA.some(a=>a>localMainA))add('supply.overload','overcurrent','fail',v.supply?'Známé zatížení rozvaděče překračuje jeho samostatně zadaný limit přívodu.':'Známé zatížení rozvaděče překračuje zadaný limit společného přívodu.',{phaseA,mainA:localMainA});
  const packing=layout(devices,v);for(const id of packing.conflicts)add('din.collision','assembly','fail','Přístroj přesahuje řadu nebo koliduje s ruční polohou.',{}, {deviceId:id});
  if(packing.insufficient)add('din.reserve','assembly','fail','Kapacita skříně nestačí na zvolený podíl volného místa.',{minimum:packing.minimum,capacity:packing.capacity});
  add('assembly.verification','assembly','unknown','DIN je pouze prostorová kontrola. Chybí tepelné ztráty, vodiče, PE/N svorky, kompatibilita sestavy a ověření rozvaděče.',{unknownWidths:packing.unknown,estimatedWidths:packing.preliminary});
  add('special.conditions','verification','unknown','Nutná výchozí revize a ověření zvláštních podmínek: koupelna (část 7-701), EV, fotovoltaika, uzemnění, vnější vlivy. Použitelné články nejsou ověřeny.');
  if(groups.some(g=>g.free||g.unknown)||b.diagnostics.some(r=>r.level==='error'&&r.group===null))add('supply.incomplete','overcurrent','unknown','Bilance obsahuje neznámé zátěže, rezervy nebo společné přívodní omezení; celkovou dostatečnost nelze potvrdit.');
  const bad=results.filter(r=>r.status==='fail'),invalidIds=new Set(bad.map(r=>r.deviceId).filter(Boolean)),billDevices=devices.filter(d=>!invalidIds.has(d.id)&&!invalidIds.has(d.rcdId)&&!bad.some(r=>d.circuitIds.includes(r.circuitId))&&!bad.some(r=>['network','pen.switch','main.poles','main.rating','feed.availability'].includes(r.ruleId)));
  return {version,registryVersion:NormRegistry.version,id:panel.id,saved,design:v,devices,results,status:bad.length?'fail':'unknown',packing,billDevices,counts:Object.fromEntries(types.map(t=>[t,devices.filter(d=>d.type===t).length])),phaseA:Array.from({length:b.settings.phaseCount},(_,i)=>groups.reduce((n,g)=>n+g.loads.filter(l=>!l.reserve).reduce((s,l)=>s+(g.phases.includes(i)?l.fullCurrents?.[g.phases.indexOf(i)]||0:0),0),0))};
 }
 function mark(d){if(!d)return 'Neurčeno';if(d.id==='main')return 'QS1';if(d.id.startsWith('circuit:'))return 'QF'+d.circuitIds[0];if(d.id.startsWith('rcd:light:'))return 'FI-S'+d.id.split(':').at(-1);if(d.id.startsWith('rcd:'))return 'FI-'+d.id.slice(4).split('-').map(x=>x==='unknown'?'?':'L'+(Number(x)+1)).join('+');return ({SWITCH:'QS',RCD:'FI',SPD:'FV',TERMINAL:'X'}[d.type]||'Q')+'-'+d.id.split(':').at(-1);}
 function describe(d){return (d.product?'Noark '+d.product.model+' · ':'')+names[d.type]+' ('+({SWITCH:'QS',MCB:'MCB',RCD:'RCD',RCBO:'RCBO',SPD:'SPD',AFDD:'AFDD'}[d.type]||d.type)+') · '+(d.rating===null?'proud neurčen':d.rating+' A')+' · '+(d.poles==='unknown'?'póly neurčeny':d.poles)+(d.deltaMA===null?'':' · '+d.deltaMA+' mA')+(d.rcdType==='unknown'?'':' · typ '+d.rcdType);}
 return {version,mark,types,names,strategies,defaults,device,lineDefaults,valid,validDevice,validProduct,validSupply,propose,evaluate,layout,describe,poleMode};
})();
