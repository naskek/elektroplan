const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({});
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
vm.runInContext(read('circuit-engine.js')+'\n'+read('estimate-engine.js'),context);
const engine=vm.runInContext('EstimateEngine',context);
const route=(id,circuitId,pointId,cable='CYKY 3×2,5',end={x:5,y:0})=>({id,type:'route',circuit:true,circuitId,cable,vertical:0,points:[{x:0,y:0,componentId:1},{...end,componentId:pointId}]});
const circ=(id,pointIds,cable='CYKY 3×2,5')=>({id,kind:'socket',pointIds,applianceIds:[],name:'Test',cable,panelId:1});
const pts=[{id:1,type:'panel',p:{x:0,y:0}},...Array.from({length:4},(_,i)=>({id:i+2,type:'socket',p:{x:5,y:0}}))];
const rs=[route(20,10,2),route(21,11,3),route(22,12,4,'CYKY 3×1,5')];
const cs=[circ(10,[2,5]),circ(11,[3]),circ(12,[4],'CYKY 3×1,5')];
const model=(items=[...pts,...rs],circuits=cs,meters=1,status=()=>[])=>engine.cables(items,circuits,meters,0,engine.defaults(),status);
const bill=(m,items=[...pts,...rs],circuits=cs)=>engine.bill(items,circuits,null,m,[],{total:{}},engine.defaults());
test('5 m společného souběhu tří kabelů znamená 15 m kabelu bez přídavků',()=>{
 const m=model();assert.equal(m.unique,5);assert.equal(m.common,5);assert.equal(m.horizontalCable,15);
 assert.equal(m.shared.parts[0].cables.length,2);
 assert.equal(m.shared.parts[0].cables.find(c=>c.cable==='CYKY 3×2,5').count,2);
});
test('částečná trasa má známý mezisoučet i neznámou chybějící část',()=>{
 const m=model();assert.equal(m.unrouted,1);
 const missing=m.rows.find(r=>r.key==='missing-route:10');
 assert.equal(missing.total,null);assert.equal(missing.complete,false);
 const b=bill(m);
 const mat=b.rows.find(r=>r.key==='cable:CYKY 3×2,5');
 assert.equal(mat.qty,10);assert.equal(mat.complete,false);
 assert.equal(b.rows.find(r=>r.key==='lay').qty,15);
 assert.equal(b.rows.find(r=>r.key==='lay').complete,false);
 assert.equal(b.rows.find(r=>r.key==='path').qty,5);
 assert.equal(b.rows.find(r=>r.key==='path').complete,false);
});
test('křížení bez souběhu není společná trasa',()=>{
 const crossing=route(31,13,5,'CYKY 3×2,5',{x:2,y:5});
 crossing.points[0]={x:2,y:-5,componentId:1};
 const m=model([...pts,rs[0],crossing],[circ(10,[2]),circ(13,[5])]);
 assert.equal(m.common,0);assert.equal(m.unique,15);assert.equal(m.horizontalCable,15);
});
test('neznámé měřítko a zastaralé trasy nezískají potvrzenou délku',()=>{
 const m=model([...pts,...rs],cs,null,()=>['Změněné zadání okruhu']);
 assert.equal(m.horizontalCable,null);assert.equal(m.unique,null);assert.equal(m.staleRoutes,3);
 assert.ok(m.rows.every(r=>r.total===null&&!r.complete));
});
test('spotřebič bez pokrytého připojovacího bodu zůstává v chybějícím rozsahu',()=>{
 const items=[...pts,...rs,{id:40,type:'appliance',connectionPointId:null}];
 const circuits=[{...circ(10,[2]),applianceIds:[40]},...cs.slice(1)];
 const m=model(items,circuits);
 assert.equal(m.unrouted,1);
 assert.match(m.rows.find(r=>r.key==='missing-route:10').source,/1 spotřebičů/);
});
test('neznámé množství před známým neztratí známý mezisoučet stejného kabelu',()=>{
 const circuits=[circ(99,[5]),circ(10,[2])];
 const items=[...pts,rs[0]];
 const m=model(items,circuits,null);
 // Bez měřítka jsou všechny délky neznámé; explicitní známý díl zůstane mezisoučtem.
 m.rows.find(r=>r.key==='route:20').total=5;
 m.rows.reverse();
 const b=bill(m,items,circuits);
 const mat=b.rows.find(r=>r.key==='cable:CYKY 3×2,5');
 assert.equal(mat.qty,5);assert.equal(mat.complete,false);
});
