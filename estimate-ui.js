/* Čtyři kroky zakázky; pokročilé editory používají původní model projektu. */
function estimateResolver(){const segs=segments(items),result=manual?projectRooms(segs):null;return {...connectionRoomResolver(result,segs,items),rooms:result?.rooms||[]};}
function estimateModel(list=items,cs=circuits){
 const resolver=estimateResolver(),balance=LoadEngine.aggregate(list,loadSettings,a=>lightValues(a,lightingSettings.eff).w,routeLength,cs),cables=EstimateEngine.cables(list,cs,meters,number('reserve'),estimateSettings,r=>TopologyEngine.routeIssues(r,list,cs,loadSettings,lightingSettings.eff)),panels=EstimateEngine.panels(list,cs,balance,estimateSettings,meters),capacity=LoadEngine.connectionCapacity(list,resolver.roomOf);
 return {balance,cables,panels,resolver,bill:EstimateEngine.bill(list,cs,balance,cables,panels,capacity,estimateSettings)};
}
function eText(host,tag,text,cls=''){const e=document.createElement(tag);e.textContent=text;e.className=cls;host.append(e);return e;}
function eTable(host,heads){const wrap=eText(host,'div','','estimateTableWrap'),t=eText(wrap,'table','','estimateTable'),h=eText(t,'thead',''),tr=eText(h,'tr','');for(const x of heads)eText(tr,'th',x);return eText(t,'tbody','');}
function eDetails(host,title){const d=eText(host,'details','');eText(d,'summary',title);return d;}
function eNumber(host,label,value,apply,max=1000000){const l=eText(host,'label',host.tagName==='TD'?'':label),i=document.createElement('input');i.type='number';i.min='0';i.max=String(max);i.step='any';i.placeholder='Neznámé';i.value=value??'';i.setAttribute('aria-label',label);l.append(i);i.onchange=()=>{const n=i.value.trim()===''?null:Number(i.value);if(n!==null&&(!Number.isFinite(n)||n<0||n>max)){i.setCustomValidity('Zadejte nezáporné číslo.');i.reportValidity();return}i.setCustomValidity('');apply(n);};return i;}
function estimatePriceSource(host,row){
 if(row.category!=='Materiál')return;
 const details=eDetails(host,'Cena z KV Elektro');details.className='priceSourceEditor';
 const field=(title,type,value)=>{const label=eText(details,'label',title),input=document.createElement('input');input.type=type;input.value=value||'';input.setAttribute('aria-label',title+' · '+row.name);label.append(input);return input;};
 const source=row.priceSource;
 const url=field('Odkaz na výrobek','url',source?.url);url.placeholder='https://www.kvelektro.cz/…';url.maxLength=2000;
 const date=field('Datum ceny','date',source?.date);
 const price=field('Cena za 1 '+row.unit+' (Kč)','number',row.price==null?'':String(row.price));price.min='0';price.max='1000000000';price.step='any';
 const label=eText(details,'label','DPH'),vat=document.createElement('select');vat.setAttribute('aria-label','DPH · '+row.name);label.append(vat);
 for(const [value,text] of [['unknown','Neurčeno'],['included','S DPH'],['excluded','Bez DPH']]){const option=eText(vat,'option',text);option.value=value;}
 vat.value=source?.vat||'unknown';
 eText(details,'p','Zadejte cenu vybraného výrobku za 1 '+row.unit+', ne za balení. Cena se nestahuje automaticky. DPH se nepřepočítává.','loadMuted');
 const status=eText(details,'p','');status.setAttribute('role','status');
 editorButton(details,'Uložit cenu KV Elektro',()=>{
  const value=price.value.trim()===''?null:Number(price.value),next={url:url.value.trim(),date:date.value,vat:vat.value,unit:row.unit};
  if(!EstimateEngine.validPriceSource(next)||value===null||!Number.isFinite(value)||value<0||value>1e9){status.textContent='Zadejte odkaz https://www.kvelektro.cz/, platné datum a nezápornou jednotkovou cenu.';return;}
  recordChange();estimateSettings.prices[row.key]=value;estimateSettings.priceSources={...estimateSettings.priceSources,[row.key]:next};render();
 });
}
function estimateAssumptions(host,editable){
 const d=eDetails(host,'Předpoklady a chybějící údaje');
 eText(d,'p','Spotřebiče jsou potřebou místností. Výpočet je nepřipojí k náhodné zásuvce. Stávající ruční vazby, okruhy, fixace fází a trasy zůstávají. Běžné zásuvky se seskupují po místnostech, vybrané silné spotřebiče samostatně.');
 eText(d,'p','Bez zakreslené trasy: součet hrubých pravoúhlých vzdáleností značek od rozvaděče, nikoli skutečný průchod stavbou. Společnou drážku z těchto vzdáleností nelze určit. U světel se spínači chybí ověřené zapojení a počet žil; odhad přívodu nezahrnuje ovládací kabely.');
 eText(d,'p','Příkony šablon jsou orientační; při chybějícím účiníku se uvažuje 1. Zapojení 2N/3N bez rozpisu větví se uvažuje souměrné. Příkon světla z toku je odhad při '+fmt(lightingSettings.eff)+' lm/W; podrobný výpočet osvětlení je v bočním panelu.');
 eText(d,'p','Kabely bez trasy: přídavek '+fmt(estimateSettings.ends)+' m na okruh. Montážní rezerva '+fmt(number('reserve'))+' % se použije jednou. Zakreslené kabely používají vlastní svislé úseky a původní pravidlo rezervy, bez dalšího přídavku. Prázdné svislé vedení znamená neznámé, nikoli nulu.');
 eText(d,'p','Blokuje konečný výběr ochrany a průřezů: síť a přívod, způsob uložení, seskupení a teplota, impedance smyčky / zkratové poměry, úbytek napětí, požadavky spotřebičů a ochrany. Běžné typy kabelů jsou rozpočtový předpoklad. Zvolené přístroje jsou v konstruktoru rozvaděče; nevyhovující větve se do výkazu nepřenášejí. Neověřené podmínky zůstávají předběžné.');
 if(editable){const fields=eText(d,'div','','estimateSettings');
  eNumber(fields,'Svislé vedení na okruh (m)',estimateSettings.vertical,n=>{recordChange();estimateSettings.vertical=n;render();},10000);
  eNumber(fields,'Přídavky na konce / okruh (m)',estimateSettings.ends,n=>{if(n===null)return;recordChange();estimateSettings.ends=n;render();},100);
  eText(fields,'p','Volné místo ve skříni se nastavuje samostatně v konstruktoru každého rozvaděče.');
  eNumber(fields,'Montážní rezerva kabelu (%)',number('reserve'),n=>{if(n===null)return;recordChange();$('reserve').value=n;render();},100);
 }
}
function estimateCircuits(host,cs,b,editable){
 eText(host,'h3','Okruhy a fáze');if(!cs.length){eText(host,'p','Zatím žádné okruhy. Přidejte vybavení do plánu a spusťte orientační výpočet.');return;}
 const body=eTable(host,['Okruh','Fáze / maximum','Předběžný kabel']);
 for(const c of cs){const g=b.groups.find(g=>g.circuitId===c.id),r=eText(body,'tr',''),name=eText(r,'td',CircuitEngine.mark(c)+' · '+c.name),phase=eText(r,'td',(g?.phases.map(x=>'L'+(x+1)).join('+')||'Neurčeno')),cable=eText(r,'td',c.cable);
  const loads=g?.loads.filter(a=>!a.reserve)||[],unknown=loads.some(a=>a.fullCurrents===null),max=unknown?null:Math.max(0,...loads.reduce((v,a)=>{(a.fullCurrents||[]).forEach((x,i)=>v[i]=(v[i]||0)+x);return v},[]));eText(phase,'small',max==null?'Neznámý proud':fmt(max)+' A při plném provozu');
  eText(name,'small',c.pointIds.length+' bodů · '+(g?.applianceIds.length||0)+' spotřebičů'+(CircuitEngine.coverage(c,items).routes.length?' · ruční trasa zachována':''));
  if(editable){const d=eDetails(name,'Upravit okruh'),n=document.createElement('input');n.value=c.name;n.setAttribute('aria-label','Název '+CircuitEngine.mark(c));n.style.width='100%';d.append(n);
   const cab=document.createElement('input');cab.value=c.cable;cab.setAttribute('aria-label','Kabel '+CircuitEngine.mark(c));cab.style.width='100%';d.append(cab);
   const ph=document.createElement('input');ph.value=(loadSettings.assignments['r:'+c.id]||[]).map(x=>x+1).join(';');ph.placeholder='Auto';ph.setAttribute('aria-label','Pevné fáze '+CircuitEngine.mark(c));d.append(ph);
   const status=eText(d,'p','','loadMuted');editorButton(d,'Uložit úpravu',()=>{const phases=ph.value.trim()?ph.value.split(/[;, +]+/).map(x=>Number(x)-1):[];if(!n.value.trim()||n.value.trim().length>160||!cab.value.trim()||!LoadEngine.validSettings({...loadSettings,assignments:phases.length?{...loadSettings.assignments,['r:'+c.id]:phases}:loadSettings.assignments})||phases.length&&phases.length!==g.n){status.textContent='Zkontrolujte název, kabel a počet platných fází.';return;}recordChange();c.name=n.value.trim();c.cable=cab.value.trim();if(phases.length)loadSettings.assignments['r:'+c.id]=phases;else delete loadSettings.assignments['r:'+c.id];render();});
  }
 }
}
function estimateCables(host,model,editable){
 eText(host,'h3','Kabely a společné úseky');
 eText(host,'p',model.cables.unrouted?'Odhad metráže bez kreslení fyzických cest. Společné úseky nezakreslených okruhů: neznámé.':'Délky ze zakreslených kabelů. Svislé společné úseky nejsou určeny.','loadMuted');
 const body=eTable(host,['Kabel / okruh','Vodorovně','Svisle','S rezervou']);
 for(const c of model.cables.rows){const row=eText(body,'tr',''),name=eText(row,'td',c.name);eText(name,'small',c.cable+' · '+c.source);const h=eText(row,'td',c.horizontal==null?'? m':fmt(c.horizontal)+' m'),v=eText(row,'td',c.vertical==null?'? m':fmt(c.vertical)+' m');eText(row,'td',c.total==null?'Neznámé':fmt(c.total)+' m'+(c.complete?'':' + neznámé části'));
  if(editable&&c.key.startsWith('circuit:')){const id=c.key.split(':')[1];for(const [cell,key,value] of [[h,'horizontal',c.horizontal],[v,'vertical',c.vertical]])eNumber(cell,(key==='horizontal'?'Vodorovně ':'Svisle ')+c.name,value,n=>{recordChange();estimateSettings.overrides[id]={...estimateSettings.overrides[id],[key]:n};render();});}
 }
 const routes=model.cables.shared.parts.filter(p=>p.ids.length>1),d=eDetails(host,'Společné úseky zakreslených kabelů ('+routes.length+')');
 eText(d,'p','Unikátní půdorysná trasa: '+(model.cables.unique==null?'neznámá':fmt(model.cables.unique)+' m')+' · z toho společná: '+(model.cables.common==null?'neznámá':fmt(model.cables.common)+' m'));
 eText(d,'p','Součet vodorovných délek jednotlivých kabelů (bez rezervy): '+(model.cables.horizontalCable==null?'neznámý':fmt(model.cables.horizontalCable)+' m'));
 for(const part of routes){
  const length=meters==null?'neznámá délka':fmt(part.length*meters)+' m';
  const sum=meters==null?'neznámá délka kabelů':fmt(part.length*meters*part.ids.length)+' m kabelu';
  eText(d,'p',length+' × '+part.ids.length+' kabelů · '+part.ids.map(id=>'K-'+id).join(', ')+' = '+sum+' · '+part.cables.map(c=>c.count+'× '+c.cable).join(', '));
 }
 eText(d,'p','Pouze přesné vodorovné a svislé souběhy v rovině. Křížení se nezapočte jako společná délka. Neurčuje způsob uložení ani šířku drážky.','loadMuted');
 if(model.cables.rows.some(r=>r.key.startsWith('missing-route:')))eText(host,'p','Některé ruční trasy jsou neúplné. Chybějící úseky mají neznámou délku; součty zahrnují pouze známou část.','warn');
 if(model.cables.staleRoutes)eText(host,'p',model.cables.staleRoutes+' tras vyžaduje kontrolu po změně schématu. Jejich původní délky jsou pouze orientační.','warn');
}
function estimatePanel(host,model){
 eText(host,'h3','Rozvaděče – vybraná předběžná konfigurace');
 for(const p of model.panels){eText(host,'p','R-'+p.id+' · '+(p.saved?p.devices.length+' vybraných přístrojů · '+p.packing.modules+' DIN známých / odhadovaných šířek':'Přístroje zatím nezvoleny')+' · '+NormRegistry.labels[p.status]);editorButton(host,'Otevřít R-'+p.id,()=>openPanel(p.id));}
}
function showEstimateProposal(){
 const host=$('calcProposal');host.replaceChildren();host.hidden=false;
 const resolver=estimateResolver(),p=CircuitEngine.propose(items,circuits,seq,resolver.roomOf,resolver.name,{...loadSettings,demandOnly:true}),err=CircuitEngine.validate(p.circuits,items);
 if(err){eText(host,'p',err,'warn');return;}
 const signature=JSON.stringify(projectData()),model=estimateModel(items,p.circuits);
 $('estimateInstallation').hidden=true;$('calcOverview').hidden=true;
 eText(host,'h3','Náhled schématu');renderSchema(eText(host,'div','','schemaPreview'),model,p.circuits,false);eText(host,'p',p.added.length+' nových okruhů · '+p.circuits.length+' celkem. Ruční trasy a fyzická připojení se nemění.');
 const b=model.balance;eText(host,'p','Známý instalovaný příkon '+fmt(b.installedW/1000)+' kW · odhad současnosti s rezervou '+fmt(b.designW/1000)+' kW.');
 renderSupplyCheck(host,b);
 for(let i=0;i<loadSettings.phaseCount;i++)eText(host,'p','L'+(i+1)+': odhad '+fmt(b.phaseA[i])+' A · nominální maximum známých zátěží '+fmt(b.breakdown.fullA[i])+' A / přívod '+(loadSettings.mainA==null?'neznámý':loadSettings.mainA+' A')+(loadSettings.confirmed?'':' (nepotvrzeno)'),Math.max(b.phaseA[i],b.breakdown.fullA[i])>(loadSettings.mainA??Infinity)?'loadAlert':'');
 const actions=eText(host,'div','','proposalActions');editorButton(actions,'Použít návrh',()=>{if(JSON.stringify(projectData())!==signature){eText(host,'p','Projekt se změnil. Spusťte nový výpočet.','warn');return;}recordChange();circuits=p.circuits;seq=Math.max(seq,p.lastId);reviewTopology();host.hidden=true;$('estimateInstallation').hidden=false;$('calcOverview').hidden=false;render();$('calcFeedback').textContent='Návrh uložen společně. Vyberte okruh ve schématu nebo pokračujte na Kabelové trasy.';});editorButton(actions,'Zrušit náhled',()=>{host.hidden=true;$('estimateInstallation').hidden=false;$('calcOverview').hidden=false;});
 const details=eDetails(host,'Podrobnosti návrhu a odhady');estimateCircuits(details,p.circuits,b,false);estimateAssumptions(details,false);
}

let inventorySort='type';
const inventoryRoomOpen=new Map();
function inventoryModel(resolver=estimateResolver()){
 return InventoryEngine.build(items,resolver.rooms,resolver.roomOf,resolver.name,circuits,elementMark,a=>labels[a.type]||a.type,a=>lightValues(a,lightingSettings.eff).w);
}
function estimateInventory(host,inventory){
 host.replaceChildren();
 const controls=eText(host,'div','','inventoryControls');eText(controls,'h3','Soupis prvků podle místností');
 const label=eText(controls,'label','Řazení');const select=document.createElement('select');select.setAttribute('aria-label','Řazení soupisu');
 for(const [value,name] of [['type','Podle typu'],['number','Podle čísla']]){
  const option=document.createElement('option');option.value=value;option.textContent=name;select.append(option);
 }
 select.value=inventorySort;select.onchange=()=>{inventorySort=select.value;estimateInventory(host,inventory);};label.append(select);
 const draft=planDraftReasons();if(draft.length)eText(host,'p','Koncept půdorysu: '+draft.join('; ')+'. Výkaz není potvrzením úplného rozsahu.','warn');
 eText(host,'p',inventory.count+' prvků z půdorysu. Klikněte na označení pro výběr prvku v plánu.','inventoryIntro');
 if(!inventory.groups.length){eText(host,'p','Zatím nejsou v půdorysu zadané elektrické prvky.');return;}
 const first=inventory.groups.find(g=>g.entries.length);
 for(const group of inventory.groups){
  if(!group.entries.length)continue;
  const key=group.id==null?'?':String(group.id);
  const rec=roomState.rooms.find(r=>r.id===group.id);
  const details=eDetails(host,group.name+(group.area!=null?' · '+fmt(group.area)+' m²':'')+(rec?' · výška '+fmt(rec.ceilingHeight??lightingSettings.height)+' m':'')+' · '+group.entries.length+' prvků');
  details.classList.add('inventoryRoom');details.dataset.roomId=key;details.open=inventoryRoomOpen.has(key)?inventoryRoomOpen.get(key):group===first;
  details.ontoggle=()=>{if(details.isConnected)inventoryRoomOpen.set(key,details.open);};
  if(group.id==null)eText(details,'p','Nejednoznačné umístění nebo chybějící místnost. Zvolte místnost přímo u prvku; původní vazby zůstávají zachovány.','warn');
  const sorted=InventoryEngine.sortEntries(group.entries,inventorySort);
  const sections=inventorySort==='number'?[['',sorted]]:InventoryEngine.order.map(cat=>[cat,sorted.filter(e=>e.category===cat)]).filter(([,entries])=>entries.length);
  for(const [category,entries] of sections){
   if(category)eText(details,'h4',category+' ('+entries.length+')','inventoryCategory');
   const tbody=eTable(details,['Označení','Prvek','Parametry / okruh']);tbody.parentElement.classList.add('inventoryTable');
   for(const item of entries){
    const tr=eText(tbody,'tr','');tr.dataset.itemId=item.id;tr.classList.toggle('inventorySelected',item.id===inventoryFocusId);if(item.id===inventoryFocusId)details.open=true;const cell=eText(tr,'td','');
    const button=eText(cell,'button',item.mark);button.type='button';button.setAttribute('aria-label','Zobrazit '+item.mark+' v půdorysu');
    button.onclick=()=>{navigateWorkflow('plan');if(workflowStep!=='plan')return;selectObject(item.id);$('showMarkings').checked=true;render();};
    const nameCell=eText(tr,'td',item.name);roomAssignment(nameCell,items.find(a=>a.id===item.id),true);const detail=eText(tr,'td',item.detail||'—');
    eText(detail,'small',item.circuits.length?'Okruh: '+item.circuits.join(', '):'Okruh neurčen');
   }
  }
 }
}

const billFilters={query:'',category:'',status:'',room:'',circuit:'',panel:''};
function renderPointProcurement(host,a){
 const d=eDetails(host,'Provedení a rozsah montáže'),state=panelSelect(d,'Stav montážního bodu',a.procurementState||'new',[['new','Nový – zahrnout do výkazu'],['existing','Stávající – bez nákupu a nové montáže'],['remove','Demontáž – bez nákupu; práci zadejte ručně']]);
 const fields={};for(const [key,label] of [['boxes','Počet přístrojových krabic'],['frames','Počet rámečků'],['posts','Počet pozic rámečku']])fields[key]=panelNumber(d,label,a.fitting?.[key]??null);
 const frameId=panelText(d,'ID společného rámečku',a.fitting?.frameId||''),status=eText(d,'p','');
 eText(d,'p','Prázdné rámečky jsou neznámé. U společného rámečku zadejte shodné ID a počet u všech bodů; do nákupu se započte jednou. Počet pozic nenásobí mechanismy. Bez zadaných krabic zůstává odhad jedné na mechanismus.');
 editorButton(d,'Uložit rozsah montáže',()=>{try{const fitting={frameId:frameId.value.trim()};for(const [key,input] of Object.entries(fields))fitting[key]=panelValue(input);const next={...a,fitting,procurementState:state.value};if(!EstimateEngine.validPointSpec(next))throw Error('Zadejte celé nezáporné počty do 1000 a ID nejvýše 80 znaků.');recordChange();Object.assign(a,next);render();selectObject(a.id);}catch(e){status.textContent=e.message;}});
}
const billStatus=r=>r.excluded?'Vyloučeno':r.manual?'Ruční položka':r.adjusted?'Ruční oprava':r.complete?'Podle modelu':'Neúplné';
function filteredBill(model){return model.bill.rows.filter(r=>{
 const cs=circuits.filter(c=>r.sources.some(s=>s.circuitIds.includes(c.id))),ids=new Set(cs.flatMap(c=>schemaMembers(c).map(a=>a.id)));
 const rooms=new Set([...r.sources.map(s=>s.roomId),...items.filter(a=>ids.has(a.id)).map(a=>model.resolver.roomOf(a))].map(id=>String(id??'?')));
 return (!billFilters.query||(r.name+' '+r.note).toLocaleLowerCase('cs').includes(billFilters.query.toLocaleLowerCase('cs')))&&(!billFilters.category||r.category===billFilters.category)&&(!billFilters.status||billStatus(r)===billFilters.status)&&(!billFilters.room||rooms.has(billFilters.room))&&(!billFilters.circuit||r.sources.some(s=>s.circuitIds.includes(Number(billFilters.circuit))))&&(!billFilters.panel||r.sources.some(s=>s.objectId===Number(billFilters.panel)||s.panelIds.includes(Number(billFilters.panel))));
});}
function billObject(id){const a=items.find(a=>a.id===id);if(!a)return;navigateWorkflow(a.type==='route'?'routes':'plan');selectObject(id);}
function apparatusSummary(bill){
 if(!bill.apparatus.length)return [];
 return [['Přístroje podle zadaných parametrů (přehled celého projektu)','Počet (ks)','Rozvaděč / přístroj'],...bill.apparatus.map(g=>[g.name,g.unknown?(g.knownQty?fmt(g.knownQty)+' + ?':'Neznámé'):fmt(g.knownQty),g.sources.join(', ')])];
}
function renderApparatusSummary(host,bill,interactive){
 const [head,...rows]=apparatusSummary(bill);if(!head)return;
 const section=interactive?eDetails(host,'Souhrn přístrojů za všechny rozvaděče'):host;
 const body=eTable(section,head);
 for(const values of rows){const tr=eText(body,'tr','');for(const v of values)eText(tr,'td',v);}
}
function renderBillRows(host,model,rows=model.bill.rows,interactive=true){
 for(const category of ['Materiál','Práce']){
  eText(host,'h3',category);const body=eTable(host,['Položka / původ','Množství','Kč / jednotku','Částka']);body.parentElement.classList.add('billTable');
  for(const r of rows.filter(r=>r.category===category)){
   const tr=eText(body,'tr','');tr.dataset.billKey=r.key;
   const name=eText(tr,'td',r.name);eText(name,'small',r.note);eText(name,'p',billStatus(r),'loadMuted');
   if(r.sources.length){
    const sourceLabel=source=>{const a=items.find(a=>a.id===source.objectId),c=circuits.find(c=>c.id===source.circuitId);return (a?elementMark(a)+(source.deviceId?' / '+PanelEngine.mark(a.panelDesign?.devices.find(d=>d.id===source.deviceId)):''):c?CircuitEngine.mark(c):'Odstraněný zdroj')+(source.qty!=null?' · '+fmt(source.qty)+' '+r.unit:'')+(r.key==='frames'&&a?.fitting?.frameId?' · společný rámeček '+a.fitting.frameId:'');};
    if(!interactive)eText(name,'small','Zdroje: '+r.sources.map(sourceLabel).join('; '));
    else{const d=eDetails(name,'Zdrojové objekty ('+r.sources.length+')');for(const source of r.sources){const a=items.find(a=>a.id===source.objectId),c=circuits.find(c=>c.id===source.circuitId),label=a?elementMark(a)+(source.deviceId?' / '+PanelEngine.mark(a.panelDesign?.devices.find(d=>d.id===source.deviceId)):''):c?CircuitEngine.mark(c):'Odstraněný zdroj';editorButton(d,label,()=>{if(source.deviceId){openPanel(source.objectId);panelFocusDevice(source.deviceId);}else if(a)billObject(a.id);else if(c)openSchemaCircuit(c.id);});eText(d,'small',sourceLabel(source));}}
   }
   eText(tr,'td',(r.qty===null?'Neznámé':fmt(r.qty)+(r.complete?'':' + ?'))+' '+r.unit);
   const price=eText(tr,'td','');if(interactive){eNumber(price,'Cena '+r.name,r.price,n=>{recordChange();if(n===null)delete estimateSettings.prices[r.key];else estimateSettings.prices[r.key]=n;if(estimateSettings.priceSources)delete estimateSettings.priceSources[r.key];render();},1e9);estimatePriceSource(price,r);}else eText(price,'span',r.price===null?'Neznámá':fmt(r.price));
   eText(tr,'td',r.excluded?'Vyloučeno':r.qty===null||r.price===null?'—':fmt(r.qty*r.price)+' Kč'+(r.complete?'':' + ?'));
   if(interactive){const d=eDetails(name,'Upravit množství / vyloučit'),note=panelText(d,'Důvod úpravy · '+r.name,estimateSettings.adjustments?.[r.key]?.note||''),qty=panelNumber(d,'Opravené množství · '+r.name,r.qty),excluded=panelSelect(d,'Zahrnutí · '+r.name,String(r.excluded),[['false','Zahrnout'],['true','Vyloučit z mezisoučtu']]);
    eText(d,'p','Výchozí množství: '+(r.autoQty??'neznámé')+' '+r.unit+'. Prázdná oprava znamená neznámé.');
    const status=eText(d,'p','');editorButton(d,'Uložit opravu',()=>{try{const n=panelValue(qty);if(n!==null&&(n<0||n>1e6)||!note.value.trim())throw Error('Zadejte nezáporné množství a důvod úpravy.');recordChange();const old=estimateSettings.adjustments?.[r.key]||{},next={excluded:excluded.value==='true',note:note.value.trim()};if(n!==r.qty||Object.hasOwn(old,'qty'))next.qty=n;estimateSettings.adjustments={...estimateSettings.adjustments,[r.key]:next};render();}catch(e){status.textContent=e.message;}});
    editorButton(d,'Obnovit výpočet',()=>{recordChange();if(estimateSettings.adjustments)delete estimateSettings.adjustments[r.key];render();});
    if(r.manual)editorButton(d,'Odstranit ruční položku',()=>{recordChange();estimateSettings.manualRows=estimateSettings.manualRows.filter(x=>'manual:'+x.id!==r.key);delete estimateSettings.prices[r.key];if(estimateSettings.priceSources)delete estimateSettings.priceSources[r.key];if(estimateSettings.adjustments)delete estimateSettings.adjustments[r.key];render();});
   }
  }
 }
}
function renderBillControls(host,model){
 const controls=eDetails(host,'Hledání a filtry výkazu');controls.className='billControls';controls.open=Object.values(billFilters).some(Boolean);
 const search=panelText(controls,'Hledat položku',billFilters.query);search.onchange=()=>{billFilters.query=search.value;render();};
 const select=(key,label,options)=>panelSelect(controls,label,billFilters[key],[['','Vše'],...options],v=>{billFilters[key]=v;render();});
 select('category','Kategorie výkazu',['Materiál','Práce'].map(x=>[x,x]));select('status','Stav položky',['Podle modelu','Neúplné','Ruční položka','Ruční oprava','Vyloučeno'].map(x=>[x,x]));
 select('room','Místnost výkazu',[['?','Nezařazeno'],...model.resolver.rooms.map(r=>[String(r.id),model.resolver.name(r.id)])]);select('circuit','Okruh výkazu',circuits.map(c=>[String(c.id),CircuitEngine.mark(c)+' · '+c.name]));select('panel','Rozvaděč výkazu',model.panels.map(p=>[String(p.id),'R-'+p.id]));
 editorButton(controls,'Zrušit filtry',()=>{for(const key of Object.keys(billFilters))billFilters[key]='';render();});
 const rows=filteredBill(model),subtotal=rows.filter(r=>!r.excluded&&r.price!==null&&r.qty!==null).reduce((n,r)=>n+r.price*r.qty,0);
 eText(host,'p','Filtrovaný výběr: '+rows.length+' / '+model.bill.rows.length+' pozic · oceněná část '+fmt(subtotal)+' Kč. CSV a tisk vždy obsahují celý výkaz.','billFilteredTotal');
 if(model.bill.orphanAdjustments.length)eText(host,'p','Úpravy bez aktuálního zdroje (zachovány pro kontrolu): '+model.bill.orphanAdjustments.join(', '),'warn');
 const manual=eDetails(host,'Přidat ruční položku');manual.className='billControls';
 const name=panelText(manual,'Název ruční položky',''),category=panelSelect(manual,'Kategorie ruční položky','Materiál',[['Materiál','Materiál'],['Práce','Práce']]),unit=panelSelect(manual,'Jednotka ruční položky','ks',['ks','m','soubor'].map(x=>[x,x])),qty=panelNumber(manual,'Množství ruční položky',null),note=panelText(manual,'Podklad ruční položky',''),status=eText(manual,'p','');
 editorButton(manual,'Přidat do výkazu',()=>{try{const n=panelValue(qty);if(!name.value.trim()||name.value.length>160||n!==null&&(n<0||n>1e6))throw Error('Zadejte název a nezáporné množství, nebo ponechte množství neznámé.');let id=1;while((estimateSettings.manualRows||[]).some(r=>r.id===String(id)))id++;recordChange();estimateSettings.manualRows=[...(estimateSettings.manualRows||[]),{id:String(id),name:name.value.trim(),category:category.value,unit:unit.value,qty:n,note:note.value.trim()}];render();}catch(e){status.textContent=e.message;}});
}
function updateEstimateViews(){
 if(!['calc','report'].includes(workflowStep))return;const model=estimateModel();
 if(workflowStep==='calc'){renderSchema($('schemaGraph'),model);renderSchemaSelection(model);const host=$('estimateInstallation');host.replaceChildren();estimateCircuits(host,circuits,model.balance,true);estimatePanel(host,model);estimateAssumptions(host,true);}
 if(workflowStep==='report'){
  estimateInventory($('roomInventory'),inventoryModel(model.resolver));
  const host=$('estimateBill');host.replaceChildren();
  if(!circuits.length)eText(host,'p','Nejprve spusťte orientační výpočet v kroku Schéma. V nynějším výkazu chybí navržené kabely a přístroje.','warn');
  eText(host,'p','Oceněná část: '+fmt(model.bill.priced)+' Kč','tableTotal');
  eText(host,'p','Mezisoučet zadaných jednotkových cen. DPH se nepřepočítává; pro společný daňový základ sjednoťte ceny všech položek.','loadMuted');
  eText(host,'p',model.bill.missingPrices+' pozic bez ceny · '+model.bill.unknownQty+' pozic s neznámým množstvím. Jde o mezisoučet; úplná cena zakázky není určena.','estimateStatus');
  if(model.cables.rows.some(c=>!c.complete)||model.cables.unrouted)eText(host,'p','Neúplný rozsah: metráže obsahují odhady; doplňte svislé délky, světelné zapojení a stavební trasy. Ochrana, příslušenství rozvaděče, rámečky a spotřební materiál vyžadují ověření.','warn');
  renderBillControls(host,model);renderBillRows(host,model,filteredBill(model));
  renderApparatusSummary(host,model.bill,true);estimatePanel(host,model);estimateAssumptions(host,true);
 }
}
function initEstimateUI(){
 $('exportEstimate').onclick=()=>{const model=estimateModel(),inventory=inventoryModel(model.resolver),q=x=>'"'+String(x??'Neznámé').replaceAll('"','""')+'"',rows=[['ElektroPlan – orientační výkaz; neúplný rozsah není konečná cena'],['Rezerva kabelu (%)',number('reserve')],['Soupis prvků podle místností'],['Místnost','Označení','Prvek','Parametry','Okruh'],...inventory.groups.flatMap(g=>InventoryEngine.sortEntries(g.entries,inventorySort).map(a=>[g.name,a.mark,a.name,a.detail||'',a.circuits.join(', ')])),[],['Kategorie','Položka','Jednotka','Množství','Kč/jednotku','Částka Kč','Úplnost množství','Zdroj / omezení','Stav','Výchozí množství','Zdrojové objekty'],...model.bill.rows.map(r=>[r.category,r.name,r.unit,r.qty,r.price,r.excluded||r.qty===null||r.price===null?null:r.qty*r.price,r.complete?'Úplné množství z modelu':'Neúplný rozsah',r.note,billStatus(r),r.autoQty,r.sources.map(s=>s.objectId!=null?'ID '+s.objectId+(s.deviceId?' / '+s.deviceId:''):'okruh '+s.circuitId).join(', ')]),['Oceněná část (mezisoučet)',model.bill.priced],...apparatusSummary(model.bill),['Dílčí technické kontroly rozvaděče','Okruh','Přístroj','Stav','Porovnání','Podklad'],...PanelEngine.engineeringRows(model.panels),['Neznámé ceny',model.bill.missingPrices],['Neznámá množství',model.bill.unknownQty],['Omezení','Hrubé délky nejsou fyzická trasa. Neznámé svislé části, ovládání světel, ochrana, SPD, rámečky a příslušenství vyžadují doplnění.']];const blob=new Blob(['\uFEFF'+rows.map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='elektroplan-zakazka.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),0);};
}
