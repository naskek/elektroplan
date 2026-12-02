const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const L=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../load-engine.js'),'utf8')+';LoadEngine');
const plain=x=>JSON.parse(JSON.stringify(x));
const appliance=(id,extra={})=>({...L.makeAppliance('custom'),type:'appliance',id,powerW:2300,pf:1,source:'nameplate',...extra});
const settings={...L.defaults(),confirmed:true};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('shared phase optimization keeps one physical proposal across scenarios, locks and asymmetric branches',()=>{
 const items=[appliance(1,{powerW:7200,mode:'2N',branchW:[4600,2600],phases:[0,1]}),appliance(2,{powerW:3000,factors:{cooking:1,laundry:0,heating:0}}),appliance(3,{powerW:2300,factors:{cooking:0,laundry:1,heating:.5}}),appliance(4,{powerW:1000,factors:{cooking:.5,laundry:.2,heating:1}})],s={...settings,phaseOptimization:'shared',demandFactor:.8,mainA:16},before=JSON.stringify({items,s});
 let expected=null;
 for(const scenario of ['all','cooking','laundry','heating']){
  const b=L.aggregate(items,{...s,scenario}),assignment=plain(b.groups.map(g=>g.phases));if(expected)assert.deepEqual(assignment,expected);else expected=assignment;
  assert.deepEqual(assignment[0],[0,1]);assert.equal(b.optimization,'exhaustive');assert.equal(b.phaseA.length,3);assert.equal(L.assessSupply(b).nominalOverload,true);
  const a=L.audit(items,b);for(let i=0;i<3;i++)close(a.rows.reduce((sum,r)=>sum+(r.scenarioA[i]??0),0),b.phaseA[i]);
 }
 assert.equal(JSON.stringify({items,s}),before);assert.equal(L.validSettings({...s,phaseOptimization:'invalid'}),false);
});
test('shared optimizer respects common socket group and unknown loads without certifying a supply',()=>{
 const items=[{id:1,type:'socket2'},appliance(2,{connectionPointId:1}),appliance(3,{connectionPointId:1,powerW:null})],s={...settings,phaseOptimization:'shared',assignments:{'p:1':[2]}};
 const b=L.aggregate(items,s);assert.equal(b.groups.length,1);assert.deepEqual(plain(b.groups[0].phases),[2]);assert.equal(L.assessSupply(b).incomplete,true);assert.equal(b.groups[0].loads.length,2);
});

test('audit reconciles every component and reserve on the selected phases without mutation',()=>{
 const items=[{id:1,type:'socket2'},appliance(2,{connectionPointId:1,powerW:460}),appliance(3,{mode:'2N',powerW:7200,branchW:[4600,2600],phases:[2,0],factors:{cooking:.5,laundry:0,heating:1}})];
 const s={...settings,scenario:'cooking',assignments:{'p:1':[1]}},before=JSON.stringify({items,s});
 const b=L.aggregate(items,s),snapshot=JSON.stringify(b),a=L.audit(items,b);
 for(let i=0;i<3;i++){close(a.rows.reduce((n,r)=>n+(r.scenarioA[i]??0),0),b.phaseA[i]);close(a.rows.reduce((n,r)=>n+(r.fullA?.[i]??0),0),b.breakdown.fullA[i]);close(a.scenarios.find(r=>r.scenario==='cooking').phaseA[i],b.phaseA[i]);}
 const hob=a.rows.find(r=>r.id===3);assert.deepEqual(plain(hob.fullA),[2600/230,0,20]);assert.deepEqual(plain(hob.scenarioA),[1300/230,0,10]);
 assert.equal(JSON.stringify({items,s}),before);assert.equal(JSON.stringify(b),snapshot);
});

test('scenario comparison keeps one physical phase assignment even if another balance would improve it',()=>{
 const items=[appliance(1,{factors:{cooking:0,laundry:1,heating:1}}),appliance(2,{factors:{cooking:1,laundry:0,heating:1}}),appliance(3,{factors:{cooking:1,laundry:1,heating:1}})];
 const b=L.aggregate(items,{...settings,scenario:'cooking'}),a=L.audit(items,b);
 for(const r of a.scenarios){const expected=[0,0,0];for(const g of b.groups){const item=items.find(a=>a.id===g.loads[0].id);expected[g.phases[0]]+=10*(r.scenario==='all'?1:item.factors[r.scenario]);}assert.deepEqual(plain(r.phaseA),expected);}
});

test('reserve tops up the circuit once and increases when scenario consumption falls',()=>{
 const items=[{id:1,type:'socket3'},appliance(2,{connectionPointId:1,powerW:2300,factors:{cooking:0,laundry:.5,heating:1}})],s={...settings,demandFactor:.8,assignments:{'p:1':[2]}};
 const a=L.audit(items,L.aggregate(items,s));
 const cooking=a.scenarios.find(r=>r.scenario==='cooking'),laundry=a.scenarios.find(r=>r.scenario==='laundry');
 close(cooking.reserveA[2],1500/230);close(laundry.knownA[2],4);close(laundry.reserveA[2],580/230);close(laundry.phaseA[2],1500/230);
 const known=L.audit(items,L.aggregate(items,{...s,socketReserveMode:'known'}));assert.deepEqual(plain(known.scenarios[0].reserveA),[0,0,0]);assert.equal(known.scenarios[0].incomplete,true);
});

test('audit exposes missing, wrong and overbooked connections and computed unknown lights by ID',()=>{
 const items=[{id:1,type:'socket'},appliance(2),appliance(3,{connectionPointId:999}),appliance(4,{mode:'2N',connectionPointId:1}),appliance(5,{connectionPointId:1}),appliance(6,{connectionPointId:1}),{id:7,type:'light'},{id:8,type:'light'}];
 const b=L.aggregate(items,{...settings,confirmed:false},a=>a.id===8?40:null),a=L.audit(items,b);
 assert.deepEqual(plain(a.unlinked.map(r=>r.id)),[2,3,4,5,6]);assert.deepEqual(plain(a.unknownLights),[7]);assert.equal(a.supplyConfirmed,false);assert.equal(a.rows.find(r=>r.id===7).fullA.some(v=>v===null),true);
 const conflict=L.audit([appliance(9,{mode:'2N'})],L.aggregate([appliance(9,{mode:'2N'})],{...settings,phaseCount:1}));assert.deepEqual(plain(conflict.rows[0].scenarioA),[null,null,null]);
});

test('scenario evidence is optional in old JSON, bounded and never confirms adequacy',()=>{
 assert.equal(L.validSettings(settings),true);for(const scenarioNote of [null,12,'x'.repeat(1001)])assert.equal(L.validSettings({...settings,scenarioNote}),false);
 const items=[appliance(1)],s={...settings,confirmed:false,scenarioNote:'Vaření bez praní: provozní předpoklad uživatele.'},b=L.aggregate(items,s);
 assert.equal(L.audit(items,b).scenarioNote,s.scenarioNote);assert.equal(L.assessSupply(b).status,'incomplete');
});

test('supply flags distinguish a reduced scenario from the unsuppressed full envelope',()=>{
 const b=L.aggregate([appliance(1,{powerW:6900,phases:[0]})],{...settings,demandFactor:.1}),s=L.assessSupply(b);
 assert.equal(s.scenarioOverload,false);assert.equal(s.nominalOverload,true);assert.equal(s.status,'overload');assert.equal(b.settings.mainA,25);
 const complete=[{id:1,type:'panel'},{id:2,type:'outlet'},appliance(3,{powerW:6900,phases:[0],connectionType:'fixed',connectionPointId:2}),{id:4,type:'route',circuit:true,kind:'fixed',points:[{componentId:1},{componentId:2}]}];
 const full=L.aggregate(complete,settings);assert.equal(L.assessSupply(full).incomplete,false);assert.equal(full.incomplete,true);assert.equal(L.audit(complete,full).scenarios[0].incomplete,false);
});

test('phase provenance follows circuit, point and appliance locks without treating them as verification',()=>{
 const items=[{id:1,type:'outlet'},appliance(2,{connectionType:'fixed',connectionPointId:1})],circuits=[{id:10,kind:'fixed',panelId:null,pointIds:[1],applianceIds:[],name:'Test',cable:'Neurčený'}];
 for(const key of ['r:10','p:1','a:2']){
  const s={...settings,assignments:{[key]:[2]}},b=L.aggregate(items,s,()=>null,()=>null,circuits),r=L.audit(items,b).rows[0];
  assert.equal(r.phaseOrigin,'manual');assert.equal(r.connectionState,'selected');assert.equal(r.connectionPointId,1);assert.deepEqual(plain(r.phases),[2]);
 }
 const fixed=items.map(x=>x.id===2?{...x,phases:[1]}:x),r=L.audit(fixed,L.aggregate(fixed,settings,()=>null,()=>null,circuits)).rows[0];assert.equal(r.phaseOrigin,'manual');assert.deepEqual(plain(r.phases),[1]);
});

test('automatic and unresolved phase provenance preserve missing connections, unknown power and original topology',()=>{
 const items=[appliance(2,{source:'template'}),{id:3,type:'light'}],s={...settings,confirmed:false,assignments:{'a:99':[2]}},snapshot=JSON.stringify({items,s});
 const b=L.aggregate(items,s),r=L.audit(items,b).rows.find(r=>r.id===2);assert.equal(r.phaseOrigin,'automatic');assert.equal(r.connectionState,'missing');assert.equal(r.powerSource,'template');assert.equal(r.connectionPointId,null);
 assert.equal(L.audit(items,b).rows.find(r=>r.id===3).installedW,null);assert.equal(JSON.stringify({items,s}),snapshot);
 const conflict={...s,assignments:{'a:2':[0]}},fixed=[{...items[0],phases:[2]}],row=L.audit(fixed,L.aggregate(fixed,conflict)).rows[0];assert.equal(row.phaseOrigin,'unresolved');assert.deepEqual(plain(row.scenarioA),[null,null,null]);
});

test('connection evidence diagnoses removed, incompatible and overbooked points without dropping loads',()=>{
 const items=[{id:1,type:'socket'},appliance(2,{connectionPointId:999}),appliance(3,{mode:'2N',connectionPointId:1}),appliance(4,{connectionPointId:1}),appliance(5,{connectionPointId:1})],b=L.aggregate(items,settings),a=L.audit(items,b);
 assert.equal(b.installedW,9200);for(const row of a.rows)assert.equal(row.connectionState,'invalid');assert.deepEqual(plain(a.unlinked.map(r=>r.id)),[2,3,4,5]);
});
