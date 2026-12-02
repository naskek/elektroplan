/* Konstruktor jako podrobnost Schéma, zachovává čtyři hlavní kroky. */
let activePanelId=null;
const panelOpenState=new Map();
function panelSelect(host,label,value,options,change){const l=eText(host,'label',label),s=document.createElement('select');s.setAttribute('aria-label',label);for(const [v,t] of options){const o=eText(s,'option',t);o.value=v;}s.value=value;l.append(s);if(change)s.onchange=()=>change(s.value);return s;}
function panelText(host,label,value){const l=eText(host,'label',label),i=document.createElement('input');i.setAttribute('aria-label',label);i.value=value??'';i.maxLength=300;l.append(i);return i;}
function panelNumber(host,label,value){const l=eText(host,'label',label),i=document.createElement('input');i.type='number';i.step='any';i.setAttribute('aria-label',label);i.placeholder='Neznámé';i.value=value??'';l.append(i);return i;}
function panelValue(input){if(!input.value.trim())return null;const n=Number(input.value);if(!Number.isFinite(n))throw Error('Zadejte platné číslo.');return n;}
function panelDetails(host,title,key){const d=eDetails(host,title);d.dataset.panelDetail=key;d.open=panelOpenState.get(key)||false;d.ontoggle=()=>{if(d.isConnected)panelOpenState.set(key,d.open)};return d;}
function panelEvidenceForm(host,kind,title,evidence,basis,save,keys=Object.keys(PanelEngine.evidenceFields[kind])){
 const section=eDetails(host,title),grid=eText(section,'div','','panelFields'),fields={};
 eText(section,'p',kind==='device'?'Použijte údaje přesného přístroje při posuzovaném napětí, zatížení a poruše. Meze koordinace platí jen pro konkrétní dvojici a podmínky tabulky výrobce.':kind==='line'?'Uveďte měření nebo výpočet pro konec tohoto vedení. U TN lze použít nejnižší napětí fáze proti zemi a nejvyšší impedanci poruchové smyčky celého okruhu.':'Uveďte konkrétní skříň, způsob montáže, větrání a teplotu pro výrobcem udaný mezní výkon. Nulu u dalších ztrát zadejte jen s doložením.');
 if(evidence&&evidence.basis!==basis)eText(section,'p','Změnily se podmínky. Údaje zůstaly uloženy. Znovu je ověřte proti podkladu.','warn');
 for(const k of keys)fields[k]=panelNumber(grid,PanelEngine.evidenceFields[kind][k],evidence?.[k]);
 const source=panelText(section,'Podklad a podmínky porovnání',evidence?.source);source.maxLength=1000;
 editorButton(section,'Uložit ověřené vstupy',()=>{panelChange(v=>{
  const e={source:source.value.trim(),basis};
  for(const [k,input] of Object.entries(fields))e[k]=panelValue(input);
  if(!e.source&&Object.values(fields).some(i=>i.value!==''))throw Error('Uveďte podklad, jeho rozsah a použité podmínky.');
  save(v,e);
 });});
}
function openPanel(id=null){
 const ps=items.filter(a=>a.type==='panel');activePanelId=ps.some(p=>p.id===id)?id:ps.some(p=>p.id===activePanelId)?activePanelId:ps[0]?.id??null;
 if(!$('panelDialog').open)$('panelDialog').showModal();renderPanelUI();
}
function panelChange(update){const p=items.find(p=>p.id===activePanelId&&p.type==='panel');if(!p)return;const v=JSON.parse(JSON.stringify(p.panelDesign||PanelEngine.defaults()));try{update(v);if(!PanelEngine.valid(v))throw Error('Zkontrolujte hodnoty. Prázdné pole znamená neznámý údaj.');const prior=p.panelDesign,locked=x=>PanelEngine.layout(x.devices.filter(d=>d.position),x).conflicts;
 const previous=new Set(prior?locked(prior):[]);if(locked(v).some(id=>!previous.has(id)))throw Error('Změna by způsobila kolizi pevné polohy nebo přesah řady. Upravte polohu nebo rozměry skříně.');
 recordChange();p.panelDesign=v;render();renderPanelUI();}catch(e){$('panelStatus').textContent=e.message;}}
function panelMove(id,row,col){const p=items.find(p=>p.id===activePanelId),v=JSON.parse(JSON.stringify(p.panelDesign)),d=v.devices.find(d=>d.id===id);if(!d||!Number.isInteger(row)||col===null)return;d.position={row,col};d.manual=true;const packing=PanelEngine.layout(v.devices,v);if(packing.conflicts.includes(id)||packing.conflicts.length){$('panelStatus').textContent='Poloha koliduje nebo přesahuje řadu. Změna nebyla uložena.';return;}panelChange(x=>{x.devices=v.devices;});}
function renderPanelUI(){
 const host=$('panelEditor');host.replaceChildren();$('panelStatus').textContent='';
 const ps=items.filter(p=>p.type==='panel');panelSelect(host,'Rozvaděč',String(activePanelId??''),ps.map(p=>[String(p.id),elementMark(p)]),id=>{activePanelId=Number(id);renderPanelUI()});
 const p=ps.find(p=>p.id===activePanelId);if(!p){eText(host,'p','Nejprve přidejte rozvaděč v Půdorysu.');return;}
 const b=getLoadBalance(),routes=PanelEngine.routeEvidence(items,meters),model=PanelEngine.evaluate(p,circuits,b,p.panelDesign,routes),v=model.design,cs=circuits.filter(c=>c.panelId===p.id);
 eText(host,'p','Návrh k ověření · '+cs.length+' okruhů · '+model.results.filter(r=>r.status==='fail').length+' závad · '+model.results.filter(r=>r.status==='unknown').length+' neověřených podmínek','panelHeadline');
 eText(host,'p','1. Doplňte vstupní údaje. 2. Uložte návrh přístrojů. 3. Upravte ochrany a rozměry. Červené závady vyřazují dotčené přístroje z výkazu. Neznámé podmínky zůstávají předběžné.','loadMuted');
 if(!model.saved)panelOpenState.set('config',true);
 const config=panelDetails(host,'Vstupní údaje a strategie','config');
 panelSelect(config,'Strategie ochrany',v.strategy,Object.entries(PanelEngine.strategies),value=>panelChange(x=>{x.strategy=value;}));
 eText(config,'p','Změna strategie připraví další návrh. Uložené ruční přístroje a polohy zůstanou zachovány. Skupiny zásuvek jsou návrhem k ověření, nikoli automaticky přípustnou konfigurací.');
 const inputGrid=eText(config,'div','','panelFields');
 const feed=panelDetails(config,'Samostatný přívod tohoto rozvaděče','feed:'+p.id),supply=v.supply;
 const feedPhases=panelSelect(feed,'Dostupné fáze tohoto rozvaděče',supply?.phases.join(',')||'',[['','Nezadáno – pouze společný model'],['0','L1'],['1','L2'],['2','L3'],['0,1,2','L1 + L2 + L3']]),feedLimit=panelNumber(feed,'Limit přívodu tohoto rozvaděče (A/fázi)',supply?.mainA??null),feedNetwork=panelSelect(feed,'Síť tohoto rozvaděče',supply?.earthing||'unknown',['unknown','TN-C','TN-S','TN-C-S','TT','IT'].map(x=>[x,x==='unknown'?'Neurčena':x])),feedConfirmed=panelSelect(feed,'Údaje přívodu tohoto rozvaděče',String(supply?.confirmed||false),[['false','Nepotvrzené'],['true','Potvrzené uživatelem']]);
 eText(feed,'p','Napětí L–N / L–L a bilance přípojnice jsou ze společného modelu. Pro odlišné napětí nebo nezávislou síť je nutný samostatný odborný výpočet. Kabel, Zs, proud zkratu a nadřazenou ochranu této linky zadejte ve vstupních údajích níže.');
 editorButton(feed,'Uložit přívod rozvaděče',()=>panelChange(x=>{if(!feedPhases.value){delete x.supply;return;}x.supply={phases:feedPhases.value.split(',').map(Number),mainA:panelValue(feedLimit),earthing:feedNetwork.value,confirmed:feedConfirmed.value==='true'};}));
 const date=panelText(inputGrid,'Datum projektu',v.projectDate),scope=panelSelect(inputGrid,'Použití instalace',v.scope,[['dwelling-new','Nová / rekonstruovaná bytová instalace'],['existing','Existující instalace'],['other','Jiný objekt']]);
 const network=panelSelect(inputGrid,'Rozdělení PEN před chrániči',v.network.penSeparated===null?'unknown':String(v.network.penSeparated),[['unknown','Neověřeno'],['true','Ověřeno uživatelem'],['false','Není provedeno']]);
 const fields={};for(const [k,title] of [['zs','Impedance smyčky přívodu Zs (Ω)'],['ikKA','Proud zkratu přívodu (kA)'],['upstreamA','Jmenovitý proud konkrétní předřazené ochrany (A)']])fields[k]=panelNumber(inputGrid,title,v.network[k]);
 for(const [k,title] of [['feedCable','Přívodní kabel a podmínky uložení'],['upstreamProtection','Nadřazená ochrana a koordinace'],['earthingNote','Síť, uzemnění a vnější vlivy']])fields[k]=panelText(inputGrid,title,v.network[k]);
 editorButton(config,'Uložit vstupní údaje',()=>panelChange(x=>{x.projectDate=date.value;x.scope=scope.value;x.network.penSeparated=network.value==='unknown'?null:network.value==='true';for(const k of ['zs','ikKA','upstreamA'])x.network[k]=panelValue(fields[k]);for(const k of ['feedCable','upstreamProtection','earthingNote'])x.network[k]=fields[k].value;}));
 editorButton(config,'Otevřít bilanci a parametry přívodu',()=>{$('panelDialog').close();$('openLoadBalance').click();});
 const actions=eText(host,'div','','schemaActions');
 editorButton(actions,model.saved?'Doplnit automatický návrh':'Vytvořit a uložit návrh',()=>panelChange(x=>{panelOpenState.set('rails',true);const next=PanelEngine.propose(p,circuits,b,x,x.strategy);Object.assign(x,next);}));
 eText(host,'p',Object.entries(model.counts).filter(([,n])=>n).map(([t,n])=>PanelEngine.names[t]+': '+n).join(' · ')||'Žádné přístroje nejsou zvoleny.','panelCounts');
 if(model.saved){
  if(v.enclosure&&v.enclosure.wiringBasis!==PanelEngine.wiringBasis(v,b))eText(host,'p','Osazení nebo zatížení se změnilo. Znovu doložte ztráty vodičů a spojů skříně.','warn');
  renderPanelTopology(host,model,cs,b);renderPanelRails(host,model);
  panelEvidenceForm(host,'enclosure','Tepelné posouzení skříně',v.enclosure,PanelEngine.enclosureBasis(v),(x,e)=>{x.enclosure={...e,wiringBasis:PanelEngine.wiringBasis(x,b)};});
  const apparatus=panelDetails(host,'Přístroje a ruční úpravy ('+v.devices.length+')','devices');
  eText(apparatus,'p','P = počet fázových pólů, N = neutrální vodič, DIN = šířka přístroje. MCB = jistič, RCD = proudový chránič, RCBO = jističochránič. Rozměry návrhu jsou orientační. Doplňte skutečnou šířku v DIN. Proud, charakteristiku a vypínací schopnost volí odborník podle vedení a sítě.');
  for(const d of v.devices)renderPanelDevice(apparatus,d,model,cs);
  const extra=eText(apparatus,'div','','schemaActions'),kind=panelSelect(extra,'Přidat přístroj','RCD',PanelEngine.types.map(t=>[t,PanelEngine.names[t]]));
  editorButton(extra,'Přidat zvolený přístroj',()=>panelChange(x=>{let n=1;while(x.devices.some(d=>d.id==='manual:'+n))n++;const d=PanelEngine.device('manual:'+n,kind.value);d.manual=true;x.devices.push(d);}));
 }
 const additional=panelDetails(host,'Přepěťová a oblouková ochrana','additional');
 for(const [key,title] of [['spd','Přepěťová ochrana'],['afdd','Oblouková ochrana']]){const choice=panelSelect(additional,title,v[key].assessment,[['unknown','Nutné posouzení'],['required','Požadována v tomto rozvaděči'],['upstream','Ochrana výše v síti – ověřit koordinaci'],['notRequired','Nepoužita – doložit odůvodnění']]),note=panelText(additional,title+' – podklady a odůvodnění',v[key].note);const requirement=key==='spd'?panelSelect(additional,'Požadovaný typ SPD podle posouzení',v.spd.requiredType||'unknown',['unknown','T1','T2','T1+T2','T3'].map(t=>[t,t==='unknown'?'Neurčen':t])):null;editorButton(additional,'Uložit: '+title,()=>panelChange(x=>{x[key]={assessment:choice.value,note:note.value};if(requirement)x[key].requiredType=requirement.value;}));}
 const linePanel=panelDetails(host,'Vedení a podmínky ochrany','lines');
 for(const c of cs){const g=b.groups.find(g=>g.circuitId===c.id),l={...PanelEngine.lineDefaults(),...v.lines[c.id]},d=panelDetails(linePanel,CircuitEngine.mark(c)+' · '+c.name,'line:'+c.id),grid=eText(d,'div','','panelFields'),inputs={};
  eText(d,'p','Živé fáze: '+(g?.phases.map(i=>'L'+(i+1)).join(' + ')||'neurčeny')+' · předběžný kabel '+c.cable+'. Scénář současnosti se nepoužívá k dimenzování linky.');
  for(const [key,label] of [['iz','Dovolený proud kabelu Iz po korekcích (A)'],['temperature','Teplota okolí (°C)'],['zs','Nejvyšší impedance poruchové smyčky na konci okruhu (Ω)'],['ikKA','Nejvyšší zkratový proud v místě jištění (kA)'],['disconnectS','Doložená doba odpojení (s)'],['maxDisconnectS','Ověřená přípustná doba (s)'],['leakMA','Očekávaný unikající proud (mA)'],['leakBudgetMA','Doložený limit úniku skupiny (mA)'],['voltageDrop','Vypočtený úbytek napětí (%)'],['maxVoltageDrop','Doložený přípustný úbytek (%)']])inputs[key]=panelNumber(grid,label,l[key]);
  for(const [key,label] of [['installation','Způsob uložení'],['grouping','Seskupení kabelů'],['izNote','Zdroj Iz a použité korekce'],['cableNote','Kabel, délka, materiál, průřezy L/N/PE'],['neutralBar','Označení oddělené svorkovnice N']])inputs[key]=panelText(grid,label,l[key]);
  inputs.requiredRcdType=panelSelect(grid,'Požadovaný typ chrániče',l.requiredRcdType,['unknown','AC','A','F','B','B+','other'].map(t=>[t,t==='unknown'?'Neurčen':t==='other'?'Jiný – odborné ověření':t]));
  editorButton(d,'Uložit vedení '+CircuitEngine.mark(c),()=>panelChange(x=>{const next={...x.lines[c.id]};for(const [k,i] of Object.entries(inputs))next[k]=i.type==='number'?panelValue(i):i.value;x.lines[c.id]=next;}));
  panelEvidenceForm(d,'line','Podklady pro posouzení vedení',l.evidence,PanelEngine.lineBasis(v,c,b,routes[c.id]),(x,e)=>{x.lines[c.id]={...x.lines[c.id],evidence:e};});
 }
 const diagnostics=panelDetails(host,'Kontroly a zdroje ('+model.results.length+')','diagnostics');
 eText(diagnostics,'p','Vyhovuje platí pouze pro popsanou dílčí kontrolu. Veřejný výklad TNK 22 není úplný text normy ani obecně závazné stanovisko.');
 for(const r of model.results){const row=eText(diagnostics,'div','','panelResult '+r.status);row.dataset.ruleId=r.ruleId;eText(row,'strong',NormRegistry.labels[r.status]);eText(row,'p',r.msg);if(r.inputs.source)eText(row,'small','Podklad: '+r.inputs.source);const source=NormRegistry.get(r.sourceId);if(source){const link=eText(row,'a',source.edition+(r.clause?' čl. '+r.clause:' · článek neověřen'));link.href=source.url;link.target='_blank';link.rel='noopener';}if(r.circuitId)editorButton(row,'Okruh '+CircuitEngine.mark(circuits.find(c=>c.id===r.circuitId)||{id:r.circuitId}),()=>{$('panelDialog').close();openSchemaCircuit(r.circuitId);});if(r.deviceId)editorButton(row,'Přístroj '+PanelEngine.mark(v.devices.find(d=>d.id===r.deviceId)),()=>panelFocusDevice(r.deviceId));}
 const sources=panelDetails(host,'Registr norem · ověřeno '+NormRegistry.checkedOn,'sources');for(const source of NormRegistry.sources){const paragraph=eText(sources,'p',''),link=eText(paragraph,'a',source.edition+(source.clause?' čl. '+source.clause:''));link.href=source.url;link.target='_blank';link.rel='noopener';eText(paragraph,'small',(source.amendments||[]).join(', ')+' · '+(source.evidence==='catalog'?'Ověřena pouze katalogová metadata.':'Veřejné vyjádření expertů TNK 22.')+' Plný text neověřen.');}
 eText(host,'p','Bilance tohoto rozvaděče: '+model.phaseA.map((n,i)=>'L'+(i+1)+' '+fmt(n)+' A známých zátěží naplno').join(' · ')+(v.supply?'. Samostatný limit: '+(v.supply.mainA??'?')+' A/fázi · '+(v.supply.confirmed?'zadáno uživatelem':'nepotvrzeno')+'.':'. Samostatný přívod není zadán; dostupný je pouze společný model.'),'loadMuted');
}
function panelFocusDevice(id){panelOpenState.set('devices',true);panelOpenState.set('device:'+id,true);renderPanelUI();const d=[...$('panelEditor').querySelectorAll('[data-device-id]')].find(e=>e.dataset.deviceId===id);d?.scrollIntoView({block:'center'});}
function renderPanelDevice(host,d,model,cs){
 const section=panelDetails(host,PanelEngine.mark(d)+' · '+PanelEngine.describe(d)+(d.manual?' · ruční':' · návrh'),'device:'+d.id);section.dataset.deviceId=d.id;
 const product=panelDetails(section,'Výrobek Noark / podklad KV Elektro','product:'+d.id),p=d.product;
 eText(product,'p','Volitelná identifikace konkrétního výrobku Noark. Parametry přístroje a cenu níže ověřte proti zdrojům; odkaz je automaticky nepřepisuje a nepotvrzuje vhodnost ochrany.');
 const modelName=panelText(product,'Model Noark',p?.model),code=panelText(product,'Kód výrobce Noark',p?.code),url=panelText(product,'Výrobek na KV Elektro',p?.url),technical=panelText(product,'Technický podklad Noark',p?.technicalUrl),date=panelText(product,'Datum podkladu výrobku',p?.date);url.maxLength=technical.maxLength=2000;date.type='date';
 for(const candidate of PanelEngine.products.filter(p=>p.type===d.type)){
  const preview=eText(product,'div','');
  editorButton(product,'Porovnat '+candidate.model,()=>{
   preview.replaceChildren();const panel=items.find(a=>a.id===activePanelId),b=getLoadBalance();
   const proposal=PanelEngine.productCandidate(panel,circuits,b,model.design,d.id,candidate.code,PanelEngine.routeEvidence(items,meters));
   if(!proposal){eText(preview,'p','Počet využitých fází nebo napětí neodpovídá tomuto katalogovému zapojení. Jiné zapojení vyžaduje doložené schéma výrobce.');return;}
   eText(preview,'p','Porovnání katalogového kandidáta pro uvedený počet fází. Potvrzením nahradíte parametry a přístrojové podklady této pozice. Ostatní ruční volby se zachovají.');
   for(const r of proposal.checks)eText(preview,'p',NormRegistry.labels[r.status]+' · '+r.msg);
   if(!proposal.checks.some(r=>r.status==='fail'))editorButton(preview,'Převzít katalogové parametry '+candidate.code,()=>panelChange(x=>{x.devices=proposal.design.devices;}));
  });
 }
 const productStatus=eText(product,'p','');editorButton(product,'Uložit výrobek Noark',()=>{const next={manufacturer:'Noark',model:modelName.value.trim(),code:code.value.trim(),url:url.value.trim(),technicalUrl:technical.value.trim(),date:date.value};if(!PanelEngine.validProduct(next)){productStatus.textContent='Doplňte model, platné datum, odkaz KV Elektro a technický podklad Noark nebo KV Elektro.';return;}panelChange(x=>{const a=x.devices.find(a=>a.id===d.id);a.product=next;a.manual=true;});});
 if(p)editorButton(product,'Zrušit volbu výrobku',()=>panelChange(x=>{delete x.devices.find(a=>a.id===d.id).product;}));
 const grid=eText(section,'div','','panelFields'),inputs={};
 inputs.type=panelSelect(grid,'Druh přístroje',d.type,PanelEngine.types.map(t=>[t,PanelEngine.names[t]]));
 inputs.selected=panelSelect(grid,'Zahrnutí do návrhu',String(d.selected),[['true','Vybrán – předběžný'],['false','Nezahrnut']]);
 for(const [key,label] of [['rating','Jmenovitý proud (A)'],['breakingKA','Vypínací schopnost (kA)'],['deltaMA','Reziduální proud (mA)'],['din','Skutečná šířka (DIN)']])inputs[key]=panelNumber(grid,label,d[key]);
 inputs.poles=panelSelect(grid,'Zapojení pólů',d.poles,['unknown','1P','1P+N','2P','2P+N','3P','3P+N','4P'].map(t=>[t,t==='unknown'?'Neurčeno':t]));
 inputs.curve=panelSelect(grid,'Vypínací charakteristika',d.curve,['unknown','B','C','D','other'].map(t=>[t,t==='unknown'?'Neurčena':t==='other'?'Jiná – doložit':t]));
 inputs.rcdType=panelSelect(grid,'Typ proudového chrániče',d.rcdType,['unknown','AC','A','F','B','B+','other'].map(t=>[t,t==='unknown'?'Neurčen':t==='other'?'Jiný – doložit':t]));
 inputs.rcdId=panelSelect(grid,'Nadřazený proudový chránič',d.rcdId||'',[['','Žádný / samostatný jističochránič'],...model.design.devices.filter(x=>x.type==='RCD'&&x.id!==d.id).map(x=>[x.id,PanelEngine.mark(x)])]);
 inputs.commonTrip=panelSelect(grid,'Společné odpojení živých vodičů',d.commonTrip===null?'unknown':String(d.commonTrip),[['unknown','Neověřeno'],['true','Potvrzeno uživatelem'],['false','Není společné odpojení']]);
 inputs.switchesPen=panelSelect(grid,'Spíná vodič PEN',String(d.switchesPen),[['false','Ne'],['true','Ano – nepřípustné']]);
 inputs.switchesPE=panelSelect(grid,'Spíná ochranný vodič PE',d.switchesPE===undefined?'unknown':String(d.switchesPE),[['unknown','Neověřeno'],['false','Ne'],['true','Ano – nepřípustné']]);
 if(d.type==='RELAY')inputs.contactorId=panelSelect(grid,'Ovládaný stykač',d.contactorId||'',[['','Nezadán'],...model.design.devices.filter(x=>x.type==='CONTACTOR').map(x=>[x.id,PanelEngine.mark(x)])]);
 inputs.spdType=panelSelect(grid,'Typ svodiče přepětí',d.spdType,['unknown','T1','T2','T1+T2','T3'].map(t=>[t,t==='unknown'?'Neurčen':t]));
 eText(section,'p','Vazby: '+(d.circuitIds.map(id=>CircuitEngine.mark(circuits.find(c=>c.id===id)||{id}) ).join(', ')||'společný přístroj')+'. '+(d.widthSource==='estimate'?'Šířka je orientační předpoklad.':'Šířka zadána uživatelem.'));
 const target=panelSelect(section,'Přiřazený okruh',String(d.circuitIds[0]??''),[['','Společný přístroj / bez vazby'],...cs.map(c=>[String(c.id),CircuitEngine.mark(c)+' · '+c.name])]);
 editorButton(section,'Uložit přístroj '+PanelEngine.mark(d),()=>panelChange(x=>{const next=x.devices.find(a=>a.id===d.id);for(const [k,i] of Object.entries(inputs))next[k]=['rating','breakingKA','deltaMA','din'].includes(k)?panelValue(i):['selected','switchesPen'].includes(k)?i.value==='true':k==='commonTrip'?i.value==='unknown'?null:i.value==='true':k==='rcdId'?i.value||null:i.value;if(next.type!=='RELAY')delete next.contactorId;if(inputs.switchesPE.value==='unknown')delete next.switchesPE;else next.switchesPE=inputs.switchesPE.value==='true';next.circuitIds=target.value?[Number(target.value)]:[];next.manual=true;next.widthSource=next.din!==d.din&&next.din!==null?'user':d.widthSource;}));
 if(d.circuitIds.length){const c=circuits.find(c=>c.id===d.circuitIds[0]);if(c)editorButton(section,'Najít okruh v půdorysu',()=>{$('panelDialog').close();schemaPlan(c);});}
 const keys=['lossW'];
 if(['MCB','RCBO'].includes(d.type))keys.push('i2','tripA','tripS','energy','selectKA');
 if(d.type==='RCD')keys.push('backupA','conditionalKA');
 if(d.type==='SPD')keys.push('uc','requiredUc','up','withstand','leadM','maxLeadM');
 if(['RELAY','CONTACTOR','PSU'].includes(d.type))keys.push('loadA','dutyA');
 if(d.type==='PSU')keys.push('dcV','requiredV');
 panelEvidenceForm(section,'device','Ztráty, vypnutí a koordinace přístroje',d.evidence,PanelEngine.deviceBasis(model.design,d,getLoadBalance()),(v,e)=>{const a=v.devices.find(a=>a.id===d.id);a.evidence=e;a.manual=true;},keys);
 const placement=eText(section,'div','','panelFields'),row=panelNumber(placement,'Řada (od 1)',d.position?d.position.row+1:null),col=panelNumber(placement,'Pozice v řadě (od 0 DIN)',d.position?.col??null);
 editorButton(section,'Uložit pevnou polohu '+PanelEngine.mark(d),()=>panelMove(d.id,(panelValue(row)??0)-1,panelValue(col)));
 editorButton(section,'Uvolnit automatický návrh '+PanelEngine.mark(d),()=>panelChange(x=>{const next=x.devices.find(x=>x.id===d.id);next.manual=false;next.position=null;}));
 editorButton(section,'Odebrat přístroj '+PanelEngine.mark(d),()=>panelChange(x=>{x.devices=x.devices.filter(x=>x.id!==d.id);}));
}
function renderPanelRails(host,model){
 const {packing,design:v}=model,d=panelDetails(host,'Uspořádání DIN a skříň','rails'),grid=eText(d,'div','','panelFields'),width=panelNumber(grid,'Délka řady (DIN)',v.railWidth),rows=panelNumber(grid,'Počet řad (prázdné = návrh)',v.railCount),reserve=panelNumber(grid,'Volné místo ve skříni (%)',v.reserveFraction*100);
 editorButton(d,'Uložit rozměry skříně',()=>panelChange(x=>{x.railWidth=panelValue(width);x.railCount=panelValue(rows);x.reserveFraction=panelValue(reserve)/100;}));
 eText(d,'p',packing.modules+' DIN zadaných / předpokládaných šířek · '+packing.unknown+' neznámých šířek · minimum '+packing.minimum+' DIN při '+fmt(v.reserveFraction*100)+' % volného místa · skříň '+packing.capacity+' DIN.','panelCounts');
 eText(d,'p','Podíl volného místa je projektová volba. Kapacita ≥ ceil(obsazené moduly / (1 − rezerva)). Odhad rozměru není tepelná ani konstrukční verifikace. Táhněte přístroj na řadu nebo zadejte pevnou polohu.');
 const scroll=eText(d,'div','','panelRailScroll');for(let row=0;row<packing.rows;row++){eText(scroll,'p','Řada '+(row+1));const rail=eText(scroll,'div','','panelRail');rail.dataset.railRow=row;rail.ondragover=e=>e.preventDefault();rail.ondrop=e=>{e.preventDefault();const rect=rail.getBoundingClientRect(),col=Math.max(0,Math.round((e.clientX-rect.left)/rect.width*v.railWidth*2)/2);panelMove(e.dataTransfer.getData('text/plain'),row,col);};for(const pos of packing.placements.filter(p=>p.row===row)){const dev=model.devices.find(d=>d.id===pos.id),button=eText(rail,'button',PanelEngine.mark(dev)+'\n'+PanelEngine.names[dev.type]);button.style.left=pos.col/v.railWidth*100+'%';button.style.width=pos.din/v.railWidth*100+'%';button.className='panelModule'+(dev.widthSource==='estimate'?' preliminary':'');button.draggable=true;button.ondragstart=e=>e.dataTransfer.setData('text/plain',dev.id);button.onclick=()=>panelFocusDevice(dev.id);button.title=PanelEngine.describe(dev)+' · '+pos.din+' DIN';}}
}
function renderPanelTopology(host,model,cs,b){
 const section=panelDetails(host,'Jednopólové schéma vybraných přístrojů','singleline');
 const wrap=eText(section,'div','','schemaScroll'),height=150+Math.max(1,cs.length)*76,drawing=el('svg',{viewBox:'0 0 850 '+height,width:850,height,role:'img','aria-label':'Vybraná ochranná topologie rozvaděče'},wrap);
 const label=(x,y,text)=>{el('text',{x,y,'font-size':13},drawing).textContent=text;};
 const rect=(x,y,width,title,sub)=>{el('rect',{x,y,width,height:54,rx:5,fill:'#f5f8fc',stroke:'#71849a','stroke-dasharray':'5 3'},drawing);label(x+8,y+20,title);label(x+8,y+40,sub);};
 const wire=(x,y,X,Y)=>el('path',{d:'M'+x+' '+y+'H'+X+'V'+Y,fill:'none',stroke:'#60758b','stroke-width':2},drawing);
 const main=model.devices.find(d=>d.type==='SWITCH');rect(12,12,420,'Přívod → '+(main?'hlavní vypínač '+PanelEngine.mark(main):'hlavní vypínač neurčen'),main?PanelEngine.describe(main):'Návrh k ověření');
 const spd=model.devices.find(d=>d.type==='SPD');rect(464,12,370,'Přepěťová ochrana',spd?PanelEngine.mark(spd)+' · '+spd.spdType:'Nutné posouzení / koordinace');wire(432,36,464,36);
 cs.forEach((c,i)=>{const y=100+i*76,d=model.devices.find(d=>['MCB','RCBO'].includes(d.type)&&d.circuitIds.includes(c.id)),r=d?.rcdId?model.devices.find(r=>r.id===d.rcdId):null,g=b.groups.find(g=>g.circuitId===c.id),n=d?.type==='RCBO'?d.id:r?.id;
  wire(12,66,12,y+27);wire(12,y+27,36,y+27);rect(36,y,240,r?'Chránič '+PanelEngine.mark(r):d?.type==='RCBO'?'Samostatná větev':'Ochrana neurčena',r?PanelEngine.describe(r).slice(0,34):d?.type==='RCBO'?'Přívod do jističochrániče':'Chybí platná ochranná větev');
  wire(276,y+27,298,y+27);rect(298,y,246,d?PanelEngine.names[d.type]+' '+PanelEngine.mark(d):'Přístroj neurčen',d?(d.rating??'?')+' A · '+d.poles:'Nutné doplnění');wire(544,y+27,566,y+27);rect(566,y,268,CircuitEngine.mark(c)+' · '+c.name.slice(0,25),(g?.phases.map(i=>'L'+(i+1)).join('+')||'?')+' · N: '+(model.design.lines[c.id]?.neutralBar||(n?PanelEngine.mark(model.devices.find(d=>d.id===n)):'ověřit')));
 });
 label(14,height-16,'Pracovní schéma · PE samostatně · přívod '+(model.design.supply?.earthing||b.settings.earthing||'neurčen')+' · ochrany k ověření');
 editorButton(section,'Stáhnout jednopólové schéma (SVG)',()=>{
  const svg=drawing.cloneNode(true),a=document.createElement('a');
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}));
  a.href=url;a.download='rozvadec-'+model.id+'-schema.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),0);
 });
 eText(section,'p','Stejné označení chrániče znamená sdílenou ochrannou větev. N se za různými chrániči nespojuje; PE je samostatný. Obrázek není svorkové zapojení. Polohy na DIN nemění elektrické vazby.');
}
function initPanelUI(){
 $('openPanel').onclick=()=>openPanel();$('closePanel').onclick=()=>$('panelDialog').close();
 // Původní editor při pointerup překreslí značku, proto DOM dblclick není spolehlivý.
 let down=null,last=null;
 svg.addEventListener('pointerdown',e=>{down=null;if(tool!=='select'||e.button!==0)return;const a=items.find(a=>a.id===componentIdFromEvent(e));if(a?.type==='panel')down={id:a.id,x:e.clientX,y:e.clientY};},true);
 svg.addEventListener('pointerup',e=>{const tap=down;down=null;if(!tap||Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>4)return;const now=performance.now();if(last&&last.id===tap.id&&now-last.at<500){last=null;openPanel(tap.id);}else last={id:tap.id,at:now};});
}
