/* Odvozený pohled v15: žádná druhá sada bodů, souřadnic ani uložených okruhů. */
let schemaCircuitId=null, inventoryFocusId=null;
function resetSchemaSelection(){schemaCircuitId=null;inventoryFocusId=null;}
function schemaMembers(c){
 const ids=new Set(c.pointIds);
 // Stejná priorita jako v LoadEngine: pouze kompatibilní fyzická vazba má přednost před potřebou.
 for(const a of items)if(a.type==='appliance'){
  const point=items.find(p=>p.id===a.connectionPointId);
  if(CircuitEngine.compatible(a,point)?c.pointIds.includes(point.id):c.applianceIds.includes(a.id))ids.add(a.id);
 }
 return items.filter(a=>ids.has(a.id));
}
function schemaForItem(a){return circuits.find(c=>c.panelId===a.id||schemaMembers(c).some(x=>x.id===a.id)||(a.type==='route'&&CircuitEngine.routePlanId(a)===c.id));}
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
 const supply=LoadEngine.assessSupply(b);
 eText(host,'p',(cs.length?cs.length+' okruhů':'Schéma zatím není navrženo')+' · '+loose.length+' bodů / spotřebičů bez okruhu · '+(s.confirmed?'zadaný přívod':'nepotvrzený přívod'),'schemaStatus');
 const draft=planDraftReasons();if(draft.length)eText(host,'p','Koncept půdorysu: '+draft.join('; ')+'. Podklad není potvrzením úplného rozpočtu.','warn');
 const roomIssues=items.filter(a=>a.roomConflict&&(symbolTypes.includes(a.type)||a.type==='appliance')).length;
 if(roomIssues){const note=eText(host,'p',roomIssues+' prvků bez potvrzené místnosti.','warn');if(interactive)editorButton(note,'Přiřadit v Zakázka',()=>{navigateWorkflow('report');render()});}
 const phases=eText(host,'p','','schemaPhaseSummary');
 phases.textContent=Array.from({length:s.phaseCount},(_,i)=>'L'+(i+1)+': '+fmt(b.phaseA[i])+' A (scénář) / '+fmt(b.breakdown.nominalA[i])+' A (nominální s rezervou)').join(' · ');
 if(supply.status==='overload')phases.classList.add('loadAlert');
 if(supply.status==='incomplete')eText(host,'p','Neúplné nebo rozporné údaje v bilanci. Otevřete bilanci zatížení pro kontrolu.','warn');
 if(!cs.length)eText(host,'p','Rozmístěte značky v Půdorysu a zvolte Navrhnout schéma. Každou zásuvku nemusíte ručně připojovat.');
 if(loose.length)eText(host,'p','Nezařazené prvky zahrne nový návrh. Stávající okruhy a ruční vazby zůstanou zachovány.','warn');
 const panels=items.filter(a=>a.type==='panel'),groups=panels.map(p=>({id:p.id,title:elementMark(p),cs:cs.filter(c=>c.panelId===p.id)}));
 const orphan=cs.filter(c=>!panels.some(p=>p.id===c.panelId));
 if(orphan.length||!panels.length)groups.push({id:null,title:'Rozvaděč neurčen',cs:orphan});
 const rows=groups.reduce((n,p)=>n+Math.max(1,p.cs.length),0),height=140+rows*94+groups.length*48+(loose.length?80:0);
 const wrap=eText(host,'div','','schemaScroll'),drawing=el('svg',{viewBox:'0 0 860 '+height,width:860,height,role:interactive?'group':'img','aria-label':'Jednopólové schéma – předběžná elektrická topologie'},wrap);
 el('title',{},drawing).textContent='Přívod → hlavní vypínač → rozvaděč → předběžná ochrana → okruhy. Přerušovaně: neurčeno nebo nepotvrzeno.';
 const text=(x,y,t,cls='')=>{el('text',{x,y,class:cls},drawing).textContent=t;};
 const line=(x1,y1,x2,y2,partial=false)=>el('path',{d:'M'+x1+' '+y1+'H'+x2+'V'+y2,class:partial?'schemaWire partial':'schemaWire'},drawing);
 const box=(x,y,w,h,title,sub,partial=false)=>{el('rect',{x,y,width:w,height:h,rx:6,class:partial?'schemaBox partial':'schemaBox'},drawing);text(x+12,y+23,title);if(sub)text(x+12,y+43,sub,'schemaSmall');};
 box(16,12,230,62,'Přívod '+(s.phaseCount===1?'1×'+s.ln+' V':'3×'+s.ln+'/'+s.ll+' V'),(s.confirmed?'Zadaný':'Nepotvrzený')+' hlavní jistič '+s.mainA+' A',!s.confirmed);
 line(246,43,282,43);box(282,12,270,62,'Hlavní vypínač – předpoklad','Typ a jmenovitý proud: ověřit',true);
 let y=124;
 for(const panel of groups){
  const count=Math.max(1,panel.cs.length),end=y+(count-1)*94;
  line(552,43,580,96);line(580,96,44,y);line(44,y,44,end+44,panel.id==null);
  text(60,y-6,panel.title+' · '+panel.cs.length+' okruhů','schemaPanel');
  if(!panel.cs.length){line(44,y+30,90,y+30,true);box(90,y,660,60,'Zatím bez okruhů','Navrhněte schéma ze značek v půdorysu.',true);}
  for(const c of panel.cs){
   const g=b.groups.find(g=>g.circuitId===c.id),members=schemaMembers(c),cov=CircuitEngine.coverage(c,items);
   line(44,y+30,90,y+30,panel.id==null);box(90,y,202,62,'RCBO – předpoklad','Jmenovitý proud / typ: ověřit',true);line(292,y+30,326,y+30,panel.id==null);
   const node=el('g',{'data-circuit-id':c.id,class:'schemaCircuit'+(schemaCircuitId===c.id?' selected':'')},drawing);
   el('rect',{x:326,y,width:508,height:76,rx:6},node);
   const label=(dy,t,cls='')=>{el('text',{x:340,y:y+dy,class:cls},node).textContent=t;};
   const phase=g?.phases?.length?g.phases.map(x=>'L'+(x+1)).join(' + '):'Fáze neurčeny';
   label(23,CircuitEngine.mark(c)+' · '+(c.name.length>43?c.name.slice(0,40)+'…':c.name));
   label(44,phase+' · '+members.length+' prvků'+(g?.loads.some(a=>!a.reserve&&(a.installedW==null||a.currents==null))?' · neznámá zátěž':''),'schemaSmall');
   label(63,cov.routes.length?'Trasa: '+cov.done.length+'/'+c.pointIds.length+' bodů':'Trasa nezakreslena · délka v trase neurčena','schemaSmall');
   if(interactive){node.setAttribute('role','button');node.setAttribute('tabindex','0');node.setAttribute('aria-label','Upravit okruh '+CircuitEngine.mark(c));node.setAttribute('aria-pressed',String(schemaCircuitId===c.id));node.onclick=()=>openSchemaCircuit(c.id);node.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();openSchemaCircuit(c.id)}};}
   y+=94;
  }
  if(!panel.cs.length)y+=94;y+=48;
 }
 if(loose.length)box(90,y,744,62,loose.length+' bodů / spotřebičů bez okruhu','Elektrické spojení zatím neurčeno; nejde o připojenou větev.',true);
 eText(host,'p','Přerušovaně: nepotvrzené údaje a předběžné přístroje. Trasy zde neurčují elektrické spojení. Ochranu, SPD, průřezy a podmínky sítě musí ověřit projektant / elektrikář.','loadMuted');
}
function renderSchemaSelection(model){
 const host=$('schemaSelection');host.replaceChildren();
 const c=circuits.find(c=>c.id===schemaCircuitId);if(!c)return;
 eText(host,'h3',CircuitEngine.mark(c)+' · '+c.name);
 const actions=eText(host,'div','','schemaActions');
 editorButton(actions,'Upravit okruh',()=>{$('openCircuits').click();const card=$('circuitDesign').querySelector('[data-schema-circuit="'+c.id+'"]');if(card){card.querySelector('details').open=true;card.scrollIntoView({block:'nearest'});}});
 editorButton(actions,'Najít v půdorysu',()=>schemaPlan(c));editorButton(actions,'Kabelové trasy',()=>schemaPlan(c,'routes'));
 const d=eDetails(host,'Body a spotřebiče ('+schemaMembers(c).length+')');
 for(const a of schemaMembers(c))editorButton(d,elementMark(a)+' · '+(a.name||labels[a.type])+' · '+model.resolver.name(model.resolver.roomOf(a)),()=>{navigateWorkflow('plan');if(workflowStep==='plan')selectObject(a.id)});
 estimateCircuits(eDetails(host,'Název, kabel a ruční fáze'),[c],model.balance,true);
 const g=model.balance.groups.find(g=>g.circuitId===c.id);
 if(g?.diagnostics.length){const issues=eDetails(host,'Chybějící údaje a upozornění ('+g.diagnostics.length+')');for(const x of g.diagnostics)eText(issues,'p',x.msg,x.level==='error'?'loadAlert':'loadMuted');}
}
