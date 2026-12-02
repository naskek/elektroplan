/* Logická identita a revize. Žádné rozhodování podle polohy ani druhý inventář. */
const TopologyEngine=(()=>{
 const types=['appliance','panel','socket','socket2','socket3','socket400','outlet','junction','light','switch1','switch5','switch6','switch7','switch66','data1','data2','tv'];
 const logical=a=>types.includes(a?.type);
 const ordered=v=>Array.isArray(v)?v.map(ordered):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,ordered(v[k])])):v;
 const key=v=>JSON.stringify(ordered(v));
 const electric=a=>Object.fromEntries(Object.entries(a).filter(([k])=>!['p','rotation','roomId','roomMode','roomConflict','name','panelDesign','fitting','procurementState'].includes(k)));
 function inputs(items,circuits,settings,eff){return key({items:items.filter(logical).map(electric).sort((a,b)=>a.id-b.id),circuits:circuits.map(c=>({...c,name:undefined,pointIds:[...c.pointIds].sort((a,b)=>a-b),applianceIds:[...c.applianceIds].sort((a,b)=>a-b)})).sort((a,b)=>a.id-b.id),settings:Object.fromEntries(Object.entries(settings).filter(([k])=>k!=='scenarioNote')),eff});}
 const empty=()=>({version:1,reviewed:null});
 const valid=s=>!!s&&s.version===1&&(s.reviewed===null||typeof s.reviewed==='string'&&s.reviewed.length<=20000000);
 function members(c,items){
  const ids=new Set(c.pointIds);
  for(const a of items.filter(a=>a.type==='appliance')){const p=items.find(p=>p.id===a.connectionPointId);if(CircuitEngine.compatible(a,p)?c.pointIds.includes(p.id):c.applianceIds.includes(a.id))ids.add(a.id);}
  return items.filter(a=>ids.has(a.id));
 }
 function graph(items,circuits){
  const nodes=items.filter(logical).map(a=>({id:'item:'+a.id,itemId:a.id,type:a.type}));
  nodes.push({id:'supply',type:'supply'});
  const links=[];
  for(const p of items.filter(a=>a.type==='panel')){nodes.push({id:'main:'+p.id,type:'mainSwitch'});links.push({id:'supply:'+p.id,from:'supply',to:'main:'+p.id},{id:'panel:'+p.id,from:'main:'+p.id,to:'item:'+p.id});}
  for(const c of circuits){nodes.push({id:'circuit:'+c.id,circuitId:c.id,type:'circuit'});links.push({id:'feed:'+c.id,from:c.panelId==null?null:'item:'+c.panelId,to:'circuit:'+c.id});for(const id of [...c.pointIds,...c.applianceIds])links.push({id:'membership:'+id,from:'circuit:'+c.id,to:'item:'+id});}
  for(const a of items.filter(a=>a.type==='appliance'&&a.connectionPointId!=null))links.push({id:'connection:'+a.id,from:'item:'+a.connectionPointId,to:'item:'+a.id,valid:!LoadEngine.connectionIssue(a,items.find(p=>p.id===a.connectionPointId),items)});
  return {version:1,nodes,links};
 }
 function routeKey(r,items,circuits,settings,eff){
  const c=circuits.find(c=>c.id===CircuitEngine.routePlanId(r)),ids=new Set(c?[c.panelId,...c.pointIds,...c.applianceIds]:r.points.map(p=>p.componentId));
  for(const a of items)if(a.type==='appliance'&&a.connectionPointId!=null&&ids.has(a.connectionPointId))ids.add(a.id);
  const assignments=Object.fromEntries(Object.entries(settings.assignments).filter(([k])=>k==='r:'+c?.id||/^[pa]:/.test(k)&&ids.has(Number(k.slice(2)))));
  const subset=items.filter(a=>ids.has(a.id));
  return inputs(subset,c?[c]:[],{phaseCount:settings.phaseCount,ln:settings.ln,ll:settings.ll,assignments},subset.some(a=>a.type==='light')?eff:null);
 }
 const validReview=r=>r&&r.version===1&&typeof r.electrical==='string'&&r.electrical.length<=20000000&&typeof r.legacy==='boolean';
 function initRoutes(items,circuits,settings,eff,legacy=false){for(const r of items.filter(a=>a.type==='route'&&a.circuit&&!a.topologyReview))r.topologyReview={version:1,electrical:routeKey(r,items,circuits,settings,eff),legacy};}
 function routeIssues(r,items,circuits,settings,eff){
  if(!r.circuit)return [];
  const c=circuits.find(c=>c.id===CircuitEngine.routePlanId(r)),map=new Map(items.map(a=>[a.id,a])),issues=[];
  if(!c||r.kind!==c.kind||r.points[0]?.componentId!==c.panelId||CircuitEngine.connectedIds(r).slice(1).some(id=>!c.pointIds.includes(id))||r.cable!==c.cable)issues.push('Změněné elektrické vazby');
  if(r.points.some(p=>p.componentId!=null&&(!map.get(p.componentId)?.p||Math.hypot(map.get(p.componentId).p.x-p.x,map.get(p.componentId).p.y-p.y)>1e-6)))issues.push('Chybějící nebo přesunutý koncový bod');
  if(r.topologyReview?.electrical!==routeKey(r,items,circuits,settings,eff))issues.push('Změněné zadání okruhu');
  if(r.topologyReview?.legacy)issues.push('Původní trasa vyžaduje kontrolu');
  return issues;
 }
 function diagnose(items,circuits){
  const issues=[];
  for(const a of items.filter(a=>a.type==='appliance'&&a.connectionPointId!=null)){const error=LoadEngine.connectionIssue(a,items.find(p=>p.id===a.connectionPointId),items);if(error)issues.push({id:a.id,message:error});}
  return issues;
 }
 return {members,logical,types,inputs,empty,valid,graph,routeKey,validReview,initRoutes,routeIssues,diagnose};
})();
