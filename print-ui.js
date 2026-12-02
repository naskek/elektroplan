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
  el('p',section,'printSectionMeta',root.dataset.printIdentity);
  return section;
 }
 function printDimensions(layer,r){
  if(!manual)return;
  const dimension=(a,b,offset)=>{
   const length=dist(a,b);if(!length)return;
   const nx=-(b.y-a.y)/length,ny=(b.x-a.x)/length;
   const A={x:a.x+nx*offset,y:a.y+ny*offset},B={x:b.x+nx*offset,y:b.y+ny*offset};
   const line=(p,q)=>windowPrintSVG('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,stroke:'#64748b','stroke-width':.8},layer);
   line(a,A);line(b,B);line(A,B);
   for(const p of [A,B])line({x:p.x-2,y:p.y+2},{x:p.x+2,y:p.y-2});
   let angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;if(angle>90)angle-=180;if(angle<-90)angle+=180;
   windowPrintSVG('text',{transform:`translate(${(A.x+B.x)/2} ${(A.y+B.y)/2}) rotate(${angle})`,y:-3,fill:'#475569','font-size':r*1.2,'text-anchor':'middle',stroke:'#fff','stroke-width':2,'paint-order':'stroke'},layer).textContent=fmt(Math.round(length*10))+' mm';
  };
  const segs=segments(items),result=projectRooms(segs),rooms=result.rooms;
  for(const a of items.filter(a=>a.type==='door'||a.type==='window')){
   const seg=segs.find(seg=>seg.id===a.wall&&seg.side===a.side);if(!seg)continue;
   const length=dist(seg.a,seg.b),ux=(seg.b.x-seg.a.x)/length,uy=(seg.b.y-seg.a.y)/length;
   const at=(t,n=0)=>({x:seg.a.x+ux*t-uy*n,y:seg.a.y+uy*t+ux*n});
   const side=[1,-1].find(n=>result.at?.(at(a.pos,n*.00001)))??1;
   dimension(at(a.pos-a.width/2),at(a.pos+a.width/2),side*(seg.th/2+r*3.36));
  }
  const edges=rooms.flatMap(room=>room.edges);
  for(const seg of segs){
   const hor=Math.abs(seg.a.y-seg.b.y)<1e-7,ver=Math.abs(seg.a.x-seg.b.x)<1e-7;
   const axis=hor?'h':'v',fixed=hor?seg.a.y:seg.a.x,lo=hor?Math.min(seg.a.x,seg.b.x):Math.min(seg.a.y,seg.b.y),hi=hor?Math.max(seg.a.x,seg.b.x):Math.max(seg.a.y,seg.b.y);
   if(!(hor||ver)||!edges.some(e=>e.axis===axis&&Math.abs(e.fixed-fixed)<1e-6&&Math.min(e.hi,hi)-Math.max(e.lo,lo)>1e-6))dimension(seg.a,seg.b,-(seg.th/2+r*2.2));
  }
  for(const room of rooms)for(const edge of clearRoomDimensions(room))dimension(...faceEdgePoints(edge),(edge.axis==='h'?1:-1)*edge.inward*r*2.2);
  for(const a of items.filter(a=>a.type==='dimension'))dimension(...dimensionPoints(a),r*2.2);
 }
 const windowPrintSVG=(tag,attrs,parent)=>{
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  parent.append(node);return node;
 };
 function printedPlan(parent,withRoutes){
  const original=document.getElementById('plan');
  if(!original){el('p',parent,'printWarning','Půdorys není k dispozici.');return;}
  // Nezávislé vrstvy: zoom, filtry, výběr a rozpracovaná kresba nepatří na papír.
  const svg=original.cloneNode(false);svg.removeAttribute('id');svg.removeAttribute('style');svg.classList.add('printCanvas');
  svg.removeAttribute('width');svg.removeAttribute('height');
  if(!manual)for(const id of ['planDefs','bg'])svg.append(document.getElementById(id).cloneNode(true));
  const arch=document.getElementById('architecture').cloneNode(true);arch.removeAttribute('id');
  for(const node of arch.querySelectorAll('[stroke="#38bdf8"]'))node.remove();
  svg.append(arch);
  const layer=windowPrintSVG('g',{},svg),r=Math.max(w,h)/125;
  printDimensions(layer,r);
  if(withRoutes)for(const a of items.filter(a=>a.type==='route')){
   const style=routeKinds[routeCategory(a)];
   windowPrintSVG('polyline',{points:a.points.map(p=>p.x+','+p.y).join(' '),fill:'none',stroke:a.displayColor||style.color,'stroke-width':1.7,'stroke-dasharray':style.dash||'none','data-route-id':a.id},layer);
  }
  for(const a of items.filter(a=>TopologyEngine.logical(a)&&a.p)){
   drawSymbol(a,layer,r,true);
   windowPrintSVG('text',{x:a.p.x+r*1.5,y:a.p.y-r*1.45,fill:'#075985','font-size':r,'font-weight':600,stroke:'#fff','stroke-width':1,'paint-order':'stroke'},layer).textContent=elementMark(a);
  }
  for(const node of svg.querySelectorAll('[fill="transparent"],[stroke="transparent"]'))node.remove();
  // Celý obsah, nikoli výřez aktuálního posunu pracovní plochy.
  // Změřit i texty, šířku stěn a vynesené kóty, které mohou ležet mimo body plánu.
  // Kořen tisku je skrytý; samostatný neviditelný host umožní SVG změřit bez změny editoru.
  const measure=document.createElement('div');measure.style.cssText='position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none;width:1000px;height:1000px';
  document.body.append(measure);measure.append(svg);
  const bounds=svg.getBBox();measure.remove();
  let x=0,y=0,width=w,height=h;
  if(bounds.width||bounds.height){const margin=r*2;x=Math.min(manual?bounds.x:0,bounds.x)-margin;y=Math.min(manual?bounds.y:0,bounds.y)-margin;width=Math.max(manual?bounds.x+bounds.width:w,bounds.x+bounds.width)-x+margin;height=Math.max(manual?bounds.y+bounds.height:h,bounds.y+bounds.height)-y+margin;}
  svg.setAttribute('viewBox',[x,y,width,height].join(' '));svg.setAttribute('preserveAspectRatio','xMidYMid meet');
  svg.style.aspectRatio=width+'/'+height;
  const prefix=withRoutes?'print-routes-':'print-plan-';
  for(const node of svg.querySelectorAll('[id]')){const id=node.id;node.id=prefix+id;for(const ref of svg.querySelectorAll('*'))for(const attr of [...ref.attributes])if(attr.value.includes('url(#'+id+')'))ref.setAttribute(attr.name,attr.value.replaceAll('url(#'+id+')','url(#'+prefix+id+')'));}
  svg.setAttribute('aria-label',withRoutes?'Kabelové trasy projektu':'Půdorys projektu');
  parent.append(svg);
  const unplaced=items.filter(a=>TopologyEngine.logical(a)&&!a.p).length;
  if(unplaced)el('p',parent,'printWarning',unplaced+' prvků zatím není umístěno. Jsou uvedeny ve výkazu; jejich fyzické délky nelze ověřit.');
  if(meters==null)el('p',parent,'printWarning','Měřítko nebylo zadáno. Rozměry a délky nelze ověřit.');
 }
 function schematic(parent,model){
  const s=model.balance.settings;
  const voltage=s.phaseCount===3?'3 × '+s.ln+'/'+s.ll+' V':'1 × '+s.ln+' V';
  const supply=el('div',parent,'printSupply');
  el('strong',supply,'','Přívod '+voltage);
  el('span',supply,'','Hlavní jistič: '+(s.mainA==null?'Nezadáno':s.mainA+' A')+(s.confirmed?' · zadáno uživatelem':' · nepotvrzeno'));
  const supplyCheck=LoadEngine.assessSupply(model.balance);
  if(supplyCheck.status==='overload')el('p',supply,'printWarning',supplyCheck.scenarioOverload?'Zvolený scénář s rezervou překračuje limit přívodu.':'Plný současný provoz s rezervou překračuje limit; známá část zvoleného scénáře je pod limitem. Dostatečnost není potvrzena.');
  renderLoadAudit(parent,model.balance);
  el('p',parent,'','Známý instalovaný příkon: '+fmt(model.balance.installedW/1000)+' kW'+(model.balance.incomplete?' + neznámé části':''));
  const currents=el('table',parent,'printTable'),heads=el('tr',el('thead',currents));
  for(const head of ['Fáze','Scénář (A)','Plný provoz s nastavenou rezervou (A)'])el('th',heads,'',head);
  const body=el('tbody',currents);
  for(let i=0;i<s.phaseCount;i++){
   const row=el('tr',body);el('td',row,'','L'+(i+1));
   for(const amps of [supplyCheck.scenarioA[i],supplyCheck.nominalA[i]])el('td',row,'',fmt(amps)+(supplyCheck.incomplete?' + ?':''));
  }
  el('p',parent,'printWarning',model.balance.method+' Rezerva zásuvek: '+(s.socketReserveMode==='known'?'pouze zadané spotřebiče; volné zásuvky zůstávají neznámou zátěží':'uživatelský odhad')+'.');
  const diagnostics=new Map();
  for(const diagnostic of model.balance.diagnostics)diagnostics.set(diagnostic.msg,(diagnostics.get(diagnostic.msg)||0)+1);
  for(const [msg,count] of diagnostics)el('p',parent,'printWarning',msg+(count>1?' ('+count+'×)':''));
  const panels=items.filter(a=>a.type==='panel');
  const sections=panels.map(p=>({p,cs:circuits.filter(c=>c.panelId===p.id)}));
  const unknown=circuits.filter(c=>!panels.some(p=>p.id===c.panelId));
  if(unknown.length||!panels.length)sections.push({p:null,cs:unknown});
  for(const section of sections){
   const container=el('div',parent,'printPanel');
   const title=section.p?'Rozvaděč '+elementMark(section.p):'Rozvaděč neurčen';
   el('h3',container,'',title);
   const panelModel=model.panels.find(p=>p.id===section.p?.id);
   const selected=panelModel?.devices||[];
   const supply=panelModel?.design.supply;
   if(supply)el('p',container,'printPanelMeta','Samostatný přívod: '+supply.phases.map(p=>'L'+(p+1)).join(' + ')+' · '+(supply.mainA??'?')+' A/fázi · '+supply.earthing+' · '+(supply.confirmed?'zadáno uživatelem':'nepotvrzeno'));
   if(panelModel?.results.some(r=>r.status==='fail'))el('p',container,'printWarning','Návrh rozvaděče obsahuje závady. Vybrané přístroje nejsou potvrzené pro montáž.');
   for(const result of panelModel?.results.filter(r=>r.status==='fail')||[])el('p',container,'printWarning',result.msg);
   if(panelModel?.saved){
    const packing=panelModel.packing;
    el('h4',container,'','Uspořádání DIN · '+packing.modules+' / '+packing.capacity+' modulů');
    for(let i=0;i<packing.rows;i++){
     const positions=packing.placements.filter(p=>p.row===i).sort((a,b)=>a.col-b.col);
     el('p',container,'printPanelMeta','Řada '+(i+1)+' · '+(positions.map(p=>PanelEngine.mark(selected.find(d=>d.id===p.id))+' ['+fmt(p.col)+'–'+fmt(p.col+p.din)+' DIN]').join(' · ')||'volná'));
    }
    if(packing.unknown||packing.conflicts.length)el('p',container,'printWarning','Neznámé šířky: '+packing.unknown+' · kolize: '+packing.conflicts.length);
    const rows=PanelEngine.engineeringRows([panelModel]);
    const missing=new Set();
    for(const [i,[,c,d,status,message,source]] of rows.entries()){
     const inputs=panelModel.records[i].inputs;
     const hasQuantity=[inputs.actual,inputs.limit,inputs.ib,inputs.iz,inputs.ikKA,inputs.breakingKA].some(Number.isFinite);
     if(status===NormRegistry.labels.unknown&&source==='Podklad nedoložen'&&!hasQuantity){missing.add(message.split(' · ')[0]);continue;}
     el('p',container,'printPanelMeta',[c,d,status,message,source].filter(Boolean).join(' · '));
    }
    if(missing.size)el('p',container,'printWarning','Nelze ověřit bez dalších podkladů: '+[...missing].join(', ')+'. Úplný rozpis podle okruhů je v CSV.');
   }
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
    if(group){
     const loads=group.loads.filter(l=>!l.reserve),modes=[...new Set(loads.map(l=>l.mode))].join(', ');
     const known=group.phases.map((phase,index)=>'L'+(phase+1)+': '+fmt(loads.reduce((sum,l)=>sum+(l.fullCurrents?.[index]??0),0))+' A'+(group.unknown||group.free||group.unplannedFree?' + ?':''));
     el('div',row,'printCircuitMeta',modes+' · známé proudy při plném provozu: '+(known.join(' · ')||'Nelze ověřit'));
    }
    const devices=selected.filter(d=>d.circuitIds?.includes(c.id)&&['MCB','RCBO'].includes(d.type));
    const protection=devices.length?devices.map(d=>{
     const device=(d.type==='RCBO'?'Jističochránič':'Jistič')+' '+(d.rating==null?'(proud neurčen)':d.rating+' A');
     const rcd=d.type==='MCB'?selected.find(x=>x.type==='RCD'&&x.id===d.rcdId):null;
     const differential=d.type==='RCBO'?d:rcd;
     return device+' · '+(d.poles==='unknown'?'póly neurčeny':d.poles)+(differential?' · '+(d.type==='RCBO'?'vlastní proudový chránič':'proudový chránič '+differential.id)+' '+(differential.deltaMA==null?'(IΔn neurčeno)':differential.deltaMA+' mA')+' · typ '+(differential.rcdType==='unknown'?'neurčen':differential.rcdType):'');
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
   el('td',line,'',label(row.name)+' · '+label(row.cable));
   el('td',line,'',row.total==null?'Neznámá':fmt(row.total)+' m'+(row.complete?'':' + ?'));
   el('td',line,'',row.complete?'Podle modelu':'Neúplné');
   el('td',line,'',label(row.source));
  }
  el('p',parent,'printWarning','Údaje mohou zahrnovat odhady. Neznámé svislé a společné úseky nejsou ověřené délky.');
 }
 function readableClone(source){
  const copy=source.cloneNode(true);
  copy.removeAttribute('id');
  for(const node of copy.querySelectorAll('[id]'))node.removeAttribute('id');
  for(const node of copy.querySelectorAll('.priceSourceEditor'))node.remove();
  // Přiřazovací editory nemají v papírovém soupisu žádnou funkci.
  for(const details of copy.querySelectorAll('.inventoryTable details'))details.remove();
  for(const details of [...copy.querySelectorAll('details')].reverse()){
   const summary=details.querySelector(':scope > summary');
   if(summary){const heading=document.createElement('h3');heading.textContent=summary.textContent;summary.replaceWith(heading);}
   const container=document.createElement('div');container.className=details.className;container.append(...details.childNodes);details.replaceWith(container);
  }
  for(const l of copy.querySelectorAll('.inventoryControls label'))l.remove();
  for(const select of copy.querySelectorAll('select'))select.remove();
  for(const input of copy.querySelectorAll('input,textarea')){
   const span=document.createElement('span');
   span.className='printInput';
   span.textContent=label(input.value,'—');
   input.replaceWith(span);
  }
  for(const button of copy.querySelectorAll('button')){
   if(!button.closest('.inventoryTable')){button.remove();continue;}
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
  root.dataset.printIdentity='Projekt: '+(roomState.rooms.filter(r=>r.active).map(r=>r.name||'Místnost '+r.id).join(', ')||'Nezadáno')+' · '+new Date().toLocaleString('cs-CZ');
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
  if(bill){const full=document.createElement('div');eText(full,'p','Oceněná část (celý projekt): '+fmt(model.bill.priced)+' Kč');eText(full,'p','Mezisoučet; '+model.bill.missingPrices+' pozic bez ceny · '+model.bill.unknownQty+' pozic s neznámým množstvím.');renderBillRows(full,model,model.bill.rows,false);renderApparatusSummary(full,model.bill,false);estimateAssumptions(full,false);estimate.append(readableClone(full));}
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
