/* Schéma nad logickou identitou v16; umístění a trasy nejsou zdrojem elektrických vazeb. */
let schemaCircuitId=null, inventoryFocusId=null;
function resetSchemaSelection(){schemaCircuitId=null;inventoryFocusId=null;}
function schemaMembers(c){return TopologyEngine.members(c,items)}
function schemaForItem(a){return circuits.find(c=>c.panelId===a.id||schemaMembers(c).some(x=>x.id===a.id)||(a.type==='route'&&CircuitEngine.routePlanId(a)===c.id));}
function renderObjectLinks(host,a){
 const cs=circuits.filter(c=>c.panelId===a.id||schemaMembers(c).some(x=>x.id===a.id)||a.type==='route'&&CircuitEngine.routePlanId(a)===c.id);
 const d=eDetails(host,'Elektrické vazby a trasy');d.className='objectLinks';
 if(!cs.length)eText(d,'p','Okruh zatím neurčen. Přidejte prvek do schématu.');
 for(const c of cs){
  editorButton(d,'Okruh '+CircuitEngine.mark(c),()=>openSchemaCircuit(c.id));
  const routes=CircuitEngine.coverage(c,items).routes;
  if(!routes.length)eText(d,'p',CircuitEngine.mark(c)+': fyzická trasa zatím chybí; délka je neznámá.');
  for(const r of routes)editorButton(d,'Trasa '+elementMark(r),()=>billObject(r.id));
  const p=items.find(p=>p.id===c.panelId),protection=p?.panelDesign?.devices.find(x=>x.selected&&['MCB','RCBO'].includes(x.type)&&x.circuitIds.includes(c.id));
  if(p)editorButton(d,'Rozvaděč '+elementMark(p)+(protection?' / '+PanelEngine.mark(protection):' / ochrana neurčena'),()=>{openPanel(p.id);if(protection)panelFocusDevice(protection.id);});else eText(d,'p','Rozvaděč neurčen.');
 }
 for(const linked of items.filter(x=>x.type==='appliance'&&x.connectionPointId===a.id))editorButton(d,'Připojený spotřebič '+elementMark(linked),()=>billObject(linked.id));
 if(a.type==='appliance'&&a.connectionPointId!=null){const p=items.find(p=>p.id===a.connectionPointId);if(p)editorButton(d,'Bod '+elementMark(p),()=>billObject(p.id));else eText(d,'p','Připojovací bod byl odstraněn.');}
}
function openSchemaCircuit(id){
 navigateWorkflow('calc');if(workflowStep!=='calc')return;
 schemaCircuitId=id;render();
 const node=$('schemaGraph').querySelector('[data-circuit-id="'+id+'"]');node?.focus();
 $('schemaSelection').scrollIntoView({block:'nearest'});
}
function findInventoryItem(id){
 inventoryFocusId=id;navigateWorkflow('report');if(workflowStep!=='report')return;
 render();const row=$('roomInventory').querySelector('[data-item-id="'+id+'"]');
 if(row){row.closest('details').open=true;row.scrollIntoView({block:'center'});row.querySelector('button')?.focus();}
}
function schemaPlan(c,step='plan'){
 navigateWorkflow(step);if(workflowStep!==step)return;
 focusedCircuitId=c.id;setTool('select');$('showElements').checked=true;$('showAppliances').checked=true;$('showMarkings').checked=true;
 $(routeFilter[c.kind]).checked=true;render();drawPreview();
}
function renderSchema(host,model,cs=circuits,interactive=true){
 host.replaceChildren();
 const b=model.balance,s=b.settings,assigned=new Set(cs.flatMap(c=>schemaMembers(c).map(a=>a.id)));
 const loose=items.filter(a=>(CircuitEngine.pointKind(a)||a.type==='appliance')&&!assigned.has(a.id));
 const supply=LoadEngine.assessSupply(b),dirty=interactive&&topologyState.reviewed!==topologyInput();
 eText(host,'p',cs.length?cs.length+' elektrických okruhů · známý instalovaný příkon '+fmt(b.installedW/1000)+' kW':'Schéma zatím není navrženo','schemaStatus');
 if(dirty&&cs.length)eText(host,'p','Zadání se změnilo nebo pochází ze staršího projektu. Zvolte Přepočítat a zkontrolujte náhled. Ruční vazby zůstávají zachovány.','warn');
 const errors=b.diagnostics.filter(d=>d.level==='error'&&d.group!=null);
 if(supply.status==='overload')eText(host,'p','Zadaný hlavní jistič je překročen. Snížený scénář nenahrazuje kontrolu plné zátěže.','loadAlert');
 if(supply.incomplete||errors.length)eText(host,'p','Neúplné nebo rozporné údaje. Oranžové větve vyžadují doplnění; červené mají konflikt.','warn');
 if(!cs.length)eText(host,'p','Přidejte značky v Půdorysu a zvolte Navrhnout schéma. Přibližné umístění stačí.');
 if(loose.length)eText(host,'p',loose.length+' nezařazených prvků zahrne nový návrh.','warn');
 const panels=items.filter(a=>a.type==='panel'),groups=panels.map(p=>({id:p.id,title:'Rozvaděč '+elementMark(p),cs:cs.filter(c=>c.panelId===p.id)}));
 const orphan=cs.filter(c=>!panels.some(p=>p.id===c.panelId));
 if(orphan.length||!panels.length)groups.push({id:null,title:'Rozvaděč neurčen',cs:orphan});
 const rows=groups.reduce((n,p)=>n+Math.max(1,p.cs.length),0),height=110+rows*78+groups.length*126+(loose.length?70:0);
 const wrap=eText(host,'div','','schemaScroll'),drawing=el('svg',{viewBox:'0 0 860 '+height,width:860,height,role:interactive?'group':'img','aria-label':'Jednopólové schéma – elektrická topologie'},wrap);
 el('title',{},drawing).textContent='Přívod → hlavní vypínač a rozvaděč → elektrické okruhy. Jištění zatím není vybráno.';
 const text=(x,y,t,cls='')=>{el('text',{x,y,class:cls},drawing).textContent=t;};
 const line=(x1,y1,x2,y2,partial=false)=>el('path',{d:'M'+x1+' '+y1+'H'+x2+'V'+y2,class:partial?'schemaWire partial':'schemaWire'},drawing);
 const box=(x,y,w,h,title,sub,partial=false)=>{el('rect',{x,y,width:w,height:h,rx:6,class:partial?'schemaBox partial':'schemaBox'},drawing);text(x+12,y+23,title);if(sub)text(x+12,y+43,sub,'schemaSmall');};
 box(16,12,530,62,'Přívod '+(s.phaseCount===1?'1×'+s.ln+' V':'3×'+s.ln+'/'+s.ll+' V'),'Hlavní jistič: '+(s.mainA==null?'neznámý':s.mainA+' A')+(s.confirmed?' · zadáno uživatelem':' · nepotvrzeno'),!s.confirmed||s.mainA==null);
 let y=116;
 for(const panel of groups){
  line(16,74,16,y+25,panel.id==null);line(16,y+25,52,y+25,panel.id==null);
  const pm=model.panels.find(p=>p.id===panel.id),main=pm?.devices.find(d=>d.type==='SWITCH');
  box(52,y,300,58,'Hlavní vypínač',main?(main.rating===null?'Proud neurčen':main.rating+' A')+' · '+(main.poles==='unknown'?'póly neurčeny':main.poles):'Typ a proud zatím neurčeny',true);
  line(352,y+25,384,y+25,panel.id==null);box(384,y,433,58,panel.title,pm?.saved?PanelEngine.strategies[pm.design.strategy]+' · k ověření':'Jištění zatím neurčeno',true);
  line(400,y+58,400,y+70);line(400,y+70,76,y+70);y+=94;const bus=y-24;
  if(!panel.cs.length){line(76,bus,76,y+20,true);line(76,y+20,112,y+20,true);box(112,y,705,52,'Zatím bez okruhů','Navrhněte schéma ze zadaných prvků.',true);y+=78;}
  for(const c of panel.cs){
   const g=b.groups.find(g=>g.circuitId===c.id),members=schemaMembers(c),cov=CircuitEngine.coverage(c,items);
   const conflict=g?.diagnostics.some(d=>d.level==='error'),unknown=panel.id==null||g?.free||g?.unplannedFree||g?.loads.some(a=>!a.reserve&&(a.installedW==null||a.currents==null));
   line(76,bus,76,y+28,panel.id==null);line(76,y+28,112,y+28,panel.id==null);
   const node=el('g',{'data-circuit-id':c.id,class:'schemaCircuit'+(conflict?' conflict':unknown?' unknown':'')+(schemaCircuitId===c.id?' selected':'')},drawing);
   el('rect',{x:112,y,width:705,height:64,rx:6},node);
   const label=(x,dy,t,cls='')=>{el('text',{x,y:y+dy,class:cls},node).textContent=t;};
   const phase=g?.phases?.length?g.phases.map(x=>'L'+(x+1)).join(' + '):'Fáze neurčeny';
   label(128,24,CircuitEngine.mark(c)+' · '+(c.name.length>49?c.name.slice(0,46)+'…':c.name));
   label(128,46,phase+' · '+members.length+' prvků'+(conflict?' · konflikt':unknown?' · neznámá zátěž':''),'schemaSmall');
   const stale=cov.routes.some(r=>routeIssues(r).length);
   label(595,24,stale?'Trasy: k ověření':cov.routes.length?'Trasy: zakresleny':'Trasy: chybí','schemaSmall');
   const protection=pm?.devices.find(d=>['MCB','RCBO'].includes(d.type)&&d.circuitIds.includes(c.id)),rcd=protection?.rcdId;
   label(595,46,protection?protection.type+(rcd?' + '+PanelEngine.mark(pm.devices.find(d=>d.id===rcd)):'')+' · '+(protection.rating===null?'proud neurčen':protection.rating+' A'):'Jištění: neurčeno','schemaSmall');
   if(interactive){node.setAttribute('role','button');node.setAttribute('tabindex','0');node.setAttribute('aria-label','Upravit okruh '+CircuitEngine.mark(c));node.setAttribute('aria-pressed',String(schemaCircuitId===c.id));node.onclick=()=>openSchemaCircuit(c.id);node.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();openSchemaCircuit(c.id)}};}
   y+=78;
  }
  y+=28;
 }
 if(loose.length)box(112,y,705,56,loose.length+' prvků bez okruhu','Elektrické spojení zatím neurčeno.',true);
 eText(host,'p','Přerušovaně: chybějící nebo nepotvrzené údaje. Fáze L1, L2 a L3 jsou vodiče přívodu. Ochrana není normově ověřena.','loadMuted');
 const details=eDetails(host,'Zatížení a chybějící údaje');
 eText(details,'p','Z = zásuvkový okruh, S = světelný okruh, V = samostatný vývod. Číslo je trvalé označení okruhu.');
 eText(details,'p',Array.from({length:s.phaseCount},(_,i)=>'L'+(i+1)+': '+fmt(b.breakdown.fullA[i])+' A známé zátěže naplno').join(' · '));
 eText(details,'p','Výpočtový scénář: '+fmt(b.breakdown.knownW/1000)+' kW · samostatný odhad rezervy zásuvek: '+fmt(b.breakdown.reserveW/1000)+' kW. Neznámé zátěže nejsou nulové.');
 const draft=planDraftReasons();if(draft.length)eText(details,'p','Koncept půdorysu: '+draft.join('; ')+'.','warn');
 const unplaced=items.filter(a=>TopologyEngine.logical(a)&&!a.p).length;if(unplaced)eText(details,'p',unplaced+' prvků zatím není umístěno. Délky jejich vedení zůstávají neznámé.');
 if(interactive)editorButton(details,'Parametry přívodu a bilance',()=>$('openLoadBalance').click());
}
function renderSchemaSelection(model){
 const host=$('schemaSelection');host.replaceChildren();
 const c=circuits.find(c=>c.id===schemaCircuitId);if(!c)return;
 eText(host,'h3',CircuitEngine.mark(c)+' · '+c.name);
 const actions=eText(host,'div','','schemaActions');
 editorButton(actions,'Upravit okruh',()=>{$('openCircuits').click();const card=$('circuitDesign').querySelector('[data-schema-circuit="'+c.id+'"]');if(card){card.querySelector('details').open=true;card.scrollIntoView({block:'nearest'});}});
 editorButton(actions,'Najít v půdorysu',()=>schemaPlan(c));editorButton(actions,'Kabelové trasy',()=>schemaPlan(c,'routes'));
 const pm=model.panels.find(p=>p.id===c.panelId),pd=pm?.devices.find(d=>['MCB','RCBO'].includes(d.type)&&d.circuitIds.includes(c.id));
 if(pd)eText(host,'p',PanelEngine.describe(pd)+(pd.rcdId?' → proudový chránič '+PanelEngine.mark(pm.devices.find(d=>d.id===pd.rcdId)):'')+' · návrh k ověření');
 if(c.panelId!=null)editorButton(actions,'Ochrana v rozvaděči',()=>openPanel(c.panelId));
 eText(host,'p','Jištění vyžaduje ověření. Zde upravujete členství a fáze; volba ochranných přístrojů vyžaduje návrh rozvaděče.','loadMuted');
 const d=eDetails(host,'Body a spotřebiče ('+schemaMembers(c).length+')');
 for(const a of schemaMembers(c))editorButton(d,elementMark(a)+' · '+(a.name||labels[a.type])+' · '+model.resolver.name(model.resolver.roomOf(a)),()=>{navigateWorkflow('plan');if(workflowStep==='plan')selectObject(a.id)});
 estimateCircuits(eDetails(host,'Název, kabel a ruční fáze'),[c],model.balance,true);
 const g=model.balance.groups.find(g=>g.circuitId===c.id);
 if(g?.diagnostics.length){const issues=eDetails(host,'Chybějící údaje a upozornění ('+g.diagnostics.length+')');for(const x of g.diagnostics)eText(issues,'p',x.msg,x.level==='error'?'loadAlert':'loadMuted');}
}
