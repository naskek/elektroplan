
'use strict';const $=id=>document.getElementById(id),svg=$('plan'),ns='http://www.w3.org/2000/svg';let dimensionOffsets=Object.create(null),hiddenDimensions=new Set(),selectedDimension=null,dimensionDrag=null,dimensionViews=[],componentDrag=null,switchPlan=null,applianceDraft=null;let selectedId=null,selectedSide=null,chooserTool=null;let manual=false,hoverPoint=null,dragOrigin=null,skipClick=false,doorSide=1;let workflowStep='plan';let viewport={x:0,y:0,z:1},panDrag=null,spacePan=false,focusedCircuitId=null;let w=1000,h=700,tool='scale',meters=null,calibration=null,pending=[],items=[],img=null,source=null,angle=0,seq=0;const labels={panel:'Rozvaděč',appliance:'Spotřebič',outlet:'Kabelový vývod',socket:'Zásuvka 230 V',socket2:'Dvojzásuvka',socket3:'3× zásuvka',socket400:'Zásuvka 400 V',data1:'Datová zásuvka RJ45',data2:'Datová zásuvka 2× RJ45',tv:'TV zásuvka',junction:'Rozvodná krabice',light:'Svítidlo',switch1:'Spínač 1',switch5:'Spínač 5',switch6:'Přepínač 6',switch7:'Přepínač 7',switch66:'Přepínač střídavý dvojitý 6+6',route:'Kabelová trasa',wall:'Stěna',room:'Obdélník stěn',name:'Název místnosti',door:'Dveře',window:'Okno',dimension:'Kóta',select:'Výběr a úpravy',erase:'Guma',guide:'Vodítko',dimMove:'Přesun kót'};function el(tag,attrs,parent){let x=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);parent.append(x);return x}const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);const fmt=x=>x.toLocaleString('cs-CZ',{maximumFractionDigits:2});function number(id){const n=Number($(id).value);return Number.isFinite(n)?Math.max(0,id==='reserve'?Math.min(100,n):n):0}function message(s){$('status').textContent=s;if($('lightingDialog').open)$('lightingStatus').textContent=s;if($('circuitDialog').open)$('circuitStatus').textContent=s}const architectural=a=>['wall','room','name','door','window','dimension','guide'].includes(a.type);
const defaultLighting=()=>({height:2.7,eff:100,uf:.7,mf:.8});
let roomState=RoomEngine.empty(),roomCache=null,topologyState=TopologyEngine.empty(),unplacedId=null;
function topologyInput(){return TopologyEngine.inputs(items,circuits,loadSettings,lightingSettings.eff)}
function reviewTopology(){topologyState.reviewed=topologyInput()}
function routeIssues(r){return TopologyEngine.routeIssues(r,items,circuits,loadSettings,lightingSettings.eff)}
function initRouteReviews(){TopologyEngine.initRoutes(items,circuits,loadSettings,lightingSettings.eff)}
let lightingSettings=defaultLighting(),loadSettings={...LoadEngine.defaults(),mainA:null,socketReserveMode:'known'},circuits=[],estimateSettings=EstimateEngine.defaults();
function lightValues(a,eff){const lm=Number.isFinite(a.lumens)&&a.lumens>0?a.lumens:null,w=Number.isFinite(a.watts)&&a.watts>0?a.watts:null;return {lm:lm??(w===null?null:w*eff),w:w??(lm===null?null:lm/eff),lmEstimated:lm===null&&w!==null,wEstimated:w===null&&lm!==null}}
function lightSummary(area,lux,lights,settings){const values=lights.map(a=>lightValues(a,settings.eff)),sum=values.reduce((n,a)=>n+(a.lm??0),0),watts=values.reduce((n,a)=>n+(a.w??0),0),unknown=values.filter(a=>a.lm===null).length,required=area*lux/(settings.uf*settings.mf),deficit=Math.max(0,required-sum);return {sum,watts,unknown,required,deficit,actual:sum*settings.uf*settings.mf/area,perUnknown:unknown?deficit/unknown:null,estimated:values.filter(a=>a.lmEstimated||a.wEstimated).length}}
const positiveIn=(v,max)=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=max;
function optionalNumber(input,max){if(input.value.trim()==='')return null;const n=Number(input.value);if(!positiveIn(n,max))throw Error('Neplatná hodnota: '+input.parentNode.textContent);return n}
function defaultLux(name=''){const n=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();if(/kuch|detsk|wc|toalet/.test(n))return 200;if(/koupel/.test(n))return 250;if(/lozn|chod|predsin|komor/.test(n))return 100;if(/pracovn/.test(n))return 300;return 150}
function syncLightingSettings(){for(const [id,key] of [['ceilingDefault','height'],['lightingEff','eff'],['lightingUF','uf'],['lightingMF','mf']])$(id).value=lightingSettings[key]}
function validLightingSettings(v){return v&&positiveIn(v.height,20)&&v.height>=1&&positiveIn(v.eff,300)&&positiveIn(v.uf,1)&&positiveIn(v.mf,1)}
$('saveLightingSettings').onclick=()=>{const v={height:Number($('ceilingDefault').value),eff:Number($('lightingEff').value),uf:Number($('lightingUF').value),mf:Number($('lightingMF').value)};if(!validLightingSettings(v)){message('Neplatné nastavení osvětlení.');return}recordChange();lightingSettings=v;render();message('Nastavení osvětlení uloženo.')};
function lightingField(host,caption,value,max){const l=document.createElement('label');l.textContent=caption;const n=document.createElement('input');n.type='number';n.min='0.01';n.max=String(max);n.step='any';n.value=value??'';l.append(n);host.append(l);return n}
function updateLightingReport(result){
 if(!$('lightingDialog').open)return;
 const host=$('lightingReport');host.replaceChildren();
 const add=(parent,t,cls)=>{const d=document.createElement('div');d.className=cls||'item';d.textContent=t;parent.append(d);return d};
 if(!manual||!result?.rooms?.length){add(host,'Pro výpočet je nutná uzavřená kreslená místnost.');return}
 const names=items.filter(a=>a.type==='name'),lights=items.filter(a=>a.type==='light');
 for(const [i,room] of result.rooms.entries()){
  const ns=names.filter(a=>a.roomId===room.id&&!a.roomConflict),name=ns[0],title=roomTitle(room.id);
  const d=document.createElement('details');d.open=true;host.append(d);const h=document.createElement('summary');h.textContent=title+' · '+fmt(room.area)+' m²';d.append(h);
  if(ns.length>1){add(d,'Více názvů v jednom prostoru – nejprve opravte hranice.','warn');continue}
  const height=roomHeight(room),lux=room.record.targetLux??defaultLux(roomTitle(room.id));
  const ls=lights.filter(a=>a.roomId===room.id&&!a.roomConflict),q=lightSummary(room.area,lux,ls,lightingSettings);
  add(d,'Výška '+fmt(height)+' m · cíl '+fmt(lux)+' lx');
  add(d,'Potřeba '+fmt(Math.ceil(q.required))+' lm · odhad '+fmt(q.required/lightingSettings.eff)+' W');
  add(d,'Zadaný / odhadnutý tok '+fmt(q.sum)+' lm · '+fmt(q.watts)+' W'+(q.estimated?' (část odhad)':''));
  add(d,'Průměrná osvětlenost ≈ '+fmt(q.actual)+' lx');
  add(d,q.deficit>0?'Chybí '+fmt(Math.ceil(q.deficit))+' lm':'Cíl dosažen (odhad) · rezerva '+fmt(q.sum-q.required)+' lm',q.deficit>0?'warn':'item');
  if(q.unknown)add(d,q.unknown+' bodů bez údajů · doporučeno '+fmt(Math.ceil(q.perUnknown))+' lm / '+fmt(q.perUnknown/lightingSettings.eff)+' W na bod (nezapočteno)');
  {const ht=lightingField(d,'Výška stropu (m, prázdné = výchozí)',room.record.ceilingHeight,20),lx=lightingField(d,'Cílová osvětlenost (lx, prázdné = doporučení)',room.record.targetLux,10000);
   editorButton(d,'Uložit parametry',()=>{try{const hv=optionalNumber(ht,20),lv=optionalNumber(lx,10000);if(hv!==null&&hv<1)throw Error('Výška musí být nejméně 1 m.');recordChange();room.record.ceilingHeight=hv;room.record.targetLux=lv;if(name){name.ceilingHeight=hv;name.targetLux=lv;}render()}catch(e){message(e.message)}});
  }
  if(ls.length){
   const detail=document.createElement('details'),head=document.createElement('summary');head.textContent='Svítidla ('+ls.length+')';detail.append(head);d.append(detail);
   for(const a of ls){const row=document.createElement('div');row.className='connectionRoom';detail.append(row);add(row,elementMark(a),'item');
    const lm=lightingField(row,'Světelný tok (lm)',a.lumens,10000000),power=lightingField(row,'Příkon (W)',a.watts,100000);
    editorButton(row,'Uložit svítidlo',()=>{try{const flux=optionalNumber(lm,10000000),watts=optionalNumber(power,100000);recordChange();a.lumens=flux;a.watts=watts;render();message(elementMark(a)+' – údaje uloženy.')}catch(e){message(e.message)}});
    editorButton(row,'Přejít na svítidlo',()=>{$('lightingDialog').close();$('showElements').checked=true;selectObject(a.id)});
   }
  }
  const unit=lightingField(d,'Tok zvoleného svítidla (lm)',null,10000000);
  const qty=lightingField(d,'Počet nových světelných bodů',null,100);qty.step='1';
  editorButton(d,'Spočítat počet',()=>{try{const v=optionalNumber(unit,10000000);if(v===null)throw Error('Zadejte světelný tok.');const count=Math.ceil(q.deficit/v);qty.value=count||'';message(title+': '+Math.ceil(q.required/v)+' ks celkem; '+count+' ks pro doplnění.')}catch(e){message(e.message)}});
  editorButton(d,'Rozmístit nové body',()=>{try{const count=optionalNumber(qty,100),flux=optionalNumber(unit,10000000);if(!Number.isInteger(count))throw Error('Zadejte počet 1–100.');const pts=proposeLightPoints(room,result,count,ls.filter(a=>a.p).map(a=>a.p));if(pts.length!==count)throw Error('Nelze navrhnout rozmístění. Umístěte body ručně.');recordChange();for(const p of pts)items.push({id:++seq,type:'light',p,lumens:flux,watts:null});render();message('Přidáno '+count+' svítidel; stávající body se nezměnily.')}catch(e){message(e.message)}});
 }
 for(const n of names.filter(a=>!result.at?.(a.p)))add(host,n.name+': chybí uzavřená plocha.','warn');
 const unassigned=lights.filter(a=>a.roomId==null||a.roomConflict).length;if(unassigned)add(host,unassigned+' svítidel mimo uzavřené místnosti.');
 add(host,'Orientační průměr a geometrické rozmístění; bez ověření rovnoměrnosti, úhlu vyzařování a normových hodnot.','muted');
}
$('openLighting').onclick=()=>{syncLightingSettings();$('lightingStatus').textContent='';$('lightingDialog').showModal();updateLightingReport(manual?projectRooms():null)};
$('closeLighting').onclick=()=>$('lightingDialog').close();
function syncMode(){
  $('manualTools').hidden=!manual;$('areaReport').hidden=!manual;$('imageTools').hidden=manual||!img;
  $('rotate').disabled=manual;
  $('known').disabled=manual;
  document.querySelector('[data-tool="scale"]').disabled=manual;
}
function drawBackground(){
  if(typeof resetSchemaSelection==='function')resetSchemaSelection();
  viewport={x:0,y:0,z:1};focusedCircuitId=null;applyViewport(false);
  $('bg').replaceChildren();$('planDefs').replaceChildren();
  if(manual){
    const defs=$('planDefs');
    const minor=el('pattern',{id:'minorGrid',width:10,height:10,patternUnits:'userSpaceOnUse'},defs);
    el('path',{d:'M10 0 H0 V10',fill:'none',stroke:'#e2e8f0','stroke-width':.45},minor);
    const major=el('pattern',{id:'majorGrid',width:100,height:100,patternUnits:'userSpaceOnUse'},defs);
    el('rect',{width:100,height:100,fill:'url(#minorGrid)'},major);
    el('path',{d:'M100 0 H0 V100',fill:'none',stroke:'#94a3b8','stroke-width':.85},major);
    el('rect',{width:w,height:h,fill:'url(#majorGrid)'},$('bg'));
  }else if(img)el('image',{href:img,width:w,height:h},$('bg'));
  syncMode();
}
function blankSize(value){const n=Number(value);return Number.isInteger(n)&&n>=1000&&n<=100000?n/10:null}
$('newPlan').onclick=()=>{
  const a=blankSize($('blankWidth').value),b=blankSize($('blankHeight').value);
  if(a===null||b===null){message('Zadejte rozměry pracovní plochy od 1000 do 100000 mm.');return}
  if((img||items.length||pending.length)&&!confirm('Vytvořit nový půdorys? Neuložené změny budou ztraceny.'))return;
  clearSelection();estimateSettings=EstimateEngine.defaults();loadSettings={...LoadEngine.defaults(),mainA:null,socketReserveMode:'known'};syncLoadSettings();lightingSettings=defaultLighting();syncLightingSettings();manual=true;w=a;h=b;img=null;source=null;angle=0;meters=.01;calibration=null;items=[];topologyState=TopologyEngine.empty();unplacedId=null;roomState=RoomEngine.empty();roomCache=null;circuits=[];seq=0;pending=[];dimensionOffsets=Object.create(null);hiddenDimensions=new Set();$('allDimensions').checked=false;$('showGaps').checked=false;resetHistory();drawBackground();setTool('room');
};
$('newDefault').onclick=()=>$('newPlan').click();
$('upload').onclick=()=>$('file').click();
function snapped(p){const step=number('snap');if(!manual||!step)return p;return {x:Math.min(w,Math.max(0,Math.round(p.x/step)*step)),y:Math.min(h,Math.max(0,Math.round(p.y/step)*step))}}
function wallEnd(a,b,ortho,len){
  let dx=b.x-a.x,dy=b.y-a.y;if(ortho){if(Math.abs(dx)>=Math.abs(dy))dy=0;else dx=0}
  const d=Math.hypot(dx,dy);if(!d)return null;
  if(len>0){dx=dx/d*len;dy=dy/d*len}
  return {x:a.x+dx,y:a.y+dy};
}
function segments(list){
  const out=[];
  for(const a of list){
    if(a.type==='wall')out.push({id:a.id,side:0,a:a.points[0],b:a.points[1],th:a.thickness/10});
    if(a.type==='room'){
      const [p,q]=a.points,x=Math.min(p.x,q.x),y=Math.min(p.y,q.y),X=Math.max(p.x,q.x),Y=Math.max(p.y,q.y);
      const corners=[{x,y},{x:X,y},{x:X,y:Y},{x,y:Y}];
      for(let i=0;i<4;i++)out.push({id:a.id,side:i,a:corners[i],b:corners[(i+1)%4],th:a.thickness/10});
    }
  }return out;
}
function nearestSegment(p,segs){
  let best=null;
  for(const seg of segs){
    const len=dist(seg.a,seg.b);if(!len)continue;
    const ux=(seg.b.x-seg.a.x)/len,uy=(seg.b.y-seg.a.y)/len;
    const pos=(p.x-seg.a.x)*ux+(p.y-seg.a.y)*uy;
    if(pos<0||pos>len)continue;
    const d=Math.hypot(p.x-seg.a.x-pos*ux,p.y-seg.a.y-pos*uy);
    if(!best||d<best.d)best={seg,pos,len,d};
  }return best;
}
function openingFits(a,seg,list){
  if(!seg||!Number.isFinite(a.pos)||!Number.isFinite(a.width)||a.width<10||a.width>1000)return false;
  const len=dist(seg.a,seg.b),lo=a.pos-a.width/2,hi=a.pos+a.width/2;
  if(lo<-1e-7||hi>len+1e-7)return false;
  for(const b of list)if(b.id!==a.id&&(b.type==='door'||b.type==='window')&&b.wall===a.wall&&b.side===a.side&&Math.abs(b.pos-a.pos)<(b.width+a.width)/2)return false;
  return true;
}
function mergeRoomEdges(edges){
  const groups=new Map();
  for(const e of edges){const key=[e.axis,e.fixed,e.inward].join('|');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e)}
  const out=[];
  for(const group of groups.values()){
    group.sort((a,b)=>a.lo-b.lo);
    let current=null;
    for(const e of group){
      if(current&&e.lo<=current.hi+1e-7)current.hi=Math.max(current.hi,e.hi);
      else{current={...e};out.push(current)}
    }
  }return out;
}
function clearRoomDimensions(room){
  const edges=room.edges||[];
  const h=edges.filter(e=>e.axis==='h'),v=edges.filter(e=>e.axis==='v');
  const rectangular=edges.length===4&&h.length===2&&v.length===2&&Math.abs(h[0].lo-h[1].lo)<1e-7&&Math.abs(h[0].hi-h[1].hi)<1e-7&&Math.abs(v[0].lo-v[1].lo)<1e-7&&Math.abs(v[0].hi-v[1].hi)<1e-7;
  return rectangular?[h.find(e=>e.inward===1),v.find(e=>e.inward===1)].filter(Boolean):edges;
}
function faceEdgePoints(e){
  return e.axis==='h'?[{x:e.lo,y:e.fixed},{x:e.hi,y:e.fixed}]:[{x:e.fixed,y:e.lo},{x:e.fixed,y:e.hi}];
}
function findWallGaps(segs,maxGap=10){
  const out=[];
  for(const s of segs){
    for(const end of [0,1]){
      const p=end?s.b:s.a,q=end?s.a:s.b;
      if(segs.some(t=>t!==s&&distanceToSegment(p,t.a,t.b)<1e-6))continue;
      const len=dist(q,p);if(!len)continue;
      const ux=(p.x-q.x)/len,uy=(p.y-q.y)/len;
      let best=null;
      for(const t of segs){
        if(t===s)continue;
        const dx=t.b.x-t.a.x,dy=t.b.y-t.a.y,cross=ux*dy-uy*dx;
        if(Math.abs(cross)<1e-9)continue;
        const rx=t.a.x-p.x,ry=t.a.y-p.y,d=(rx*dy-ry*dx)/cross,k=(rx*uy-ry*ux)/cross;
        if(d>1e-6&&d<=maxGap+1e-7&&k>=-1e-8&&k<=1+1e-8&&(!best||d<best.distance)){
          best={id:s.id,side:s.side,end,p:{...p},target:{x:p.x+ux*d,y:p.y+uy*d},distance:d};
        }
      }
      if(best)out.push(best);
    }
  }return out;
}
function repairGapData(list,g){
  const a=list.find(x=>x.id===g.id);
  if(!a||a.type!=='wall')return null;
  const old=a.points[g.end];if(dist(old,g.p)>1e-6)return null;
  const points=a.points.map((p,i)=>i===g.end?{...g.target}:{...p});
  // Při prodloužení začátku zachovat světové souřadnice otvorů.
  return list.map(x=>x.id===a.id?{...a,points}:x.wall===a.id&&g.end===0?{...x,pos:x.pos+g.distance}:x);
}
function repairGap(g){
  const updated=repairGapData(items,g);if(!updated){message('Tento spoj nelze automaticky prodloužit.');return}
  if(!confirm('Prodloužit stěnu o '+fmt(Math.round(g.distance*10))+' mm a uzavřít mezeru?'))return;
  recordChange();items=updated;render();drawPreview();message('Mezera byla uzavřena.');
}
function dimensionKey(kind,a,b,extra=''){
  const p=q=>Math.round(q.x*1e6)/1e6+','+Math.round(q.y*1e6)/1e6;
  return kind+':'+p(a)+':'+p(b)+':'+extra;
}
function dimensionOffset(key,fallback,offsets=dimensionOffsets){return Number.isFinite(offsets[key])?offsets[key]:fallback}
function dimensionDragOffset(a,b,p,initial,start){
  const d=dist(a,b);if(!d)return initial;
  return initial+((p.x-start.x)*(-(b.y-a.y)/d)+(p.y-start.y)*(b.x-a.x)/d);
}
function closeVisualWallGaps(segs){
 const horizontal=t=>Math.abs(t.a.y-t.b.y)<1e-7,vertical=t=>Math.abs(t.a.x-t.b.x)<1e-7;
 if(segs.some(t=>!horizontal(t)&&!vertical(t)))return segs;
 const bridges=[];
 for(const g of findWallGaps(segs,10)){
  const source=segs.find(t=>t.id===g.id&&t.side===g.side);
  if(!source)continue;
  const target=segs.find(t=>t!==source&&horizontal(source)!==horizontal(t)&&distanceToSegment(g.target,t.a,t.b)<1e-6&&g.distance<=t.th/2+1e-7);
  if(target)bridges.push({id:source.id,side:source.side,a:g.p,b:g.target,th:source.th});
 }
 return bridges.length?[...segs,...bridges]:segs;
}
function proposeLightPoints(room,result,n,existing=[]){
 if(!Number.isInteger(n)||n<1||n>100)return [];
 const xx=room.edges.filter(e=>e.axis==='v').map(e=>e.fixed),yy=room.edges.filter(e=>e.axis==='h').map(e=>e.fixed);
 if(!xx.length||!yy.length)return [];
 const x=Math.min(...xx),X=Math.max(...xx),y=Math.min(...yy),Y=Math.max(...yy),dx=X-x,dy=Y-y;if(!(dx>0&&dy>0))return [];
 const candidates=[],center={x:(x+X)/2,y:(y+Y)/2},inRoom=p=>result.at(p)===room;
 if(!existing.length&&room.edges.length===4){
   let rows=1,best=Infinity;
   for(let j=1;j<=n;j++){const cols=n/j,score=Math.abs(Math.log((dx/cols)/(dy/j)))+.35*(Math.ceil(cols)*j-n);if(score<best){best=score;rows=j}}
   const points=[];for(let j=0;j<rows;j++){const count=Math.floor(n/rows)+(j<n%rows?1:0);for(let i=0;i<count;i++)points.push({x:x+dx*(i+.5)/count,y:y+dy*(j+.5)/rows})}
   if(points.length===n&&points.every(inRoom))return points;
 }
 const count=Math.min(65,Math.max(18,Math.ceil(Math.sqrt(n)*5)));
 for(let j=0;j<count;j++)for(let i=0;i<count;i++){const p={x:x+dx*(i+.5)/count,y:y+dy*(j+.5)/count};if(inRoom(p))candidates.push(p)}
 const boundaryDistance=p=>Math.min(...room.edges.map(e=>e.axis==='h'?distanceToSegment(p,{x:e.lo,y:e.fixed},{x:e.hi,y:e.fixed}):distanceToSegment(p,{x:e.fixed,y:e.lo},{x:e.fixed,y:e.hi})));
 const available=candidates.map(p=>({p,clearance:boundaryDistance(p)})),selected=[],occupied=existing.map(p=>({...p}));
 while(selected.length<n&&available.length){let best=-1,score=-Infinity;
   for(let i=0;i<available.length;i++){const {p,clearance}=available[i],d=occupied.length?Math.min(...occupied.map(q=>dist(p,q))):Infinity;const v=Math.min(clearance*1.6,d)-dist(p,center)*.0001;if(v>score){score=v;best=i}}
   if(best<0||score<=0)break;
   const p=available.splice(best,1)[0].p;selected.push(p);occupied.push(p);
 }
 return selected.length===n?selected:[];
}
function roomAreas(segs){
  segs=closeVisualWallGaps(segs);
  if(!segs.length)return {rooms:[],reason:''};
  if(segs.some(s=>Math.abs(s.a.x-s.b.x)>1e-7&&Math.abs(s.a.y-s.b.y)>1e-7))return {rooms:[],reason:'Automatický výpočet zatím podporuje pouze pravoúhlé stěny.'};
  const round=v=>Math.round(v*1e6)/1e6;
  const lines=segs.map(s=>({x:round(Math.min(s.a.x,s.b.x)),X:round(Math.max(s.a.x,s.b.x)),y:round(Math.min(s.a.y,s.b.y)),Y:round(Math.max(s.a.y,s.b.y))}));
  let xs=[...new Set(lines.flatMap(r=>[r.x,r.X]))].sort((a,b)=>a-b),ys=[...new Set(lines.flatMap(r=>[r.y,r.Y]))].sort((a,b)=>a-b);
  xs=[xs[0]-1,...xs,xs.at(-1)+1];ys=[ys[0]-1,...ys,ys.at(-1)+1];
  const nx=xs.length-1,ny=ys.length-1;
  if(nx*ny>250000)return {rooms:[],reason:'Příliš složitý půdorys pro automatický výpočet ploch.'};
  // Stěny jsou bezrozměrné hranice mezi buňkami, nikoli obsazené plochy.
  const cells=new Uint8Array(nx*ny),ids=new Int32Array(nx*ny);
  const vertical=new Uint8Array((nx+1)*ny),horizontal=new Uint8Array(nx*(ny+1));
  for(const r of lines){
    if(r.x===r.X){const x=xs.indexOf(r.x);for(let y=ys.indexOf(r.y);y<ys.indexOf(r.Y);y++)vertical[y*(nx+1)+x]=1}
    else if(r.y===r.Y){const y=ys.indexOf(r.y);for(let x=xs.indexOf(r.x);x<xs.indexOf(r.X);x++)horizontal[y*nx+x]=1}
  }
  const rooms=[];let index=0;
  for(let start=0;start<cells.length;start++){
    if(cells[start])continue;
    const queue=[start];cells[start]=2;let area=0,perimeter=0,outer=false,largest=0,point=null;const edges=[],rects=[];index++;
    for(let k=0;k<queue.length;k++){
      const i=queue[k],x=i%nx,y=Math.floor(i/nx),dx=xs[x+1]-xs[x],dy=ys[y+1]-ys[y],a=dx*dy;
      rects.push([xs[x],ys[y],xs[x+1],ys[y+1]]);ids[i]=index;area+=a;if(a>largest){largest=a;point={x:(xs[x]+xs[x+1])/2,y:(ys[y]+ys[y+1])/2}}
      for(const [xx,yy,edge] of [[x-1,y,dy],[x+1,y,dy],[x,y-1,dx],[x,y+1,dx]]){
        if(xx<0||yy<0||xx>=nx||yy>=ny){outer=true;continue}
        const j=yy*nx+xx,blocked=xx<x?vertical[y*(nx+1)+x]:xx>x?vertical[y*(nx+1)+x+1]:yy<y?horizontal[y*nx+x]:horizontal[(y+1)*nx+x];if(blocked){perimeter+=edge;if(xx<x)edges.push({axis:'v',fixed:xs[x],lo:ys[y],hi:ys[y+1],inward:1});else if(xx>x)edges.push({axis:'v',fixed:xs[x+1],lo:ys[y],hi:ys[y+1],inward:-1});else if(yy<y)edges.push({axis:'h',fixed:ys[y],lo:xs[x],hi:xs[x+1],inward:1});else edges.push({axis:'h',fixed:ys[y+1],lo:xs[x],hi:xs[x+1],inward:-1});}else if(cells[j]===0){cells[j]=2;queue.push(j)}
      }
    }
    if(!outer){rects.sort((a,b)=>a[1]-b[1]||a[3]-b[3]||a[0]-b[0]);for(let j=rects.length-1;j>0;j--){const a=rects[j-1],b=rects[j];if(a[1]===b[1]&&a[3]===b[3]&&a[2]===b[0]){a[2]=b[2];rects.splice(j,1)}}rooms.push({id:index,rects,area:area/10000,perimeter:perimeter/100,point,edges:mergeRoomEdges(edges)});}
  }
  function at(p){const x=xs.findIndex((v,i)=>i<nx&&p.x>=v&&p.x<xs[i+1]),y=ys.findIndex((v,i)=>i<ny&&p.y>=v&&p.y<ys[i+1]);return x<0||y<0?null:rooms.find(r=>r.id===ids[y*nx+x])||null}
  return {rooms,at,reason:''};
}
function projectRooms(segs=segments(items)){
 const key=JSON.stringify(segs);
 if(!roomCache||roomCache.key!==key||roomCache.state!==roomState){
  const raw=manual?roomAreas(segs):{rooms:[],at:()=>null,reason:''};
  const result=RoomEngine.reconcile(raw,roomState,items,segs);roomCache={key,state:roomState,result};
 }
 // Membership must also update when a symbol is added or moved, without detecting geometry again.
 const raw=roomCache.result;
 RoomEngine.sync(raw,roomState,items,segs);
 return raw;
}
function roomTitle(id){const r=roomState.rooms.find(r=>r.id===id);return r?.name||'Místnost '+id}
function roomHeight(r){return r.record.ceilingHeight??lightingSettings.height}
function assignRoom(a,id){recordChange();a.roomId=id;a.roomMode='manual';delete a.roomConflict;if(id===null)a.roomConflict='outside';render();if(selectedId===a.id)selectObject(a.id);else if(a.type==='name')showRoomReport();message('Místnost byla přiřazena.');}
function roomAssignment(host,a,compact=false){
 const result=roomCache?.result||projectRooms();if(compact){const d=document.createElement('details'),sm=document.createElement('summary');sm.textContent=a.roomConflict?'Přiřadit místnost':'Místnost: '+roomTitle(a.roomId);d.append(sm);d.open=!!a.roomConflict;host.append(d);host=d;}
 const l=document.createElement('label');l.textContent='Místnost';const sel=document.createElement('select');sel.setAttribute('aria-label','Místnost '+(elementMark(a)||a.id));
 for(const [id,title] of [[null,'Nezařazeno'],...result.rooms.map(r=>[r.id,'M'+r.id+' · '+roomTitle(r.id)+' · '+fmt(r.area)+' m²'])]){const o=document.createElement('option');o.value=id??'';o.textContent=title;sel.append(o)}
 sel.value=a.roomConflict?'':a.roomId??'';l.append(sel);host.append(l);
 sel.onchange=()=>assignRoom(a,sel.value===''?null:Number(sel.value));
 if(a.roomConflict&&a.roomId!=null)editorButton(host,'Ponechat nezařazeno',()=>assignRoom(a,null));
 if(a.roomConflict){const p=document.createElement('small');p.className='warn';p.textContent=(a.roomId!=null?'Původně: '+roomTitle(a.roomId)+'. ':'')+({split:'Místnost byla rozdělena.',merge:'Místnosti byly sloučeny.',missing:'Místnost již není rozpoznána.',position:'Bod je mimo původní místnost.',boundary:'Bod leží na hranici místností.',outside:'Bez místnosti.'}[a.roomConflict])+' Zvolte místnost.';host.append(p)}
}
function planDraftReasons(){
 const result=projectRooms(),reasons=[];
 if(!meters)reasons.push('chybí měřítko');
 if(!result.rooms.length)reasons.push('chybí uzavřené místnosti');
 if(result.reason)reasons.push(result.reason);
 const edges=result.rooms.flatMap(r=>r.edges);
 const open=manual&&segments(items).some(s=>{const axis=s.a.y===s.b.y?'h':'v',fixed=axis==='h'?s.a.y:s.a.x,lo=Math.min(axis==='h'?s.a.x:s.a.y,axis==='h'?s.b.x:s.b.y),hi=Math.max(axis==='h'?s.a.x:s.a.y,axis==='h'?s.b.x:s.b.y);const spans=edges.filter(e=>e.axis===axis&&Math.abs(e.fixed-fixed)<1e-6).map(e=>[Math.max(lo,e.lo),Math.min(hi,e.hi)]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);let end=lo;for(const [a,b] of spans){if(a>end+1e-6)return true;end=Math.max(end,b);}return end<hi-1e-6;});
 if(open)reasons.push('některé stěny netvoří uzavřený obrys');
 if(items.some(a=>a.roomConflict&&(symbolTypes.includes(a.type)||a.type==='appliance'||a.type==='name')))reasons.push('ověřte přiřazení místností');
 return reasons;
}
function showRoomReport(){
 clearSelection();$('selectionPanel').hidden=false;const host=$('selectionEditor');host.replaceChildren();const result=projectRooms();
 const title=document.createElement('strong');title.textContent='Místnosti a kontrola půdorysu';host.append(title);
 const reasons=planDraftReasons(),note=document.createElement('p');note.className=reasons.length?'warn':'muted';note.textContent=reasons.length?'Koncept půdorysu: '+reasons.join('; ')+'.':'Rozpoznáno '+result.rooms.length+' uzavřených místností.';host.append(note);
 for(const r of result.rooms){const row=document.createElement('p');row.textContent=roomTitle(r.id)+' · '+fmt(r.area)+' m² · '+fmt(r.perimeter)+' m · výška '+fmt(roomHeight(r))+' m';host.append(row);editorButton(host,'Upravit '+roomTitle(r.id),()=>editRoom(r));}
 for(const a of items.filter(a=>a.type==='name'&&a.roomConflict)){const row=document.createElement('div');row.textContent='Název: '+a.name;host.append(row);roomAssignment(row,a);}
 const defaults=document.createElement('details'),sm=document.createElement('summary');sm.textContent='Výchozí výška stropu';defaults.append(sm);host.append(defaults);const height=lightingField(defaults,'Výchozí výška (m)',lightingSettings.height,20);editorButton(defaults,'Použít výchozí výšku',()=>{try{const v=optionalNumber(height,20);if(v===null||v<1)throw Error('Výška musí být 1 až 20 m.');recordChange();lightingSettings.height=v;syncLightingSettings();render();showRoomReport();}catch(e){message(e.message)}});
 const count=items.filter(a=>a.roomConflict&&(symbolTypes.includes(a.type)||a.type==='appliance')).length;
 if(count)editorButton(host,'Přiřadit '+count+' prvků v Zakázka',()=>{navigateWorkflow('report');render()});
}
function editRoom(r){
 clearSelection();$('selectionPanel').hidden=false;const host=$('selectionEditor');host.replaceChildren();
 const title=document.createElement('strong');title.textContent=roomTitle(r.id)+' · '+fmt(r.area)+' m² · '+fmt(r.perimeter)+' m';host.append(title);
 const l=document.createElement('label');l.textContent='Název místnosti';const n=document.createElement('input');n.value=roomTitle(r.id);n.maxLength=80;n.setAttribute('aria-label','Název místnosti');l.append(n);host.append(l);
 const ht=lightingField(host,'Výška stropu (m, prázdné = výchozí)',r.record.ceilingHeight,20);
 editorButton(host,'Přehled místností',showRoomReport);
 editorButton(host,'Uložit místnost',()=>{try{const hv=optionalNumber(ht,20);if(!n.value.trim()||hv!==null&&hv<1)throw Error('Zkontrolujte název a výšku místnosti.');recordChange();r.record.name=n.value.trim();r.record.ceilingHeight=hv;const names=items.filter(a=>a.type==='name'&&a.roomId===r.id&&!a.roomConflict);if(names.length){for(const a of names){a.name=n.value.trim();a.ceilingHeight=hv;}}else items.push({id:++seq,type:'name',name:n.value.trim(),ceilingHeight:hv,p:{...r.point},roomId:r.id,roomMode:'manual'});render();editRoom(projectRooms().rooms.find(x=>x.id===r.id));}catch(e){message(e.message)}});
}

// Historie dokončených úprav; rozpracované body mají vlastní krok zpět.
const historyLimit=100,undoStack=[],redoStack=[];let draftRedo=[];
function snapshot(){initRouteReviews();return JSON.parse(JSON.stringify({items,roomState,topologyState,seq,meters,calibration,dimensionOffsets,hiddenDimensions:[...hiddenDimensions],lightingSettings,loadSettings,circuits,estimateSettings,reserve:number('reserve')}))}
function pushBounded(stack,state){stack.push(state);if(stack.length>historyLimit)stack.shift()}
function recordChange(){pushBounded(undoStack,snapshot());redoStack.length=0;draftRedo=[]}
function resetHistory(){switchPlan=null;undoStack.length=0;redoStack.length=0;draftRedo=[];dimensionDrag=null;cancelComponentDrag()}
function historyButtons(){$('undo').disabled=!pending.length&&!undoStack.length;$('redo').disabled=!draftRedo.length&&!redoStack.length}
function restoreSnapshot(state){
  if(state.reserve!==undefined)$('reserve').value=state.reserve;estimateSettings=state.estimateSettings||EstimateEngine.defaults();loadSettings=state.loadSettings||{...LoadEngine.defaults(),mainA:null};syncLoadSettings();lightingSettings=state.lightingSettings||defaultLighting();syncLightingSettings();const nextRoomId=roomState.nextId;roomState=state.roomState||RoomEngine.empty();roomState.nextId=Math.max(roomState.nextId,nextRoomId);roomCache=null;topologyState=state.topologyState||TopologyEngine.empty();items=state.items;circuits=state.circuits||CircuitEngine.migrate(items);seq=Math.max(seq,state.seq);meters=state.meters;calibration=state.calibration;dimensionOffsets=Object.assign(Object.create(null),state.dimensionOffsets||{});hiddenDimensions=new Set(state.hiddenDimensions||[]);
  pending=[];draftRedo=[];switchPlan=null;hoverPoint=null;dragOrigin=null;clearSelection();
  if(calibration)$('known').value=calibration.mm;
  render();drawPreview();
}
function undoAction(){
  if(componentDrag){cancelComponentDrag();render();return}
  if(pending.length){draftRedo.push(pending.pop());render();drawPreview();message('Rozpracovaný bod byl odebrán.');return}
  if(!undoStack.length)return;
  pushBounded(redoStack,snapshot());restoreSnapshot(undoStack.pop());message('Poslední změna byla vrácena.');
}
function redoAction(){
  if(componentDrag){cancelComponentDrag();render();return}
  if(draftRedo.length){pending.push(draftRedo.pop());render();drawPreview();message('Rozpracovaný bod byl obnoven.');return}
  if(!redoStack.length)return;
  pushBounded(undoStack,snapshot());restoreSnapshot(redoStack.pop());message('Změna byla obnovena.');
}
function deleteItemData(list,id){
  const removed=new Set([id,...list.filter(a=>a.wall===id).map(a=>a.id)]);
  return list.filter(a=>!removed.has(a.id)&&!(a.type==='dimension'&&a.anchors?.some(r=>r&&removed.has(r.id))));
}
function deleteRoomSide(list,id,side,lastId){
  const room=list.find(a=>a.id===id&&a.type==='room');if(!room)return {items:list,seq:lastId};
  const ss=segments([room]),map=new Map(),newWalls=[];
  for(const seg of ss)if(seg.side!==side){
    const wall={id:++lastId,type:'wall',points:[{...seg.a},{...seg.b}],thickness:room.thickness};
    map.set(seg.side,wall.id);newWalls.push(wall);
  }
  const removedOpenings=new Set(list.filter(a=>a.wall===id&&a.side===side).map(a=>a.id));
  const out=[];
  for(const a of list){
    if(a.id===id){out.push(...newWalls);continue}
    if(removedOpenings.has(a.id))continue;
    if(a.wall===id){out.push({...a,wall:map.get(a.side),side:0});continue}
    if(a.type==='dimension'&&a.anchors){
      if(a.anchors.some(r=>r&&(removedOpenings.has(r.id)||(r.kind==='wall'&&r.id===id&&r.side===side))))continue;
      out.push({...a,anchors:a.anchors.map(r=>r&&r.kind==='wall'&&r.id===id?{...r,id:map.get(r.side),side:0}:r)});continue;
    }
    out.push(a);
  }
  return {items:out,seq:lastId};
}
function distanceToSegment(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;
  const t=l?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l)):0;
  return dist(p,{x:a.x+t*dx,y:a.y+t*dy});
}
function eraseTarget(p,list,tol,r,guideBounds=null){
  const ss=segments(list);let best=null;
  const offer=(item,d,limit,priority,side=null,points=null)=>{
    if(d>limit)return;
    const score=priority+d/Math.max(limit,1e-9);
    if(!best||score<best.score)best={item,side,points,score};
  };
  for(const a of list){
    if(a.type==='guide'){
      if(!guideBounds)continue;const ps=guideEnds(a,guideBounds.w,guideBounds.h);offer(a,distanceToSegment(p,...ps),tol,3,null,ps);
    }else if(['door','window'].includes(a.type)){
      const seg=ss.find(s=>s.id===a.wall&&s.side===a.side);if(!seg)continue;
      const lo=atSegment(seg,a.pos-a.width/2),hi=atSegment(seg,a.pos+a.width/2);
      let d=distanceToSegment(p,lo,hi);
      if(a.type==='door'){
        const pivot=a.hinge==='start'?lo:hi,other=a.hinge==='start'?hi:lo;
        const len=dist(seg.a,seg.b),nx=-(seg.b.y-seg.a.y)/len,ny=(seg.b.x-seg.a.x)/len;
        const end={x:pivot.x+nx*a.swing*a.width,y:pivot.y+ny*a.swing*a.width};
        d=Math.min(d,distanceToSegment(p,pivot,end));
        const vx=p.x-pivot.x,vy=p.y-pivot.y;
        if(vx*(other.x-pivot.x)+vy*(other.y-pivot.y)>=0&&vx*(end.x-pivot.x)+vy*(end.y-pivot.y)>=0)d=Math.min(d,Math.abs(Math.hypot(vx,vy)-a.width));
      }
      offer(a,d,Math.max(tol,seg.th/2),0,null,[lo,hi]);
    }else if(a.type==='route'){
      const d=Math.min(...a.points.slice(1).map((q,i)=>distanceToSegment(p,a.points[i],q)));
      offer(a,d,tol,1,null,a.points);
    }else if(a.type==='dimension'){
      const [x,y]=dimensionPoints(a,list),len=dist(x,y);
      if(len){const offset=Math.max(6,r*1.2)*1.7,nx=-(y.y-x.y)/len,ny=(y.x-x.x)/len,shift=q=>({x:q.x+nx*offset,y:q.y+ny*offset});
        const A=shift(x),B=shift(y);
        offer(a,Math.min(distanceToSegment(p,A,B),distanceToSegment(p,x,A),distanceToSegment(p,y,B)),tol,1,null,[A,B]);}
    }else if(a.p){
      const limit=a.type==='name'?Math.max(tol,r*1.5):Math.max(tol,r*1.4);
      offer(a,dist(p,a.p),limit,0,null,[a.p]);
    }
  }
  for(const seg of ss){
    const a=list.find(x=>x.id===seg.id);
    offer(a,distanceToSegment(p,seg.a,seg.b),Math.max(tol,seg.th/2),2,seg.side,[seg.a,seg.b]);
  }
  return best;
}
function eraseAt(p){
  const hit=eraseTarget(p,items.filter(itemVisible),snapTolerance(),Math.max(w,h)/125,$('showGuides').checked?{w,h}:null);
  if(!hit){message('Na tomto místě není žádný prvek k odstranění.');return}
  const a=hit.item;
  if(a.type==='room'){
    recordChange();const result=deleteRoomSide(items,a.id,hit.side,seq);items=result.items;seq=result.seq;clearSelection();
  }else if(removeItem(a.id)===false)return;
  message((a.type==='room'?'Stěna':labels[a.type])+' – odstraněno.');render();drawPreview();
}
function removeItem(id){
  if(!items.some(a=>a.id===id))return;
  if(items.some(a=>a.type==='route'&&(a.circuit===true||a.controlLink===true)&&a.points.some(p=>p.componentId===id))){message('Prvek je připojen k okruhu. Nejprve odstraňte jeho trasu.');return false}
  recordChange();items=deleteItemData(items,id);circuits=circuits.map(c=>({...c,panelId:c.panelId===id?null:c.panelId,pointIds:c.pointIds.filter(x=>x!==id),applianceIds:c.applianceIds.filter(x=>x!==id)}));
  if(!items.some(a=>a.id===selectedId))clearSelection();return true;
}
function atSegment(seg,t){const l=dist(seg.a,seg.b);return {x:seg.a.x+(seg.b.x-seg.a.x)*t/l,y:seg.a.y+(seg.b.y-seg.a.y)*t/l}}
function anchorPoint(ref,list,segs=segments(list)){
  if(!ref)return null;
  if(ref.kind==='wall'){
    const seg=segs.find(s=>s.id===ref.id&&s.side===ref.side);
    return seg?(ref.end===0?seg.a:seg.b):null;
  }
  if(ref.kind==='opening'){
    const o=list.find(a=>a.id===ref.id&&['door','window'].includes(a.type));
    const seg=o&&segs.find(s=>s.id===o.wall&&s.side===o.side);
    return seg?atSegment(seg,o.pos+(ref.end===0?-1:1)*o.width/2):null;
  }return null;
}
function snapCandidates(list,includeOpenings=true){
  const ss=segments(list),out=[];
  for(const seg of ss)for(const end of [0,1])out.push({p:end?seg.b:seg.a,ref:{kind:'wall',id:seg.id,side:seg.side,end}});
  if(includeOpenings)for(const a of list.filter(a=>['door','window'].includes(a.type)))for(const end of [0,1]){
    const ref={kind:'opening',id:a.id,end},p=anchorPoint(ref,list,ss);if(p)out.push({p,ref});
  }
  return out;
}
function bestSnap(p,list,tolerance,project=false){
  const ss=segments(list);let best=null;
  for(const c of snapCandidates(list,!project)){const d=dist(p,c.p);if(d<=tolerance&&(!best||d<best.d))best={...c,d}}
  if(best||!project)return best;
  const hit=nearestSegment(p,ss);if(hit&&hit.d<=tolerance)return {p:atSegment(hit.seg,hit.pos),ref:null,d:hit.d};
  return null;
}
function autoDimensionPlan(segs){
  const same=(a,b)=>dist(a,b)<1e-6, remaining=new Set(segs),out=new Map();
  while(remaining.size){
    const first=remaining.values().next().value,group=[first];remaining.delete(first);
    for(let i=0;i<group.length;i++)for(const s of [...remaining])if([group[i].a,group[i].b].some(p=>same(p,s.a)||same(p,s.b))){group.push(s);remaining.delete(s)}
    const xs=[...new Set(group.flatMap(s=>[s.a.x,s.b.x]))],ys=[...new Set(group.flatMap(s=>[s.a.y,s.b.y]))];
    if(group.length!==4||xs.length!==2||ys.length!==2||!group.every(s=>s.a.x===s.b.x||s.a.y===s.b.y))continue;
    const top=group.find(s=>s.a.y===Math.min(...ys)&&s.b.y===Math.min(...ys));
    const left=group.find(s=>s.a.x===Math.min(...xs)&&s.b.x===Math.min(...xs));
    const bottom=group.find(s=>s.a.y===Math.max(...ys)&&s.b.y===Math.max(...ys));
    const right=group.find(s=>s.a.x===Math.max(...xs)&&s.b.x===Math.max(...xs));
    if(!top||!left||!bottom||!right)continue;
    out.set(top,top.b.x>top.a.x?-1:1);out.set(left,left.b.y>left.a.y?1:-1);out.set(bottom,0);out.set(right,0);
  }return out;
}
function snapTolerance(){const m=svg.getScreenCTM();return m?10/Math.max(.001,Math.hypot(m.a,m.b)):10}
function guideGeometry(origin,direction,mm,width,height){
  if(!Number.isSafeInteger(mm)||mm<0||!['up','down','left','right'].includes(direction))return null;
  const axis=['up','down'].includes(direction)?'h':'v',sign=['up','left'].includes(direction)?-1:1;
  const coord=(axis==='h'?origin.y:origin.x)+sign*mm/10;
  if(coord<0||coord>(axis==='h'?height:width))return null;
  return {axis,coord,origin:{x:origin.x,y:origin.y},offset:mm,direction};
}
function guideEnds(a,width,height){return a.axis==='h'?[{x:0,y:a.coord},{x:width,y:a.coord}]:[{x:a.coord,y:0},{x:a.coord,y:height}]}
function guideSnap(p,list,tol,grid){
  const guides=list.filter(a=>a.type==='guide'),ss=segments(list);
  let best=null;
  const offer=q=>{const d=dist(p,q);if(d<=tol&&(!best||d<best.d))best={p:q,ref:null,d}};
  const nearH=guides.filter(a=>a.axis==='h'&&Math.abs(p.y-a.coord)<=tol),nearV=guides.filter(a=>a.axis==='v'&&Math.abs(p.x-a.coord)<=tol);
  for(const h of nearH)for(const v of nearV)offer({x:v.coord,y:h.coord});
  for(const g of [...nearH,...nearV]){
    const axis=g.axis==='h'?'y':'x',other=axis==='x'?'y':'x';
    for(const seg of ss){
      const delta=seg.b[axis]-seg.a[axis];
      if(Math.abs(delta)<1e-9)continue;
      const t=(g.coord-seg.a[axis])/delta;
      if(t>=-1e-9&&t<=1+1e-9)offer({[axis]:g.coord,[other]:seg.a[other]+(seg.b[other]-seg.a[other])*Math.max(0,Math.min(1,t))});
    }
  }
  if(best)return best;
  let gh=null,gv=null;
  for(const g of nearH)if(!gh||Math.abs(p.y-g.coord)<Math.abs(p.y-gh.coord))gh=g;
  for(const g of nearV)if(!gv||Math.abs(p.x-g.coord)<Math.abs(p.x-gv.coord))gv=g;
  return gh||gv?{p:{x:gv?gv.coord:grid.x,y:gh?gh.coord:grid.y},ref:null,d:0}:null;
}
function choosePoint(p,t){
  const tol=snapTolerance(),grid=snapped(p),enabled=$('snapNodes').checked;
  const relevant=['wall','room','dimension','guide','route','name',...symbolTypes].includes(t);
  if(t==='route'&&enabled){const hit=componentHit(p);if(hit)return {p:{...hit.p},ref:null,componentId:hit.id,d:dist(p,hit.p)}}
  const endpoint=enabled&&relevant?bestSnap(p,items,tol,false):null;
  // Skutečné konce mají přednost; průsečíky vodítek mají přednost před volnou projekcí na stěnu.
  if(endpoint&&endpoint.d<=tol*.4)return endpoint;
  const guide=$('showGuides').checked&&relevant?guideSnap(p,items,tol,grid):null;
  if(guide){
    if(endpoint&&endpoint.d<guide.d)return endpoint;
    return guide;
  }
  return endpoint||(enabled&&['wall','room','guide'].includes(t)?bestSnap(p,items,tol,true):null)||{p:grid,ref:null};
}
function currentGuide(){
  if(!pending.length||$('guideOffset').value.trim()==='')return null;
  return guideGeometry(pending[0],$('guideDirection').value,Number($('guideOffset').value),w,h);
}
function addGuide(){
  if(tool!=='guide'||!pending.length)return;
  const a=currentGuide();
  if(!a){message('Zadejte celou vzdálenost v mm uvnitř pracovní plochy.');return}
  if(items.some(g=>g.type==='guide'&&g.axis===a.axis&&Math.abs(g.coord-a.coord)<1e-7)){message('Vodítko na této souřadnici již existuje.');return}
  recordChange();items.push({id:++seq,type:'guide',...a});pending=[];$('showGuides').checked=true;
  $('guideOffset').blur();render();drawPreview();message('Vodítko bylo vloženo. Vyberte Stěna a přichyťte se k průsečíku.');
}
$('confirmGuide').onclick=addGuide;
$('clearGuides').onclick=()=>{if(!items.some(a=>a.type==='guide'))return;recordChange();items=items.filter(a=>a.type!=='guide');render();drawPreview();message('Vodítka byla odstraněna.')};
$('showGuides').onchange=()=>{render();drawPreview()};
function drawGuide(a,g,preview=false){
  const [p,q]=guideEnds(a,w,h),color=preview?'#0891b2':'#0e7490',r=Math.max(w,h)/125;
  const attrs={stroke:color,'stroke-width':preview?1.6:1,'stroke-dasharray':preview?'8 4':'6 5','vector-effect':'non-scaling-stroke',opacity:preview?1:.72};
  el('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,...attrs},g);
  const end=a.axis==='h'?{x:a.origin.x,y:a.coord}:{x:a.coord,y:a.origin.y};
  el('line',{x1:a.origin.x,y1:a.origin.y,x2:end.x,y2:end.y,stroke:color,'stroke-width':1,'stroke-dasharray':'3 3','vector-effect':'non-scaling-stroke'},g);
  el('circle',{cx:end.x,cy:end.y,r:Math.max(2,r*.4),fill:'white',stroke:color,'stroke-width':1,'vector-effect':'non-scaling-stroke'},g);
  const x=Math.min(w-r*4,Math.max(r*3,end.x+r*1.5)),y=Math.max(r*1.4,Math.min(h-r*.5,end.y-r*.6));
  el('text',{x,y,fill:color,'font-size':Math.max(6,r*1.1),'font-weight':600,'text-anchor':'middle',stroke:'white','stroke-width':2,'paint-order':'stroke'},g).textContent=(a.axis==='h'?'↕ ':'↔ ')+fmt(a.offset)+' mm';
}

function dimensionPoints(a,list=items){return a.points.map((p,i)=>anchorPoint(a.anchors?.[i],list)||p)}
function openingDistances(a,seg){return [a.pos-a.width/2,a.width,dist(seg.a,seg.b)-a.pos-a.width/2]}
function quantizedOpening(pos,width,step){return (step>0?Math.round((pos-width/2)/step)*step:Math.round((pos-width/2)*10)/10)+width/2}
function clearSelection(){selectedDimension=null;selectedId=null;selectedSide=null;$('selectionPanel').hidden=true;$('contextEditor').hidden=true}
function pickOpening(t){
  chooserTool=t;const isDoor=t==='door',field=$(isDoor?'doorWidth':'windowWidth');
  $('openingDialogTitle').textContent=isDoor?'Vyberte šířku dveří':'Vyberte šířku okna';
  $('customOpening').value=field.value;$('presets').replaceChildren();
  for(const mm of (isDoor?[600,700,800,900,1000,1100]:[600,800,900,1000,1200,1500,1800,2000])){
    const b=document.createElement('button');b.type='button';b.textContent=mm+' mm';b.onclick=()=>{field.value=mm;$('openingDialog').close('chosen');setTool(t)};$('presets').append(b);
  }
  $('openingDialog').showModal();
}
$('useOpening').onclick=e=>{e.preventDefault();const n=Number($('customOpening').value);if(!Number.isInteger(n)||n<100||n>10000){$('customOpening').reportValidity();return}$(chooserTool==='door'?'doorWidth':'windowWidth').value=n;$('openingDialog').close('chosen');setTool(chooserTool)};
$('changeOpening').onclick=()=>pickOpening(tool);
function showOpening(id,context=null){
  const a=items.find(x=>x.id===id&&['door','window'].includes(x.type));if(!a)return;
  selectedId=id;setTool('select');selectedId=id;
  $('selectionPanel').hidden=false;buildOpeningEditor($('selectionEditor'),a,false);
  if(context){
    const p=$('contextEditor');p.hidden=false;buildOpeningEditor(p,a,true);
    p.style.left=Math.max(4,Math.min(context.clientX,innerWidth-p.offsetWidth-8))+'px';
    p.style.top=Math.max(4,Math.min(context.clientY,innerHeight-p.offsetHeight-8))+'px';
  }
  render();
}
function buildOpeningEditor(host,a,popup){
  const seg=segments(items).find(s=>s.id===a.wall&&s.side===a.side);if(!seg)return;
  const len=dist(seg.a,seg.b);
  host.replaceChildren();const form=document.createElement('form');form.className='openingEditor';host.append(form);
  const title=document.createElement('strong');title.textContent=labels[a.type]+' · '+Math.round(a.width*10)+' mm';form.append(title);
  const field=(label,value,min,max)=>{const l=document.createElement('label');l.textContent=label;const input=document.createElement('input');input.type='number';input.step='1';input.min=String(min);input.max=String(max);input.required=true;input.value=Math.round(value);l.append(input);form.append(l);return input};
  const width=field('Šířka (mm)',a.width*10,100,10000),before=field('Od začátku stěny (mm)',(a.pos-a.width/2)*10,0,Math.round(len*10)),after=field('Od konce stěny (mm)',(len-a.pos-a.width/2)*10,0,Math.round(len*10));
  let hinge=a.hinge,swing=a.swing;
  const controls=document.createElement('div');controls.className='actions';form.append(controls);
  const action=(caption,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=caption;b.onclick=fn;controls.append(b);return b};
  const err=document.createElement('div');err.className='error';form.append(err);
  const sync=from=>{if(from==='end')before.value=Math.round(len*10)-Number(width.value)-Number(after.value);else after.value=Math.round(len*10)-Number(width.value)-Number(before.value)};
  width.oninput=before.oninput=()=>sync('start');after.oninput=()=>sync('end');
  const commit=(close=false)=>{
    if(!form.reportValidity())return false;
    const draft={...a,width:Number(width.value)/10,pos:(Number(before.value)+Number(width.value)/2)/10,hinge,swing};
    if(!openingFits(draft,seg,items)){err.textContent='Otvor se nevejde do stěny nebo se překrývá.';return false}
    if(JSON.stringify(a)!==JSON.stringify(draft))recordChange();Object.assign(a,draft);err.textContent='';render();buildOpeningEditor($('selectionEditor'),a,false);
    if(popup){if(close)$('contextEditor').hidden=true;else buildOpeningEditor(host,a,true)}else $('contextEditor').hidden=true;
    message('Vlastnosti byly upraveny.');return true;
  };
  if(a.type==='door'){
    action('Přehodit závěs',()=>{hinge=hinge==='start'?'end':'start';commit()});
    action('Přehodit otevření',()=>{swing=-swing;commit()});
  }
  const save=document.createElement('button');save.type='submit';save.textContent='Použít';controls.append(save);
  action('Odstranit',()=>{removeItem(a.id);render()});
  if(popup)action('Zavřít',()=>{$('contextEditor').hidden=true});
  form.onsubmit=e=>{e.preventDefault();commit(popup)};
}
function openingHit(p){
  const ss=segments(items);let best=null;
  for(const a of items.filter(x=>['door','window'].includes(x.type))){
    const seg=ss.find(s=>s.id===a.wall&&s.side===a.side);if(!seg)continue;
    const l=dist(seg.a,seg.b),ux=(seg.b.x-seg.a.x)/l,uy=(seg.b.y-seg.a.y)/l;
    const t=(p.x-seg.a.x)*ux+(p.y-seg.a.y)*uy,n=-(p.x-seg.a.x)*uy+(p.y-seg.a.y)*ux;
    if(t<a.pos-a.width/2-snapTolerance()/2||t>a.pos+a.width/2+snapTolerance()/2||Math.abs(n)>seg.th/2+snapTolerance())continue;
    if(!best||Math.abs(n)<best.d)best={a,d:Math.abs(n)};
  }return best?.a;
}
function dimensionHit(p,key=null){
  return dimensionViews.find(v=>v.key===key)||dimensionViews.map(v=>({...v,d:distanceToSegment(p,v.A,v.B)})).filter(v=>v.d<=snapTolerance()*.65).sort((a,b)=>a.d-b.d)[0]||null;
}
function canvasTarget(p,key=null,componentId=0){
  const symbol=items.find(a=>a.id===componentId&&symbolTypes.includes(a.type)&&itemVisible(a));if(symbol)return {item:symbol,side:null};
  const exact=dimensionViews.find(v=>v.key===key);if(exact)return {dimension:exact};
  const hit=eraseTarget(p,items.filter(itemVisible),snapTolerance(),Math.max(w,h)/125,$('showGuides').checked?{w,h}:null);
  if(hit&&symbolTypes.includes(hit.item.type)&&dist(p,hit.item.p)<=snapTolerance()*.65)return {item:hit.item,side:hit.side};
  const dim=dimensionHit(p);if(dim)return {dimension:dim};
  return hit?{item:hit.item,side:hit.side}:null;
}
function openContext(e,build){
  const host=$('contextEditor');host.hidden=false;build(host);
  host.style.left=Math.max(4,Math.min(e.clientX,innerWidth-host.offsetWidth-8))+'px';
  host.style.top=Math.max(4,Math.min(e.clientY,innerHeight-host.offsetHeight-8))+'px';
}
function editorButton(host,caption,fn){
  const b=document.createElement('button');b.type='button';b.textContent=caption;b.style.width='100%';b.style.marginTop='5px';b.onclick=fn;host.append(b);return b;
}
function hideDimension(key){
  if(hiddenDimensions.has(key))return;
  recordChange();hiddenDimensions.add(key);clearSelection();render();message('Kóta byla skryta. Geometrie se nezměnila.');
}
function deleteSelectedDimension(v){
  if(v.key.startsWith('manual:')){removeItem(Number(v.key.slice(7)));clearSelection();render()}
  else hideDimension(v.key);
}
function buildDimensionEditor(host,v,popup=false){
  host.replaceChildren();const title=document.createElement('strong');title.textContent='Kóta · '+fmt(Math.round(dist(v.a,v.b)*10))+' mm';host.append(title);
  const hint=document.createElement('p');hint.className='muted';hint.textContent='Tažením kótu přesunete. Délka vychází z geometrie.';host.append(hint);
  const l=document.createElement('label');l.textContent='Odsazení (mm)';const n=document.createElement('input');n.type='number';n.step='1';n.value=Math.round(v.offset*10);l.append(n);host.append(l);
  editorButton(host,'Použít odsazení',()=>{if(!Number.isSafeInteger(Number(n.value))||n.value.trim()===''||Math.abs(Number(n.value))>1000000)return;recordChange();dimensionOffsets[v.key]=Number(n.value)/10;$('contextEditor').hidden=true;render();selectDimension(dimensionViews.find(x=>x.key===v.key)||v)});
  editorButton(host,'Obnovit polohu',()=>{if(Object.hasOwn(dimensionOffsets,v.key)){recordChange();delete dimensionOffsets[v.key]}$('contextEditor').hidden=true;render();selectDimension(dimensionViews.find(x=>x.key===v.key)||v)});
  editorButton(host,'Skrýt kótu',()=>hideDimension(v.key));
  if(v.key.startsWith('manual:'))editorButton(host,'Odstranit ruční kótu',()=>deleteSelectedDimension(v));
  if(popup)editorButton(host,'Zavřít',()=>{$('contextEditor').hidden=true});
}
function selectDimension(v,e=null){
  if(!v)return;if(!['plan','electric','routes'].includes(workflowStep))showWorkflow('plan');setTool('select');clearSelection();selectedDimension=v.key;render();
  const current=dimensionViews.find(x=>x.key===v.key)||v;
  $('selectionPanel').hidden=false;buildDimensionEditor($('selectionEditor'),current);
  if(e)openContext(e,h=>buildDimensionEditor(h,current,true));
}
function componentPosition(x,y,scale,width,height,origin={x:0,y:0}){
  if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isFinite(scale)||scale<=0)return null;
  const p={x:origin.x+x/(scale*1000),y:origin.y+y/(scale*1000)};
  return p.x>=0&&p.x<=width&&p.y>=0&&p.y<=height?p:null;
}
function rectangularRoomBounds(room){
  if(!room||room.edges.length!==4)return null;
  const h=room.edges.filter(e=>e.axis==='h'),v=room.edges.filter(e=>e.axis==='v');
  if(h.length!==2||v.length!==2||Math.abs(h[0].lo-h[1].lo)>1e-7||Math.abs(h[0].hi-h[1].hi)>1e-7||Math.abs(v[0].lo-v[1].lo)>1e-7||Math.abs(v[0].hi-v[1].hi)>1e-7)return null;
  return {x:Math.min(...v.map(e=>e.fixed)),y:Math.min(...h.map(e=>e.fixed)),X:Math.max(...v.map(e=>e.fixed)),Y:Math.max(...h.map(e=>e.fixed))};
}
function componentIdFromEvent(e){return Number(e.target.closest?.('[data-component-id]')?.getAttribute('data-component-id'))||0}
function moveComponentData(list,id,p,rotation){
  return list.map(a=>{
    if(a.id===id)return {...a,p:{x:p.x,y:p.y},rotation:((rotation%360)+360)%360};
    if(a.type!=='route'||(!a.circuit&&!a.controlLink)||!a.points.some(q=>q.componentId===id))return a;
    if(a.waypoints){const waypoints=a.waypoints.map(q=>q.componentId===id?{...q,x:p.x,y:p.y}:q);return {...a,waypoints,points:orthogonalRoutePoints(waypoints)}}
    const points=a.points.map(q=>q.componentId===id?{x:p.x,y:p.y,componentId:id}:q);
    return {...a,points:a.controlLink&&a.routeMode?orthogonalControlPoints(points[0],points.at(-1),a.routeMode,a.routeVia??null):points};
  });
}
function commitComponentMove(id,p,rotation){
  const a=items.find(x=>x.id===id&&symbolTypes.includes(x.type));
  if(!a||!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>w||p.y<0||p.y>h||!Number.isSafeInteger(rotation))return false;
  const moved=!a.p||dist(a.p,p)>1e-9,rot=((rotation%360)+360)%360;
  if(!moved&&(a.rotation||0)===rot)return true;
  const linked=items.some(t=>t.type==='route'&&t.points.some(q=>q.componentId===undefined&&a.p&&dist(q,a.p)<1e-7));
  if(linked&&moved&&!confirm('V tomto bodě je ručně zakreslená kabelová trasa bez vazby. Přesun ji automaticky nezmění. Pokračovat?'))return false;
  recordChange();items=moveComponentData(items,id,p,rot);return true;
}
function cancelComponentDrag(){
  if(!componentDrag)return;
  const id=componentDrag.pointerId;componentDrag=null;
  if(svg.hasPointerCapture?.(id))svg.releasePointerCapture(id);
  svg.style.cursor=tool==='select'?'default':svg.style.cursor;
}
function dragComponentPoint(d,p,free){
  const raw={x:Math.max(0,Math.min(w,d.origin.x+p.x-d.start.x)),y:Math.max(0,Math.min(h,d.origin.y+p.y-d.start.y))};
  return manual&&!free?choosePoint(raw,d.type).p:raw;
}
function updateComponentDrag(e){
  const d=componentDrag;if(!d||e.pointerId!==d.pointerId)return;
  if(!d.started&&Math.hypot(e.clientX-d.clientX,e.clientY-d.clientY)<4)return;
  d.started=true;d.current=dragComponentPoint(d,eventPoint(e),e.altKey);
  svg.style.cursor='grabbing';drawElectricalLayers(); 
}
function finishComponentDrag(e){
  const d=componentDrag;if(!d||e.pointerId!==d.pointerId)return;
  updateComponentDrag(e);
  const p=d.current||d.origin;cancelComponentDrag();
  const a=items.find(x=>x.id===d.id);
  const ok=!d.started||commitComponentMove(d.id,p,a?.rotation||0);
  selectObject(d.id);drawPreview();
  if(d.started&&ok)message('Poloha prvku a navázané body okruhu byly upraveny.');
  if(d.started&&!ok)message('Přesun byl zrušen.');
  skipClick=true;setTimeout(()=>skipClick=false,0);
}
function buildObjectEditor(host,a,side,popup=false){
  host.replaceChildren();const title=document.createElement('strong');title.textContent=(elementMark(a)?elementMark(a)+' · ':'')+labels[a.type];host.append(title);
  if(a.type==='panel')editorButton(host,'Otevřít konstruktor rozvaděče',()=>openPanel(a.id));
  if(TopologyEngine.logical(a)&&!a.p){const note=document.createElement('p');note.textContent='Prvek zatím není umístěn. Elektrické údaje zůstávají v bilanci.';host.append(note);editorButton(host,'Umístit do půdorysu',()=>{navigateWorkflow('plan');setTool('select');unplacedId=a.id;message('Klikněte na místo prvku. Escape zruší umístění.');});}
  if(symbolTypes.includes(a.type)&&a.p&&meters>0&&a.type!=='appliance'){
    const room=manual?projectRooms().at?.(a.p):null,bounds=rectangularRoomBounds(room);
    const origin=bounds?{x:bounds.x,y:bounds.y}:{x:0,y:0},scale=meters*1000;
    const hint=document.createElement('p');hint.className='muted';hint.textContent=bounds?'Poloha od levého horního rohu místnosti.':'Poloha od levého horního rohu pracovní plochy.';host.append(hint);
    const field=(caption,value)=>{const l=document.createElement('label');l.textContent=caption;const input=document.createElement('input');input.type='number';input.step='1';input.style.width='100%';input.value=Math.round(value);l.append(input);host.append(l);return input};
    const x=field('X → (mm)',(a.p.x-origin.x)*scale),y=field('Y ↓ (mm)',(a.p.y-origin.y)*scale),rotation=field('Natočení (°)',a.rotation||0);
    const error=document.createElement('p');error.className='muted';host.append(error);
    const save=(p,rot)=>{
      if(!p||!Number.isSafeInteger(rot)){error.textContent='Zadejte platnou polohu a natočení.';return}
      if(dist(a.p,p)<1e-9&&(a.rotation||0)===rot)return;
      if(!commitComponentMove(a.id,p,rot))return;render();selectObject(a.id,side);message('Poloha byla upravena.');
    };
    editorButton(host,'Použít polohu',()=>{if(x.value.trim()===''||y.value.trim()===''||rotation.value.trim()===''){error.textContent='Vyplňte všechny hodnoty.';return}save(componentPosition(Number(x.value),Number(y.value),meters,w,h,origin),Number(rotation.value))});
    if(bounds)editorButton(host,'Doprostřed místnosti',()=>save({x:(bounds.x+bounds.X)/2,y:(bounds.y+bounds.Y)/2},a.rotation||0));
    editorButton(host,'Otočit o 90°',()=>save({...a.p},(a.rotation||0)+90));
  }else if(a.type==='route'){
    const issues=routeIssues(a);if(issues.length){const warning=document.createElement('p');warning.className='warn';warning.textContent='Trasa k ověření: '+issues.join('; ')+'. Původní kabel zůstal zachován.';host.append(warning);editorButton(host,'Potvrdit kontrolu trasy',()=>{const cs=circuits.map(c=>({...c,pointIds:[...c.pointIds],applianceIds:[...c.applianceIds]}));const candidate={...a};delete candidate.topologyReview;const list=items.map(x=>x.id===a.id?candidate:x);const problem=CircuitEngine.validate(cs,list)||circuitProblem(candidate.points,list,candidate.id,true);if(problem){message('Trasa stále neodpovídá schématu: '+problem);return;}recordChange();a.topologyReview={version:1,electrical:TopologyEngine.routeKey(a,items,circuits,loadSettings,lightingSettings.eff),legacy:false};render();selectObject(a.id);});}

    const p=document.createElement('p');p.textContent='Délka s rezervou: '+fmt(routeLength(a)||0)+' m';host.append(p);
    if(a.waypoints){const corners=routeCorners(a),hint=document.createElement('p');hint.className='muted';hint.textContent=corners.length?'Klikněte na modrý kroužek v rohu trasy pro změnu směru. Ostatní úseky zůstanou stejné.':'Trasa nemá automatický roh k přehození.';host.append(hint);if(corners.length===1)editorButton(host,'Přehodit roh',()=>flipRouteCorner(a.id,corners[0].index))}
    if(!a.controlLink&&!a.waypoints)editorButton(host,'Převést na pravoúhlou trasu',()=>{if(!confirm('Převést původní úseky na pravoúhlé? Délka se může zvětšit.'))return;recordChange();a.waypoints=legacyRouteWaypoints(a,segments(items));a.points=orthogonalRoutePoints(a.waypoints);render();selectObject(a.id);message('Trasa byla převedena na pravoúhlou.')});
    if(a.controlLink){
      const hint=document.createElement('p');hint.className='muted';hint.textContent='Pravoúhlý návrh. Zvolte směr nebo souřadnici prostředního úseku a ověřte skutečnou trasu.';host.append(hint);
      const select=(caption,options,value)=>{const l=document.createElement('label');l.textContent=caption;const sel=document.createElement('select');for(const [k,t] of options){const o=document.createElement('option');o.value=k;o.textContent=t;sel.append(o)}sel.value=value;l.append(sel);host.append(l);return sel};
      const cable=select('Typ kabelu',switchCableOptions.map(k=>[k,k]),a.cable);
      const mode=select('Směr vedení',[['hv','Vodorovně → svisle'],['vh','Svisle → vodorovně']],a.routeMode||'hv');
      const field=(caption,value)=>{const l=document.createElement('label');l.textContent=caption;const n=document.createElement('input');n.type='number';n.min='0';n.step='any';n.value=value;l.append(n);host.append(l);return {l,n}};
      const v=field('Svislé úseky (m)',a.vertical).n;
      const via=field('Mezilehlá souřadnice X (mm)',a.routeVia==null?'':Math.round(a.routeVia*meters*1000));
      const update=()=>{via.l.firstChild.textContent='Mezilehlá souřadnice '+(mode.value==='hv'?'X':'Y')+' (mm)';via.n.placeholder='Automatický roh'};
      mode.onchange=()=>{via.n.value='';update()};update();
      editorButton(host,'Použít',()=>{
        const value=Number(v.value),raw=via.n.value.trim(),pos=raw===''?null:Number(raw)/(meters*1000);
        if(v.value.trim()===''||!Number.isFinite(value)||value<0||(pos!==null&&(!Number.isFinite(pos)||pos<0||pos>(mode.value==='hv'?w:h)))){message('Neplatná délka nebo mezilehlá souřadnice.');return}
        recordChange();a.cable=cable.value;a.vertical=value;a.routeMode=mode.value;a.routeVia=pos;a.points=orthogonalControlPoints(a.points[0],a.points.at(-1),a.routeMode,pos);render();selectObject(a.id);message('Trasa byla upravena.');
      });
      editorButton(host,'Přehodit roh',()=>{recordChange();a.routeMode=a.routeMode==='vh'?'hv':'vh';a.routeVia=null;a.points=orthogonalControlPoints(a.points[0],a.points.at(-1),a.routeMode);render();selectObject(a.id)});
    }
  }else if(a.type==='wall'||a.type==='room'){
    const seg=segments([a]).find(s=>s.side===(side??0));
    if(seg){const p=document.createElement('p');p.textContent='Délka: '+fmt(Math.round(dist(seg.a,seg.b)*10))+' mm';host.append(p)}
  }
    if(a.type==='light'){
      const n=lightingField(host,'Příkon (W, prázdné = odhad)',a.watts,100000),lm=lightingField(host,'Světelný tok (lm, prázdné = odhad)',a.lumens,10000000),angle=lightingField(host,'Úhel vyzařování (°, volitelné)',a.beamAngle,180);
      const v=lightValues(a,lightingSettings.eff),hint=document.createElement('p');hint.className='muted';hint.textContent=(v.lm===null?'?':fmt(v.lm)+(v.lmEstimated?' (odhad)':''))+' lm · '+(v.w===null?'?':fmt(v.w)+(v.wEstimated?' (odhad)':''))+' W'+(v.lm!==null&&v.w!==null?' · '+fmt(v.lm/v.w)+' lm/W':'');host.append(hint);
      editorButton(host,'Uložit svítidlo',()=>{try{const power=optionalNumber(n,100000),flux=optionalNumber(lm,10000000),beam=optionalNumber(angle,180);recordChange();a.watts=power;a.lumens=flux;a.beamAngle=beam;render();selectObject(a.id,side)}catch(e){message(e.message)}});
    }
    if(a.type==='socket2'){
      const l=document.createElement('label');l.textContent='Provedení dvojzásuvky';const sel=document.createElement('select');sel.setAttribute('aria-label','Provedení dvojzásuvky');
      for(const [v,t] of [[1,'1 společný strojek'],[2,'2 samostatné strojky']]){const op=document.createElement('option');op.value=v;op.textContent=t;sel.append(op)}sel.value=String(socketOutlets(a));l.append(sel);host.append(l);
      editorButton(host,'Uložit provedení',()=>{const v=Number(sel.value),next=items.map(x=>x.id===a.id?{...x,mechanisms:v}:x);if(CircuitEngine.validate(circuits,next)||next.some(t=>t.type==='route'&&t.circuit===true&&circuitStats(t.points,next).outlets>10)){message('Změna by překročila limit 10 vývodů.');return}recordChange();a.mechanisms=v;render();selectObject(a.id,side)});
    }

  if(symbolTypes.includes(a.type)||a.type==='appliance'||a.type==='name')roomAssignment(host,a);
  if(a.type==='name'){const r=projectRooms().rooms.find(r=>r.id===a.roomId);if(r)editorButton(host,'Upravit místnost',()=>editRoom(r));}
  if(a.type==='appliance')buildApplianceEditor(host,a);
  if(typeof schemaForItem==='function'&&!architectural(a)){const c=schemaForItem(a);if(c)editorButton(host,'Zobrazit ve schématu',()=>openSchemaCircuit(c.id));if(symbolTypes.includes(a.type)||a.type==='appliance')editorButton(host,'Najít v soupisu Zakázka',()=>findInventoryItem(a.id));}
  if(!architectural(a))renderObjectLinks(host,a);
  if(EstimateEngine.installTypes.includes(a.type))renderPointProcurement(host,a);
  if(a.type==='route'&&a.circuit)buildGroupEditor(host,'r:'+CircuitEngine.routePlanId(a));
  if(['socket','socket2','socket3','socket400','outlet','panel'].includes(a.type))buildLoadNavigation(host,a);
  editorButton(host,'Odstranit',()=>{
    if(a.type==='room'&&side!==null&&side!==undefined){recordChange();const result=deleteRoomSide(items,a.id,side,seq);items=result.items;seq=result.seq;clearSelection()}else removeItem(a.id);
    render();drawPreview();
  });
  if(popup)editorButton(host,'Zavřít',()=>{$('contextEditor').hidden=true});
}
function selectObject(id,side=null,e=null){
  const a=items.find(a=>a.id===id);if(!a)return;if(!['plan','routes'].includes(workflowStep))showWorkflow(a.type==='route'?'routes':'plan');if(a.type==='route')$(routeFilter[routeCategory(a)]).checked=true;else if(a.type==='appliance')$('showAppliances').checked=true;else if(symbolTypes.includes(a.type))$('showElements').checked=true;
  if(['door','window'].includes(a.type)){clearSelection();showOpening(id,e);return}
  setTool('select');clearSelection();selectedId=id;selectedSide=side;render();
  $('selectionPanel').hidden=false;buildObjectEditor($('selectionEditor'),a,side);
  if(e)openContext(e,h=>buildObjectEditor(h,a,side,true));
}
svg.addEventListener('contextmenu',e=>{
  if($('openingDialog').open)return;
  if(tool==='select'){const r=routeEventTarget(e);if(r){e.preventDefault();if(r.corner!==null){openContext(e,host=>{host.replaceChildren();editorButton(host,'Přehodit tento roh',()=>flipRouteCorner(r.a.id,r.corner))});return}selectObject(r.a.id,null,e);return}}
  const hit=canvasTarget(eventPoint(e),e.target.getAttribute('data-dim-key'),componentIdFromEvent(e));
  if(!hit)return;e.preventDefault();if(hit.dimension)selectDimension(hit.dimension,e);else selectObject(hit.item.id,hit.side,e);
});
document.addEventListener('pointerdown',e=>{if(!$('contextEditor').contains(e.target)&&!svg.contains(e.target))$('contextEditor').hidden=true});

function setTool(t){unplacedId=null;const next=workflowForTool(t);if(next)showWorkflow(next);if(t!=='select')focusedCircuitId=null;switchPlan=null;cancelComponentDrag();if(t!=='select')clearSelection();if(t==='appliance')$('showAppliances').checked=true;else if(symbolTypes.includes(t))$('showElements').checked=true;if(t==='route'){if($('routeKind').value==='auto'){$('showElements').checked=true;for(const k of ['lighting','socket','fixed'])$(routeFilter[k]).checked=true}else $(routeFilter[$('routeKind').value]).checked=true;}if(t==='dimension'){$('allDimensions').checked=true;$('manualDimensions').checked=true;}if(t==='guide')$('showGuides').checked=true;tool=t;pending=[];draftRedo=[];svg.style.cursor=t==='erase'?'cell':t==='select'?'default':t==='dimMove'?'move':'crosshair';svg.classList.toggle('dim-active',t==='dimMove');hoverPoint=null;$('preview').replaceChildren();$('toolTitle').textContent=t==='scale'?'Měřítko obrázku':labels[t]||'Půdorys';document.querySelectorAll('[data-for]').forEach(e=>e.hidden=!e.dataset.for.split(' ').includes(t));$('finish').hidden=t!=='route';$('liveMeasure').textContent='Zvolte počáteční bod.';document.querySelectorAll('[data-tool]').forEach(b=>{b.classList.toggle('active',b.dataset.tool===t);b.setAttribute('aria-pressed',String(b.dataset.tool===t))});$('openingHint').textContent=['door','window'].includes(t)?labels[t]+' · '+$(t==='door'?'doorWidth':'windowWidth').value+' mm':'';message(t==='dimMove'?'Táhněte kótu myší. Její hodnota ani geometrie stěn se nezmění.':t==='guide'?'Zvolte výchozí bod, vzdálenost a směr. Potvrďte Enter.':t==='erase'?'Najeďte na prvek a kliknutím jej odstraňte. Ctrl+Z obnoví změnu.':t==='select'?'Kliknutím vyberte prvek nebo kótu. Tažením je přesunete. Alt vypne přichycení prvku; pravé tlačítko otevře vlastnosti.':t==='door'||t==='window'?'Najeďte na stěnu. Kóty ukazují vzdálenosti od konců stěny.':t==='dimension'?'Klikněte na dva konce měřené vzdálenosti.':t==='wall'?'Klikněte na začátek a táhněte myší. Zadejte přesnou délku a potvrďte klávesou Enter.':t==='room'?'Klikněte na první roh a táhněte myší nebo zadejte přesné rozměry.':t==='name'?'Zadejte název místnosti a klikněte do půdorysu.':t==='scale'?'Klikněte na dva konce známé vzdálenosti.':t==='route'?'Vyberte navržený okruh, začněte rozvaděčem, přidejte zvýrazněné prvky a lomové body. Nebo zvolte ruční druh trasy.':'Klikněte na místo prvku v půdorysu.');render()}
function chooseTool(t){
 if((pending.length||switchPlan)&&!confirm('Zrušit rozpracovaný prvek nebo trasu a změnit nástroj?'))return;
 pending=[];draftRedo=[];switchPlan=null;
 if(['door','window'].includes(t))setTool(t);else if(t==='switch6')setTool(t);else if(t==='appliance')openApplianceWizard();else setTool(t);
}
function resetImage(){if(!source)return;estimateSettings=EstimateEngine.defaults();loadSettings={...LoadEngine.defaults(),mainA:null,socketReserveMode:'known'};syncLoadSettings();lightingSettings=defaultLighting();syncLightingSettings();manual=false;let c=document.createElement('canvas'),ctx=c.getContext('2d');let swap=angle%180!==0;c.width=swap?source.height:source.width;c.height=swap?source.width:source.height;ctx.translate(c.width/2,c.height/2);ctx.rotate(angle*Math.PI/180);ctx.drawImage(source,-source.width/2,-source.height/2);w=c.width;h=c.height;img=c.toDataURL('image/png');drawBackground();items=[];topologyState=TopologyEngine.empty();unplacedId=null;roomState=RoomEngine.empty();roomCache=null;circuits=[];pending=[];meters=null;calibration=null;dimensionOffsets=Object.create(null);hiddenDimensions=new Set();resetHistory();setTool('scale')}
$('file').onchange=e=>{let f=e.target.files[0];e.target.value='';if(!f)return;let url=URL.createObjectURL(f),i=new Image();i.onload=()=>{if((manual||items.length||meters||pending.length)&&!confirm('Nahradit podklad a smazat dosavadní prvky?')){URL.revokeObjectURL(url);return}source=i;angle=0;resetImage();URL.revokeObjectURL(url)};i.onerror=()=>{message('Obrázek se nepodařilo načíst.');URL.revokeObjectURL(url)};i.src=url};$('rotate').onclick=()=>{if(!source)return;if((items.length||meters)&&!confirm('Otočením se smažou prvky a měřítko. Pokračovat?'))return;angle=(angle+90)%360;resetImage()};document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>chooseTool(b.dataset.tool));

function clampViewport(v,width=w,height=h){
 const z=Math.max(1,Math.min(8,Number.isFinite(v.z)?v.z:1));
 return {z,x:Math.max(0,Math.min(width-width/z,v.x)),y:Math.max(0,Math.min(height-height/z,v.y))};
}
function zoomViewport(v,factor,p,width=w,height=h){
 const z=Math.max(1,Math.min(8,v.z*factor)),ratio=v.z/z;
 return clampViewport({z,x:p.x-(p.x-v.x)*ratio,y:p.y-(p.y-v.y)*ratio},width,height);
}
function applyViewport(redraw=true){
 viewport=clampViewport(viewport);
 svg.setAttribute('viewBox',[viewport.x,viewport.y,w/viewport.z,h/viewport.z].join(' '));
 $('zoomFit').textContent=Math.round(viewport.z*100)+' %';$('zoomOut').disabled=viewport.z<=1;$('zoomIn').disabled=viewport.z>=8;
 if(redraw){drawElectricalLayers();drawDraftElectrical();drawPreview()}
}
function zoomAt(factor,p=null){
 if(componentDrag||dimensionDrag||dragOrigin||panDrag)return;
 viewport=zoomViewport(viewport,factor,p||{x:viewport.x+w/(2*viewport.z),y:viewport.y+h/(2*viewport.z)});applyViewport();
}
$('zoomIn').onclick=()=>zoomAt(1.25);$('zoomOut').onclick=()=>zoomAt(.8);
$('zoomFit').onclick=()=>{if(componentDrag||dimensionDrag||dragOrigin||panDrag)return;viewport={x:0,y:0,z:1};applyViewport()};
svg.addEventListener('wheel',e=>{
 e.preventDefault();if(componentDrag||dimensionDrag||dragOrigin||panDrag)return;
 const d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?240:1);if(!d)return;
 const p=eventPoint(e);hoverPoint=p;zoomAt(Math.exp(-Math.max(-240,Math.min(240,d))*.0025),p);
},{passive:false});
function panStart(e){
 if(e.button!==1&&!(e.button===0&&spacePan))return false;
 e.preventDefault();if(componentDrag||dimensionDrag||dragOrigin)return true;
 const m=svg.getScreenCTM();if(!m)return true;
 panDrag={id:e.pointerId,clientX:e.clientX,clientY:e.clientY,x:viewport.x,y:viewport.y,scale:Math.hypot(m.a,m.b)};
 if(!panDrag.scale){panDrag=null;return true}
 svg.setPointerCapture(e.pointerId);svg.style.cursor='grabbing';hoverPoint=null;drawPreview();return true;
}
function panMove(e){if(!panDrag||panDrag.id!==e.pointerId)return false;viewport=clampViewport({...viewport,x:panDrag.x-(e.clientX-panDrag.clientX)/panDrag.scale,y:panDrag.y-(e.clientY-panDrag.clientY)/panDrag.scale});applyViewport(false);return true}
function panEnd(e){
 if(!panDrag||e&&panDrag.id!==e.pointerId)return false;
 const id=panDrag.id;panDrag=null;if(svg.hasPointerCapture(id))svg.releasePointerCapture(id);
 svg.style.cursor=spacePan?'grab':tool==='select'?'default':tool==='erase'?'cell':'crosshair';
 skipClick=true;setTimeout(()=>skipClick=false,0);return true;
}
document.addEventListener('keydown',e=>{
 if(e.code!=='Space'||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target?.matches?.('input,textarea,select,button,[contenteditable=true]')||e.target?.isContentEditable||['openingDialog','switchDialog','applianceDialog','loadDialog','lightingDialog','markingsDialog','circuitDialog'].some(id=>$(id).open))return;
 e.preventDefault();spacePan=true;if(!panDrag)svg.style.cursor='grab';
});
document.addEventListener('keyup',e=>{if(e.code==='Space'){spacePan=false;if(!panDrag)svg.style.cursor=tool==='select'?'default':tool==='erase'?'cell':'crosshair'}});
window.addEventListener('blur',()=>{spacePan=false;if(panDrag)panEnd();});
svg.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()});

function eventPoint(e){const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return {x:p.x,y:p.y}}
function exactGeometry(a,p,t,opts){
  const parse=v=>v===''?null:(Number.isInteger(Number(v))&&Number(v)>0?Number(v)/10:NaN);
  const L=parse(opts.length),W=parse(opts.width),H=parse(opts.height);
  if(t==='wall'){
    if(Number.isNaN(L))return null;
    const v={right:[1,0],left:[-1,0],up:[0,-1],down:[0,1]}[opts.direction];
    const target=v?{x:a.x+v[0]*(L||dist(a,p)),y:a.y+v[1]*(L||dist(a,p))}:p;
    return wallEnd(a,target,opts.ortho||!!v,L||0);
  }
  if(Number.isNaN(W)||Number.isNaN(H))return null;
  const dx=p.x-a.x,dy=p.y-a.y;
  const b={x:a.x+(W===null?dx:(dx<0?-1:1)*W),y:a.y+(H===null?dy:(dy<0?-1:1)*H)};
  return b.x===a.x||b.y===a.y?null:b;
}
function geometryEnd(a,p){return exactGeometry(a,p,tool,{length:$('wallLength').value,width:$('roomWidth').value,height:$('roomHeight').value,direction:$('direction').value,ortho:$('orthogonal').checked})}
function openingAt(p,hit){
  const seg=hit.seg,dx=seg.b.x-seg.a.x,dy=seg.b.y-seg.a.y;
  const cross=dx*(p.y-seg.a.y)-dy*(p.x-seg.a.x);
  if(Math.abs(cross)>1e-7)doorSide=cross>0?1:-1;
  return {id:seq+1,type:tool,wall:seg.id,side:seg.side,pos:quantizedOpening(hit.pos,Number($(tool==='door'?'doorWidth':'windowWidth').value)/10,number('snap')),width:Number($(tool==='door'?'doorWidth':'windowWidth').value)/10,hinge:$('hinge').value,swing:Number($('swing').value)||doorSide};
}
function switchSequence(n){return Number.isSafeInteger(n)&&n>=1&&n<=20?Array.from({length:n},(_,i)=>n===1||i===0||i===n-1?'switch6':'switch7'):null}
const switchCableOptions=['CYKY-O 3×1,5','CYKY-J 4×1,5','CYKY-J 5×1,5','Neurčený'];
function openSwitchWizard(){
  if(!img&&!manual){message('Nejprve nahrajte nebo vytvořte půdorys.');return}
  if(!meters){message('Nejprve nastavte měřítko.');return}
  updateSwitchSequence();$('switchDialog').showModal();
}
function updateSwitchSequence(){const types=switchSequence(Number($('switchCount').value));$('switchSequence').textContent=types?types.map(t=>t==='switch6'?'6':'7').join(' – ')+(types.length===1?' (samostatný přepínač)':''):'Zadejte 1 až 20 míst.'}
$('switchCount').oninput=updateSwitchSequence;$('switchWizardAgain').onclick=openSwitchWizard;
$('startSwitchWizard').onclick=e=>{
  e.preventDefault();const types=switchSequence(Number($('switchCount').value)),cable=$('switchCable').value;
  if(!types||!switchCableOptions.includes(cable))return;
  const junction=$('switchJunction').checked;$('switchDialog').close('chosen');setTool('switch6');switchPlan={types,cable,junction};
  $('showLighting').checked=true;render();drawPreview();message('Umístěte jednotlivá ovládací místa v pořadí.');
};
function switchPlanTypes(plan){return [...plan.types,...(plan.junction?['junction']:[])]}
function orthogonalControlPoints(a,b,mode='hv',via=null){
  const mid=mode==='vh'?(via===null?[{x:a.x,y:b.y}]:[{x:a.x,y:via},{x:b.x,y:via}]):(via===null?[{x:b.x,y:a.y}]:[{x:via,y:a.y},{x:via,y:b.y}]);
  const out=[{...a}];
  for(const p of mid)if(dist(out.at(-1),p)>1e-8&&dist(p,b)>1e-8)out.push(p);
  out.push({...b});return out;
}
function controlWallCrossings(points,segs){
  let count=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y;
    for(const s of segs){
      const sx=s.b.x-s.a.x,sy=s.b.y-s.a.y,det=dx*sy-dy*sx;
      if(Math.abs(det)<1e-9)continue;
      const rx=s.a.x-a.x,ry=s.a.y-a.y,t=(rx*sy-ry*sx)/det,u=(rx*dy-ry*dx)/det;
      if(t>1e-7&&t<1-1e-7&&u>=-1e-7&&u<=1+1e-7)count++;
    }
  }return count;
}
function preferredControlMode(a,b,segs){
  return controlWallCrossings(orthogonalControlPoints(a,b,'hv'),segs)<=controlWallCrossings(orthogonalControlPoints(a,b,'vh'),segs)?'hv':'vh';
}
function buildSwitchGroup(plan,points,lastId,wallSegments=[]){
  const types=switchPlanTypes(plan);if(points.length!==types.length)throw Error('Neúplná skupina.');
  const components=types.map((type,i)=>({id:++lastId,type,p:{x:points[i].x,y:points[i].y}}));
  const links=[];
  for(let i=1;i<plan.types.length;i++){
    const a=components[i-1],b=components[i];
    const first={...a.p,componentId:a.id},last={...b.p,componentId:b.id},routeMode=preferredControlMode(first,last,wallSegments);
    links.push({id:++lastId,type:'route',kind:'lighting',controlLink:true,routeMode,routeVia:null,cable:plan.cable,vertical:0,points:orthogonalControlPoints(first,last,routeMode)});
  }
  return {items:[...components,...links],seq:lastId};
}
function placeSwitchGroup(p){
  if(pending.some(q=>dist(p,q)<1e-7)||items.some(a=>symbolTypes.includes(a.type)&&a.p&&dist(a.p,p)<1e-7)){message('V tomto bodě již je prvek. Zvolte jiné místo.');return}
  draftRedo=[];pending.push(p);
  if(pending.length===switchPlanTypes(switchPlan).length){
    const group=buildSwitchGroup(switchPlan,pending,seq,segments(items));recordChange();items.push(...group.items);seq=group.seq;pending=[];switchPlan=null;setTool('select');message('Skupina byla vložena. Propojovací kabely jsou předběžný odhad.');return;
  }
  render();drawPreview();
}
function updateSwitchReport(){
  const host=$('switchReport');host.replaceChildren();const add=t=>{const d=document.createElement('div');d.className='item';d.textContent=t;host.append(d)};
  const switches=items.filter(a=>a.type.startsWith('switch')),junctions=items.filter(a=>a.type==='junction'),links=items.filter(a=>a.controlLink===true);
  if(switches.length){add('Přístrojová krabice pro spínač: '+switches.length+' ks (typ ověřit)');for(const type of [...new Set(switches.map(a=>a.type))])add(labels[type]+': '+switches.filter(a=>a.type===type).length+' ks')}
  if(junctions.length)add('Samostatná odbočná krabice: '+junctions.length+' ks');
  if(links.length){add('Propojovací kabely ovládání – předběžně: '+fmt(links.reduce((n,a)=>n+(routeLength(a)||0),0))+' m s rezervou');add('Nezahrnuje automaticky přívod, svítidlo, propojení odbočné krabice ani svislé úseky. Ověřte skutečné vedení a počet žil.')}
  if(tool==='switch6')$('switchStatus').textContent=switchPlan?'Umístěte '+(pending.length+1)+' / '+switchPlanTypes(switchPlan).length+' · '+labels[switchPlanTypes(switchPlan)[pending.length]]:'Samostatný přepínač; pro více míst otevřete skupinu.';
}
function drawPreview(){
  const g=$('preview');g.replaceChildren();
  const r=Math.max(w,h)/125,ts=Math.max(7,r*1.2);
  const line=(a,b,color,width,dash)=>el('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:color,'stroke-width':width,'stroke-dasharray':dash||'none'},g);
  const label=(p,t)=>{el('text',{x:p.x,y:p.y-ts,fill:'#0369a1','font-size':ts,'font-weight':600,'text-anchor':'middle',stroke:'#fff','stroke-width':3,'paint-order':'stroke'},g).textContent=t};
  if(tool==='erase'){
    if(hoverPoint){const hit=eraseTarget(hoverPoint,items.filter(itemVisible),snapTolerance(),r,$('showGuides').checked?{w,h}:null);
      if(hit&&hit.points?.length){const ps=hit.points;if(ps.length===1)el('circle',{cx:ps[0].x,cy:ps[0].y,r:r*1.7,fill:'#ef444425',stroke:'#dc2626','stroke-width':Math.max(1,r*.18)},g);
      else for(let i=1;i<ps.length;i++)line(ps[i-1],ps[i],'#dc2626',Math.max(r*.55,hit.item.type==='wall'||hit.item.type==='room'?hit.item.thickness/10:0));}
    }return;
  }
  if(tool==='route'&&hoverPoint&&pending.length){
    const grid=manual?choosePoint(hoverPoint,'route').p:hoverPoint,next=routeWaypoint(hoverPoint,grid),p=next,hit=next.componentId!==undefined,auto=$('routeKind').value==='auto';
    const candidate=draftKind();
    const problem=auto?plannedRouteProblem([...pending,next]):null;
    const path=orthogonalRoutePoints([pending.at(-1),next]);
    if(problem){for(let i=1;i<path.length;i++)line(path[i-1],path[i],'#dc2626',1.5,'5 3')}
    else drawRoute({kind:Object.hasOwn(routeKinds,candidate)?candidate:'other',points:path},g);
    if(hit)el('circle',{cx:p.x,cy:p.y,r:r*1.45,fill:'none',stroke:problem?'#dc2626':'#0284c7','stroke-width':1.5,'vector-effect':'non-scaling-stroke'},g);
  }
  if(tool==='switch6'&&switchPlan&&hoverPoint){
    const type=switchPlanTypes(switchPlan)[pending.length],p=manual?choosePoint(hoverPoint,type).p:hoverPoint;
    if(type){drawSymbol({type,p},g,r);if(type!=='junction'&&pending.length)drawRoute({kind:'lighting',controlLink:true,points:orthogonalControlPoints(pending.at(-1),p,preferredControlMode(pending.at(-1),p,segments(items)))},g)}
  }
  if(!manual)return;
  if(tool==='guide'){
    const a=currentGuide();$('confirmGuide').disabled=!a;$('guideStatus').textContent=pending.length?(a?'Připraveno k vložení.':'Neplatná vzdálenost nebo směr.'):'Zvolte výchozí bod na plánu.';
    if(a)drawGuide(a,g,true);
  }
  if(['wall','room','dimension','guide','route',...symbolTypes].includes(tool)&&hoverPoint){const hit=choosePoint(hoverPoint,tool);if(hit&&dist(hoverPoint,hit.p)<=snapTolerance()){el('circle',{cx:hit.p.x,cy:hit.p.y,r:Math.max(2,r*.5),fill:'white',stroke:'#0284c7','stroke-width':Math.max(1,r*.16)},g)}}
  if(tool==='dimension'&&pending.length&&hoverPoint){const p=choosePoint(hoverPoint,tool).p;line(pending[0],p,'#0284c7',1,'4 2');label({x:(pending[0].x+p.x)/2,y:(pending[0].y+p.y)/2},Math.round(dist(pending[0],p)*10)+' mm')}
  if(['wall','room'].includes(tool)){
    if(!pending.length){$('liveMeasure').textContent='Zvolte počáteční bod.';return}
    const a=pending[0],p=hoverPoint?choosePoint(hoverPoint,tool).p:{x:a.x+10,y:a.y+10},b=geometryEnd(a,p);
    if(!b){$('liveMeasure').textContent='Zvolte platný rozměr.';return}
    const valid=b.x>=0&&b.y>=0&&b.x<=w&&b.y<=h,c=valid?'#0284c7':'#dc2626',th=Math.max(1,number('wallThickness')/10);
    if(tool==='wall'){line(a,b,c,th,'4 2');const t=Math.round(dist(a,b)*10)+' mm';label({x:(a.x+b.x)/2,y:(a.y+b.y)/2},t);$('liveMeasure').textContent=t}
    else{el('rect',{x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y),fill:'none',stroke:c,'stroke-width':th,'stroke-dasharray':'4 2'},g);const t=Math.round(Math.abs(a.x-b.x)*10)+' × '+Math.round(Math.abs(a.y-b.y)*10)+' mm';label({x:(a.x+b.x)/2,y:(a.y+b.y)/2},t);$('liveMeasure').textContent=t}
  }else if(hoverPoint&&['door','window'].includes(tool)){
    const hit=nearestSegment(hoverPoint,segments(items));if(!hit||hit.d>Math.max(12,hit.seg.th/2+6))return;
    const a=openingAt(hoverPoint,hit),seg=hit.seg,ux=(seg.b.x-seg.a.x)/hit.len,uy=(seg.b.y-seg.a.y)/hit.len,at=(t,n=0)=>({x:seg.a.x+ux*t-uy*n,y:seg.a.y+uy*t+ux*n});
    if(!Number.isFinite(a.width)||a.width<=0)return;
    const lo=a.pos-a.width/2,hi=a.pos+a.width/2,c=openingFits(a,seg,items)?'#0284c7':'#dc2626';
    line(at(lo),at(hi),c,Math.max(3,seg.th*.65));
    const parts=[0,lo,hi,hit.len],offset=-(seg.th/2+ts*2.2);
    for(let i=0;i<3;i++){const A=at(parts[i],offset),B=at(parts[i+1],offset);line(A,B,c,1);line(at(parts[i]),A,c,.7);line(at(parts[i+1]),B,c,.7);label(at((parts[i]+parts[i+1])/2,offset),Math.round((parts[i+1]-parts[i])*10)+' mm')}
    if(tool==='door'){const pivot=a.hinge==='start'?lo:hi,other=a.hinge==='start'?hi:lo,base=at(pivot),end=at(pivot,a.swing*a.width),closed=at(other),sweep=(a.hinge==='start'?a.swing:-a.swing)>0?1:0;line(base,end,c,2);el('path',{d:`M${closed.x} ${closed.y} A${a.width} ${a.width} 0 0 ${sweep} ${end.x} ${end.y}`,fill:'none',stroke:c,'stroke-width':1.5},g)}
  }
}
function confirmGeometry(){if(!pending.length||!['wall','room'].includes(tool))return;const a=pending[0],p=hoverPoint||{x:a.x+10,y:a.y+10};if(tool==='wall'&&!$('wallLength').value){message('Zadejte přesnou délku nebo klikněte na konec stěny.');return}if(tool==='room'&&(!$('roomWidth').value||!$('roomHeight').value)){message('Zadejte šířku i výšku nebo klikněte na konečný roh.');return}placePoint(p)}
$('confirmGeometry').onclick=confirmGeometry;
for(const id of ['wallLength','roomWidth','roomHeight','wallThickness','direction','orthogonal','doorWidth','windowWidth','hinge','swing','snap','snapNodes','guideOffset','guideDirection'])$(id).addEventListener('input',drawPreview);
// Klávesové zkratky používají fyzickou polohu klávesy, nezávisle na rozložení klávesnice.
function shortcutKey(e){
  if(/^Key[A-Z]$/.test(e.code||''))return e.code.slice(3).toLowerCase();
  if(!e.code||e.code==='Unidentified')return String(e.key||'').toLowerCase();
  return '';
}
document.addEventListener('keydown',e=>{const editing=e.target?.matches?.('input,textarea,select,[contenteditable=true]')||e.target?.isContentEditable;const key=shortcutKey(e)||String(e.key||'').toLowerCase();if(e.isComposing)return;if($('switchDialog').open||$('applianceDialog').open||$('loadDialog').open||$('lightingDialog').open||$('markingsDialog').open||$('circuitDialog').open)return;if(!editing&&!$('openingDialog').open&&(e.ctrlKey||e.metaKey)&&!e.altKey&&(key==='z'||key==='y')){e.preventDefault();if(key==='y'||e.shiftKey)redoAction();else undoAction();return}if(!editing&&manual&&!$('openingDialog').open&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&key==='g'){e.preventDefault();chooseTool('guide');drawPreview();return}if(!editing&&!$('openingDialog').open&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&key==='e'){e.preventDefault();chooseTool('erase');return}if(!editing&&!$('openingDialog').open&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&key==='v'){e.preventDefault();chooseTool('select');return}if(!editing&&key==='delete'&&selectedDimension){e.preventDefault();const d=dimensionViews.find(v=>v.key===selectedDimension);if(d)deleteSelectedDimension(d);return}if(!editing&&key==='delete'&&selectedId!==null){e.preventDefault();const a=items.find(x=>x.id===selectedId);if(a?.type==='room'&&selectedSide!==null){recordChange();const result=deleteRoomSide(items,a.id,selectedSide,seq);items=result.items;seq=result.seq;clearSelection()}else removeItem(selectedId);render();drawPreview();return}if($('switchDialog').open)return;if(e.key==='Escape'){unplacedId=null;switchPlan=null;cancelComponentDrag();dimensionDrag=null;clearSelection();pending=[];draftRedo=[];render();drawPreview();return}if(e.key==='Enter'&&!editing&&!$('openingDialog').open&&tool==='route'&&pending.length>=2){e.preventDefault();finishRoute();return}if(e.key==='Enter'&&tool==='guide'&&pending.length&&!$('openingDialog').open){e.preventDefault();addGuide();return}if(e.key==='Enter'&&['wallLength','roomWidth','roomHeight'].includes(document.activeElement.id)){e.preventDefault();confirmGeometry()}});
svg.addEventListener('pointermove',e=>{if(panMove(e))return;if(componentDrag){updateComponentDrag(e);return}if(dimensionDrag){dimensionDrag.current=Math.max(-100000,Math.min(100000,dimensionDragOffset(dimensionDrag.a,dimensionDrag.b,eventPoint(e),dimensionDrag.offset,dimensionDrag.start)));render();return}hoverPoint=eventPoint(e);if(dragOrigin&&!dragOrigin.started&&Math.hypot(e.clientX-dragOrigin.x,e.clientY-dragOrigin.y)>7){dragOrigin.started=true;placePoint(dragOrigin.p)}drawPreview()});
svg.addEventListener('pointerdown',e=>{if(panStart(e))return;if(e.button===0&&['dimMove','select'].includes(tool)){if(tool==='select'&&routeEventTarget(e))return;const p=eventPoint(e),key=e.target.getAttribute('data-dim-key');const target=tool==='select'?canvasTarget(p,key,componentIdFromEvent(e)):null;if(target?.item&&symbolTypes.includes(target.item.type)){const a=target.item;clearSelection();selectedId=a.id;componentDrag={id:a.id,type:a.type,pointerId:e.pointerId,origin:{...a.p},start:p,current:{...a.p},clientX:e.clientX,clientY:e.clientY,started:false};svg.setPointerCapture(e.pointerId);svg.style.cursor='grab';drawElectricalLayers();e.preventDefault();return}const hit=tool==='select'?target?.dimension:dimensionHit(p,key);if(hit){dimensionDrag={...hit,start:p,current:hit.offset};svg.setPointerCapture(e.pointerId);e.preventDefault()}return}if(e.button===0&&manual&&!pending.length&&['wall','room'].includes(tool))dragOrigin={p:eventPoint(e),x:e.clientX,y:e.clientY}});
svg.addEventListener('pointerup',e=>{if(panEnd(e))return;if(componentDrag){finishComponentDrag(e);return}if(dimensionDrag){const d=dimensionDrag;dimensionDrag=null;if(Math.abs(d.current-d.offset)>1e-6){recordChange();dimensionOffsets[d.key]=d.current}if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);render();if(tool==='select')selectDimension(dimensionViews.find(v=>v.key===d.key)||d);skipClick=true;setTimeout(()=>skipClick=false,0);return}if(!dragOrigin)return;const d=dragOrigin;dragOrigin=null;if(d.started||Math.hypot(e.clientX-d.x,e.clientY-d.y)>7){if(!d.started)placePoint(d.p);hoverPoint=eventPoint(e);if(pending.length)placePoint(hoverPoint);skipClick=true;setTimeout(()=>skipClick=false,0)}});
svg.addEventListener('pointercancel',e=>{if(panEnd(e))return;if(componentDrag){cancelComponentDrag();render();drawPreview()}if(dimensionDrag){dimensionDrag=null;render()}if(dragOrigin?.started){pending=[];render();drawPreview()}dragOrigin=null});svg.addEventListener('lostpointercapture',e=>{if(panDrag?.id===e.pointerId){panEnd(e);return}if(componentDrag?.pointerId===e.pointerId){cancelComponentDrag();render();drawPreview()}});svg.addEventListener('pointerleave',()=>{if(panDrag)return;if(dragOrigin){if(dragOrigin.started){pending=[];render();drawPreview()}dragOrigin=null}if(tool==='erase'){hoverPoint=null;drawPreview()}});
svg.addEventListener('click',e=>{if(panDrag||spacePan)return;if(unplacedId!==null){const a=items.find(a=>a.id===unplacedId);if(a&&!commitComponentMove(a.id,snapped(eventPoint(e)),a.rotation||0))return;unplacedId=null;render();return;}if(skipClick){skipClick=false;return}if(tool==='select'){const hit=routeEventTarget(e);if(hit){if(hit.corner!==null)flipRouteCorner(hit.a.id,hit.corner);else selectObject(hit.a.id);return}}hoverPoint=eventPoint(e);const id=tool==='route'?Number(e.target.closest?.('[data-component-id]')?.getAttribute('data-component-id')):0;placePoint(hoverPoint,id)});
function placePoint(p,clickedComponent=0){if(!img&&!manual){message('Nejprve nahrajte nebo vytvořte půdorys.');return}if(p.x<0||p.y<0||p.x>w||p.y>h)return;
if(tool==='dimMove')return;
if(tool==='erase'){eraseAt(p);return}
if(tool==='select'){const hit=canvasTarget(p);if(hit?.dimension)selectDimension(hit.dimension);else if(hit?.item)selectObject(hit.item.id,hit.side);else{clearSelection();render()}return}
const raw=p;const chosen=manual&&!['door','window'].includes(tool)?choosePoint(p,tool):{p,ref:null};p=chosen.p;
if(tool==='switch6'&&switchPlan){placeSwitchGroup(p);return}
if(tool==='guide'){if(!manual)return;draftRedo=[];pending=[p];render();drawPreview();$('guideOffset').focus();$('guideOffset').select();return}
if(tool==='door'||tool==='window'){
  const hit=nearestSegment(p,segments(items));
  if(!hit||hit.d>Math.max(12,hit.seg.th/2+6)){message('Klikněte blíže ke stěně.');return}
  const a=openingAt(p,hit);
  if(!openingFits(a,hit.seg,items)){message('Otvor se nevejde do stěny nebo se překrývá s jiným otvorem.');return}
  recordChange();seq++;items.push(a);showOpening(a.id);message('Otvor byl přidán. Upravte vlastnosti vpravo.');return;
}else if(tool==='dimension'){
  if(!pending.length){draftRedo=[];pending.push({...p,anchor:chosen.ref});render();return}
  if(!dist(pending[0],p)){message('Vyberte dva různé body.');return}
  recordChange();items.push({id:++seq,type:'dimension',points:[{x:pending[0].x,y:pending[0].y},p],anchors:[pending[0].anchor||null,chosen.ref]});pending=[];
}else if(tool==='wall'||tool==='room'){
  if(!manual)return;
  if(!pending.length){draftRedo=[];pending.push(p);render();if(tool==='wall')$('wallLength').focus();else $('roomWidth').focus();return}
  const a=pending[0],th=Number($('wallThickness').value);
  if(!Number.isFinite(th)||th<50||th>1000){message('Grafická tloušťka čáry musí být 50 až 1 000 mm.');return}
  const b=geometryEnd(a,p);
  if(!b||b.x<0||b.y<0||b.x>w||b.y>h){message('Neplatný rozměr nebo konec mimo pracovní plochu.');return}
  recordChange();items.push({id:++seq,type:tool,points:[a,b],thickness:th});pending=[];
  message(tool==='wall'?'Stěna byla přidána.':'Obdélník byl přidán.');$('wallLength').value='';$('roomWidth').value='';$('roomHeight').value='';if(['wallLength','roomWidth','roomHeight'].includes(document.activeElement?.id))document.activeElement.blur();
}else if(tool==='name'){
  const name=$('roomName').value.trim();if(!name){message('Zadejte název místnosti.');return}
  recordChange();items.push({id:++seq,type:'name',p,name});
}else if(tool==='scale'){draftRedo=[];pending.push(p);if(pending.length===2){let d=dist(...pending),k=number('known');if(d>0&&k>0){recordChange();meters=k/1000/d;calibration={points:[...pending],mm:k};message('Měřítko bylo nastaveno.')}else message('Zadejte kladnou vzdálenost a dva různé body.');pending=[]}}else if(tool==='route'){if(!meters){message('Nejprve nastavte měřítko.');return}if(!appendRoutePoint(raw,p,clickedComponent))return}else{const extra={};if(tool==='appliance'){if(!applianceDraft){openApplianceWizard();return}Object.assign(extra,JSON.parse(JSON.stringify(applianceDraft)));/* Značka vyjadřuje potřebu místnosti; fyzická vazba je volitelná ve vlastnostech. */}if(tool==='light'){const rawPower=$('lightPower').value.trim(),power=rawPower===''?null:Number(rawPower);if(power!==null&&(!Number.isFinite(power)||power<=0||power>100000)){message('Zadejte kladný příkon do 100 000 W.');return}extra.watts=power;try{extra.lumens=optionalNumber($('lightLumens'),10000000)}catch(e){message(e.message);return}}if(tool==='socket2')extra.mechanisms=Number($('socketConstruction').value);const count=Number($('placeCount').value);if(tool!=='panel'&&(!Number.isInteger(count)||count<1||count>100)){message('Zadejte počet 1 až 100.');return;}recordChange();for(let i=0;i<(tool==='panel'?1:count);i++)items.push({id:++seq,type:tool,p:{...p},...JSON.parse(JSON.stringify(extra))});if(tool==='appliance'){offerApplianceConnection(items.at(-1));}if(tool==='light'&&extra.watts===null)message('Svítidlo vloženo bez známého příkonu.')}render();drawPreview()}
$('finish').onclick=finishRoute;$('undo').onclick=undoAction;$('redo').onclick=redoAction;$('cancel').onclick=()=>{pending=[];draftRedo=[];render();drawPreview()};$('reserve').oninput=render;$('showGaps').onchange=render;$('restoreHiddenDimensions').onclick=()=>{if(!hiddenDimensions.size)return;recordChange();hiddenDimensions.clear();render()};$('resetDimensions').onclick=()=>{if(!Object.keys(dimensionOffsets).length)return;recordChange();dimensionOffsets=Object.create(null);render()};$('showAreas').onchange=render;$('known').onchange=()=>{if(!manual&&calibration&&number('known')>0&&calibration.mm!==number('known')){recordChange();calibration.mm=number('known');meters=calibration.mm/1000/dist(...calibration.points);render()}};
const routeKinds={lighting:{label:'Světelná',color:'#334155',dash:''},socket:{label:'Zásuvková',color:'#334155',dash:'8 5'},fixed:{label:'Silový vývod / 400 V',color:'#0f766e',dash:'12 4'},data:{label:'Datová',color:'#0369a1',dash:'1 5'},other:{label:'Ostatní / neurčená',color:'#64748b',dash:'10 4 2 4'}};
const routeFilter={lighting:'showLighting',socket:'showSockets',fixed:'showOther',data:'showData',other:'showOther'};
const symbolTypes=['appliance','outlet','socket','socket2','socket3','socket400','data1','data2','tv','light','switch1','switch5','switch6','switch7','switch66','junction','panel'];
function routeCategory(a){return Object.hasOwn(routeKinds,a.kind)?a.kind:'other'}
function routeVisible(a){return $(routeFilter[routeCategory(a)]).checked}
function itemVisible(a){if(a.type==='route')return routeVisible(a);if(a.type==='guide')return $('showGuides').checked;if(a.type==='dimension')return $('allDimensions').checked&&$('manualDimensions').checked;if(architectural(a))return true;if(a.type==='appliance')return $('showAppliances').checked;return $('showElements').checked}
function dimensionVisible(category){return $('allDimensions').checked&&$(category==='wall'?'autoDimensions':category==='door'?'doorDimensions':category==='window'?'windowDimensions':'manualDimensions').checked}
function drawRoute(a,g){const st=routeKinds[routeCategory(a)],points=a.points.map(p=>p.x+','+p.y).join(' ');if(a.id&&tool==='select'){if(a.id===selectedId)el('polyline',{points,fill:'none',stroke:'#38bdf8','stroke-opacity':.35,'stroke-width':7,'vector-effect':'non-scaling-stroke','pointer-events':'none'},g);el('polyline',{points,fill:'none',stroke:'transparent','stroke-width':a.displayColor?4:12,'vector-effect':'non-scaling-stroke','data-route-id':a.id,'pointer-events':'stroke',cursor:'pointer'},g)}el('polyline',{points,'data-route-id':a.id||'',fill:'none',opacity:a.id&&focusedCircuitId!==null&&(!a.circuit||CircuitEngine.routePlanId(a)!==focusedCircuitId)?0.22:1,stroke:a.displayColor||(a.controlLink?'#7c3aed':st.color),'stroke-width':1.7,'stroke-dasharray':st.dash||'none','stroke-linecap':a.kind==='data'?'round':'butt','stroke-linejoin':'round','vector-effect':'non-scaling-stroke'},g)}
function drawSymbol(a,g,r,markings=$('showMarkings').checked){
  const {x,y}=a.p,group=el('g',{'data-component-id':a.id||'',transform:`translate(${x} ${y}) rotate(${a.rotation||0}) scale(${r/10})`},g),c='#1e293b';
  if(a.id&&tool==='select')el('rect',{x:-19,y:-19,width:38,height:40,fill:'transparent','pointer-events':'all',cursor:'grab'},group);
  const path=d=>el('path',{d,stroke:c,'stroke-width':1.5,'stroke-linecap':'round','stroke-linejoin':'round',fill:'none'},group);
  const circle=(cx,cy,rr,fill='white')=>el('circle',{cx,cy,r:rr,stroke:c,'stroke-width':1.5,fill},group);
  const text=(x,y,t,size=8)=>{el('text',{x,y,fill:c,'font-size':size,'font-weight':600,'text-anchor':'middle',stroke:'white','stroke-width':1.2,'paint-order':'stroke'},group).textContent=t};
  if(a.type==='appliance'){el('rect',{x:-13,y:-10,width:26,height:20,rx:3,fill:'#f0fdfa',stroke:'#0f766e','stroke-width':1.4},group);text(0,3,'SP',8);if(a.id){text(0,20,(a.name||'Spotřebič').slice(0,18),7);if(markings)text(0,29,(a.powerW??(a.area&&a.density?a.area*a.density:null)??'?')+' W · '+a.mode+'~',7)}}else if(a.type==='outlet'){circle(0,0,6);path('M-4 -4 L4 4 M0 6 V12');text(11,12,'V',7)}else if(['socket','socket2','socket3','socket400'].includes(a.type)){
    path('M0 -14 V0 M-9 9 A9 9 0 0 1 9 9 M-9 0 H9');
    if(a.type==='socket2'||a.type==='socket3'){path('M0 7 L10 -5');text(13,-7,a.type==='socket2'?'2':'3')}
    if(a.type==='socket400')text(15,-7,'400 V',7);
  }else if(['data1','data2','tv'].includes(a.type)){
    path('M0 -14 V0 M-8 8 V0 H8 V8');
    text(0,17,a.type==='tv'?'TV':a.type==='data2'?'2× RJ45':'RJ45',7);
  }else if(a.type==='light'){circle(0,0,8);path('M-5.5 -5.5 L5.5 5.5 M5.5 -5.5 L-5.5 5.5')}
  else if(a.type==='switch66'){
    for(const dx of [-5,5]){circle(dx,0,3);path(`M${dx+2} -2 L${dx+8} -11 L${dx+11} -8 M${dx-2} 2 L${dx-8} 11 L${dx-11} 8`)}text(0,18,'6+6',7);
  }else if(a.type.startsWith('switch')){
    circle(0,0,4.5);
    const arms=a.type==='switch1'?[[1,-1]]:a.type==='switch5'?[[-1,-1],[1,-1]]:a.type==='switch6'?[[1,-1],[-1,1]]:[[1,-1],[-1,-1],[1,1],[-1,1]];
    for(const [sx,sy] of arms){path(`M${sx*2.5} ${sy*3.7} L${sx*8} ${sy*13}${a.type==='switch1'?'':` L${sx*12} ${sy*10.5}`}`)}
    text(12,12,a.type==='switch66'?'6+6':a.type.slice(-1),7);
  }else if(a.type==='junction'){circle(0,0,7);circle(0,0,1.8,c)}
  else if(a.type==='panel'){el('rect',{x:-13,y:-8,width:26,height:16,stroke:c,'stroke-width':1.5,fill:'white'},group);el('rect',{x:-13,y:-8,width:7,height:16,fill:c},group);text(3,3,'R',8)}
}
function buildLegend(){
 const host=$('electroLegend');host.replaceChildren();
 for(const type of symbolTypes){const row=document.createElement('div');row.className='legendRow';const icon=el('svg',{viewBox:'-27 -23 54 46','aria-hidden':'true'},row);drawSymbol({type,p:{x:0,y:0}},icon,10);const label=document.createElement('span');label.textContent=labels[type];row.append(label);host.append(row)}
 for(const [kind,style] of Object.entries(routeKinds)){const row=document.createElement('div');row.className='legendRow';const icon=el('svg',{viewBox:'0 0 52 34','aria-hidden':'true'},row);drawRoute({kind,points:[{x:4,y:17},{x:48,y:17}]},icon);const label=document.createElement('span');label.textContent=style.label+' trasa';row.append(label);host.append(row)}
}
const dimensionFilterIds=['autoDimensions','doorDimensions','windowDimensions','manualDimensions'];
function currentViewMode(state){
 const allRoutes=state.routes.every(Boolean),noRoutes=state.routes.every(x=>!x),allDims=state.dimensions.every(Boolean);
 if(state.master&&state.guides&&allDims&&!state.elements&&!state.appliances&&noRoutes)return 'plan';
 if(!state.master&&!state.guides&&state.elements&&state.appliances&&allRoutes)return 'electric';
 if(state.master&&state.guides&&allDims&&state.elements&&state.appliances&&allRoutes)return 'all';
 return 'custom';
}
function syncViewMode(){
 const master=$('allDimensions').checked;
 const mode=currentViewMode({master,guides:$('showGuides').checked,elements:$('showElements').checked,appliances:$('showAppliances').checked,routes:Object.values(routeFilter).map(id=>$(id).checked),dimensions:dimensionFilterIds.map(id=>$(id).checked)});
 for(const [key,id] of [['plan','planView'],['electric','electricView'],['all','allView']]){
   $(id).setAttribute('aria-pressed',String(mode===key));$(id).classList.toggle('active',mode===key);
 }
 const status=$('viewModeStatus');status.textContent='Režim: '+({plan:'Půdorys',electric:'Elektro',all:'Vše',custom:'Vlastní'})[mode];status.setAttribute('data-custom',String(mode==='custom'));
 for(const id of dimensionFilterIds)$(id).disabled=!master;
}
function viewPreset(mode){
 if(mode==='plan'&&tool==='appliance')setTool('select');if(mode==='plan'&&items.some(a=>a.id===selectedId&&a.type==='appliance'))clearSelection();
 $('allDimensions').checked=mode!=='electric';$('showGuides').checked=mode!=='electric';$('showElements').checked=mode!=='plan';$('showAppliances').checked=mode!=='plan';
 for(const id of Object.values(routeFilter))$(id).checked=mode!=='plan';
 if(mode!=='electric')for(const id of dimensionFilterIds)$(id).checked=true;
 render();drawPreview();
}
$('planView').onclick=()=>viewPreset('plan');$('electricView').onclick=()=>viewPreset('electric');$('allView').onclick=()=>viewPreset('all');
$('showAppliances').onchange=()=>{if(!$('showAppliances').checked){if(tool==='appliance')setTool('select');if(items.some(a=>a.id===selectedId&&a.type==='appliance'))clearSelection()}render();drawPreview()};
for(const id of ['allDimensions','autoDimensions','doorDimensions','windowDimensions','manualDimensions','showElements',...Object.values(routeFilter)])$(id).onchange=()=>{render();drawPreview()};
$('routeKind').onchange=()=>{const k=$('routeKind').value;if(k==='auto'){$('showElements').checked=true;$('showLighting').checked=true;$('showSockets').checked=true;$('showOther').checked=true;selectCable(activeCircuit()?.cable||'Neurčený')}else{if(k==='lighting')$('cable').value='CYKY-J 3×1,5';if(k==='socket')$('cable').value='CYKY-J 3×2,5';if(k==='data')$('cable').value='UTP Cat 6';$(routeFilter[k]).checked=true}render();drawPreview()};
const socketTypes=['socket','socket2','socket3'];
function componentCategory(a){if(socketTypes.includes(a.type))return 'socket';if(['outlet','socket400'].includes(a.type))return 'fixed';if(a.type==='light'||a.type.startsWith('switch'))return 'lighting';if(a.type==='panel'||a.type==='junction')return null;return 'unsupported'}
function socketOutlets(a){return a.type==='socket'?1:a.type==='socket2'?(a.mechanisms===1?1:2):a.type==='socket3'?3:0}
function socketHoles(a){return a.type==='socket'?1:a.type==='socket2'?2:a.type==='socket3'?3:0}
function routeComponents(points,list){const map=new Map(list.map(a=>[a.id,a]));return [...new Set(points.map(p=>p.componentId).filter(id=>id!==undefined))].map(id=>map.get(id)).filter(Boolean)}
function circuitStats(points,list){
  const cs=routeComponents(points,list),types=new Set(cs.map(componentCategory).filter(Boolean)),lights=cs.filter(a=>a.type==='light');
  return {kind:types.size===1?[...types][0]:types.size?'mixed':null,outlets:cs.reduce((n,a)=>n+socketOutlets(a),0),holes:cs.reduce((n,a)=>n+socketHoles(a),0),lights:lights.length,watts:lights.reduce((n,a)=>n+(lightValues(a,lightingSettings.eff).w??0),0),estimated:lights.filter(a=>lightValues(a,lightingSettings.eff).wEstimated).length,unknown:lights.filter(a=>lightValues(a,lightingSettings.eff).w===null).length};
}
function circuitProblem(points,list,routeId=null,finished=false){
  const map=new Map(list.map(a=>[a.id,a])),first=map.get(points[0]?.componentId);
  if(first?.type!=='panel')return 'Začněte kliknutím na rozvaděč.';
  const seen=new Set();
  for(const [i,p] of points.entries()){
    if(p.componentId===undefined)continue;
    const a=map.get(p.componentId);
    if(!a||!a.p||!symbolTypes.includes(a.type)||a.type==='appliance'||dist(a.p,p)>1e-6)return 'Neplatná vazba na prvek.';
    if(seen.has(a.id))return 'Prvek je již v této trase.';
    seen.add(a.id);
    if(i>0&&a.type==='panel')return 'Další rozvaděč do tohoto okruhu nepatří.';
    if(a.type!=='panel'&&list.some(t=>t.type==='route'&&t.circuit===true&&t.id!==routeId&&t.points.some(q=>q.componentId===a.id)))return 'Prvek je již připojen k jinému okruhu.';
  }
  const refs=points.filter(p=>p.componentId!==undefined).map(p=>p.componentId);
  for(let i=1;i<refs.length;i++)if(list.some(t=>t.type==='route'&&t.controlLink===true&&t.points[0].componentId===refs[i-1]&&t.points.at(-1).componentId===refs[i]||t.type==='route'&&t.controlLink===true&&t.points[0].componentId===refs[i]&&t.points.at(-1).componentId===refs[i-1]))return 'Propojovací kabel mezi těmito přepínači již existuje. Nekreslete ho podruhé.';
  const stats=circuitStats(points,list);
  if(stats.kind==='fixed'&&routeComponents(points,list).filter(a=>['outlet','socket400'].includes(a.type)).length>1)return 'Silový vývod / 400 V: zakreslete samostatný okruh pro každý bod.';
  if(stats.kind==='unsupported'||stats.kind==='mixed')return 'Nemíchejte zásuvkové, světelné a jiné prvky v tomto okruhu.';
  if(stats.outlets>10)return 'Překročen limit 10 zásuvkových vývodů. Vytvořte další okruh.';
  if(finished&&(!['lighting','socket','fixed'].includes(stats.kind)||points.length<2||points.at(-1).componentId===undefined))return 'Ukončete okruh na připojeném prvku.';
  return null;
}
function componentHit(p,explicit=0){
  const cs=items.filter(a=>symbolTypes.includes(a.type)&&a.p&&a.type!=='appliance'&&itemVisible(a));
  return cs.find(a=>a.id===explicit)||cs.map(a=>({a,d:dist(p,a.p)})).filter(x=>x.d<=snapTolerance()).sort((a,b)=>a.d-b.d)[0]?.a||null;
}
function draftKind(){return $('routeKind').value==='auto'?(activeCircuit()?.kind||'other'):$('routeKind').value}
function routeWaypoint(raw,grid,explicit=0){
  const auto=$('routeKind').value==='auto',hit=auto?componentHit(raw,explicit):null;
  const p=hit?{...hit.p,componentId:hit.id}:{x:grid.x,y:grid.y};
  if(pending.length){
    const choice=$('routeCorner').value;
    p.corner=choice==='hv'||choice==='vh'?choice:preferredControlMode(pending.at(-1),p,segments(items));
  }
  return p;
}
function legacyRouteWaypoints(a,segs){
  return a.points.map((p,i)=>({x:p.x,y:p.y,...(a.circuit&&p.componentId!==undefined?{componentId:p.componentId}:{}),...(i?{corner:preferredControlMode(a.points[i-1],p,segs)}:{})}));
}
function routeCorners(a){
  if(!Array.isArray(a.waypoints))return [];
  const result=[];
  for(let i=1;i<a.waypoints.length;i++){
    const p=a.waypoints[i-1],q=a.waypoints[i];
    if(p.x===q.x||p.y===q.y)continue;
    const hv=q.corner!=='vh';
    result.push({index:i,point:hv?{x:q.x,y:p.y}:{x:p.x,y:q.y},alternative:hv?{x:p.x,y:q.y}:{x:q.x,y:p.y}});
  }
  return result;
}
function flippedRouteCorner(a,index){
  if(!routeCorners(a).some(c=>c.index===index))return null;
  const waypoints=a.waypoints.map((p,i)=>i===index?{...p,corner:p.corner==='vh'?'hv':'vh'}:{...p});
  return {...a,waypoints,points:orthogonalRoutePoints(waypoints)};
}
function flipRouteCorner(id,index){
  const a=items.find(x=>x.id===id&&x.type==='route'),next=a&&flippedRouteCorner(a,index);
  if(!next||!itemVisible(a))return false;
  if(a.circuit&&circuitProblem(next.points,items,a.id,true))return false;
  recordChange();items=items.map(x=>x.id===id?next:x);selectObject(id);drawPreview();
  message('Roh byl přehozen. Ostatní body a vazby zůstaly zachovány.');return true;
}
function orthogonalRoutePoints(waypoints){
  if(!waypoints.length)return [];
  const clean=p=>({x:p.x,y:p.y,...(p.componentId===undefined?{}:{componentId:p.componentId})});
  const out=[clean(waypoints[0])];
  for(let i=1;i<waypoints.length;i++){
    const a=clean(waypoints[i-1]),b=clean(waypoints[i]);
    out.push(...orthogonalControlPoints(a,b,waypoints[i].corner||'hv').slice(1));
  }
  return out;
}
$('routeCorner').onchange=drawPreview;
function appendRoutePoint(raw,grid,explicit){
  const auto=$('routeKind').value==='auto',p=routeWaypoint(raw,grid,explicit);
  if(pending.length&&dist(p,pending.at(-1))<1e-9){message('Zvolte jiný bod trasy.');return false}
  const before=draftKind(),next=[...pending,p],problem=auto?plannedRouteProblem(next):null;
  if(problem){message(problem);return false}
  draftRedo=[];pending.push(p);
  const after=draftKind();
  if(auto&&after!==before&&after==='socket'&&$('cable').value==='Neurčený')$('cable').value='CYKY-J 3×2,5';
  if(auto&&['lighting','fixed'].includes(after)&&before==='other')$('cable').value='Neurčený';
  message(auto?'Přidejte další prvek nebo lomový bod, případně dokončete okruh (Enter).':'Přidejte lomový bod nebo dokončete trasu (Enter).');return true;
}
function finishRoute(){
  if(tool!=='route'||pending.length<2)return;
  const auto=$('routeKind').value==='auto',kind=draftKind();
  const raw=$('vertical').value.trim(),vertical=raw===''?0:Number(raw),cable=$('cable').value.trim();
  if(!Number.isFinite(vertical)||vertical<0){message('Svislé úseky musejí být nezáporná délka v metrech.');return}
  if(!cable){message('Vyberte typ kabelu.');return}
  if(auto){const problem=plannedRouteProblem(pending,true);if(problem){message(problem);return}}
  const c=activeCircuit();recordChange();if(auto)c.cable=cable;items.push({id:++seq,type:'route',points:orthogonalRoutePoints(pending),waypoints:pending.map(p=>({...p})),kind,cable,vertical,...(auto?{circuit:true,circuitId:c.id}:{})});pending=[];render();drawPreview();message(auto?'Okruh byl uložen.':'Trasa byla uložena.');
}
function updateCircuitReport(){
  syncCircuitPicker();updateCircuitDesign();
  const host=$('circuitReport');host.replaceChildren();
  const add=(t)=>{const d=document.createElement('div');d.className='item';d.textContent=t;host.append(d)};
  const balance=getLoadBalance();for(const c of circuits){
    const cov=CircuitEngine.coverage(c,items),g=balance.groups.find(x=>x.circuitId===c.id);
    add(CircuitEngine.mark(c)+' · '+c.name+' · '+fmt(g?.designW||0)+' W · '+(cov.routes.length?cov.done.length+'/'+c.pointIds.length+' bodů · '+fmt(g?.lengthM||0)+' m':'Bez trasy'));
  }
  if(!circuits.length)add('Nejprve vytvořte okruhy.');editorButton(host,'Návrh okruhů a tras',()=>{$('openCircuits').click()});
  const lights=items.filter(a=>a.type==='light'),known=lights.reduce((n,a)=>n+(lightValues(a,lightingSettings.eff).w??0),0),estimated=lights.some(a=>lightValues(a,lightingSettings.eff).wEstimated),unknown=lights.filter(a=>lightValues(a,lightingSettings.eff).w===null).length;
  if(lights.length)add('Osvětlení celkem: '+fmt(known)+' W'+(estimated?' (část odhad)':'')+(unknown?' + '+unknown+' neznámých příkonů':''));
  $('routeKind').disabled=tool==='route'&&pending.length>0;$('routeCircuit').disabled=$('routeKind').disabled;
  if(tool==='route'){
    const st=circuitStats(pending,items),auto=$('routeKind').value==='auto';
    const c=activeCircuit();$('circuitDraft').textContent=!auto?'Ruční trasa bez kontroly okruhu.':!c?'Vyberte nebo navrhněte okruh.':CircuitEngine.mark(c)+' · '+c.name+' · '+(pending.filter(p=>c.pointIds.includes(p.componentId)).length)+'/'+c.pointIds.length+' bodů';

    $('finish').textContent='Dokončit trasu';
    $('finish').disabled=pending.length<2;
  }
}
function drawRouteCornerHandles(a,g,r){
  for(const c of routeCorners(a)){
    const h=el('circle',{cx:c.point.x,cy:c.point.y,r:r*.54,fill:'#fff',stroke:'#0369a1','stroke-width':2,'vector-effect':'non-scaling-stroke','data-route-id':a.id,'data-route-corner':c.index,cursor:'pointer','pointer-events':'all'},g);
    el('title',{},h).textContent='Přehodit roh '+c.index+' – klikněte';
  }
}
function routeEventTarget(e){
 const node=e.target.closest?.('[data-route-id]');if(!node)return null;
 const id=Number(node.getAttribute('data-route-id')),a=items.find(x=>x.id===id&&x.type==='route'&&itemVisible(x));
 if(!a)return null;
 const raw=node.getAttribute('data-route-corner');
 return {a,corner:raw==null?null:Number(raw)};
}
const markingPrefixes={panel:'R',socket:'Z',socket2:'Z',socket3:'Z',socket400:'Z',light:'SV',switch1:'VP',switch5:'VP',switch6:'VP',switch7:'VP',switch66:'VP',junction:'KR',outlet:'V',appliance:'SP',data1:'D',data2:'D',tv:'TV',route:'K'};
function elementMark(a){return a?.id&&Object.hasOwn(markingPrefixes,a.type)?markingPrefixes[a.type]+'-'+a.id:''}
function circuitMark(a){return a?.circuit?CircuitEngine.mark({id:CircuitEngine.routePlanId(a),kind:a.kind}):''}
function drawMarking(a,g,r){
 const mark=elementMark(a);if(!mark||!$('showMarkings').checked)return;
 let x,y;
 if(a.type==='route'){
  let best=null,len=0;for(let i=1;i<a.points.length;i++){const p=a.points[i-1],q=a.points[i],d=dist(p,q);if(d>len){len=d;best=[p,q]}}
  if(!best)return;const [p,q]=best;x=(p.x+q.x)/2;y=(p.y+q.y)/2-r*.65;
 }else{x=a.p.x+r*1.5;y=a.p.y-r*1.45}
 el('text',{x,y,fill:'#075985','font-size':Math.max(5,r*.8),'font-weight':600,'text-anchor':a.type==='route'?'middle':'start',stroke:'#fff','stroke-width':Math.max(1,r*.18),'paint-order':'stroke','stroke-linejoin':'round','pointer-events':'none'},g).textContent=mark;
}
function markingRows(list,length=()=>null){
 const map=new Map(list.map(a=>[a.id,a])),memberships=new Map();
 for(const c of circuits)for(const id of new Set([...c.pointIds,...c.applianceIds,...(c.panelId==null?[]:[c.panelId]),...list.filter(a=>a.type==='appliance'&&c.pointIds.includes(a.connectionPointId)).map(a=>a.id)])){if(!memberships.has(id))memberships.set(id,[]);memberships.get(id).push(CircuitEngine.mark(c))}
 return list.filter(a=>elementMark(a)).map(a=>{
  const route=a.type==='route',refs=route?a.points.map(p=>p.componentId).filter(id=>id!=null):[];
  return {id:a.id,mark:elementMark(a),type:a.name||labels[a.type],circuit:route?circuitMark(a):(memberships.get(a.id)||[]).join(', '),cable:route?a.cable:'',from:route?elementMark(map.get(a.points[0]?.componentId)):'',to:route?elementMark(map.get(a.points.at(-1)?.componentId)):'',via:route?refs.slice(1,-1).map(id=>elementMark(map.get(id))).filter(Boolean).join(' → '):'',lengthM:route?length(a):null};
 });
}
function markingCSV(rows){
 const escape=v=>{let t=String(v??'');if(/^[=+@\-]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"'};
 return '\uFEFF'+[['Označení','Prvek','Okruh','Kabel','Od','Do','Přes','Délka s rezervou (m)'],...rows.map(r=>[r.mark,r.type,r.circuit,r.cable,r.from,r.to,r.via,r.lengthM==null?'':r.lengthM.toFixed(2).replace('.',',')])].map(row=>row.map(escape).join(';')).join('\r\n');
}
function updateMarkings(){
 if(!$('markingsDialog').open)return;
 const host=$('markingsReport');host.replaceChildren();const rows=markingRows(items,routeLength);
 for(const isCable of [true,false]){
  const title=document.createElement('h3');title.textContent=isCable?'Kabely':'Elektroinstalační prvky a spotřebiče';host.append(title);
  const table=document.createElement('table');table.className='markingTable';host.append(table);
  const tr=document.createElement('tr');table.append(tr);
  for(const label of isCable?['Označení','Okruh','Kabel','Od → do','Délka (m)','']:['Označení','Prvek','Okruh','']){const th=document.createElement('th');th.textContent=label;tr.append(th)}
  for(const r of rows.filter(x=>x.mark.startsWith('K-')===isCable)){
   const row=document.createElement('tr');table.append(row);
   const vals=isCable?[r.mark,r.circuit||'—',r.cable,(r.from||'neurčeno')+' → '+(r.to||'neurčeno')+(r.via?' · přes '+r.via:''),r.lengthM==null?'—':fmt(r.lengthM)]:[r.mark,r.type,r.circuit||'—'];
   for(const v of vals){const td=document.createElement('td');td.textContent=v;row.append(td)}
   const td=document.createElement('td'),b=document.createElement('button');b.type='button';b.textContent='Zobrazit';b.onclick=()=>{$('markingsDialog').close();const a=items.find(x=>x.id===r.id);if(!a)return;if(a.type==='route')$(routeFilter[routeCategory(a)]).checked=true;else if(a.type==='appliance')$('showAppliances').checked=true;else $('showElements').checked=true;$('showMarkings').checked=true;selectObject(a.id)};td.append(b);row.append(td);
  }
 }
}
$('openMarkings').onclick=()=>{$('markingsDialog').showModal();updateMarkings()};
$('closeMarkings').onclick=()=>$('markingsDialog').close();
$('exportMarkings').onclick=()=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([markingCSV(markingRows(items,routeLength))],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='elektroplan-oznaceni.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$('showMarkings').onchange=()=>{render();drawPreview()};
function drawElectricalLayers(){
  if(focusedCircuitId!==null&&!circuits.some(c=>c.id===focusedCircuitId))focusedCircuitId=null;
  const rg=$('routeLayer'),eg=$('elementLayer'),r=Math.max(w,h)/125;rg.replaceChildren();eg.replaceChildren();
  const d=componentDrag?.started?componentDrag:null;
  const displayed=d?moveComponentData(items,d.id,d.current,items.find(a=>a.id===d.id)?.rotation||0):items;
  const visibleRoutes=displayed.filter(a=>a.type==='route'&&itemVisible(a));
  const separated=$('separateRoutes').checked,shared=CircuitEngine.sharedSegments(visibleRoutes);if(separated)drawSeparatedRoutes(visibleRoutes,shared,rg,r);
  const active=tool==='route'&&$('routeKind').value==='auto'?activeCircuit():circuits.find(c=>c.id===focusedCircuitId)||null;$('clearCircuitFocus').hidden=!circuits.some(c=>c.id===focusedCircuitId);
  for(const a of displayed){
    if(architectural(a)||!itemVisible(a)||TopologyEngine.logical(a)&&!a.p)continue;
    if(a.type==='route'){if(!separated)drawRoute(a,rg);drawMarking(a,rg,r)}
    else{
      if(a.id===selectedId)el('rect',{x:a.p.x-r*1.8,y:a.p.y-r*1.8,width:r*3.6,height:r*3.6,rx:r*.25,fill:'#e0f2fe','fill-opacity':.55,stroke:'#0284c7','stroke-width':1,'vector-effect':'non-scaling-stroke','pointer-events':'none'},eg);
      if(active&&(active.pointIds.includes(a.id)||active.applianceIds.includes(a.id)||a.type==='appliance'&&active.pointIds.includes(a.connectionPointId)||active.panelId===a.id)){const done=pending.some(p=>p.componentId===a.id)||CircuitEngine.coverage(active,displayed).done.includes(a.id);el('circle',{cx:a.p.x,cy:a.p.y,r:r*1.65,fill:'none',stroke:done?'#15803d':'#d97706','stroke-width':2,'vector-effect':'non-scaling-stroke','pointer-events':'none'},eg)}
      drawSymbol(a,eg,r);drawMarking(a,eg,r);
    }
  }
  const quantities=new Map();for(const a of displayed.filter(a=>a.p&&symbolTypes.includes(a.type)&&itemVisible(a))){const key=[a.type,a.p.x,a.p.y,a.rotation||0,a.template||'',a.powerW??'',a.watts??''].join(':');if(!quantities.has(key))quantities.set(key,{a,n:0});quantities.get(key).n++;}for(const {a,n} of quantities.values())if(n>1)el('text',{x:a.p.x+r*1.4,y:a.p.y-r*1.5,fill:'#0369a1','font-size':r*1.2,'font-weight':700,stroke:'#fff','stroke-width':2,'paint-order':'stroke','pointer-events':'none'},eg).textContent='×'+n;
  if(tool==='select'){const a=displayed.find(x=>x.id===selectedId&&x.type==='route'&&itemVisible(x));if(a)drawRouteCornerHandles(a,rg,r)}
}
function drawDraftElectrical(){const rg=$('routeLayer'),r=Math.max(w,h)/125;if(tool==='switch6'&&switchPlan){const types=switchPlanTypes(switchPlan);for(let i=0;i<pending.length;i++){drawSymbol({type:types[i],p:pending[i]},$('elementLayer'),r);if(i>0&&i<switchPlan.types.length)drawRoute({kind:'lighting',controlLink:true,points:orthogonalControlPoints(pending[i-1],pending[i],preferredControlMode(pending[i-1],pending[i],segments(items)))},rg)}}if(tool==='route'&&pending.length>1)drawRoute({kind:draftKind(),points:orthogonalRoutePoints(pending)},rg);}
function routeLength(a){return meters===null?null:(a.points.slice(1).reduce((s,p,i)=>s+dist(p,a.points[i]),0)*meters+a.vertical)*(1+number('reserve')/100)}function render(){projectRooms();initRouteReviews();queueAutosave();updateSharedReport();updateMarkings();updateLoadReport();if(!manual){updateLightingReport(null);updateConnectionReport()}syncViewMode();historyButtons();updateCircuitReport();updateSwitchReport();$('restoreHiddenDimensions').textContent='Zobrazit skryté kóty ('+hiddenDimensions.size+')';$('restoreHiddenDimensions').disabled=!hiddenDimensions.size;dimensionViews=[];$('dimensionLayer').replaceChildren();const guides=$('guides');guides.replaceChildren();if(manual&&$('showGuides').checked)for(const a of items.filter(x=>x.type==='guide'))drawGuide(a,guides);$('clearGuides').disabled=!items.some(a=>a.type==='guide');$('confirmGuide').disabled=tool!=='guide'||!currentGuide();let g=$('drawing'),arch=$('architecture');g.replaceChildren();arch.replaceChildren();const r=Math.max(w,h)/125;function poly(points,color,dashed=false){if(points.length>1)el('polyline',{points:points.map(p=>`${p.x},${p.y}`).join(' '),fill:'none',stroke:color,'stroke-width':r*.25,'stroke-dasharray':dashed?`${r} ${r*.5}`:'none'},g)}if(manual){
  const textSize=Math.max(6,r*1.2),segs=segments(items),result=projectRooms(segs),openings=items.filter(a=>a.type==='door'||a.type==='window');updateConnectionReport(result,segs);
  const label=(x,y,t,color='#475569')=>{el('text',{x,y,fill:color,'font-size':textSize,'text-anchor':'middle','paint-order':'stroke',stroke:'#fff','stroke-width':1.6,'stroke-linejoin':'round'},arch).textContent=t};
  const line=(p,q,color,width)=>el('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,stroke:color,'stroke-width':width},arch);
  const dimension=(a,b,offset,rotateLabel=false,key=null)=>{
    const d=dist(a,b);if(!d)return;key=key||dimensionKey('auto',a,b);if(hiddenDimensions.has(key))return;offset=dimensionOffset(key,offset);if(dimensionDrag?.key===key)offset=dimensionDrag.current;const nx=-(b.y-a.y)/d,ny=(b.x-a.x)/d;
    const shift=(p,k)=>({x:p.x+nx*k,y:p.y+ny*k});
    const A=shift(a,offset),B=shift(b,offset),c=dimensionDrag?.key===key||selectedDimension===key?'#0284c7':'#64748b',layer=$('dimensionLayer');
    const dl=(p,q,width)=>el('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,stroke:c,'stroke-width':width},layer);
    dl(a,shift(a,offset+Math.sign(offset)*4),.8);dl(b,shift(b,offset+Math.sign(offset)*4),.8);dl(A,B,1);
    for(const p of [A,B])dl({x:p.x-2.5,y:p.y+2.5},{x:p.x+2.5,y:p.y-2.5},1.3);
    dimensionViews.push({key,a,b,A,B,offset});
    if(['dimMove','select'].includes(tool)){
      el('line',{x1:A.x,y1:A.y,x2:B.x,y2:B.y,stroke:'transparent','stroke-width':16,'vector-effect':'non-scaling-stroke',class:'dim-hit','data-dim-key':key},layer);
    }
    if(rotateLabel){
      const mid={x:(A.x+B.x)/2,y:(A.y+B.y)/2};let angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;if(angle>90)angle-=180;if(angle<-90)angle+=180;
      el('text',{x:0,y:-3,transform:`translate(${mid.x} ${mid.y}) rotate(${angle})`,fill:c,'font-size':textSize,'text-anchor':'middle','paint-order':'stroke',stroke:'#fff','stroke-width':2,'stroke-linejoin':'round','data-dim-key':key,class:['dimMove','select'].includes(tool)?'dim-hit':''},layer).textContent=fmt(Math.round(d*10))+' mm';
    }else label((A.x+B.x)/2,(A.y+B.y)/2-3,fmt(Math.round(d*10))+' mm');
  };
  for(const seg of segs){
    const len=dist(seg.a,seg.b),ux=(seg.b.x-seg.a.x)/len,uy=(seg.b.y-seg.a.y)/len,nx=-uy,ny=ux;
    const at=(t,n=0)=>({x:seg.a.x+ux*t+nx*n,y:seg.a.y+uy*t+ny*n});
    const os=openings.filter(a=>a.wall===seg.id&&a.side===seg.side).sort((a,b)=>a.pos-b.pos);
    let last=os.length&&os[0].pos-os[0].width/2<=1e-7?0:-seg.th/2;
    for(const a of os){
      const lo=a.pos-a.width/2,hi=a.pos+a.width/2;
      if(lo-last>1e-7)line(at(last),at(lo),'#334155',seg.th);last=hi;
    }
    if(last<len-1e-7)line(at(last),at(len+seg.th/2),'#334155',seg.th);
  }
  for(const seg of segs){
    const len=dist(seg.a,seg.b),ux=(seg.b.x-seg.a.x)/len,uy=(seg.b.y-seg.a.y)/len,nx=-uy,ny=ux;
    const at=(t,n=0)=>({x:seg.a.x+ux*t+nx*n,y:seg.a.y+uy*t+ny*n});
    for(const a of openings.filter(a=>a.wall===seg.id&&a.side===seg.side)){
      const lo=a.pos-a.width/2,hi=a.pos+a.width/2;
      if(a.id===selectedId)line(at(lo),at(hi),'#38bdf8',seg.th*.65);
      if(a.type==='window'){
        for(const n of [-seg.th/2,0,seg.th/2])line(at(lo,n),at(hi,n),'#0284c7',1.2);
        for(const t of [lo,hi])line(at(t,-seg.th/2),at(t,seg.th/2),'#0284c7',1.2);
      }else{
        const pivot=a.hinge==='start'?lo:hi,other=a.hinge==='start'?hi:lo,base=at(pivot),end=at(pivot,a.swing*a.width),closed=at(other),sweep=(a.hinge==='start'?a.swing:-a.swing)>0?1:0;
        line(base,end,'#64748b',1.5);
        el('path',{d:`M${closed.x} ${closed.y} A${a.width} ${a.width} 0 0 ${sweep} ${end.x} ${end.y}`,fill:'none',stroke:'#64748b','stroke-width':1},arch);
      }
      if(dimensionVisible(a.type)){
        const side=[1,-1].find(n=>result.at?.(at(a.pos,n*0.00001)))??1;
        dimension(at(lo),at(hi),side*(seg.th/2+textSize*2.8),true,'opening:'+a.id);
      }
    }

  }
  if(dimensionVisible('wall')){
    // Samostatné úseky mají vlastní délku, uzavřené místnosti čisté vnitřní kóty.
    const edges=result.rooms.flatMap(room=>room.edges);
    for(const seg of segs){
      const hor=Math.abs(seg.a.y-seg.b.y)<1e-7,ver=Math.abs(seg.a.x-seg.b.x)<1e-7;
      const axis=hor?'h':'v',fixed=hor?seg.a.y:seg.a.x,lo=hor?Math.min(seg.a.x,seg.b.x):Math.min(seg.a.y,seg.b.y),hi=hor?Math.max(seg.a.x,seg.b.x):Math.max(seg.a.y,seg.b.y);
      const inRoom=(hor||ver)&&edges.some(e=>e.axis===axis&&Math.abs(e.fixed-fixed)<1e-6&&Math.min(e.hi,hi)-Math.max(e.lo,lo)>1e-6);
      if(!inRoom)dimension(seg.a,seg.b,-(seg.th/2+textSize*1.8),true);
    }
    for(const room of result.rooms){
      for(const e of clearRoomDimensions(room)){
        const [a,b]=faceEdgePoints(e);
        const offset=(e.axis==='h'?1:-1)*e.inward*textSize*1.8;
        dimension(a,b,offset,true,dimensionKey('room',a,b,e.inward));
      }
    }
  }
  if(dimensionVisible('manual'))for(const a of items.filter(x=>x.type==='dimension'))dimension(...dimensionPoints(a),textSize*1.7,true,'manual:'+a.id);
  updateLightingReport(result);const names=items.filter(x=>x.type==='name'),areas=$('areas'),warnings=$('roomWarnings');areas.replaceChildren();warnings.replaceChildren();
  const add=t=>{const d=document.createElement('div');d.className='item';d.textContent=t;areas.append(d)};
  if(result.reason)add(result.reason);
  else if(!result.rooms.length)add('Žádná uzavřená místnost.');
  else{
    let total=0;
    for(const [i,room] of result.rooms.entries()){
      const roomNames=names.filter(a=>a.roomId===room.id&&!a.roomConflict),name=roomNames[0];total+=room.area;
      const title=roomTitle(room.id);
      add(title+' · '+fmt(room.area)+' m² · '+fmt(room.perimeter)+' m · výška '+fmt(roomHeight(room))+' m');
      editorButton(areas,'Upravit '+title,()=>editRoom(room));
      if($('showAreas').checked){const p=roomNames.length===1?name.p:room.point;label(p.x,p.y+textSize*1.2,(roomNames.length?'M'+room.id:roomTitle(room.id))+' · '+fmt(room.area)+' m²'+(roomNames.length>1?' celkem':''),'#0369a1')}
    }
    add('Celkem · '+fmt(total)+' m²');
  }
  const warn=(t)=>{const box=document.createElement('div');box.className='gap-warning';box.textContent=t;warnings.append(box);return box};
  for(const room of result.rooms){const ns=names.filter(a=>a.roomId===room.id&&!a.roomConflict);if(ns.length>1)warn(ns.map(a=>a.name).join(' + ')+': jeden společný prostor. Zkontrolujte uzavření příček.')}
  const conflicts=items.filter(a=>a.roomConflict&&(symbolTypes.includes(a.type)||a.type==='appliance'||a.type==='name'));
  if(conflicts.length){const box=warn(conflicts.length+' prvků bez potvrzené místnosti.');editorButton(box,'Přiřadit místnosti',()=>{showWorkflow('report');render()});}
  for(const a of names)if(!result.at?.(a.p))warn(a.name+': popisek není v uzavřené místnosti.');
  if($('showGaps').checked)for(const gap of findWallGaps(segs)){
    const box=warn('Mezera '+fmt(Math.round(gap.distance*10))+' mm ve stěně '+gap.id+'.');
    el('line',{x1:gap.p.x,y1:gap.p.y,x2:gap.target.x,y2:gap.target.y,stroke:'#f97316','stroke-width':3,'vector-effect':'non-scaling-stroke'},$('dimensionLayer'));
    el('circle',{cx:gap.p.x,cy:gap.p.y,r:Math.max(4,r*.7),fill:'none',stroke:'#ea580c','stroke-width':2,'vector-effect':'non-scaling-stroke'},$('dimensionLayer'));
    if(items.some(a=>a.id===gap.id&&a.type==='wall')){const b=document.createElement('button');b.textContent='Uzavřít mezeru';b.onclick=()=>repairGap(gap);box.append(b)}
  }
  for(const a of names)label(a.p.x,a.p.y,a.name+(a.roomConflict?' · ověřit místnost':''),a.roomConflict?'#b45309':undefined);
}

if(calibration){poly(calibration.points,'#9333ea',true);let [a,b]=calibration.points;el('text',{x:(a.x+b.x)/2,y:(a.y+b.y)/2-r,fill:'#9333ea','font-size':r*1.7,'text-anchor':'middle'},g).textContent=fmt(calibration.mm)+' mm'}drawElectricalLayers();const rg=$('routeLayer');
drawDraftElectrical();if(tool!=='route'&&!(tool==='switch6'&&switchPlan))poly(pending,tool==='scale'?'#9333ea':'#0284c7',true);for(let p of pending)el('circle',{cx:p.x,cy:p.y,r:r*.45,fill:'#9333ea'},g);$('scaleOut').textContent=meters?fmt(meters*1000)+' mm/px':'—';$('count').textContent=items.filter(a=>a.type!=='route'&&!architectural(a)).length;let total=0,by=Object.create(null);for(let a of items.filter(a=>a.type==='route')){let l=routeLength(a);if(l!==null){total+=l;by[a.cable]=(by[a.cable]||0)+l}}$('length').textContent=meters===null?'—':fmt(total)+' m';$('totals').replaceChildren();for(let [k,v] of Object.entries(by)){let d=document.createElement('div');d.className='item';d.textContent=k+' · '+fmt(v)+' m';$('totals').append(d)}$('items').replaceChildren();for(let a of items){let d=document.createElement('div');d.className='item';let t=document.createElement('span');t.textContent=(elementMark(a)||a.id)+' · '+(a.type==='route'?(a.controlLink?'Propojovací kabel (odhad) · ':a.circuit?'Okruh '+circuitMark(a)+' · ':'')+routeKinds[routeCategory(a)].label+' · '+a.cable+' · '+fmt(routeLength(a)||0)+' m':a.type==='wall'?labels.wall+' · '+fmt(dist(...a.points)*meters)+' m':a.type==='room'?labels.room+' · '+fmt(Math.abs(a.points[0].x-a.points[1].x)*meters)+' × '+fmt(Math.abs(a.points[0].y-a.points[1].y)*meters)+' m':a.type==='name'?a.name:a.type==='guide'?'Vodítko · '+fmt(a.offset)+' mm · '+(a.axis==='h'?'vodorovné':'svislé'):a.type==='door'||a.type==='window'?labels[a.type]+' · '+fmt(Math.round(a.width*10))+' mm':a.type==='dimension'?'Kóta · '+fmt(Math.round(dist(...dimensionPoints(a))*10))+' mm':a.type==='appliance'?a.name+' · '+(a.powerW==null?'?':fmt(a.powerW/1000))+' kW':a.type==='light'?labels[a.type]+' · '+(lightValues(a,lightingSettings.eff).w===null?'? W':fmt(lightValues(a,lightingSettings.eff).w)+' W'+(lightValues(a,lightingSettings.eff).wEstimated?' (odhad)':'')):labels[a.type]);let b=document.createElement('button');b.textContent='×';b.title='Odstranit';b.onclick=()=>{removeItem(a.id);render()};{t.className='selectable';t.onclick=()=>{if(a.type==='dimension'){const v=dimensionViews.find(v=>v.key==='manual:'+a.id);if(v)selectDimension(v)}else selectObject(a.id)}}if(a.type==='route'&&!a.circuit&&!a.controlLink){const sel=document.createElement('select');sel.className='routeSelect';sel.title='Druh trasy';for(const [k,v] of Object.entries(routeKinds)){const op=document.createElement('option');op.value=k;op.textContent=v.label;sel.append(op)}sel.value=routeCategory(a);sel.onchange=()=>{recordChange();a.kind=sel.value;render()};t.append(sel)}d.append(t,b);$('items').append(d)}}function projectData(){projectRooms();initRouteReviews();return {verze:16,topologyState,roomState,estimateSettings,okruhy:circuits,posledniId:seq,lightingSettings,loadSettings,rezim:manual?'kresba':'obrazek',podklad:img,rozmery:{sirka:w,vyska:h},meritko:meters,kalibrace:calibration,rezerva:number('reserve'),zobrazeni:{koty:$('autoDimensions').checked,plochy:$('showAreas').checked,krok:number('snap'),body:$('snapNodes').checked,voditka:$('showGuides').checked,kotyOtvoru:$('doorDimensions').checked&&$('windowDimensions').checked,vsechnyKoty:$('allDimensions').checked,kotyDveri:$('doorDimensions').checked,kotyOken:$('windowDimensions').checked,rucniKoty:$('manualDimensions').checked,elektro:$('showElements').checked,spotrebice:$('showAppliances').checked,oznaceni:$('showMarkings').checked,soubehy:$('separateRoutes').checked,svetelne:$('showLighting').checked,zasuvkove:$('showSockets').checked,datove:$('showData').checked,ostatni:$('showOther').checked,mezery:$('showGaps').checked,posunyKot:dimensionOffsets,skryteKoty:[...hiddenDimensions]},prvky:items}}
$('export').onclick=()=>{if(!img&&!manual){message('Nejprve nahrajte nebo vytvořte půdorys.');return}if(pending.length&&!confirm('Rozpracovaný prvek, trasa nebo kalibrace se neuloží. Pokračovat?'))return;let o=projectData();let a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(o,null,2)],{type:'application/json'}));a.href=u;a.download='elektroplan-projekt.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};

function loadField(host,label,value,options=null,type='text'){
 const l=document.createElement('label');l.textContent=label;const n=document.createElement(options?'select':'input');
 n.setAttribute('aria-label',label);
 if(options)for(const [v,t] of options){const o=document.createElement('option');o.value=String(v);o.textContent=t;n.append(o)}
 else{n.type=type;if(type==='number')n.step='any'}
 n.value=value??'';l.append(n);host.append(l);return n;
}
const connectionTypes=['socket','socket2','socket3','socket400','outlet'];
function nearestConnection(p,a){
 if(!p)return null;
 const resolver=estimateResolver(),room=resolver.roomOf(a);
 return items.filter(x=>connectionTypes.includes(x.type)&&x.p&&!LoadEngine.connectionIssue(a,x,items)&&(room==null||resolver.roomOf(x)==null||resolver.roomOf(x)===room)).map(x=>({x,d:dist(x.p,p)})).filter(x=>x.d<=Math.max(snapTolerance(),Math.max(w,h)/60)).sort((a,b)=>a.d-b.d||a.x.id-b.x.id)[0]?.x||null;
}
function offerApplianceConnection(a){
 const p=nearestConnection(a.p,a);
 message(p?'Spotřebič je bez vazby. Poblíž je '+elementMark(p)+' · '+labels[p.type]+'. Připojení je volitelné a vyžaduje váš výběr.':'Spotřebič přidán bez vazby (volitelné pro odhad). Připojení lze zvolit ve vlastnostech.');
 if(p)editorButton($('status'),'Vybrat připojení',()=>selectObject(a.id));
}
function saveApplianceDraft(a,draft){
 let plan=null;
 if(draft.connectionPointId!=null&&(draft.connectionPointId!==a.connectionPointId||draft.mode!==a.mode||draft.connectionType!==a.connectionType)){
  const p=items.find(x=>x.id===draft.connectionPointId),error=LoadEngine.connectionIssue(draft,p,items);
  if(error){message(error+' Zvolte jiný bod nebo spotřebič odpojte.');return false;}
  plan=CircuitEngine.linkPlan(draft,p,items,circuits,loadSettings);
  if(plan.error){message(plan.error);return false;}
 }
 recordChange();Object.assign(a,draft);
 if(plan){circuits=plan.circuits;loadSettings={...loadSettings,assignments:plan.assignments};}
 render();selectObject(a.id);return true;
}
function buildApplianceConnection(host,a){
 const box=document.createElement('div');box.className='applianceConnection';host.append(box);
 const hint=document.createElement('p');hint.className='loadMuted';hint.textContent='Připojení je volitelné pro odhad. Vyberte skutečný bod; nevznikne další kabel. Typ bodu neověřuje jeho jištění ani dostupnost N/PE.';box.append(hint);
 const options=[['','Bez vazby – potřeba místnosti'],...items.filter(x=>connectionTypes.includes(x.type)&&(!LoadEngine.connectionIssue(a,x,items)||x.id===a.connectionPointId)).map(x=>[x.id,elementMark(x)+' · '+labels[x.type]+(LoadEngine.connectionIssue(a,x,items)?' · neplatná vazba':'')])];
 if(a.connectionPointId!=null&&!items.some(x=>x.id===a.connectionPointId))options.push([a.connectionPointId,'Chybějící bod '+a.connectionPointId]);
 const point=loadField(box,'Připojovací bod (volitelný)',a.connectionPointId??'',options);
 editorButton(box,'Uložit připojení',()=>saveApplianceDraft(a,{...a,connectionPointId:point.value===''?null:Number(point.value)}));
 if(a.connectionPointId!=null){
  editorButton(box,'Odpojit spotřebič',()=>saveApplianceDraft(a,{...a,connectionPointId:null}));
  if(items.some(x=>x.id===a.connectionPointId))editorButton(box,'Zobrazit připojovací bod',()=>goLoadObject(a.connectionPointId));
 }
 const p=items.find(x=>x.id===a.connectionPointId),issue=a.connectionPointId!=null?(!p?'Připojovací bod byl odstraněn; zátěž zůstává.':LoadEngine.connectionIssue(a,p,items)):null;
 if(issue){const text=document.createElement('p');text.className='loadAlert';text.textContent=issue;box.append(text);}
 if(p){const resolver=estimateResolver(),ar=resolver.roomOf(a),pr=resolver.roomOf(p);if(ar!=null&&pr!=null&&ar!==pr){const text=document.createElement('p');text.className='warn';text.textContent='Vazba vede do jiné místnosti. Ověřte skutečný bod.';box.append(text);}}
 if(a.connectionType==='fixed'&&!LoadEngine.compatible(a,p))editorButton(box,'Vložit kabelový vývod',()=>{setTool('outlet');message('Umístěte vývod. Potom jej výslovně vyberte ve vlastnostech spotřebiče. Samostatný okruh lze navrhnout v Elektroinstalaci.');});
}

function activeCircuit(){return circuits.find(c=>c.id===Number($('routeCircuit').value))||null}
function syncCircuitPicker(){
 const field=$('routeCircuitField'),sel=$('routeCircuit'),value=sel.value;
 field.hidden=$('routeKind').value!=='auto';sel.replaceChildren();
 const add=(v,t)=>{const o=document.createElement('option');o.value=String(v);o.textContent=t;sel.append(o)};
 add('','Vyberte okruh…');for(const c of circuits){const cov=CircuitEngine.coverage(c,items);if(!cov.routes.length||String(c.id)===value)add(c.id,CircuitEngine.mark(c)+' · '+c.name+(cov.routes.length?' (má trasu)':''))}
 sel.value=circuits.some(c=>String(c.id)===value)?value:'';
}
function plannedRouteProblem(points,finished=false){
 const c=activeCircuit();if(!c)return 'Nejprve vyberte navržený okruh.';
 if(CircuitEngine.coverage(c,items).routes.length)return 'Okruh již má trasu. Nejprve ji odstraňte.';
 if(c.panelId==null)return 'Přiřaďte rozvaděč v návrhu okruhu.';
 if(points[0]?.componentId!==c.panelId)return 'Začněte u rozvaděče okruhu.';
 if(points.slice(1).some(p=>p.componentId!=null&&!c.pointIds.includes(p.componentId)))return 'Tento bod nepatří do vybraného okruhu.';
 const problem=circuitProblem(points,items,null,finished);if(problem)return problem;
 if(finished&&c.pointIds.some(id=>!points.some(p=>p.componentId===id)))return 'Nejprve připojte všechny zvýrazněné body.';
 return null;
}
function selectCable(value){
 const sel=$('cable');if(![...sel.options].some(o=>o.value===value)){const o=document.createElement('option');o.value=o.textContent=value;sel.append(o)}sel.value=value;
}
$('routeCircuit').onchange=()=>{const c=activeCircuit();if(c){selectCable(c.cable);$(routeFilter[c.kind]).checked=true}render();drawPreview()};
function focusCircuit(c){
 if(pending.length&&!confirm('Zrušit rozpracovanou trasu a zobrazit okruh?'))return;
 if($('circuitDialog').open)$('circuitDialog').close();showWorkflow('routes');setTool('select');focusedCircuitId=c.id;$('showElements').checked=true;$(routeFilter[c.kind]).checked=true;$('showMarkings').checked=true;render();drawPreview();
 message(CircuitEngine.mark(c)+' · '+c.name+' — zvýrazněné body, ostatní trasy zeslabeny.');
}
$('clearCircuitFocus').onclick=()=>{focusedCircuitId=null;render();drawPreview()};
function proposedRoute(c,list,segs){
 if(c.kind==='lighting'||!c.pointIds.length)return null;
 const map=new Map(list.map(a=>[a.id,a])),panel=map.get(c.panelId);if(!panel)return null;
 const remaining=c.pointIds.map(id=>map.get(id));if(remaining.some(a=>!a?.p))return null;
 const wp=[{...panel.p,componentId:panel.id}];
 while(remaining.length){
   const a=wp.at(-1);
   remaining.sort((p,q)=>(Math.abs(p.p.x-a.x)+Math.abs(p.p.y-a.y))-(Math.abs(q.p.x-a.x)+Math.abs(q.p.y-a.y))||p.id-q.id);
   const p=remaining.shift(),b={...p.p,componentId:p.id};
   wp.push({...b,corner:preferredControlMode(a,b,segs)});
 }
 return wp;
}
function beginCircuitRoute(c,propose=false){
 if(!items.find(a=>a.id===c.panelId)?.p||c.pointIds.some(id=>!items.find(a=>a.id===id)?.p)){message('Nejprve umístěte rozvaděč a body okruhu do půdorysu.');return;}
 if(!c.pointIds.length){message('Okruh nemá připojovací bod. Doplňte zásuvku nebo vývod.');return}
 if(pending.length&&!confirm('Zrušit rozpracovanou trasu?'))return;
 if(c.panelId==null){message('Přiřaďte rozvaděč.');return}
 if($('circuitDialog').open)$('circuitDialog').close();$('routeKind').value='auto';setTool('route');$('routeCircuit').value=String(c.id);$('routeCircuit').onchange();
 if(propose){
   const wp=proposedRoute(c,items,segments(items));
   if(!wp){message('Automatický návrh této trasy není dostupný. Zakreslete ji ručně.');return}
   const err=plannedRouteProblem(wp,true);if(err){message(err);return}
   pending=wp;draftRedo=[];render();drawPreview();message('Návrh trasy – zkontrolujte průchody, upravte nebo potvrďte Dokončit trasu (Enter).');
 }
}
function updateCircuitDesign(){
 if(!$('circuitDialog').open)return;
 const host=$('circuitDesign'),expanded=new Set([...host.querySelectorAll('details[open][data-circuit]')].map(d=>d.dataset.circuit));host.replaceChildren();const balance=getLoadBalance(),map=new Map(items.map(a=>[a.id,a]));
 const routed=circuits.filter(c=>CircuitEngine.coverage(c,items).routes.length).length,pointIds=new Set(circuits.flatMap(c=>c.pointIds)),unassigned=items.filter(a=>CircuitEngine.pointKind(a)&&!pointIds.has(a.id)).length;
 $('circuitOverview').textContent='Okruhy: '+circuits.length+' · S trasou: '+routed+' · Bez trasy: '+(circuits.length-routed)+' · Nezařazené body: '+unassigned;
 const add=(parent,t,cls='')=>{const d=document.createElement('div');d.textContent=t;d.className=cls;parent.append(d);return d};
 const sel=(parent,caption,value,opts)=>loadField(parent,caption,value,opts);
 const panelOptions=[['','Nepřiřazen'],...items.filter(a=>a.type==='panel').map(a=>[a.id,elementMark(a)])];
 if(!circuits.length)add(host,'Zatím žádné okruhy. Nejprve použijte návrh výše a potvrďte jej tlačítkem Použít návrh.');
 for(const c of circuits){
  const cov=CircuitEngine.coverage(c,items),g=balance.groups.find(g=>g.circuitId===c.id),box=document.createElement('div');box.className='circuitCard';box.dataset.schemaCircuit=c.id;host.append(box);
  const card=box,head=document.createElement('div');head.className='circuitHead';card.append(head);const title=document.createElement('strong');title.textContent=CircuitEngine.mark(c)+' · '+c.name;title.style.color=circuitColor(c.id);head.append(title);editorButton(head,'Zobrazit na plánu',()=>focusCircuit(c));if(!cov.routes.length){const b=editorButton(head,'Zakreslit trasu',()=>beginCircuitRoute(c));b.disabled=!c.pointIds.length||c.panelId==null;if(c.kind!=='lighting'){const p=editorButton(head,'Navrhnout trasu',()=>beginCircuitRoute(c,true));p.disabled=b.disabled;}}
  add(box,'Výpočtový příkon '+fmt(g?.designW||0)+' W · '+(g?.phases.length?g.phases.map(p=>'L'+(p+1)).join('+'):'fáze neurčeny')+' · '+(g?.amps?fmt(Math.max(...g.amps))+' A':'? A'));
  add(box,'Trasa: '+cov.done.length+'/'+c.pointIds.length+' bodů'+(cov.routes.length?' · '+fmt(g?.lengthM||0)+' m':' · nezakreslena'),cov.remaining.length?'warn':'muted');
  if(!c.pointIds.length)add(card,'Chybí zásuvka nebo kabelový vývod.','warn');else if(c.panelId==null)add(card,'Chybí rozvaděč.','warn');else if(!cov.routes.length&&c.kind==='lighting')add(card,'Světelnou trasu zakreslete podle skutečného zapojení spínačů.','muted');
  const details=document.createElement('details');details.dataset.circuit=String(c.id);details.open=expanded.has(String(c.id));const summary=document.createElement('summary');summary.textContent='Podrobnosti a úpravy · '+c.pointIds.length+' bodů';details.append(summary);card.append(details);const boxDetails=details;
  const maxA=g?.amps?Math.max(...g.amps):null,reference=c.kind==='lighting'?10:16;
  add(boxDetails,'Orientační návrhový limit '+reference+' A/fázi (nikoli zvolený jistič)'+(maxA!=null&&maxA>reference?' – překročen, upravte návrh':''),maxA!=null&&maxA>reference?'warn':'muted');
  if(c.kind==='socket')add(boxDetails,'Vývody: '+c.pointIds.reduce((n,id)=>n+CircuitEngine.outlets(map.get(id)),0)+'/10');
  for(const d of g?.diagnostics.filter(d=>d.level!=='warning')||[])add(boxDetails,d.msg,'warn');
  const name=loadField(boxDetails,'Název',c.name),panel=sel(boxDetails,'Rozvaděč',c.panelId??'',panelOptions),cable=loadField(boxDetails,'Předběžný typ kabelu',c.cable);
  editorButton(boxDetails,'Uložit údaje',()=>{const next={...c,name:name.value.trim(),panelId:panel.value?Number(panel.value):null,cable:cable.value.trim()};const cs=circuits.map(x=>x.id===c.id?next:x),err=CircuitEngine.validate(cs,items);if(err){message(err);return}recordChange();circuits=cs;render()});
  if(g)lockGroup(boxDetails,g);
  for(const id of [...new Set([...c.pointIds,...c.applianceIds,...(g?.applianceIds||[])])]){
   const a=map.get(id);if(!a)continue;const row=document.createElement('div');row.className='member';const t=document.createElement('span');t.textContent=(cov.done.includes(id)?'✓ ':'')+elementMark(a)+' · '+(a.name||labels[a.type]);row.append(t);boxDetails.append(row);
   if(c.pointIds.includes(id)||c.applianceIds.includes(id))editorButton(row,'Odebrat',()=>{recordChange();c.pointIds=c.pointIds.filter(x=>x!==id);c.applianceIds=c.applianceIds.filter(x=>x!==id);render()}).style.width='auto';
  }
  {
   const options=items.filter(a=>CircuitEngine.pointKind(a)===c.kind||a.type==='appliance'&&CircuitEngine.applianceKind(a)===c.kind&&!a.connectionPointId).filter(a=>!c.pointIds.includes(a.id)&&!c.applianceIds.includes(a.id));
   if(options.length){const pick=sel(boxDetails,'Přidat nebo přesunout prvek','',[['','Vyberte…'],...options.map(a=>[a.id,elementMark(a)+' · '+(a.name||labels[a.type])])]);
    editorButton(boxDetails,'Přiřadit',()=>{const a=map.get(Number(pick.value));if(!a)return;const cs=circuits.map(x=>({...x,pointIds:x.pointIds.filter(id=>id!==a.id),applianceIds:x.applianceIds.filter(id=>id!==a.id)}));const dest=cs.find(x=>x.id===c.id);(a.type==='appliance'?dest.applianceIds:dest.pointIds).push(a.id);const err=CircuitEngine.validate(cs,items);if(err){message(err);return}recordChange();circuits=cs;render()})}
   const targets=circuits.filter(x=>x.id!==c.id&&x.kind===c.kind&&!CircuitEngine.coverage(x,items).routes.length);
   if(targets.length){const target=sel(boxDetails,'Sloučit s okruhem','',[['','Vyberte…'],...targets.map(x=>[x.id,CircuitEngine.mark(x)+' · '+x.name])]);
    editorButton(boxDetails,'Sloučit okruhy',()=>{const id=Number(target.value),dest=circuits.find(x=>x.id===id);if(!dest)return;
     if(c.panelId!=null&&dest.panelId!=null&&c.panelId!==dest.panelId){message('Okruhy patří k různým rozvaděčům.');return}
     const locks=loadSettings.assignments,old=locks['r:'+c.id],keep=locks['r:'+id];if(old&&keep&&old.join(',')!==keep.join(',')){message('Okruhy mají různé pevné fáze.');return}
     const next=circuits.filter(x=>x.id!==c.id).map(x=>x.id===id?{...x,panelId:x.panelId??c.panelId,pointIds:[...x.pointIds,...c.pointIds],applianceIds:[...x.applianceIds,...c.applianceIds]}:x);
     const err=CircuitEngine.validate(next,items);if(err){message(err);return}recordChange();circuits=next;const assignments={...locks};if(old&&!keep)assignments['r:'+id]=old;delete assignments['r:'+c.id];loadSettings={...loadSettings,assignments};render();
    });
   }
   editorButton(boxDetails,'Odstranit okruh (prvky zůstanou)',()=>{if(!confirm('Odstranit návrh okruhu?'))return;recordChange();circuits=circuits.filter(x=>x.id!==c.id);const assignments={...loadSettings.assignments};delete assignments['r:'+c.id];loadSettings={...loadSettings,assignments};render()});
  }if(cov.routes.length)editorButton(boxDetails,'Zobrazit trasu',()=>{$('circuitDialog').close();$(routeFilter[c.kind]).checked=true;selectObject(cov.routes[0].id)});
 }
}
$('openCircuits').onclick=()=>{$('circuitProposal').hidden=true;$('circuitStatus').textContent='';$('circuitDialog').showModal();updateCircuitDesign()};
$('closeCircuits').onclick=()=>$('circuitDialog').close();
function showCircuitProposal(host,withoutLinks=false){
 host.replaceChildren();host.hidden=false;
 const inline=host===$('calcProposal');if(inline)$('calcFeedback').textContent='';
 const segs=segments(items),resolver=connectionRoomResolver(manual?projectRooms(segs):null,segs,items);
 const p=CircuitEngine.propose(items,circuits,seq,resolver.roomOf,resolver.name,withoutLinks?{...loadSettings,demandOnly:true}:loadSettings);
 const add=(parent,t)=>{const row=document.createElement('div');row.className='circuitProposalRow';row.textContent=t;parent.append(row)};
 if(!p.added.length&&!p.links.length&&!p.updated){const missing=items.filter(a=>a.type==='appliance'&&!CircuitEngine.compatible(a,items.find(p=>p.id===a.connectionPointId))).length;add(host,missing?missing+' spotřebičů stále nemá platný připojovací bod. Doplňte zásuvku nebo vývod a upravte připojení spotřebiče.':'Všechny dostupné body už mají okruhy. Bilance je přepočtena; existující okruhy lze upravit v jejich správě.');return}
 const next=items.map(a=>{const l=p.links.find(x=>x.applianceId===a.id);return l?{...a,connectionPointId:l.pointId}:a});
 const err=CircuitEngine.validate(p.circuits,next);if(err){add(host,err);return}
 const assignments={...loadSettings.assignments};for(const r of p.retired){if(assignments['r:'+r.id]&&!assignments['r:'+r.targetId])assignments['r:'+r.targetId]=assignments['r:'+r.id];delete assignments['r:'+r.id]}
 const nextSettings={...loadSettings,assignments};
 const balance=LoadEngine.aggregate(next,nextSettings,a=>lightValues(a,lightingSettings.eff).w,routeLength,p.circuits);
 add(host,'Náhled: '+p.added.length+' nových okruhů · '+p.updated+' doplněných · '+p.links.length+' vazeb. Dosavadní trasy se nemění.');
 const summary=document.createElement('div');summary.className='loadMuted';summary.textContent='Po použití: '+p.circuits.length+' okruhů · '+fmt(balance.designW/1000)+' kW · '+balance.phaseA.slice(0,loadSettings.phaseCount).map((a,i)=>'L'+(i+1)+' '+fmt(a)+' A').join(' / ');host.append(summary);
 const details=document.createElement('details'),label=document.createElement('summary');label.textContent='Navržené okruhy a připojení';details.append(label);host.append(details);
 for(const c of p.added){const g=balance.groups.find(x=>x.circuitId===c.id);add(details,CircuitEngine.mark(c)+' · '+c.name+' · '+fmt(g?.designW||0)+' W · '+c.pointIds.length+' bodů'+(!c.pointIds.length?' · chybí připojovací bod':''))}
 const approvals=[];
 if(p.links.length){
  add(host,'Navržené fyzické vazby nejsou ověřené. Každou zkontrolujte podle skutečného umístění a potvrďte; bez potvrzení se neuloží.');
  for(const l of p.links){const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';const a=next.find(a=>a.id===l.applianceId),point=next.find(a=>a.id===l.pointId);label.append(check,document.createTextNode(' Potvrdit vazbu '+elementMark(a)+' → '+elementMark(point)+' · '+a.name));host.append(label);approvals.push(check);}
 }
 const signature=JSON.stringify(projectData()),actions=document.createElement('div');actions.className='proposalActions';host.append(actions);
 const apply=editorButton(actions,'Použít návrh',()=>{if(approvals.some(c=>!c.checked))return;if(JSON.stringify(projectData())!==signature){const t='Projekt se změnil. Vytvořte nový náhled.';message(t);if(inline)$('calcFeedback').textContent=t;host.hidden=true;return}recordChange();items=next;circuits=p.circuits;loadSettings=nextSettings;seq=p.lastId;host.hidden=true;render();const t='Návrh uložen. Pokračujte ke kabelovým trasám.';message(t);if(inline)$('calcFeedback').textContent=t});
 apply.disabled=approvals.length>0;for(const check of approvals)check.onchange=()=>{apply.disabled=approvals.some(c=>!c.checked);};
 if(approvals.length)editorButton(actions,'Pouze okruhy bez připojení',()=>showCircuitProposal(host,true));
 editorButton(actions,'Zrušit náhled',()=>{host.hidden=true});
}
$('proposeCircuits').onclick=()=>showCircuitProposal($('circuitProposal'));
$('newCircuit').onclick=()=>{
 const host=$('circuitDesign'),box=document.createElement('div');box.className='circuitCard';host.append(box);
 const name=loadField(box,'Název nového okruhu',''),kind=loadField(box,'Druh','socket',[['socket','Zásuvkový'],['lighting','Světelný'],['fixed','Silový vývod']]);
 editorButton(box,'Vytvořit',()=>{if(!name.value.trim()||name.value.trim().length>160){message('Zadejte název do 160 znaků.');return}const panels=items.filter(a=>a.type==='panel');recordChange();circuits.push({id:++seq,kind:kind.value,name:name.value.trim(),panelId:panels.length===1?panels[0].id:null,pointIds:[],applianceIds:[],cable:'Neurčený'});render()});
};
const circuitPalette=['#2563eb','#dc2626','#15803d','#9333ea','#b45309','#0e7490','#be185d','#4f46e5','#4d7c0f','#9f1239','#0369a1','#6d28d9'];
function circuitColor(id){return circuitPalette[(Number(id)||0)%circuitPalette.length]}
function drawSeparatedRoutes(routes,shared,g,r){
 const map=new Map(routes.map(a=>[a.id,a])),scale=Math.abs(svg.getScreenCTM?.()?.a)||1;
 for(const part of shared.parts){
  const n=part.ids.length;
  for(const [i,id] of part.ids.entries()){
   const a=map.get(id),offset=(i-(n-1)/2)*4/scale,dx=part.axis==='v'?offset:0,dy=part.axis==='h'?offset:0;
   const p={x:part.a.x+dx,y:part.a.y+dy},q={x:part.b.x+dx,y:part.b.y+dy};
   drawRoute({...a,points:n>1?[part.a,p,q,part.b]:[p,q],displayColor:circuitColor(a.circuit?CircuitEngine.routePlanId(a):a.id)},g);
  }
  if(n>1){const x=(part.a.x+part.b.x)/2,y=(part.a.y+part.b.y)/2;
   const text=el('text',{x:x+r*.6,y:y-r*.7,'font-size':Math.max(5,r*.8),fill:'#334155',stroke:'#fff','stroke-width':2,'paint-order':'stroke','pointer-events':'none'},g);text.textContent='×'+n;const codes=part.ids.map(id=>{const a=map.get(id);return circuitMark(a)||elementMark(a)}).join(', ');text.setAttribute('pointer-events','all');text.setAttribute('aria-label',codes);el('title',{},text).textContent=codes;
  }
 }
}
function updateSharedReport(){
 const host=$('sharedReport');host.replaceChildren();const rs=items.filter(a=>a.type==='route'),v=CircuitEngine.sharedSegments(rs);
 const add=t=>{const d=document.createElement('div');d.className='item';d.textContent=t;host.append(d)};
 if(!meters){add('Neznámé měřítko.');return}
 add('Unikátní půdorysné úseky: '+fmt(v.unique*meters)+' m');add('Společné úseky: '+fmt(v.shared*meters)+' m');
 for(const p of v.parts.filter(p=>p.ids.length>1)){add(p.ids.length+' kabely · '+fmt(p.length*meters)+' m · '+p.ids.map(id=>{const a=items.find(x=>x.id===id);return circuitMark(a)||elementMark(a)}).join(', '))}
 add('Pouze přesné geometrické souběhy; ne ověřený výkaz drážek.');
}
$('separateRoutes').onchange=()=>{render();drawPreview()};

function getLoadBalance(){return LoadEngine.aggregate(items,loadSettings,a=>lightValues(a,lightingSettings.eff).w,routeLength,circuits)}
function goLoadObject(id){const a=items.find(a=>a.id===id);if(!a)return;if($('loadDialog').open)$('loadDialog').close();if(a.type==='appliance')$('showAppliances').checked=true;else $('showElements').checked=true;selectObject(id)}

const simplePhaseOptions=[['1N','Jednofázové (1N~)'],['2N','Dvoufázové (2N~)'],['3N','Třífázové (3N~)']];
function applianceSimpleValues(base,name,kw,mode){
 const raw=String(kw).trim(),powerW=raw===''?null:Number(raw)*1000;
 const draft={...base,name:String(name).trim(),powerW,mode};
 if(!simplePhaseOptions.some(([k])=>k===mode)&&mode!==base.mode)return null;
 if(mode!==base.mode||powerW!==base.powerW){
   draft.source='estimate';draft.branchW=null;draft.nameplateA=null;draft.limitW=null;
   if(mode!==base.mode){draft.phases=[];if(mode!=='1N'&&base.connectionPointId==null)draft.connectionType='fixed'}
   if(powerW!==base.powerW){draft.area=null;draft.density=null}
 }
 return LoadEngine.validAppliance(draft)?draft:null;
}
function showAppliancePreset(key){
 const a=LoadEngine.makeAppliance(key);$('applianceTemplate').value=a.template;$('applianceName').value=a.name;
 $('applianceKW').value=a.powerW==null?'':String(a.powerW/1000);$('appliancePhase').value=a.mode;$('applianceError').textContent='';
 for(const b of $('appliancePresets').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.preset===key));
}
function openApplianceWizard(){
 if(!manual&&!img){message('Nejprve vytvořte půdorys.');return}
 showAppliancePreset('custom');$('applianceDialog').showModal();
}
function initApplianceWizard(){
 const host=$('appliancePresets');
 for(const key of ['fridge','hob','oven','dishwasher','washer','dryer','tv','desktop','laptop','projector','boiler','custom']){
   const a=LoadEngine.makeAppliance(key),b=document.createElement('button');b.type='button';b.dataset.preset=key;b.textContent=key==='custom'?'Vlastní':a.name;b.onclick=()=>showAppliancePreset(key);host.append(b)
 }
 $('applianceTemplate').onchange=()=>showAppliancePreset($('applianceTemplate').value);
 $('changeAppliance').onclick=openApplianceWizard;$('cancelAppliance').onclick=()=>$('applianceDialog').close();
 $('applianceForm').onsubmit=e=>{
   e.preventDefault();const base=LoadEngine.makeAppliance($('applianceTemplate').value);
   const a=applianceSimpleValues(base,$('applianceName').value,$('applianceKW').value,$('appliancePhase').value);
   if(!a){$('applianceError').textContent='Zadejte název a platný kladný příkon (nebo jej ponechte prázdný).';return}
   applianceDraft=a;$('applianceDraftLabel').textContent=a.name+' · '+(a.powerW==null?'?':fmt(a.powerW/1000))+' kW · '+a.mode+'~';
   $('applianceDialog').close();setTool('appliance');
 };
}
function buildApplianceEditor(host,a){
 const name=loadField(host,'Název',a.name),power=loadField(host,'Příkon (kW)',a.powerW==null?'':a.powerW/1000,null,'number');
 const mode=loadField(host,'Zapojení',a.mode,[...simplePhaseOptions,...(!simplePhaseOptions.some(([k])=>k===a.mode)?[[a.mode,a.mode+'~ (dřívější nastavení)']]:[])]);
 editorButton(host,'Uložit spotřebič',()=>{
   const draft=applianceSimpleValues(a,name.value,power.value,mode.value);
   if(!draft){message('Neplatný název nebo příkon.');return}
   const reset=(a.branchW||a.nameplateA||a.limitW||a.phases.length||a.area!=null)&&(draft.powerW!==a.powerW||draft.mode!==a.mode);
   if(reset&&!confirm('Změna může zrušit dříve zadané podrobné elektrické údaje. Pokračovat?'))return;
   if(saveApplianceDraft(a,draft))message('Spotřebič byl uložen.');
 });
 buildApplianceConnection(host,a);
 const provenance=document.createElement('p');provenance.className='loadMuted';provenance.textContent='Zdroj: '+({template:'šablona – předpoklad',estimate:'vlastní odhad',nameplate:'štítek potvrzený uživatelem'})[a.source]+(a.nameplateA?' · použity štítkové proudy':a.pf==null?' · PF = 1 je předpoklad':' · zadaný PF '+a.pf);host.append(provenance);
 const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Připojení a pokročilé údaje';details.append(summary);
 const panel=document.createElement('div');details.append(panel);host.append(details);
 // Pokročilé údaje jsou dostupné, ale standardně skryté.
 buildAdvancedApplianceEditor(panel,a);
}
function buildAdvancedApplianceEditor(host,a){
 const field=(l,v,o=null,t='text')=>loadField(host,l,v,o,t),num=(l,v)=>field(l,v,null,'number');
 const name=field('Název',a.name),power=num('Vstupní příkon (W)',a.powerW),mode=field('Zapojení',a.mode,Object.keys(LoadEngine.modes).map(x=>[x,x+'~']));
 const connection=field('Připojení',a.connectionType,[['socket','Zásuvka'],['fixed','Pevný vývod']]);
 const point=field('Připojovací bod',a.connectionPointId??'', [['','Nepřiřazeno'],...items.filter(x=>connectionTypes.includes(x.type)).map(x=>[x.id,elementMark(x)+' · '+labels[x.type]]),...(a.connectionPointId!=null&&!items.some(x=>x.id===a.connectionPointId)?[[a.connectionPointId,'Chybějící bod '+a.connectionPointId]]:[])]);
 const filterPoints=()=>{for(const o of point.options){if(!o.value)continue;const p=items.find(x=>x.id===Number(o.value));o.disabled=!!LoadEngine.connectionIssue({...a,mode:mode.value,connectionType:connection.value},p,items);}};mode.onchange=connection.onchange=filterPoints;filterPoints();
 const source=field('Zdroj údajů',a.source,[['template','Šablona – odhad'],['estimate','Vlastní odhad'],['nameplate','Potvrzeno štítkem']]);
 const pf=num('Účiník PF (prázdné = odhad 1)',a.pf),limit=num('Potvrzený limit příkonu (W)',a.limitW),start=num('Rozběhový proud (A)',a.startA);
 const branch=field('Výkony větví W (oddělit ;)',a.branchW?.join(';')),amps=field('Štítkové proudy A (oddělit ;)',a.nameplateA?.join(';'));
 const dedicated=field('Samostatný okruh',a.dedicated,[['auto','Prověřit automaticky'],['requested','Požadován'],['confirmed','Potvrzen']]);
 const area=num('Plocha vytápění (m²)',a.area),density=num('Měrný příkon (W/m²)',a.density);
 const lock=field('Pevné fáze (např. 1;2)',a.phases.map(x=>x+1).join(';'));
 const factors=Object.fromEntries([['cooking','Vaření'],['laundry','Praní'],['heating','Vytápění']].map(([k,l])=>[k,num('Současnost – '+l+' (0–1)',a.factors[k])]));


 const n=x=>String(x.value).trim()===''?null:Number(x.value),arr=x=>String(x.value).trim()===''?null:String(x.value).split(';').map(v=>v.trim()===''?NaN:Number(v));
 editorButton(host,'Uložit spotřebič',()=>{
   const draft={...a,name:name.value.trim(),powerW:n(power),mode:mode.value,connectionType:connection.value,connectionPointId:n(point),source:source.value,pf:n(pf),limitW:n(limit),startA:n(start),branchW:arr(branch),nameplateA:arr(amps),dedicated:dedicated.value,area:n(area),density:n(density),phases:(arr(lock)||[]).map(x=>x-1),factors:Object.fromEntries(Object.entries(factors).map(([k,v])=>[k,n(v)]))};
   if(!LoadEngine.validAppliance(draft)){message('Neplatné parametry spotřebiče. Zkontrolujte počet fází, hodnoty a oddělovač ;.');return}
   if(saveApplianceDraft(a,draft))message('Spotřebič byl uložen.');
 });
 if(a.connectionPointId!=null)editorButton(host,'Přejít na připojovací bod',()=>goLoadObject(a.connectionPointId));
 const g=getLoadBalance().groups.find(g=>g.applianceIds.includes(a.id));
 if(g?.routeId)editorButton(host,'Přejít na okruh',()=>goLoadObject(g.routeId));
 for(const d of g?.diagnostics.filter(d=>d.id===a.id)||[]){const p=document.createElement('p');p.className='loadDiagnostic '+d.level;p.textContent=d.msg;host.append(p)}
}
function buildLoadNavigation(host,a){
 for(const g of getLoadBalance().groups.filter(g=>g.pointIds.includes(a.id)||g.panelId===a.id)){if(g.routeId)editorButton(host,'Okruh '+g.routeId,()=>goLoadObject(g.routeId));for(const id of g.applianceIds)if(a.type==='panel'||items.find(x=>x.id===id)?.connectionPointId===a.id)editorButton(host,items.find(x=>x.id===id)?.name||'Spotřebič '+id,()=>goLoadObject(id))}
}
function lockGroup(host,g,callback=()=>{}){
 const sel=loadField(host,'Pevné fáze (1;2;3, prázdné = auto)',(loadSettings.assignments[g.id]||[]).map(x=>x+1).join(';'));
 editorButton(host,'Použít fáze',()=>{const v=sel.value.trim()===''?[]:sel.value.split(';').map(x=>Number(x.trim())-1);if(v.length&&(v.length!==g.n||new Set(v).size!==v.length||v.some(x=>!Number.isInteger(x)||x<0||x>=loadSettings.phaseCount))){message('Neplatná kombinace fází.');return}recordChange();loadSettings={...loadSettings,assignments:{...loadSettings.assignments}};if(v.length)loadSettings.assignments[g.id]=v;else delete loadSettings.assignments[g.id];render();callback()});
}
function buildGroupEditor(host,key){
 const g=getLoadBalance().groups.find(x=>x.id===key);if(!g)return;
 lockGroup(host,g,()=>selectObject(g.routeId));
 for(const id of [...g.pointIds,...g.applianceIds,g.panelId].filter(x=>x!=null))if(items.some(x=>x.id===id))editorButton(host,(items.find(x=>x.id===id)?.name||labels[items.find(x=>x.id===id)?.type])+' '+id,()=>goLoadObject(id));
}
let loadFields={};
function initLoadUI(){
 const sel=$('applianceTemplate');for(const category of [...new Set(LoadEngine.templates.map(t=>t[1]))]){const opt=document.createElement('optgroup');opt.label=category;for(const t of LoadEngine.templates.filter(t=>t[1]===category)){const o=document.createElement('option');o.value=t[0];o.textContent=t[2]+(t[3]?' · '+fmt(t[3]/1000)+' kW':'');opt.append(o)}sel.append(opt)}sel.value='custom';initApplianceWizard();
 const host=$('loadConfig'),basic=$('loadBasic');host.className=basic.className='loadConfigGrid';
 const field=(key,l,o=null,t='number')=>loadFields[key]=loadField(['phaseCount','mainA','freeSocketW','socketReserveMode','demandFactor','scenario','scenarioNote'].includes(key)?basic:host,l,key==='demandFactor'?(loadSettings[key]??1)*100:loadSettings[key],o,t);
 field('phaseCount','Dostupný přívod',[[1,'1 fáze'],[3,'3 fáze']]);field('ln','Napětí L–N (V)');field('ll','Napětí L–L (V)');field('mainA','Stávající hlavní jistič (A/fázi, prázdné = neznámý)');
 field('earthing','Síť',['unknown','TN-C','TN-S','TN-C-S','TT','IT'].map(x=>[x,x==='unknown'?'Neurčeno':x]));
 field('socketReserveMode','Zátěž volných zásuvek',[['known','Pouze zadané spotřebiče'],['reserve','Včetně rezervy zásuvek']]);
 field('demandFactor','Současnost známých zátěží (%)');loadFields.demandFactor.min=0;loadFields.demandFactor.max=100;field('freeSocketW','Min. odhad zásuvkového okruhu (W)');field('scenario','Scénář',[['all','Vše současně'],['cooking','Vaření'],['laundry','Praní'],['heating','Vytápění']]);
 field('phaseOptimization','Rozdělení fází',[['selected','Podle zvoleného scénáře'],['shared','Společně pro plný provoz a všechny scénáře']]);
 field('scenarioNote','Odůvodnění současnosti (provoz, zdroj, omezení)',null,'text');loadFields.scenarioNote.maxLength=1000;
 const l=document.createElement('label'),check=document.createElement('input');check.type='checkbox';l.append(check);const text=document.createElement('span');text.textContent=' Stávající přívod ověřen uživatelem';l.append(text);basic.append(l);loadFields.confirmed=check;
 $('openLoadBalance').onclick=()=>{syncLoadSettings();$('loadStatus').textContent='';$('loadDialog').showModal();updateLoadReport()};
 $('closeLoadBalance').onclick=()=>$('loadDialog').close();
 $('applyLoadSettings').onclick=()=>{const v={...loadSettings};for(const k of ['phaseCount','ln','ll','mainA','freeSocketW'])v[k]=String(loadFields[k].value).trim()===''?(k==='mainA'?null:NaN):Number(loadFields[k].value);for(const k of ['earthing','scenario','socketReserveMode','phaseOptimization'])v[k]=loadFields[k].value;v.scenarioNote=loadFields.scenarioNote.value.trim();v.confirmed=loadFields.confirmed.checked;v.demandFactor=String(loadFields.demandFactor.value).trim()===''?NaN:Number(loadFields.demandFactor.value)/100;if(!LoadEngine.validSettings(v)){$('loadStatus').textContent='Neplatné hodnoty. Současnost musí být 0 až 100 %.';return}recordChange();loadSettings=v;$('loadStatus').textContent='';render()};
 $('exportLoadContract').onclick=()=>{const o=getLoadBalance();o.audit=LoadEngine.audit(items,o);const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(o,null,2)],{type:'application/json'}));a.href=url;a.download='elektroplan-bilance.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 syncLoadSettings();
}
function syncLoadSettings(){for(const [k,n] of Object.entries(loadFields)){if(k==='confirmed')n.checked=loadSettings[k];else n.value=String(k==='demandFactor'?(loadSettings[k]??1)*100:(loadSettings[k]??(k==='socketReserveMode'?'reserve':k==='phaseOptimization'?'selected':'')))}}

function connectionRoomResolver(result,segs,list){
 return {roomOf:a=>a&&!a.roomConflict&&roomState.rooms.some(r=>r.active&&r.id===a.roomId)?a.roomId:null,name:id=>id==null?'Nezařazeno':roomTitle(id),hasRooms:!!result?.rooms?.length};
}
function updateConnectionReport(result=null,segs=[]){
 const host=$('connectionReport');host.replaceChildren();
 const {roomOf,name,hasRooms}=connectionRoomResolver(result,segs,items),data=LoadEngine.connectionCapacity(items,roomOf);
 const add=(parent,t,cls='')=>{const p=document.createElement('div');p.className=cls;p.textContent=t;parent.append(p);return p};
 if(!data.rooms.length){add(host,'Vložte spotřebiče nebo zásuvky.','connectionNote');return}
 add(host,hasRooms?'Počet zdířek a vývodů pro vložené spotřebiče.':'Celý půdorys – místnosti nejsou rozpoznány.','connectionNote');
 const labelsByKind={socket230:['Zásuvky 230 V','zdířky'],socket400:['Zásuvky 400 V','zdířky'],fixed:['Pevné vývody','vývody']};
 const summary=(parent,c,k)=>{
   if(!c.available&&!c.required)return;
   const [label,unit]=labelsByKind[k],line=add(parent,label+': '+c.available+' / '+c.required+' ('+unit+' k dispozici / potřeba)','connectionRow');
   if(c.missing)add(parent,'Chybí: '+c.missing,'connectionShortage');
   else add(parent,'Volná kapacita: '+c.free,'connectionOK');
   if(c.unlinked)add(parent,'Bez přiřazení: '+c.unlinked,'connectionNote');
 };
 if(hasRooms&&data.rooms.some(g=>g.roomId==null))add(host,'Body bez jednoznačné místnosti nejsou započteny do kapacity jednotlivých místností. Výsledek je orientační.','connectionShortage');
 for(const g of data.rooms.sort((a,b)=>(a.roomId??Infinity)-(b.roomId??Infinity))){
   const row=document.createElement('div');row.className='connectionRoom';host.append(row);
   const title=document.createElement('strong');title.textContent=hasRooms?name(g.roomId):'Celý půdorys';row.append(title);
   for(const k of Object.keys(labelsByKind)){const c=g.kinds[k];summary(row,c,k)}
   const ids=Object.values(g.kinds).flatMap(c=>c.applianceIds).filter(id=>items.some(a=>a.id===id));
   if(ids.length){const d=document.createElement('details'),sm=document.createElement('summary');sm.textContent='Spotřebiče ('+ids.length+')';d.append(sm);row.append(d);for(const id of ids)editorButton(d,items.find(a=>a.id===id).name,()=>goLoadObject(id))}
 }
 for(const issue of data.issues){const a=items.find(x=>x.id===issue.id);const row=add(host,issue.type==='overbooked'?'Bod '+issue.id+': '+issue.used+' spotřebičů na '+issue.capacity+' zdířek/vývodů.':issue.type==='crossRoom'?(a?.name||'Spotřebič')+': připojení do jiné místnosti.':(a?.name||'Spotřebič')+': neodpovídající nebo chybějící připojovací bod.','connectionShortage');editorButton(row,'Přejít na prvek',()=>goLoadObject(issue.id))}
 add(host,'Počet zdířek není kontrolou limitu zásuvkových vývodů, zatížení, jištění ani požadovaných rezerv.','connectionNote');
}

function renderSupplyCheck(host,b){
 const s=LoadEngine.assessSupply(b),add=(t,cls='loadMuted')=>{const p=document.createElement('p');p.className=cls;p.textContent=t;host.append(p);};
 const box=document.createElement('section');box.className='supplyCheck';box.dataset.status=s.status;host.append(box);host=box;
 add('Stávající přívod: '+b.settings.phaseCount+'×'+(b.settings.mainA==null?'neznámý':b.settings.mainA+' A')+' · '+(b.settings.confirmed?'ověřen uživatelem':'nepotvrzený předpoklad'),'loadRow');
 add(({overload:s.scenarioOverload?'Zvolený scénář s rezervou překračuje zadaný limit přívodu.':'Plný současný provoz s rezervou překračuje limit; známá část zvoleného scénáře je pod limitem. Dostatečnost přívodu není potvrzena.',incomplete:'Neúplné nebo rozporné údaje – dostatečnost přívodu nelze potvrdit.',estimate:'Odhad je pod zadaným limitem; obsahuje předpoklady.',within:'Zadané proudy jsou pod limitem v této předběžné bilanci.'})[s.status],s.status==='overload'?'loadAlert':s.status==='incomplete'?'warn':'loadRow');
 for(let i=0;i<b.settings.phaseCount;i++)add('L'+(i+1)+': scénář '+fmt(s.scenarioA[i])+' A · nominální zatížení s rezervou '+fmt(s.nominalA[i])+' A / '+(b.settings.mainA==null?'neznámý':b.settings.mainA+' A'),Math.max(s.scenarioA[i],s.nominalA[i])>(b.settings.mainA??Infinity)+1e-8?'loadAlert':'loadMuted');
 if(s.incomplete)add('Součty mohou být pouze dílčí. Chybějící / nepřiřazené zátěže nejsou nuly. Kandidát se při neúplných údajích neurčuje.');
 if(s.candidateA!=null&&s.candidateA<=(b.settings.mainA??0))add('Výpočtový kandidát ze standardní řady: '+b.settings.phaseCount+'×'+s.candidateA+' A – pouze orientační porovnání obálky nominálního a scénářového zatížení na stejných fázích.');
 if(s.nominalOverload)add('Plný provoz je horní obálka známých zátěží a nastaveného rezervního minima. Sám neurčuje potřebný vyšší jistič. Doložte provozní scénáře a prověřte jednotlivé fáze.');
 add('Nominální zatížení používá dostupné štítkové proudy, jinak příkon a PF; bez zadaného PF předpokládá 1. Scénář nemění instalovaný příkon.');
 add('Předběžná inženýrská bilance, nikoli normové ověření ochrany. Kandidát nemění stávající přívod. Zvýšení vyžaduje kontrolu sítě, vedení, ochrany a souhlas distributora; samotná bilance instalaci nepovoluje.');
}
// Stejný odvozený rozpis pro dialog i tisk, bez další kopie projektu.
function renderLoadAudit(parent,b,interactive=false){
 const audit=LoadEngine.audit(items,b),s=b.settings;
 const add=(host,tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;host.append(e);return e;};
 const root=add(parent,'section','','loadAudit');root.setAttribute('aria-label','Rozpis zatížení');
 add(root,'h3','Rozpis zatížení a chybějící údaje');
 add(root,'p','Automaticky navržené fáze nejsou potvrzením skutečného zapojení. Ruční zadání pouze zachovává uživatelskou fixaci. Vybraný bod sám neověřuje jištění ani N/PE.');
 add(root,'p','Přívod: '+s.phaseCount+'×'+(s.mainA??'?')+' A · '+(audit.supplyConfirmed?'ověřen uživatelem':'nepotvrzeno')+'.');
 const problem=(title,list)=>{add(root,'p',title+' ('+list.length+'): '+(list.length?'':'žádné.'));for(const x of list){const a=items.find(a=>a.id===x.id),label=elementMark(a)+' · '+(x.name||labels[a.type])+(x.reason?' — '+x.reason:'');if(interactive)editorButton(root,label,()=>goLoadObject(x.id));else add(root,'p',label);}};
 problem('Spotřebiče bez platného připojení',audit.unlinked);
 problem('Svítidla s neznámým příkonem',audit.unknownLights.map(id=>({id})));
 add(root,'p',audit.scenarioNote?'Odůvodnění současnosti: '+audit.scenarioNote:'Odůvodnění současnosti není zadáno. Koeficienty jsou uživatelský odhad, nikoli ověřené normové hodnoty.');
 add(root,'p','Známý instalovaný příkon '+fmt(b.installedW/1000)+' kW; scénář známých zátěží '+fmt(b.breakdown.knownW/1000)+' kW; doplnění rezervy zásuvek '+fmt(b.breakdown.reserveW/1000)+' kW. Neznámé části nejsou nuly.');
 const table=(host,heads)=>{const wrap=add(host,'div','','loadAuditScroll'),t=add(wrap,'table','','markingTable printTable'),tr=add(add(t,'thead'),'tr');for(const h of heads)add(tr,'th',h);return add(t,'tbody');};
 const amps=a=>a==null?'?':a.slice(0,s.phaseCount).map((v,i)=>'L'+(i+1)+': '+(v==null?'?':fmt(v))+' A').join(' · ');
 let host=root;if(interactive){host=add(root,'details');add(host,'summary','Příspěvky jednotlivých prvků do fází');}
 const body=table(host,['Prvek / okruh','Současnost','Plný provoz bez rezervy','Zvolený scénář']);
 for(const row of audit.rows){const tr=add(body,'tr');tr.dataset.loadId=row.id??row.groupId;const a=items.find(a=>a.id===row.id),label=(a?elementMark(a)+' · ':'')+row.name+' / '+(b.groups.find(g=>g.id===row.groupId)?.name||row.groupId),cell=add(tr,'td');if(interactive&&a)editorButton(cell,label,()=>goLoadObject(row.id));else cell.textContent=label;
  const origin=({automatic:'Automatický návrh fází',manual:'Ruční zadání fází',unresolved:'Fáze neurčeny – konflikt nebo nedostatek fází'})[row.phaseOrigin];
  let evidence=origin;
  if(row.connectionState){const point=items.find(a=>a.id===row.connectionPointId);evidence=({missing:'Připojovací bod není zvolen',invalid:'Neplatná vazba na bod '+row.connectionPointId,selected:'Zvolený bod '+elementMark(point)})[row.connectionState]+' · '+origin+' · Příkon: '+({template:'šablona',estimate:'odhad',nameplate:'štítek (zadání uživatele)'})[row.powerSource];}
  add(cell,'p',evidence,'loadMuted');
  add(tr,'td',row.reserve?'minimum okruhu':row.factor==null?'?':fmt(row.factor*100)+' %');add(tr,'td',row.reserve?'samostatně ve scénáři':amps(row.fullA));add(tr,'td',amps(row.scenarioA));
 }
 if(s.phaseOptimization==='shared')add(root,'p','Společný návrh fází optimalizuje plný provoz bez snížení a všechny tři uživatelské scénáře. Ruční fixace zůstávají. Nejde o potvrzení skutečného zapojení.');
 add(root,'p','Srovnání scénářů používá stejné fáze jako zvolený scénář. Změna scénáře může nabídnout jiné rozdělení; skutečné fáze je nutné potvrdit nebo ručně fixovat.');
 const comparison=table(root,['Scénář','Známé zátěže','Rezerva zásuvek','Celkem / limit přívodu']);
 for(const row of audit.scenarios){const tr=add(comparison,'tr');tr.dataset.scenario=row.scenario;add(tr,'td',({all:'Vše současně',cooking:'Vaření',laundry:'Praní',heating:'Vytápění'})[row.scenario]);add(tr,'td',amps(row.knownA));add(tr,'td',amps(row.reserveA));add(tr,'td',amps(row.phaseA)+(row.incomplete?' · neúplné údaje':'')+' · '+(s.mainA==null?'limit neznámý':row.overload?'nad limitem':'dílčí součet pod limitem'));}
 add(root,'p','Vše současně také používá celkovou současnost '+fmt((s.demandFactor??1)*100)+' %. Sloupec plného provozu je bez snížení. Při volných zásuvkách se rezerva doplňuje do minima jednou na okruh; snížení příkonu může tuto rezervu zvýšit. Obdobné scénáře nejsou důkazem dostatečnosti.');
}
function renderLoadScenarios(){
 const host=$('loadScenarios');host.replaceChildren();host.style.overflowX='auto';
 const add=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;host.append(e);return e;};
 add('p','Uživatelské scénáře: 0 % = vypnuto, 100 % = plný provoz. Násobí se celkovou současností. Nejde o normové koeficienty ani dimenzování jednotlivé linky.');
 const appliances=items.filter(a=>a.type==='appliance');
 if(!appliances.length){add('p','Zatím žádné spotřebiče.');return;}
 if(appliances.every(a=>Object.values(a.factors).every(x=>x===1)))add('p','Všechny scénáře mají 100 %: Vaření, Praní a Vytápění nyní používají stejné zátěže. Upravte skutečný způsob provozu.');
 const table=add('table','');table.className='markingTable';const head=table.createTHead().insertRow();for(const t of ['Spotřebič','Vaření (%)','Praní (%)','Vytápění (%)']){const th=document.createElement('th');th.textContent=t;head.append(th);}
 const body=table.createTBody(),fields=[];
 for(const a of appliances){const row=body.insertRow();row.insertCell().textContent=elementMark(a)+' · '+a.name;
  for(const [k,label] of [['cooking','Vaření'],['laundry','Praní'],['heating','Vytápění']]){const i=document.createElement('input');i.type='number';i.min=0;i.max=100;i.step='any';i.value=a.factors[k]*100;i.style.width='75px';i.setAttribute('aria-label',label+' – '+elementMark(a)+' (%)');row.insertCell().append(i);fields.push({a,k,i});}
 }
 const status=add('p','');status.setAttribute('role','status');status.className='loadAlert';
 editorButton(host,'Uložit scénáře',()=>{if(fields.some(({i})=>i.value.trim()===''||!Number.isFinite(Number(i.value))||Number(i.value)<0||Number(i.value)>100)){status.textContent='Scénáře musejí být v rozsahu 0 až 100 %.';return;}
  recordChange();for(const {a,k,i} of fields)a.factors[k]=Number(i.value)/100;render();
 });
}
function updateLoadReport(){
 const b=getLoadBalance(),d=b.breakdown,summary=$('loadSummary');updateWorkflowOverview(b);summary.replaceChildren();
 const line=(target,t,cls='')=>{const p=document.createElement('div');p.className=cls;p.textContent=t;target.append(p);return p};
 const kw=w=>fmt(w/1000)+' kW',n=loadSettings.phaseCount,limit=loadSettings.mainA??Infinity,over=b.phaseA.slice(0,n).some(a=>a>limit+1e-8),fullOver=d.fullA.slice(0,n).some(a=>a>limit+1e-8);
 line(summary,'Instalováno: '+kw(b.installedW));line(summary,'Odhad s rezervou: '+kw(b.designW),'loadMuted');
 for(let i=0;i<n;i++)line(summary,'L'+(i+1)+' · '+fmt(b.phaseA[i])+' / '+(Number.isFinite(limit)?limit+' A':'neznámý limit'),b.phaseA[i]>limit?'loadAlert':'');
 if(b.incomplete)line(summary,'Neúplné údaje – otevřete bilanci.','loadMuted');
 editorButton(summary,'Otevřít bilanci',()=>{$('openLoadBalance').click()});
 if(!$('loadDialog').open)return;
 const host=$('loadDetails'),groups=$('loadGroups'),issues=$('loadIssues');host.replaceChildren();groups.replaceChildren();issues.replaceChildren();
 renderSupplyCheck(host,b);renderLoadAudit(host,b,true);renderLoadScenarios();
 const stats=document.createElement('div');stats.className='loadStats';host.append(stats);
 for(const [label,value,note] of [['Instalovaný příkon',kw(b.installedW),'Známé spotřebiče a svítidla'],['Současná zátěž',kw(d.knownW),'Současnost '+fmt((loadSettings.demandFactor??1)*100)+' %'],['Rezerva zásuvek',kw(d.reserveW),'Navržené okruhy'],['Celkový odhad',kw(b.designW),'Zátěž + rezerva']]){
 const card=document.createElement('div');card.className='loadStat';stats.append(card);line(card,label);const v=document.createElement('strong');v.textContent=value;card.append(v);line(card,note,'loadMuted')}
 line(host,'Hlavní jistič: '+n+'×'+(Number.isFinite(limit)?limit+' A':'neznámý limit')+(loadSettings.confirmed?'':' · nepotvrzený předpoklad'),'loadRow');
 for(let i=0;i<n;i++){
 const row=document.createElement('div');row.className='loadPhase';host.append(row);const head=document.createElement('div');head.className='loadPhaseHead';row.append(head);line(head,'L'+(i+1));line(head,fmt(b.phaseA[i])+' / '+(Number.isFinite(limit)?limit+' A':'neznámý limit'),b.phaseA[i]>limit?'loadAlert':'');
 const bar=document.createElement('div');bar.className='loadBar';row.append(bar);const denom=Math.max(Number.isFinite(limit)?limit:0,b.phaseA[i],d.fullA[i],1);
 for(const [val,cls] of [[d.knownA[i],b.phaseA[i]>limit?'over':''],[d.reserveA[i],'reservePart']]){const fill=document.createElement('span');fill.className=cls;fill.style.width=(val/denom*100)+'%';bar.append(fill)}
 line(row,'Zátěž '+fmt(d.knownA[i])+' A + rezerva '+fmt(d.reserveA[i])+' A · '+(b.reserveA[i]===null?'limit neznámý':b.reserveA[i]>=0?'volno '+fmt(b.reserveA[i])+' A':'nad limit '+fmt(-b.reserveA[i])+' A'),'loadMuted');
 line(row,'Všechny známé zátěže naplno bez rezervy: '+fmt(d.fullA[i])+' A',d.fullA[i]>limit?'loadAlert':'loadMuted');
 }
 if(over)line(host,'Odhad překračuje limit přívodu. Prověřte příkony, současnost a přívod.','loadAlert');
 else if(fullOver)line(host,'Plný současný provoz překračuje limit. Snížený odhad není důkazem dostatečného jištění.','loadAlert');
 if(d.unassignedFree)line(host,d.unassignedFree+' skupin volných zásuvek bez okruhu – rezerva zatím nezapočtena. Navrhněte okruhy.','warn');
 if(d.unallocated)line(host,d.unallocated+' skupin bez platných fází – jejich proud není v součtu.','warn');
 if(b.incomplete)line(host,'Bilance je neúplná. Podrobnosti v kontrole údajů.','loadMuted');
 for(const g of b.groups.filter(g=>g.loads.length||g.pointIds.length).sort((a,c)=>c.designW-a.designW)){
 const row=line(groups,g.name+' · '+kw(g.designW),'loadRow');
 line(row,(g.phases.length?g.phases.map(x=>'L'+(x+1)).join('+'):'bez přiřazení')+' · '+(g.amps?g.phases.map(x=>fmt(g.amps[x])+' A').join(' / '):'? A'),'loadMuted');
 const det=document.createElement('details'),sm=document.createElement('summary');sm.textContent='Spotřebiče a nastavení ('+g.loads.length+')';det.append(sm);row.append(det);
 for(const a of g.loads)line(det,(a.id!=null?elementMark(items.find(x=>x.id===a.id))+' · ':'')+a.name+' · instalováno '+(a.installedW==null?'neznámé':kw(a.installedW))+' · scénář '+(a.designW==null?'neznámé':kw(a.designW))+(a.reserve?' · odhad rezervy':' · '+({template:'šablona – předpoklad',estimate:'vlastní odhad',nameplate:'štítek potvrzený uživatelem'}[a.source]||'odhad osvětlení'))+(a.nameplateA?' · štítkový proud':a.pf==null&&!a.reserve?' · PF = 1 předpoklad':''));
 lockGroup(det,g);const id=g.routeId??g.applianceIds[0]??g.pointIds[0];if(id)editorButton(det,'Přejít na objekt',()=>goLoadObject(id));
 }
 const counts=new Map();for(const d of b.diagnostics){const k=d.level+'|'+d.msg;if(!counts.has(k))counts.set(k,{...d,n:0,ids:new Set()});const c=counts.get(k);c.n++;if(d.id!=null)c.ids.add(d.id)}
 for(const d of [...counts.values()].sort((a,b)=>({error:0,missing:1,warning:2}[a.level]-{error:0,missing:1,warning:2}[b.level]))){const row=line(issues,({error:'Chyba',warning:'Upozornění',missing:'Chybí údaje'})[d.level]+': '+d.msg+(d.n>1?' (×'+d.n+')':''),'loadDiagnostic '+d.level);for(const id of d.ids){const a=items.find(a=>a.id===id);if(a)editorButton(row,elementMark(a)+' · '+(a.name||labels[a.type]),()=>goLoadObject(id))}}
 if(!counts.size)line(issues,'Bez dalších upozornění.','loadMuted');
}
function validProject(o){
  const finite=(n)=>typeof n==='number'&&Number.isFinite(n);
  const positive=n=>finite(n)&&n>0;
  if(!o||![1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16].includes(o.verze)||!o.rozmery||!Number.isFinite(o.rozmery.sirka)||!Number.isFinite(o.rozmery.vyska)||o.rozmery.sirka<=0||o.rozmery.vyska<=0)throw Error('Nepodporovaný formát nebo rozměry projektu.');
  const drawing=o.verze>=2&&o.rezim==='kresba';
  if(drawing){if(Math.abs(o.rozmery.sirka*10-Math.round(o.rozmery.sirka*10))>1e-7||Math.abs(o.rozmery.vyska*10-Math.round(o.rozmery.vyska*10))>1e-7)throw Error('Rozměry plochy musejí být v celých milimetrech.')}else if(!Number.isSafeInteger(o.rozmery.sirka)||!Number.isSafeInteger(o.rozmery.vyska))throw Error('Neplatné rozměry obrázku.');
  if(o.verze>=2&&!['kresba','obrazek'].includes(o.rezim))throw Error('Neplatný režim půdorysu.');
  if(drawing){
    if(o.podklad!==null||o.meritko!==.01||o.kalibrace!==null||o.rozmery.sirka<100||o.rozmery.vyska<100||o.rozmery.sirka>10000||o.rozmery.vyska>10000)throw Error('Neplatný kreslený půdorys.');
  }else if(typeof o.podklad!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(o.podklad))throw Error('Projekt neobsahuje platný podklad PNG.');
  const point=p=>p&&finite(p.x)&&finite(p.y)&&p.x>=0&&p.y>=0&&p.x<=o.rozmery.sirka&&p.y<=o.rozmery.vyska;
  if(!finite(o.rezerva)||o.rezerva<0||o.rezerva>100)throw Error('Neplatná montážní rezerva.');
  if(!drawing&&o.meritko!==null){
    const c=o.kalibrace;
    if(!positive(o.meritko)||!c||!positive(c.mm)||!Array.isArray(c.points)||c.points.length!==2||!c.points.every(point)||!positive(dist(...c.points)))throw Error('Neplatné měřítko projektu.');
    if(Math.abs(c.mm/1000/dist(...c.points)/o.meritko-1)>1e-8)throw Error('Měřítko neodpovídá kalibraci.');
  }else if(!drawing&&o.kalibrace!==null)throw Error('Neplatná kalibrace.');
  if(o.zobrazeni?.posunyKot!==undefined){const offsets=o.zobrazeni.posunyKot;if(!offsets||typeof offsets!=='object'||Array.isArray(offsets)||Object.keys(offsets).length>10000||Object.entries(offsets).some(([k,v])=>k.length>200||!finite(v)||Math.abs(v)>100000))throw Error('Neplatná poloha kót.');}
  if(o.zobrazeni?.skryteKoty!==undefined&&(!Array.isArray(o.zobrazeni.skryteKoty)||o.zobrazeni.skryteKoty.length>10000||o.zobrazeni.skryteKoty.some(k=>typeof k!=='string'||k.length>200)))throw Error('Neplatné skryté kóty.');
  if(o.verze===16&&!TopologyEngine.valid(o.topologyState))throw Error('Neplatná verze elektrické topologie.');
  if(o.estimateSettings!==undefined&&!EstimateEngine.valid(o.estimateSettings))throw Error('Neplatné nastavení zakázky.');
  if(o.loadSettings!==undefined&&!LoadEngine.validSettings(o.loadSettings))throw Error('Neplatné nastavení zatížení.');
  if(o.lightingSettings!==undefined&&!validLightingSettings(o.lightingSettings))throw Error('Neplatné nastavení osvětlení.');
  if(!Array.isArray(o.prvky))throw Error('Chybí seznam prvků.');
  if(o.posledniId!==undefined&&(!Number.isSafeInteger(o.posledniId)||o.posledniId<0))throw Error('Neplatné poslední ID.');
  const ids=new Set();
  for(const a of o.prvky){
    if(!a||!Number.isSafeInteger(a.id)||a.id<1||ids.has(a.id)||(!Object.hasOwn(labels,a.type)||['select','erase','dimMove'].includes(a.type)))throw Error('Neplatný nebo duplicitní prvek.');
    ids.add(a.id);
    if(!EstimateEngine.validPointSpec(a))throw Error('Neplatné provedení nebo stav montážního bodu.');
    if(a.topologyReview!==undefined&&(o.verze<16||a.type!=='route'||!a.circuit||!TopologyEngine.validReview(a.topologyReview)))throw Error('Neplatná revize trasy.');
    if(a.panelDesign!==undefined&&(a.type!=='panel'||!PanelEngine.valid(a.panelDesign)))throw Error('Neplatná konfigurace rozvaděče.');
    if(a.type==='appliance'&&(o.verze<14||!LoadEngine.validAppliance(a)))throw Error('Neplatný spotřebič.');
    if(a.watts!==undefined&&a.watts!==null&&(a.type!=='light'||!positive(a.watts)||a.watts>100000))throw Error('Neplatný příkon svítidla.');
    for(const [key,type,max] of [['lumens','light',10000000],['beamAngle','light',180],['ceilingHeight','name',20],['targetLux','name',10000]])if(a[key]!=null&&(a.type!==type||!positiveIn(a[key],max)||(key==='ceilingHeight'&&a[key]<1)))throw Error('Neplatné parametry osvětlení.');
    if(a.mechanisms!==undefined&&(a.type!=='socket2'||![1,2].includes(a.mechanisms)))throw Error('Neplatné provedení dvojzásuvky.');
    if(a.type==='guide'){
      if(!drawing||o.verze<5||!point(a.origin))throw Error('Neplatné vodítko.');
      const g=guideGeometry(a.origin,a.direction,a.offset,o.rozmery.sirka,o.rozmery.vyska);
      if(!g||a.axis!==g.axis||!finite(a.coord)||Math.abs(a.coord-g.coord)>1e-7)throw Error('Neplatná poloha vodítka.');
    }else if(['door','window','dimension'].includes(a.type)){
      if(!drawing||o.verze<3)throw Error('Neplatný stavební prvek.');
      if(a.type==='dimension'){
        if(!Array.isArray(a.points)||a.points.length!==2||!a.points.every(point)||!positive(dist(...a.points)))throw Error('Neplatná kóta.');
      }else if(!Number.isSafeInteger(a.wall)||!Number.isInteger(a.side)||!finite(a.pos)||!finite(a.width)||!['start','end'].includes(a.hinge)||![1,-1].includes(a.swing))throw Error('Neplatný otvor.');
    }else if(['wall','room','name'].includes(a.type)){
      if(!drawing)throw Error('Stavební prvky patří do kresleného půdorysu.');
      if(a.type==='name'){
        if(!point(a.p)||typeof a.name!=='string'||!a.name.trim()||a.name.length>80)throw Error('Neplatný název místnosti.');
      }else if(!Array.isArray(a.points)||a.points.length!==2||!a.points.every(point)||!positive(dist(...a.points))||!finite(a.thickness)||a.thickness<50||a.thickness>1000||(a.type==='room'&&(a.points[0].x===a.points[1].x||a.points[0].y===a.points[1].y)))throw Error('Neplatná stěna.');
    }else if(a.type==='route'){

      if(a.controlLink!==undefined&&(a.controlLink!==true||o.verze<10||a.circuit!==undefined||a.kind!=='lighting'||!switchCableOptions.includes(a.cable)))throw Error('Neplatný propojovací kabel.');
      if(a.circuit!==undefined&&a.circuit!==true)throw Error('Neplatný okruh.');
      if(a.kind!==undefined&&!Object.hasOwn(routeKinds,a.kind))throw Error('Neplatný druh trasy.');
      if(Array.isArray(a.points)&&a.points.some(p=>p.componentId!==undefined&&(!Number.isSafeInteger(p.componentId)||p.componentId<1)))throw Error('Neplatný odkaz koncového bodu.');
      if(o.meritko===null||!Array.isArray(a.points)||a.points.length<2||!a.points.every(point)||typeof a.cable!=='string'||!a.cable.trim()||!finite(a.vertical)||a.vertical<0)throw Error('Neplatná kabelová trasa.');
    }else if((!(o.verze>=16&&TopologyEngine.logical(a)&&a.p==null)&&!point(a.p))||(a.rotation!==undefined&&(!finite(a.rotation)||a.rotation<0||a.rotation>=360)))throw Error('Neplatná poloha prvku.');
  }
  const segs=segments(o.prvky);
  for(const a of o.prvky.filter(x=>x.type==='dimension'&&x.anchors!==undefined)){if(!Array.isArray(a.anchors)||a.anchors.length!==2||a.anchors.some(r=>r!==null&&(!r||![0,1].includes(r.end)||!anchorPoint(r,o.prvky,segs))))throw Error('Neplatné body kóty.');}
  for(const a of o.prvky.filter(x=>x.type==='door'||x.type==='window'))if(!openingFits(a,segs.find(s=>s.id===a.wall&&s.side===a.side),o.prvky))throw Error('Otvor nemá platnou stěnu.');
  for(const a of o.prvky.filter(x=>x.type==='route'&&x.waypoints!==undefined)){
    if(o.verze<12||a.controlLink||!Array.isArray(a.waypoints)||a.waypoints.length<2||!a.waypoints.every((p,i)=>point(p)&&(i===0?p.corner===undefined:['hv','vh'].includes(p.corner))&&(p.componentId===undefined||(a.circuit===true&&Number.isSafeInteger(p.componentId)))))throw Error('Neplatné lomové body trasy.');
    const expected=orthogonalRoutePoints(a.waypoints);
    if(expected.length!==a.points.length||expected.some((p,i)=>dist(p,a.points[i])>1e-6||p.componentId!==a.points[i].componentId))throw Error('Neplatný pravoúhlý tvar trasy.');
  }
  for(const a of o.prvky.filter(x=>x.type==='route'&&x.controlLink===true)){
    const first=a.points[0],last=a.points.at(-1);
    if(first.componentId===last.componentId||![first,last].every(p=>o.prvky.some(x=>x.id===p.componentId&&['switch6','switch7'].includes(x.type)&&dist(x.p,p)<1e-6)))throw Error('Neplatná vazba propojovacího kabelu.');
    if(o.verze===10&&a.routeMode===undefined&&a.points.length===2){
      a.routeMode=preferredControlMode(first,last,segs);a.routeVia=null;a.points=orthogonalControlPoints(first,last,a.routeMode);
    }
    if(!['hv','vh'].includes(a.routeMode)||(a.routeVia!=null&&(!finite(a.routeVia)||a.routeVia<0||a.routeVia>(a.routeMode==='hv'?o.rozmery.sirka:o.rozmery.vyska))))throw Error('Neplatný směr propojovacího kabelu.');
    const expected=orthogonalControlPoints(first,last,a.routeMode,a.routeVia??null);
    if(expected.length!==a.points.length||expected.some((p,i)=>dist(p,a.points[i])>1e-6||p.componentId!==a.points[i].componentId))throw Error('Neplatný tvar propojovacího kabelu.');
  }
  for(const a of o.prvky.filter(x=>x.type==='route'&&x.circuit===true)){if(o.verze>=16&&a.topologyReview)continue;if(o.verze<9||circuitProblem(a.points,o.prvky,a.id,true)||circuitStats(a.points,o.prvky).kind!==a.kind)throw Error('Neplatný elektrický okruh.');}
  const cs=o.verze>=15?o.okruhy:CircuitEngine.migrate(o.prvky),problem=CircuitEngine.validate(cs,o.prvky);if(problem)throw Error(problem);o.okruhy=cs;
  if(o.roomState!==undefined?!RoomEngine.valid(o.roomState,o.prvky):o.prvky.some(a=>a.roomId!=null||a.roomMode!==undefined||a.roomConflict!==undefined))throw Error('Neplatné místnosti nebo jejich vazby.');
  if(o.verze<16){o.topologyState=TopologyEngine.empty();TopologyEngine.initRoutes(o.prvky,cs,o.loadSettings||{...LoadEngine.defaults(),mainA:null},o.lightingSettings?.eff??100,true);}
  return o;
}

async function projectImage(o){
 const drawing=o.verze>=2&&o.rezim==='kresba',i=drawing?null:new Image();
 if(i)await new Promise((resolve,reject)=>{i.onload=resolve;i.onerror=()=>reject(Error('Podklad se nepodařilo načíst.'));i.src=o.podklad});
 if(i&&(i.naturalWidth!==o.rozmery.sirka||i.naturalHeight!==o.rozmery.vyska))throw Error('Rozměry podkladu neodpovídají projektu.');
 return {drawing,i};
}
function applyProject(o,i,drawing){
    clearSelection();estimateSettings=o.estimateSettings||EstimateEngine.defaults();manual=drawing;source=i;angle=0;img=o.podklad;w=o.rozmery.sirka;h=o.rozmery.vyska;meters=o.meritko;calibration=o.kalibrace;roomState=o.roomState||RoomEngine.empty();roomCache=null;topologyState=o.topologyState||TopologyEngine.empty();unplacedId=null;items=o.prvky;circuits=o.okruhy||CircuitEngine.migrate(items);loadSettings=o.loadSettings||{...LoadEngine.defaults(),mainA:null};syncLoadSettings();lightingSettings=o.lightingSettings||defaultLighting();syncLightingSettings();seq=[...items,...circuits].reduce((m,a)=>Math.max(m,a.id),o.posledniId??0);
    $('reserve').value=o.rezerva;$('autoDimensions').checked=o.zobrazeni?.koty!==false;$('showAreas').checked=o.zobrazeni?.plochy!==false;$('snapNodes').checked=o.zobrazeni?.body!==false;$('showGuides').checked=o.zobrazeni?.voditka!==false;$('allDimensions').checked=o.zobrazeni?.vsechnyKoty!==false;$('doorDimensions').checked=(o.zobrazeni?.kotyDveri??o.zobrazeni?.kotyOtvoru)!==false;$('windowDimensions').checked=(o.zobrazeni?.kotyOken??o.zobrazeni?.kotyOtvoru)!==false;$('manualDimensions').checked=o.zobrazeni?.rucniKoty!==false;$('showElements').checked=o.zobrazeni?.elektro!==false;$('showAppliances').checked=(o.zobrazeni?.spotrebice??o.zobrazeni?.elektro)!==false;$('showMarkings').checked=o.zobrazeni?.oznaceni===true;$('separateRoutes').checked=o.zobrazeni?.soubehy!==false;$('showLighting').checked=o.zobrazeni?.svetelne!==false;$('showSockets').checked=o.zobrazeni?.zasuvkove!==false;$('showData').checked=o.zobrazeni?.datove!==false;$('showOther').checked=o.zobrazeni?.ostatni!==false;$('showGaps').checked=o.zobrazeni?.mezery!==false;dimensionOffsets=Object.assign(Object.create(null),o.zobrazeni?.posunyKot||{});hiddenDimensions=new Set(o.zobrazeni?.skryteKoty||[]);const step=String(o.zobrazeni?.krok??10);$('snap').value=[...$('snap').options].some(x=>x.value===step)?step:'10';if(calibration)$('known').value=calibration.mm;
    resetHistory();drawBackground();if(manual){$('blankWidth').value=Math.round(w*10);$('blankHeight').value=Math.round(h*10)}
    if(!manual&&!meters)setTool('scale');else{showWorkflow(items.some(a=>a.type==='route')?'routes':items.some(a=>symbolTypes.includes(a.type))?'electric':'plan');setTool('select')}
}
let autoDB=null,autoReady=false,autoWriting=false,autoWanted=null,autoSaved=null,autoRevision=null,autoFailed=false,autoRestoring=false,autoRecovery=null;
function autosaveStatus(t,state){
 const n=$('autosaveStatus');n.textContent=t;n.title=t;n.setAttribute('data-state',state);
 $('retryAutosave').hidden=state!=='error';$('recoverAutosave').hidden=state!=='error'||!autoRecovery;
}
function autosaveError(stage,e){
 const why=(e?.name&&e.name!=='Error'?e.name+': ':'')+(e?.message||String(e||'neznámá chyba'));
 autoFailed=true;const t=stage+': '+why;console.error('ElektroPlan autosave',stage,e);
 autosaveStatus(t+' – uložte JSON.','error');message(t);
}
function downloadLocalRecovery(){
 if(!autoRecovery)return;const a=document.createElement('a'),u=URL.createObjectURL(new Blob([autoRecovery.json],{type:'application/json'}));
 a.href=u;a.download='elektroplan-mistni-zaloha.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
$('recoverAutosave').onclick=downloadLocalRecovery;
$('retryAutosave').onclick=()=>{
 if(autoWriting||autoRestoring)return;
 if((items.length||img||pending.length)&&!confirm('Zkusit načíst poslední místní zálohu? Nejprve uložte aktuální práci jako JSON.'))return;
 void restoreAutosave(true);
};
function openAutosaveDB(){
 return new Promise((resolve,reject)=>{
   if(!globalThis.indexedDB){reject(Error('IndexedDB není dostupná. Otevřete aplikaci přímo v běžné kartě prohlížeče.'));return}
   const req=indexedDB.open('elektroplan-autosave',1);
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('projects'))req.result.createObjectStore('projects')};
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Databáze je blokována.'));
 });
}
function readAutosave(db){
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('projects','readonly'),req=tx.objectStore('projects').get('current');
   req.onsuccess=()=>resolve(req.result??null);req.onerror=()=>reject(req.error);tx.onabort=()=>reject(tx.error);
 });
}
function writeAutosave(db,json,expected){
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('projects','readwrite'),store=tx.objectStore('projects'),req=store.get('current');
   const savedAt=Date.now(),revision=String(savedAt)+'-'+Math.random().toString(36).slice(2);
   let conflict=false;
   req.onsuccess=()=>{if((req.result?.revision??null)!==expected){conflict=true;tx.abort();return}store.put({json,savedAt,revision},'current')};
   tx.oncomplete=()=>resolve({savedAt,revision});
   tx.onabort=()=>reject(Error(conflict?'Projekt byl změněn v jiné kartě.':tx.error?.message||'Zápis se nezdařil.'));
   tx.onerror=()=>{};
 });
}
function queueAutosave(){
 if(!autoReady||(!manual&&!img))return;
 try{autoWanted=JSON.stringify(projectData())}catch(e){autosaveError('Příprava místní zálohy',e);return}
 if(autoWanted===autoSaved&&!autoWriting)return;
 if(autoFailed)return;
 autosaveStatus('Ukládání…','saving');void flushAutosave();
}
async function flushAutosave(){
 if(!autoReady||!autoDB||autoWriting||autoFailed||autoWanted===autoSaved||autoWanted===null)return;
 autoWriting=true;const json=autoWanted;
 try{
   validProject(JSON.parse(json));
   const r=await writeAutosave(autoDB,json,autoRevision);
   autoRevision=r.revision;autoSaved=json;autoRecovery={json,savedAt:r.savedAt,revision:r.revision};
   if(autoWanted===json)autosaveStatus('Automaticky uloženo '+new Date(r.savedAt).toLocaleTimeString('cs-CZ'),'saved');
 }catch(e){autosaveError('Automatické uložení selhalo',e)}
 finally{autoWriting=false;if(!autoFailed&&autoWanted!==autoSaved)void flushAutosave()}
}
async function restoreAutosave(retry=false){
 if(autoRestoring)return;autoRestoring=true;autoReady=false;
 const header=document.querySelector('header'),main=document.querySelector('main');header.inert=true;main.inert=true;
 const existing=manual||!!img;let stage='Otevření místní databáze';
 autosaveStatus('Načítání místní zálohy…','saving');
 try{
   if(autoDB)autoDB.close();
   autoDB=await openAutosaveDB();autoDB.onversionchange=()=>{autoDB.close();autosaveError('Místní databáze',Error('Databáze byla změněna.'))};
   stage='Čtení místní zálohy';const saved=await readAutosave(autoDB);
   if(saved){
     autoRecovery=saved;
     stage='Kontrola uloženého projektu';const o=validProject(JSON.parse(saved.json));
     stage='Načtení podkladu';const {drawing,i}=await projectImage(o);
     stage='Zobrazení uloženého projektu';applyProject(o,i,drawing);
     autoRevision=saved.revision;autoSaved=JSON.stringify(projectData());
     autosaveStatus('Obnoveno · '+new Date(saved.savedAt).toLocaleTimeString('cs-CZ'),'saved');message('Projekt byl automaticky obnoven.');
   }else{
     autoRevision=null;autoSaved=null;autoRecovery=null;
     if(!existing)$('newPlan').click();
   }
   autoFailed=false;autoReady=true;autoWanted=null;queueAutosave();
 }catch(e){
   // Zálohu nikdy nemažeme ani nepřepisujeme po chybě obnovy.
   autoFailed=true;
   if(!manual&&!img){try{$('newPlan').click()}catch(initError){console.error('ElektroPlan initializace',initError)}}
   autoReady=true;autosaveError(stage,e);
 }finally{autoRestoring=false;header.inert=false;main.inert=false}
}
window.addEventListener('beforeunload',e=>{
 if((autoReady&&(autoWriting||autoWanted!==autoSaved))||pending.length){e.preventDefault();e.returnValue=''}
});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')queueAutosave()});
window.addEventListener('pagehide',queueAutosave);
document.addEventListener('change',e=>{if(['snap','snapNodes'].includes(e.target.id))queueAutosave()});
let loadingProject=false;
$('open').onclick=()=>{if(!loadingProject)$('projectFile').click()};
$('projectFile').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f||loadingProject)return;
  loadingProject=true;$('open').disabled=true;
  try{
    const o=validProject(JSON.parse(await f.text()));
    const {drawing,i}=await projectImage(o);
    if((img||manual||items.length||pending.length)&&!confirm('Nahradit aktuální projekt? Neuložené změny budou ztraceny.'))return;
    applyProject(o,i,drawing);message('Projekt byl načten.');
  }catch(err){message('Projekt nelze otevřít: '+(err instanceof SyntaxError?'Neplatný soubor JSON.':err.message))}
  finally{loadingProject=false;$('open').disabled=false}
};

const workflowSteps=[
 ['plan','Půdorys','Nakreslete místnosti a přidejte značky vybavení. Rozměry jsou volitelné.'],
 ['calc','Schéma','Elektrická topologie ze značek půdorysu. Vyberte okruh pro úpravy.'],
 ['routes','Kabelové trasy','Zakreslete kabely původním pravoúhlým editorem a ověřte jejich délky.'],
 ['report','Zakázka','Materiál, práce a vaše jednotkové ceny.']
];
function workflowForTool(t){if(t==='route')return 'routes';if(t!=='select'&&t!=='erase')return 'plan';return null}
function showWorkflow(step){
 if(step==='electric')step='plan';if(step==='panel')step='calc';
 if(step!==workflowStep){$('calcProposal').hidden=true;$('estimateInstallation').hidden=false;$('calcOverview').hidden=false;}
 const top=step;if(!workflowSteps.some(x=>x[0]===top))return;
 workflowStep=step;const i=workflowSteps.findIndex(x=>x[0]===top),drawing=step==='plan'||step==='routes';
 $('stepNumber').textContent='KROK '+String(i+1).padStart(2,'0');$('stepTitle').textContent=workflowSteps[i][1];$('stepHint').textContent=workflowSteps[i][2];
 for(const el of document.querySelectorAll('[data-stage]'))el.hidden=!el.dataset.stage.split(' ').includes(step);
 for(const el of document.querySelectorAll('[data-step]'))el.setAttribute('aria-current',el.dataset.step===top?'step':'false');
 $('workspaceMain').dataset.view=drawing?'drawing':'summary';$('drawingWorkspace').hidden=!drawing;$('calcWorkspace').hidden=step!=='calc';$('panelWorkspace').hidden=true;$('reportWorkspace').hidden=step!=='report';
 $('nextStep').hidden=i===workflowSteps.length-1;$('nextStep').textContent=i<workflowSteps.length-1?workflowSteps[i+1][1]+' →':'';
}
function navigateWorkflow(step){
 if(step===workflowStep)return;
 if((pending.length||switchPlan)&&!confirm('Zrušit rozpracovaný prvek nebo trasu a přejít dál?'))return;
 clearSelection();focusedCircuitId=null;showWorkflow(step);setTool('select');drawPreview();
}
function updateWorkflowOverview(b){
 const d=b.breakdown,kw=n=>fmt(n/1000)+' kW',limit=loadSettings.mainA??Infinity,n=loadSettings.phaseCount,routed=circuits.filter(c=>CircuitEngine.coverage(c,items).routes.length).length,points=new Set(circuits.flatMap(c=>c.pointIds)),unassigned=items.filter(a=>CircuitEngine.pointKind(a)&&!points.has(a.id)).length,over=b.phaseA.slice(0,n).some(a=>a>limit+1e-8);
 const add=(host,tag,t,cls='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=t;host.append(e);return e};
 if(workflowStep==='routes')refreshRouteChoice();
 const quick=$('routeQuick');quick.replaceChildren();add(quick,'strong',routed+' / '+circuits.length+' okruhů s trasou');add(quick,'div',circuits.length-routed+' zbývá zakreslit.');
 const stale=items.filter(a=>a.type==='route'&&routeIssues(a).length);if(stale.length)add(quick,'p',stale.length+' tras vyžaduje kontrolu po změně zadání nebo importu. Vyberte trasu pro podrobnosti.','warn');
 if(!circuits.length)add(quick,'p','Nejprve navrhněte okruhy v kroku Schéma. Délky vyžadují měřítko a skutečné trasy.');
 if(typeof updateEstimateViews==='function')updateEstimateViews();
 if(!['calc','panel'].includes(workflowStep))return;
 const host=$(workflowStep==='calc'?'calcOverview':'panelOverview');host.replaceChildren();
 const grid=add(host,'div','','overviewGrid');
 for(const [title,value,detail] of [['Instalovaný příkon',kw(b.installedW),'Známé spotřebiče a světla'],['Odhad zatížení',kw(b.designW),'Včetně odhadu zásuvek'],['Elektrické okruhy',String(circuits.length),routed+' s trasou']]){
  const card=add(grid,'div',title,'overviewMetric');add(card,'strong',value);add(card,'div',detail);
 }
 const phase=add(host,'div','','overviewPhases');add(phase,'h3','Zatížení fází · '+n+'×'+(Number.isFinite(limit)?limit+' A':'neznámý limit')+(loadSettings.confirmed?'':' (nepotvrzeno)'));
 const supply=LoadEngine.assessSupply(b);add(phase,'p',({overload:'Překročen stávající hlavní jistič v předběžné bilanci (scénář nebo nominální zatížení s rezervou).',incomplete:'Neúplné nebo rozporné údaje – dostatečnost přívodu nelze potvrdit.',estimate:'Odhad je pod zadaným limitem; obsahuje předpoklady.',within:'Zadané proudy jsou pod limitem v této předběžné bilanci.'})[supply.status],supply.status==='overload'?'loadAlert':supply.status==='incomplete'?'warn':'loadMuted');
 for(let i=0;i<n;i++){
  const row=add(phase,'div','','loadPhase'),head=add(row,'div','','loadPhaseHead');add(head,'span','L'+(i+1));add(head,'span',fmt(b.phaseA[i])+' / '+(Number.isFinite(limit)?limit+' A':'neznámý limit'),b.phaseA[i]>limit?'loadAlert':'');
  const bar=add(row,'div','','loadBar'),max=Math.max(Number.isFinite(limit)?limit:0,b.phaseA[i],1);
  for(const [v,cls] of [[d.knownA[i],b.phaseA[i]>limit?'over':''],[d.reserveA[i],'reservePart']]){const el=add(bar,'span','',cls);el.style.width=(v/max*100)+'%'}
  add(row,'div','Odhad současnosti '+fmt(d.knownA[i])+' A · rezerva '+fmt(d.reserveA[i])+' A','loadMuted');add(row,'div','Nominální maximum známých zátěží: '+fmt(d.fullA[i])+' A',d.fullA[i]>limit?'loadAlert':'loadMuted');
 }
 const notes=add(host,'div','','overviewNotes');
 renderSupplyCheck(notes,b);
 if(over)add(notes,'p','Odhad překračuje limit přívodu. Prověřte zatížení.','loadAlert');else if(d.fullA.slice(0,n).some(a=>a>limit))add(notes,'p','Nominální maximum překračuje limit přívodu. Snížená současnost přetížení neodstraňuje.','loadAlert');
 if(unassigned)add(notes,'p',unassigned+' bodů ještě nemá okruh.','warn');
 if(d.unassignedFree)add(notes,'p','Rezerva nezařazených zásuvek zatím není započtena.','loadMuted');
 if(d.unallocated)add(notes,'p','Některé zátěže nemají přiřazené fáze.','warn');
 if(b.incomplete)add(notes,'p','Bilance je neúplná; podrobnosti a parametry najdete v bilanci zatížení.','loadMuted');
 add(notes,'p','Orientační výpočet, nikoli ověřený návrh jištění.','loadMuted');
}
function syncRouteChoice(){
 const c=circuits.find(c=>String(c.id)===$('routeChoice').value),ready=!!c&&!!meters&&c.panelId!=null&&c.pointIds.length>0&&!CircuitEngine.coverage(c,items).routes.length;
 $('routeDesign').disabled=!ready||c?.kind==='lighting';$('routeManual').disabled=!ready;
 $('routeDesign').title=c?.kind==='lighting'?'Světelnou trasu zakreslete ručně podle zapojení.':'Předběžný pravoúhlý návrh';
}
function refreshRouteChoice(){
 const sel=$('routeChoice'),prev=sel.value,choices=circuits.filter(c=>c.pointIds.length&&c.panelId!=null&&!CircuitEngine.coverage(c,items).routes.length);
 sel.replaceChildren();
 if(!choices.length){const o=document.createElement('option');o.value='';o.textContent='Žádný připravený okruh';sel.append(o);sel.value=''}
 else{for(const c of choices){const o=document.createElement('option');o.value=String(c.id);o.textContent=CircuitEngine.mark(c)+' · '+c.name;sel.append(o)}sel.value=choices.some(c=>String(c.id)===prev)?prev:String(choices[0].id)}
 syncRouteChoice();
}
function initWorkflowUI(){
 for(const b of document.querySelectorAll('[data-step]'))b.onclick=()=>navigateWorkflow(b.dataset.step);
 $('nextStep').onclick=()=>{const i=workflowSteps.findIndex(x=>x[0]===workflowStep);if(i<workflowSteps.length-1)navigateWorkflow(workflowSteps[i+1][0])};
 $('closeProperties').onclick=()=>{clearSelection();render();drawPreview()};
 const openReport=id=>{navigateWorkflow('report');if(workflowStep==='report'&&id)$(id).open=true};
 $('planReport').onclick=showRoomReport;$('checkConnections').onclick=()=>openReport('connectionsSection');$('routeReport').onclick=()=>openReport('sharedSection');
 for(const [id,target] of [['routeCircuits','openCircuits'],['routeMarkings','openMarkings'],['panelBalance','openLoadBalance'],['panelCircuits','openCircuits'],['reportBalance','openLoadBalance']])$(id).onclick=()=>$(target).click();
 $('calculateProject').onclick=showEstimateProposal;$('editRoutes').onclick=()=>navigateWorkflow('routes');$('backEstimate').onclick=()=>navigateWorkflow('calc');
 $('routeChoice').onchange=syncRouteChoice;
 $('routeDesign').onclick=()=>{const c=circuits.find(c=>String(c.id)===$('routeChoice').value);if(c)beginCircuitRoute(c,true)};
 $('routeManual').onclick=()=>{const c=circuits.find(c=>String(c.id)===$('routeChoice').value);if(c)beginCircuitRoute(c,false)};
 showWorkflow('plan');
}

