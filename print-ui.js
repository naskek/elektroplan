/* Samostatný tiskový pohled. Sestavuje se z existujícího modelu a nemění projekt. */
(function(){
 'use strict';
 const el=(tag,parent,cls='',value=null)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(value!==null)node.textContent=String(value);
  parent.append(node);return node;
 };
 const label=(v,unknown='Nezadáno')=>v===null||v===undefined||v===''?unknown:String(v);
 function sheet(root,title,wide=false){
  const section=el('section',root,'printSheet'+(wide?' printLandscape':''));
  el('h2',section,'printTitle',title);
  return section;
 }
 function printedPlan(parent,withRoutes){
  const original=document.getElementById('plan');
  if(!original){el('p',parent,'printWarning','Půdorys není k dispozici.');return;}
  const svg=original.cloneNode(true);
  svg.removeAttribute('id');
  svg.classList.add('printCanvas');
  svg.removeAttribute('width');svg.removeAttribute('height');
  for(const id of ['preview','drawing','guides']){
   const layer=svg.querySelector('#'+id);if(layer)layer.remove();
  }
  if(!withRoutes){const layer=svg.querySelector('#routeLayer');if(layer)layer.remove();}
  svg.setAttribute('aria-label',withRoutes?'Kabelové trasy projektu':'Půdorys projektu');
  parent.append(svg);
 }
 function schematic(parent,model){
  const s=model.balance.settings;
  const voltage=s.phaseCount===3?'3 × '+s.ln+'/'+s.ll+' V':'1 × '+s.ln+' V';
  const supply=el('div',parent,'printSupply');
  el('strong',supply,'','Přívod '+voltage);
  el('span',supply,'',s.confirmed?'Zadaný hlavní jistič '+s.mainA+' A':'Hlavní jistič – údaje nepotvrzeny');
  const panels=items.filter(a=>a.type==='panel');
  const sections=panels.map(p=>({p,cs:circuits.filter(c=>c.panelId===p.id)}));
  const unknown=circuits.filter(c=>!panels.some(p=>p.id===c.panelId));
  if(unknown.length||!panels.length)sections.push({p:null,cs:unknown});
  for(const section of sections){
   const container=el('div',parent,'printPanel');
   const title=section.p?'Rozvaděč '+elementMark(section.p):'Rozvaděč neurčen';
   el('h3',container,'',title);
   const selected=section.p?.panelDesign?.devices?.filter(d=>d.selected)||[];
   const main=selected.find(d=>d.type==='SWITCH');
   const spd=selected.filter(d=>d.type==='SPD');
   const meta=el('p',container,'printPanelMeta');
   if(!section.p)meta.textContent='Není zvolen rozvaděč; elektrické propojení nelze potvrdit.';
   else meta.textContent=(main?'Hlavní vypínač '+(main.rating==null?'bez uvedeného proudu':main.rating+' A'):'Hlavní vypínač zatím neurčen')+' · '+(spd.length?'Svodič přepětí: '+spd.length+' zvolených':'Přepěťová ochrana: nutno posoudit')+' · návrh k ověření.';
   if(!section.cs.length){el('p',container,'','Zatím bez okruhů.');continue;}
   for(const c of section.cs){
    const row=el('div',container,'printCircuit');
    const name=el('strong',row,'',CircuitEngine.mark(c)+' · '+label(c.name,'Okruh'));
    const group=model.balance.groups.find(g=>g.circuitId===c.id);
    const phases=group?.phases?.length?group.phases.map(n=>'L'+(n+1)).join(' + '):'Fáze neurčeny';
    const connected=TopologyEngine.members(c,items);
    el('div',row,'printCircuitMeta',phases+' · '+connected.length+' prvků');
    const devices=selected.filter(d=>d.circuitIds?.includes(c.id)&&['MCB','RCBO'].includes(d.type));
    const protection=devices.length?devices.map(d=>{
     const device=(d.type==='RCBO'?'Jističochránič':'Jistič')+' '+(d.rating==null?'(proud neurčen)':d.rating+' A');
     const rcd=d.type==='MCB'?selected.find(x=>x.type==='RCD'&&x.id===d.rcdId):null;
     return device+(rcd?' + proudový chránič '+(rcd.deltaMA==null?'(IΔn neurčeno)':rcd.deltaMA+' mA'):'');
    }).join(', '):'Jištění zatím neurčeno';
    el('div',row,'printCircuitProtection',protection+' · k odbornému ověření');
    name.setAttribute('title','Elektrický okruh, nikoli délka fyzické trasy');
   }
  }
  if(!circuits.length)el('p',parent,'printWarning','Zatím nebylo navrženo žádné elektrické schéma.');
  el('p',parent,'printWarning','Předběžné schéma, nikoli ověřený návrh ochrany. Chybějící údaje a soulad s ČSN musí ověřit odborník.');
 }
 function cables(parent,model){
  const rows=model.cables.rows;
  if(!rows.length){el('p',parent,'printWarning','Nebyly určeny žádné kabelové trasy ani délky.');return;}
  const table=el('table',parent,'printTable');
  const tr=el('tr',el('thead',table));
  for(const head of ['Kabel','Délka','Stav','Podklad'])el('th',tr,'',head);
  const tbody=el('tbody',table);
  for(const row of rows){
   const line=el('tr',tbody);
   el('td',line,'',label(row.cable));
   el('td',line,'',row.total==null?'Neznámá':fmt(row.total)+' m');
   el('td',line,'',row.complete?'Podle modelu':'Neúplné');
   el('td',line,'',label(row.source));
  }
  el('p',parent,'printWarning','Údaje mohou zahrnovat odhady. Neznámé svislé a společné úseky nejsou ověřené délky.');
 }
 function readableClone(source){
  const copy=source.cloneNode(true);
  copy.removeAttribute('id');
  for(const details of copy.querySelectorAll('details'))details.open=true;
  for(const l of copy.querySelectorAll('.inventoryControls label'))l.remove();
  for(const select of copy.querySelectorAll('select'))select.remove();
  for(const input of copy.querySelectorAll('input,textarea')){
   const span=document.createElement('span');
   span.className='printInput';
   span.textContent=label(input.value,'—');
   input.replaceWith(span);
  }
  for(const button of copy.querySelectorAll('button')){
   const span=document.createElement('span');
   span.className='printLink';
   span.textContent=button.textContent;
   button.replaceWith(span);
  }
  return copy;
 }
 function composePrint(){
  const root=document.getElementById('printRoot')||document.body.appendChild(document.createElement('div'));
  root.id='printRoot';
  root.replaceChildren();
  const scope=document.getElementById('printScope').value;
  const model=estimateModel();
  const header=el('div',root,'printHeader');
  el('h1',header,'','ElektroPlan · Podklady zakázky');
  el('p',header,'','Vytištěno: '+new Date().toLocaleString('cs-CZ')+' · '+(scope==='report'?'Pouze výkaz':'Kompletní podklady'));
  el('p',header,'printWarning','Pracovní podklady. Nejde o revizní zprávu ani o potvrzení souladu s ČSN.');
  if(scope==='all'){
   const plan=sheet(root,'01 · Půdorys',true);printedPlan(plan,false);
   const electrical=sheet(root,'02 · Elektrické schéma');schematic(electrical,model);
   const routes=sheet(root,'03 · Kabelové trasy',true);printedPlan(routes,true);cables(routes,model);
  }
  const estimate=sheet(root,scope==='all'?'04 · Zakázka':'Zakázka · Soupis a výkaz');
  const inventory=document.getElementById('roomInventory');
  const bill=document.getElementById('estimateBill');
  if(inventory)estimate.append(readableClone(inventory));
  if(bill)estimate.append(readableClone(bill));
  el('p',estimate,'printWarning','Ceny a rozsah jsou orientační; neznámé položky a délky nejsou zahrnuty do konečné ceny.');
  // Hlavička patří na první skutečný list; jinak by A4 na šířku vytisklo prázdnou úvodní stránku.
  root.querySelector('.printSheet')?.prepend(header);
  return root;
 }
 function initPrintUI(){
  const button=document.getElementById('printProject');
  if(!button)return;
  button.addEventListener('click',()=>{
   composePrint();
   window.print();
  });
 }
 window.initPrintUI=initPrintUI;
})();
