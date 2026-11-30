const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const L=vm.runInNewContext(read('load-engine.js')+';LoadEngine'),C=vm.runInNewContext(read('circuit-engine.js')+';CircuitEngine');
const plain=x=>JSON.parse(JSON.stringify(x)),app=(id,extra={})=>({...L.makeAppliance('custom'),id,type:'appliance',powerW:2300,pf:1,source:'nameplate',...extra});
const settings={...L.defaults(),confirmed:true},point=(id,type='socket')=>({id,type,p:{x:id*100,y:100}});
const circuit=(id,pointIds=[],applianceIds=[],kind='socket')=>({id,kind,name:'Test '+id,panelId:1,pointIds,applianceIds,cable:'Neurčený'});
const route=(id,pointId,circuitId,kind='socket')=>({id,type:'route',kind,circuit:true,circuitId,cable:'Neurčený',points:[{x:100,y:100,componentId:1},{x:200,y:100,componentId:pointId}]});
test('all 230/400 connection combinations, capacity and no implicit binding',()=>{
 for(const mode of Object.keys(L.modes))for(const connectionType of ['socket','fixed'])for(const type of ['socket','socket2','socket3','socket400','outlet','light']){
  const a=app(10,{mode,connectionType}),p=point(2,type),expected=connectionType==='fixed'?type==='outlet':mode==='1N'?['socket','socket2','socket3'].includes(type):type==='socket400';
  assert.equal(L.compatible(a,p),expected);assert.equal(C.compatible(a,p),expected);
 }
 const p=point(2,'socket2'),a=app(3),b=app(4,{connectionPointId:2}),c=app(5,{connectionPointId:2});
 assert.equal(L.connectionIssue(a,p,[p,b]),null);assert.ok(L.connectionIssue(a,p,[p,b,c]));assert.equal(a.connectionPointId,null);
});
test('wrong socket never absorbs multi-phase appliance or consumes socket reserve',()=>{
 const a=app(3,{mode:'2N',powerW:7200,connectionPointId:2}),items=[point(1,'panel'),point(2),route(4,2,5),a];
 const b=L.aggregate(items,settings,undefined,undefined,[circuit(5,[2])]);
 assert.equal(b.groups.find(g=>g.circuitId===5).applianceIds.length,0);
 assert.equal(b.groups.find(g=>g.applianceIds.includes(3)).n,2);assert.equal(b.installedW,7200);assert.equal(b.breakdown.reserveW,1500);
 assert.ok(b.diagnostics.some(d=>d.id===3&&d.level==='error'));assert.equal(L.assessSupply(b).candidateA,null);
});
test('explicit connection retires empty planned circuit once, transfers locks, rejects conflict',()=>{
 const a=app(3),items=[point(1,'panel'),point(2),a],circuits=[circuit(4,[],[3]),circuit(5,[2])];
 const before=JSON.stringify({items,circuits});const linked=C.linkPlan(a,items[1],items,circuits,{...settings,assignments:{'r:4':[2]}});
 assert.equal(linked.error,undefined);assert.equal(linked.circuits.length,1);assert.deepEqual(plain(linked.assignments),{'r:5':[2]});assert.equal(JSON.stringify({items,circuits}),before);
 assert.ok(C.linkPlan(a,items[1],items,circuits,{...settings,assignments:{'r:4':[2],'r:5':[0]}}).error);
 assert.ok(C.linkPlan({...a,phases:[0]},items[1],items,circuits,{...settings,assignments:{'a:3':[2]}}).error);
 const b=L.aggregate(items.map(x=>x.id===3?{...a,connectionPointId:2}:x),{...settings,assignments:linked.assignments},undefined,undefined,linked.circuits);
 assert.equal(b.installedW,2300);assert.equal(b.designW,2300);assert.equal(b.groups.filter(g=>g.applianceIds.includes(3)).length,1);
});
test('link fills existing dedicated demand with an outlet without creating cable or losing ID',()=>{
 const a=app(3,{connectionType:'fixed'}),items=[point(1,'panel'),point(2,'outlet'),a],cs=[circuit(4,[],[3],'fixed')];
 const p=C.linkPlan(a,items[1],items,cs,settings);assert.equal(p.error,undefined);assert.deepEqual(plain(p.circuits[0].pointIds),[2]);assert.equal(p.circuits[0].id,4);assert.equal(items.filter(x=>x.type==='route').length,0);
});
test('unlinked, removed point, removed circuit and overbooked outlet retain load and diagnostics',()=>{
 for(const pointId of [null,999]){const b=L.aggregate([app(3,{connectionPointId:pointId})],settings);assert.equal(b.installedW,2300);assert.ok(b.diagnostics.some(d=>d.id===3&&d.level==='missing'));}
 const items=[point(2,'outlet'),app(3,{connectionType:'fixed',connectionPointId:2}),app(4,{connectionType:'fixed',connectionPointId:2})],b=L.aggregate(items,settings);
 assert.equal(b.installedW,4600);assert.ok(b.diagnostics.some(d=>d.level==='error'&&d.msg.includes('vývodů')));
});
test('supply check does not hide nominal overload behind a reduced scenario and never changes settings',()=>{
 const s={...settings,demandFactor:.1},a=app(3,{powerW:6900,connectionType:'fixed',connectionPointId:2,phases:[0]}),items=[point(1,'panel'),point(2,'outlet'),a,route(4,2,5,'fixed')];
 const b=L.aggregate(items,s,undefined,undefined,[circuit(5,[2],[],'fixed')]),supply=L.assessSupply(b);
 assert.equal(supply.status,'overload');assert.equal(supply.scenarioA[0],3);assert.equal(supply.nominalA[0],30);assert.equal(supply.candidateA,32);assert.equal(s.mainA,25);
 assert.ok(b.diagnostics.some(d=>d.level==='error'&&d.msg.includes('Nominální')));
});
test('incomplete supply and unavailable phases never yield false within-limit or a candidate',()=>{
 for(const a of [app(3,{powerW:null}),app(3,{mode:'2N',phases:[0,1],powerW:7200}),app(3,{mode:'3N',powerW:11000})]){
  const b=L.aggregate([a],{...settings,phaseCount:1}),supply=L.assessSupply(b);assert.equal(supply.status,'incomplete');assert.equal(supply.candidateA,null);
 }
 const b=L.aggregate([point(1,'panel'),point(2),app(3,{connectionPointId:2}),route(4,2,5)],{...settings,confirmed:false},undefined,undefined,[circuit(5,[2])]);
 assert.equal(L.assessSupply(b).status,'incomplete');
});
test('PF, asymmetry and nameplate currents remain explicit; scenarios keep installed power',()=>{
 const a=app(3,{mode:'2N',powerW:7200,pf:.8,branchW:[4600,2600],nameplateA:[30,18],factors:{cooking:0,laundry:.5,heating:1}}),before=JSON.stringify(a);
 for(const [scenario,factor] of [['all',1],['cooking',0],['laundry',.5],['heating',1]]){
  const c=L.calculate(a,{...settings,scenario});assert.equal(c.installedW,7200);assert.equal(c.designW,7200*factor);assert.deepEqual(plain(c.currents),[30*factor,18*factor]);assert.ok(c.diagnostics.some(d=>d.msg.includes('Štítkový')));
 }
 assert.equal(JSON.stringify(a),before);assert.ok(L.calculate(app(3,{mode:'3N',pf:null}),settings).diagnostics.some(d=>d.msg.includes('Rovnoměrné')));
});
test('nominal socket minimum and scenario residual each counted once',()=>{
 const a=app(3,{powerW:2300,connectionPointId:2}),items=[point(1,'panel'),point(2,'socket2'),a,route(4,2,5)],cs=[circuit(5,[2])];
 const b=L.aggregate(items,{...settings,demandFactor:0},undefined,undefined,cs);
 assert.equal(b.designW,1500);assert.equal(b.breakdown.reserveW,1500);assert.equal(Math.max(...b.breakdown.nominalA),10);assert.equal(b.installedW,2300);
});
test('invalid mode, PF, branch count and duplicate phase locks are rejected',()=>{
 for(const extra of [{mode:'bad'},{pf:0},{pf:1.1},{mode:'2N',branchW:[100]},{mode:'2N',phases:[0,0]},{mode:'2L',branchW:[100,100]},{mode:'3N',nameplateA:[12]}])assert.equal(L.calculate(app(3,extra),settings).currents,null);
});
test('conflicting nameplate or branch data prevent a breaker candidate, without replacing the currents',()=>{
 for(const extra of [{nameplateA:[0]},{mode:'2N',branchW:[100,100],phases:[0,1]}]){
  const a=app(3,{connectionType:'fixed',connectionPointId:2,...extra}),items=[point(1,'panel'),point(2,'outlet'),a,route(4,2,5,'fixed')],b=L.aggregate(items,settings,undefined,undefined,[circuit(5,[2],[],'fixed')]);
  assert.equal(L.assessSupply(b).status,'incomplete');assert.equal(L.assessSupply(b).candidateA,null);if(extra.nameplateA)assert.deepEqual(plain(b.groups[0].loads[0].fullCurrents),[0]);
 }
});
