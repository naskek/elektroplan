/* Persistent room identities over the existing orthogonal detector. No drawing logic. */
const RoomEngine=(()=>{
 const placements=new WeakMap();
 const empty=()=>({version:1,nextId:1,rooms:[]});
 const area=rects=>rects.reduce((n,r)=>n+(r[2]-r[0])*(r[3]-r[1]),0);
 const overlap=(a,b)=>{let n=0;for(const r of a)for(const s of b)n+=Math.max(0,Math.min(r[2],s[2])-Math.max(r[0],s[0]))*Math.max(0,Math.min(r[3],s[3])-Math.max(r[1],s[1]));return n};
 function candidates(result,segs,p){
  if(!p||!result?.at)return [];
  const eps=.0001,onWall=segs.some(s=>{const dx=s.b.x-s.a.x,dy=s.b.y-s.a.y,t=Math.max(0,Math.min(1,((p.x-s.a.x)*dx+(p.y-s.a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-s.a.x-t*dx,p.y-s.a.y-t*dy)<=eps});
  const points=onWall?[[-eps,-eps],[-eps,eps],[eps,-eps],[eps,eps]].map(([x,y])=>({x:p.x+x,y:p.y+y})):[p];
  return [...new Set(points.map(q=>result.at(q)?.id).filter(id=>id!=null))];
 }
 function reconcile(raw,state,list,segs){
  const previous=state.rooms.filter(r=>r.active),incoming=raw.rooms||[],links=incoming.map(n=>previous.filter(o=>overlap(n.rects,o.rects)>.5*Math.min(area(n.rects),area(o.rects))));
  const uses=new Map();for(const group of links)for(const r of group)uses.set(r.id,(uses.get(r.id)||0)+1);
  const mapped=new Map();for(let i=0;i<incoming.length;i++){
   const n=incoming[i],group=links[i],old=group.length===1&&uses.get(group[0].id)===1?group[0]:null;
   const rec=old||{id:state.nextId++,name:'',ceilingHeight:null,targetLux:null,active:true,origins:group.map(r=>r.id),rects:[]};
   if(!old)state.rooms.push(rec);
   rec.active=true;rec.rects=n.rects;rec.area=n.area;rec.perimeter=n.perimeter;
   mapped.set(n,{...n,id:rec.id,record:rec});
  }
  const active=new Set([...mapped.values()].map(r=>r.id));
  for(const r of previous)if(!active.has(r.id)){r.active=false;r.reason=(uses.get(r.id)||0)>1?'split':uses.has(r.id)?'merge':'missing'}
  const result={...raw,rooms:[...mapped.values()],at:p=>mapped.get(raw.at?.(p))||null};
  sync(result,state,list,segs);
  return result;
 }
 function sync(result,state,list,segs){
  let positions=placements.get(state);if(!positions){positions=new Map();placements.set(state,positions);}
  for(const a of list){
   if(!a.p){const room=state.rooms.find(r=>r.id===a.roomId);if(a.roomId!=null&&!room?.active)a.roomConflict=room?.reason||'missing';continue;}
   if(!['name','appliance','panel','socket','socket2','socket3','socket400','outlet','data1','data2','tv','junction','light','switch1','switch5','switch6','switch7','switch66'].includes(a.type))continue;
   const before=positions.get(a.id),moved=before&&(before.x!==a.p.x||before.y!==a.p.y);positions.set(a.id,{...a.p});
   if(a.roomMode==='manual'&&a.roomId===null)continue;
   const ids=candidates(result,segs,a.p),known=state.rooms.find(r=>r.id===a.roomId);
   if(a.roomId!=null){
    if(!known?.active)a.roomConflict=known?.reason||'missing';
    else if(moved&&!a.roomConflict&&a.roomMode!=='manual'&&!ids.includes(a.roomId))a.roomConflict='position';
   }else if(!a.roomConflict||['boundary','outside'].includes(a.roomConflict)){
    a.roomId=ids.length===1?ids[0]:null;
    if(a.roomId===null)a.roomConflict=ids.length?'boundary':'outside';else delete a.roomConflict;
   }
  }
  for(const r of result.rooms){
   const names=list.filter(a=>a.type==='name'&&a.roomId===r.id&&!a.roomConflict).sort((a,b)=>a.id-b.id);
   if(names.length){r.record.name=names.map(a=>a.name).join(' / ');const n=names[0];if(n.ceilingHeight!==undefined)r.record.ceilingHeight=n.ceilingHeight;if(n.targetLux!==undefined)r.record.targetLux=n.targetLux;}
  }
 }
 function valid(state,list){
  const id=n=>Number.isSafeInteger(n)&&n>0,nullable=(v,max)=>v===null||typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=max;
  if(!state||state.version!==1||!id(state.nextId)||!Array.isArray(state.rooms)||state.rooms.length>10000)return false;
  const ids=new Set();let count=0;
  for(const r of state.rooms){
   if(!r||!id(r.id)||r.id>=state.nextId||ids.has(r.id)||typeof r.active!=='boolean'||typeof r.name!=='string'||r.name.length>2000||!nullable(r.ceilingHeight,20)||r.ceilingHeight!==null&&r.ceilingHeight<1||!nullable(r.targetLux,10000)||!Array.isArray(r.rects)||!r.rects.length||!Array.isArray(r.origins||[])||!(r.origins||[]).every(id))return false;
   ids.add(r.id);count+=r.rects.length;if(count>250000)return false;
   if(!r.rects.every(q=>Array.isArray(q)&&q.length===4&&q.every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=10000)&&q[0]<q[2]&&q[1]<q[3]))return false;
  }
  return list.every(a=>(a.roomId===undefined||a.roomId===null||ids.has(a.roomId))&&(a.roomMode===undefined||a.roomMode==='manual')&&(a.roomConflict===undefined||['split','merge','missing','position','boundary','outside'].includes(a.roomConflict)));
 }
 return {empty,reconcile,sync,candidates,valid,overlap};
})();
