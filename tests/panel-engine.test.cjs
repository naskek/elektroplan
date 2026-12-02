const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx=vm.createContext({});for(const f of ['load-engine','circuit-engine','norm-registry','panel-engine','estimate-engine'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f+'.js'),'utf8'),ctx);
const {L,P,N,E}=vm.runInContext('({L:LoadEngine,P:PanelEngine,N:NormRegistry,E:EstimateEngine})',ctx);
const fixture=()=>{const items=[{id:1,type:'panel'},{id:2,type:'socket'},{id:3,type:'socket'},{id:4,type:'light',watts:40},{...L.makeAppliance('hob'),id:5,type:'appliance',phases:[0,1]}],cs=[{id:10,kind:'socket',name:'A',panelId:1,pointIds:[2],applianceIds:[],cable:'X'},{id:11,kind:'socket',name:'B',panelId:1,pointIds:[3],applianceIds:[],cable:'X'},{id:12,kind:'lighting',name:'S',panelId:1,pointIds:[4],applianceIds:[],cable:'X'},{id:13,kind:'fixed',name:'V',panelId:1,pointIds:[],applianceIds:[5],cable:'X'}],s={...L.defaults(),earthing:'TN-S',socketReserveMode:'known',assignments:{'r:10':[2],'r:11':[2],'r:12':[2],'r:13':[0,1]}};const b=L.aggregate(items,s,a=>a.watts??null,()=>null,cs),v=P.propose(items[0],cs,b);return {items,cs,b,v,p:items[0]};};
const evaluate=f=>P.evaluate(f.p,f.cs,f.b,f.v),rule=(m,id)=>m.results.filter(r=>r.ruleId===id),dev=(f,id)=>f.v.devices.find(d=>d.id===id),json=x=>JSON.stringify(x);
test('individual feeder limits and available phase conductors are checked without rewriting common supply',()=>{
 const f=fixture(),before=json(f.b);f.v.supply={phases:[0,1,2],mainA:10,earthing:'TN-S',confirmed:true};assert.equal(P.valid(f.v),true);assert.equal(rule(evaluate(f),'supply.overload')[0].status,'fail');assert.equal(json(f.b),before);
 f.v.supply.mainA=null;assert.equal(rule(evaluate(f),'feed.supply')[0].status,'unknown');assert.equal(rule(evaluate(f),'supply.overload').length,0);
 f.v.supply.phases=[2];assert.ok(rule(evaluate(f),'feed.phases').some(r=>r.circuitId===13&&r.status==='fail'));f.v.supply.earthing='TN-C';assert.equal(rule(evaluate(f),'network')[0].status,'fail');assert.equal(evaluate(f).billDevices.length,0);
 for(const change of [{phases:[0,0,1]},{phases:[0,1]},{mainA:0},{confirmed:'true'}])assert.equal(P.validSupply({...f.v.supply,...change}),false);
});
test('Noark product evidence is optional, validated and preserved without guessing technical parameters',()=>{
 const f=fixture(),d=dev(f,'circuit:10'),before=json(d);d.product={manufacturer:'Noark',model:'Ex9BN 1P B16',code:'100008',url:'https://www.kvelektro.cz/jistic-noark-ex9bn-1p-b16-p1162825',technicalUrl:'https://www.noark.eu/cz/technicka_dokumentace',date:'2026-12-01'};assert.equal(P.valid(f.v),true);assert.equal(d.rating,null);assert.ok(P.describe(d).startsWith('Noark Ex9BN'));
 for(const change of [{manufacturer:'Other'},{url:'https://kvelektro.cz.evil.example/a'},{technicalUrl:'javascript:alert(1)'},{date:'2026-02-31'}])assert.equal(P.validProduct({...d.product,...change}),false);
 const proposed=P.propose(f.p,f.cs,f.b,{...f.v,devices:f.v.devices.map(x=>x.id===d.id?{...d,manual:true}:x)});assert.equal(proposed.devices.find(x=>x.id===d.id).product.code,'100008');delete d.product;assert.equal(json(d),before);
});
test('registry records checked editions, amendments and parallel withdrawal without full-text claims',()=>{assert.equal(N.get('wiring').latestEffective,'2026-09-01');assert.ok(N.get('wiring').amendments.some(a=>a.includes('Z4')));assert.equal(N.get('overcurrent').predecessor.withdrawn,'2026-08-23');assert.equal(N.get('assembly').parallel.withdrawn,'2027-11-30');assert.equal(N.get('bathroom').parallel.withdrawn,'2027-12-06');assert.ok(N.sources.every(s=>!s.fullTextVerified));assert.equal(N.get('lighting-rcd').clause,'5.2.9');assert.equal(N.get('socket-rcd').clause,'5.3.12');});
test('three strategies are distinct and never require 16 RCBO or five MCB per RCD',()=>{const f=fixture();for(let i=20;i<34;i++){f.items.push({id:i,type:'socket'});f.cs.push({...f.cs[0],id:i+100,pointIds:[i]});f.b.settings.assignments['r:'+(i+100)]=[2];}f.b=L.aggregate(f.items,f.b.settings,a=>a.watts??null,()=>null,f.cs);for(const strategy of ['individual','grouped','combined']){const v=P.propose(f.p,f.cs,f.b,null,strategy);assert.ok(P.valid(v));const m=P.evaluate(f.p,f.cs,f.b,v);if(strategy==='individual')assert.equal(m.counts.RCBO,18);else{assert.equal(m.counts.MCB,strategy==='grouped'?17:16);assert.equal(m.counts.RCBO,strategy==='grouped'?1:2);assert.ok(v.devices.some(d=>d.id==='rcd:2'));assert.equal(v.devices.filter(d=>d.rcdId==='rcd:2').length,16);}}});
test('proposals do not invent ratings, curves, breaking capacities or RCD types',()=>{const f=fixture();assert.ok(f.v.devices.every(d=>d.rating===null&&d.curve==='unknown'&&d.breakingKA===null&&d.rcdType==='unknown'));assert.equal(dev(f,'circuit:13').poles,'2P+N');assert.equal(evaluate(f).status,'unknown');});
test('lighting gets its own <=30mA branch, not another socket or lighting circuit',()=>{const f=fixture();assert.equal(rule(evaluate(f),'lighting.individual')[0].status,'pass');const d=dev(f,'circuit:12');d.type='MCB';d.rcdId='rcd:2';let m=evaluate(f);assert.ok(rule(m,'lighting.individual').some(r=>r.status==='fail'));assert.ok(!m.billDevices.some(d=>d.id==='rcd:2'));d.type='RCBO';d.rcdId=null;d.deltaMA=100;assert.equal(rule(evaluate(f),'lighting.individual')[0].status,'fail');d.deltaMA=null;assert.equal(rule(evaluate(f),'lighting.individual')[0].status,'unknown');});
test('socket sharing has a limited public interpretation pass but full compliance remains unknown',()=>{const f=fixture(),m=evaluate(f);assert.equal(rule(m,'socket.grouping')[0].status,'pass');assert.equal(rule(m,'rcd.leakage')[0].status,'unknown');assert.equal(m.status,'unknown');});
test('missing Zs, installation, short circuit and licensed rules cannot become green',()=>{const m=evaluate(fixture());for(const id of ['ib-in-iz','disconnection','breaking-capacity','sources.full-text','line.full-verification','assembly.verification','special.conditions'])assert.ok(rule(m,id).every(r=>r.status==='unknown'));assert.ok(m.results.every(r=>r.edition&&r.evidence&&Object.hasOwn(r,'inputs')&&Object.hasOwn(r,'clause')));});
test('older/future dates and existing/other scope do not inherit verified TNK applicability',()=>{for(const date of ['2025-01-01','2027-01-01']){const f=fixture();f.v.projectDate=date;const m=evaluate(f);assert.equal(rule(m,'sources.date')[0].status,'unknown');assert.equal(rule(m,'lighting.individual')[0].status,'unknown');}for(const scope of ['existing','other']){const f=fixture();f.v.scope=scope;assert.equal(rule(evaluate(f),'lighting.individual')[0].status,'unknown');}});
test('1N 2N 2L 3N 3L use real load currents and conductor modes without changing fixed phases',()=>{for(const [mode,poles,n] of [['1N','1P+N',1],['2N','2P+N',2],['2L','2P',2],['3N','3P+N',3],['3L','3P',3]]){const f=fixture(),a=f.items.find(a=>a.id===5);a.mode=mode;a.phases=Array.from({length:n},(_,i)=>i);f.b.settings.assignments['r:13']=a.phases;f.b=L.aggregate(f.items,f.b.settings,a=>a.watts??null,()=>null,f.cs);const v=P.propose(f.p,f.cs,f.b);assert.equal(v.devices.find(d=>d.id==='circuit:13').poles,poles);if(mode==='2N')assert.ok(Math.abs(f.b.phaseA[0]-7200/460)<1e-8);if(mode==='2L')assert.equal(f.b.phaseA[0],18);assert.equal(json(a.phases),json(Array.from({length:n},(_,i)=>i)));}});
test('wrong poles, absent common trip and incompatible single phase supply are explicit',()=>{const f=fixture(),d=dev(f,'circuit:13');d.poles='1P+N';assert.ok(rule(evaluate(f),'poles').some(r=>r.status==='fail'));d.commonTrip=false;assert.ok(rule(evaluate(f),'common-trip').some(r=>r.status==='fail'));f.b.settings.phaseCount=1;f.b=L.aggregate(f.items,f.b.settings,a=>a.watts??null,()=>null,f.cs);assert.ok(rule(evaluate(f),'line.load').some(r=>r.status==='fail'));});
test('RCD poles cover the union of group phases, not just each circuit individually',()=>{const f=fixture();f.b.settings.assignments['r:11']=[0];f.b=L.aggregate(f.items,f.b.settings,a=>a.watts??null,()=>null,f.cs);assert.ok(rule(evaluate(f),'rcd.phase-poles').some(r=>r.status==='fail'));});
test('mixed neutrals fail and preserve the manual assignment',()=>{const f=fixture();f.v.lines[10]={neutralBar:'N-X'};f.v.lines[12]={neutralBar:'N-X'};const before=json(f.v);assert.ok(rule(evaluate(f),'neutral.mixed').length===2);assert.equal(json(f.v),before);});
test('TN-C, unseparated PEN and switching PEN fail and cannot enter bill',()=>{for(const mode of ['TN-C','TN-C-S']){const f=fixture();f.b.settings.earthing=mode;f.v.network.penSeparated=false;const m=evaluate(f);assert.equal(rule(m,'network')[0].status,'fail');assert.equal(m.billDevices.length,0);}const f=fixture();dev(f,'main').switchesPen=true;assert.ok(rule(evaluate(f),'pen.switch').some(r=>r.status==='fail'));assert.equal(evaluate(f).billDevices.length,0);});
test('engineering current ordering rejects overload, corrected Iz and insufficient breaking capacity',()=>{const f=fixture(),d=dev(f,'circuit:13');d.rating=10;assert.equal(rule(evaluate(f),'ib-in-iz').find(r=>r.circuitId===13).status,'fail');d.rating=20;f.v.lines[13]={iz:16};assert.equal(rule(evaluate(f),'ib-in-iz').find(r=>r.circuitId===13).status,'fail');d.breakingKA=4.5;f.v.network.ikKA=6;assert.equal(rule(evaluate(f),'breaking-capacity').find(r=>r.circuitId===13).status,'fail');});
test('engineering current ordering boundary can pass only the arithmetic check, never normative verification',()=>{const f=connectedHob(),d=dev(f,'circuit:13');d.rating=7200/460;f.v.lines[13]={iz:d.rating,izNote:'User verified calculation',installation:'A',grouping:'one',temperature:25};assert.equal(rule(evaluate(f),'ib-in-iz').find(r=>r.circuitId===13).status,'pass');assert.equal(evaluate(f).status,'unknown');assert.equal(rule(evaluate(f),'line.full-verification').find(r=>r.circuitId===13).status,'unknown');});
test('unknown socket loads cannot pass Ib/In/Iz even with an entered cable capacity',()=>{const f=fixture();dev(f,'circuit:10').rating=16;f.v.lines[10]={iz:20,izNote:'calculation',installation:'A',grouping:'one',temperature:25};assert.equal(rule(evaluate(f),'ib-in-iz').find(r=>r.circuitId===10).status,'unknown');});
test('RCD leakage budgets are entered values, no hidden 0.3 constant; type mismatch is diagnosed',()=>{const f=fixture();f.v.lines[10]={leakMA:7,leakBudgetMA:10,requiredRcdType:'B'};f.v.lines[11]={leakMA:7};dev(f,'rcd:2').rcdType='A';const m=evaluate(f);assert.equal(rule(m,'rcd.leakage').find(r=>r.deviceId==='rcd:2').status,'fail');assert.equal(rule(m,'rcd.type')[0].status,'fail');});
test('RCD current is compared phase by phase and overload is detected',()=>{const f=fixture();dev(f,'circuit:13').type='MCB';dev(f,'circuit:13').rcdId='rcd:2';dev(f,'rcd:2').rating=10;assert.ok(rule(evaluate(f),'rcd.rating').some(r=>r.status==='fail'));});
test('SPD and AFDD unknown, upstream or omitted assessments never imply unnecessary protection',()=>{for(const assessment of ['unknown','upstream','notRequired','required']){const f=fixture();f.v.spd.assessment=assessment;f.v.afdd.assessment=assessment;const m=evaluate(f);assert.equal(rule(m,'spd.assessment')[0].status,'unknown');assert.equal(rule(m,'afdd.assessment')[0].status,'unknown');if(assessment==='required'){assert.equal(rule(m,'spd.missing')[0].status,'fail');assert.equal(rule(m,'afdd.missing')[0].status,'fail');}}});
test('main switch is separate from existing main breaker and rejects undersized current and poles',()=>{const f=fixture(),d=dev(f,'main');d.rating=10;d.poles='1P+N';const m=evaluate(f);assert.ok(rule(m,'main.rating').length);assert.ok(rule(m,'main.poles').length);assert.equal(m.billDevices.length,0);assert.equal(f.b.settings.mainA,25);});
test('manual device values, selected state and positions survive proposal and strategy changes',()=>{const f=fixture(),d=dev(f,'circuit:10');d.manual=true;d.rating=13;d.selected=false;d.position={row:1,col:5};const before=json(d),v=P.propose(f.p,f.cs,f.b,f.v,'individual');assert.equal(json(v.devices.find(x=>x.id===d.id)),before);assert.ok(v.devices.some(x=>x.id===d.rcdId));});
test('deleted circuits and cross-panel references are retained with diagnostics and excluded',()=>{const f=fixture();f.cs=f.cs.filter(c=>c.id!==10);dev(f,'circuit:10').manual=true;const m=evaluate(f);assert.equal(rule(m,'device.orphan')[0].status,'fail');assert.ok(!m.billDevices.some(d=>d.id==='circuit:10'));});
test('two panels never mix circuits, devices or loads',()=>{const f=fixture(),other={id:50,type:'panel'};f.items.push(other);f.cs[0].panelId=50;f.b=L.aggregate(f.items,f.b.settings,a=>a.watts??null,()=>null,f.cs);const v=P.propose(other,f.cs,f.b);assert.equal(v.devices.filter(d=>d.type==='MCB').length,1);assert.ok(!v.devices.some(d=>d.circuitIds.includes(13)));});
test('DIN reserve uses free capacity denominator, real widths and fixed row geometry',()=>{const v=P.defaults(),ds=[1,2,3].map(i=>({...P.device('d'+i,'RCBO'),din:12})),p=P.layout(ds,v);assert.equal(p.modules,36);assert.equal(p.minimum,48);assert.equal(p.capacity,48);assert.equal(p.reserve,12);v.railCount=3;assert.equal(P.layout(ds,v).insufficient,true);});
test('DIN overlap and out-of-bounds are diagnosed, fixed placements do not mutate topology',()=>{const v=P.defaults(),a={...P.device('a','RCBO'),din:2,position:{row:0,col:0}},b={...P.device('b','MCB'),din:2,position:{row:0,col:1}},before=json([a,b]);assert.ok(P.layout([a,b],v).conflicts.includes('b'));b.position.col=12;assert.ok(P.layout([a,b],v).conflicts.includes('b'));assert.equal(json(a),JSON.parse(before).map(x=>json(x))[0]);});
test('unknown widths remain unknown and preliminary widths are marked',()=>{const f=fixture();dev(f,'main').din=null;assert.equal(evaluate(f).packing.unknown,1);assert.ok(evaluate(f).packing.preliminary);assert.ok(rule(evaluate(f),'assembly.verification').every(r=>r.status==='unknown'));});
test('devices with known failures are excluded from quantity and manual prices remain stable',()=>{const f=fixture();f.p.panelDesign=f.v;dev(f,'circuit:13').rating=1;const panels=E.panels(f.items,f.cs,f.b,E.defaults()),s=E.defaults();s.prices['panel:1:main']=100;const bill=E.bill(f.items,f.cs,f.b,{rows:[],unrouted:0,unique:null},panels,{total:{}},s);assert.ok(!bill.rows.some(r=>r.key==='panel:1:circuit:13'));assert.equal(bill.priced,100);assert.ok(bill.rows.some(r=>r.key==='panel:excluded:1'&&r.qty===null));assert.ok(bill.rows.filter(r=>r.key.startsWith('panel:')).every(r=>!r.complete));});
test('invalid/future saved design versions, duplicate IDs and impossible values are rejected',()=>{const f=fixture();assert.ok(P.valid(f.v));for(const value of [{...f.v,version:2},{...f.v,reserveFraction:1},{...f.v,projectDate:'bad'},{...f.v,devices:[f.v.devices[0],f.v.devices[0]]}])assert.equal(P.valid(value),false);dev(f,'main').din=-1;assert.equal(P.valid(f.v),false);});
test('evaluation is deterministic, read-only and never changes cabling or phase locks',()=>{const f=fixture(),before=json(f);assert.equal(json(evaluate(f)),json(evaluate(f)));assert.equal(json(f),before);});

test('a 1P+N MCB cannot be mistaken for a two-phase breaker',()=>{const f=fixture(),d=dev(f,'circuit:13');d.type='MCB';d.poles='1P+N';d.rcdId='rcd:2';assert.ok(rule(evaluate(f),'poles').some(r=>r.deviceId===d.id&&r.status==='fail'));});

test('a failed shared RCD excludes all its downstream MCBs from the material bill',()=>{const f=fixture();dev(f,'rcd:2').poles='1P';const m=evaluate(f);for(const id of ['rcd:2','circuit:10','circuit:11'])assert.ok(!m.billDevices.some(d=>d.id===id));});

test('quantity summary across panels respects apparatus parameters, exclusions and independent prices',()=>{
 const first=P.device('main','SWITCH'),second={...first},other={...first,id:'extra',rating:40};
 const panels=[{id:1,devices:[first,other],billDevices:[first,other]},{id:2,devices:[second],billDevices:[second]}].map(p=>({...p,saved:true,results:[],packing:{capacity:12,conflicts:[]},design:{reserveFraction:.25}}));
 const s=E.defaults();s.prices={'panel:1:main':40,'panel:2:main':60};s.adjustments={'panel:2:main':{qty:2},'panel:1:extra':{excluded:true}};
 const bill=()=>E.bill([],[],{}, {rows:[],unrouted:0,unique:null},panels,{total:{}},s);
 let result=bill();assert.equal(result.apparatus.length,1);assert.equal(result.apparatus[0].knownQty,3);assert.equal(result.apparatus[0].sources.length,2);assert.equal(result.priced,160);
 delete s.adjustments['panel:1:extra'];s.adjustments['panel:2:main'].qty=null;result=bill();assert.equal(result.apparatus.length,2);assert.equal(result.apparatus[0].unknown,true);assert.equal(result.apparatus[0].knownQty,1);assert.equal(result.priced,40);
});

function connectedHob(){
 const f=fixture();f.items.push({id:6,type:'outlet'});const c=f.cs.find(c=>c.id===13);c.pointIds=[6];Object.assign(f.items.find(a=>a.id===5),{connectionPointId:6,source:'nameplate',pf:1,branchW:[3600,3600]});f.b=L.aggregate(f.items,f.b.settings,a=>a.watts??null,()=>null,f.cs);return f;
}
function engineeringFixture(){
 const f=connectedHob(),id=13,d=dev(f,'circuit:13'),c=f.cs.find(c=>c.id===id);
 d.rating=20;d.breakingKA=6;d.curve='B';f.v.network.upstreamProtection='Předřazený typ X';f.v.network.ikKA=5;
 f.v.lines[id]={zs:1,maxDisconnectS:.4,installation:'model',grouping:'jedna větev',temperature:25};
 const l=f.v.lines[id];d.evidence={basis:P.deviceBasis(f.v,d,f.b),source:'Zkušební tabulka konkrétní dvojice',i2:21,tripA:200,tripS:.4,energy:10000,selectKA:5};
 l.evidence={basis:P.lineBasis(f.v,c,f.b),source:'Zkušební protokol',baseIz:25,tempFactor:.8,groupFactor:1,otherFactor:1,minV:200,i2Limit:21,k:100,area:1,sourceV:230,endV:220};
 const result=id=>evaluate(f).results.find(r=>r.ruleId===id&&r.circuitId===13);
 return {f,c,d,l,result};
}
test('documented protection checks at equality, worst-case TN loop, corrected Iz, energy and selectivity',()=>{
 const {f,l,d,result}=engineeringFixture();
 for(const id of ['ib-in-iz','trip.current','disconnection','short.energy','selectivity.limit','overload.i2'])assert.equal(result(id).status,'pass',id);
 assert.equal(result('ib-in-iz').inputs.iz,20);assert.equal(result('trip.current').inputs.actual,200);
 d.evidence.i2=22;d.evidence.energy=10001;d.evidence.selectKA=4.9;l.evidence.tempFactor=.79;
 for(const id of ['ib-in-iz','short.energy','selectivity.limit','overload.i2'])assert.equal(result(id).status,'fail',id);
 assert.equal(evaluate(f).billDevices.some(a=>a.id===d.id),false);
 l.evidence.minA=190;assert.equal(result('trip.current').status,'fail');assert.equal(result('disconnection').status,'unknown');
});
test('stale apparatus, changed routes, TT and absent loop never reuse an old disconnection proof',()=>{
 const {f,c,d,l,result}=engineeringFixture();const saved=json(f.v);
 const m=P.evaluate(f.p,f.cs,f.b,f.v,{13:[[20,'X',2,.01]]});
 assert.equal(m.results.find(r=>r.ruleId==='disconnection'&&r.circuitId===13).status,'unknown');assert.equal(json(f.v),saved);
 d.rating=25;assert.equal(result('overload.i2').status,'unknown');d.rating=20;
 f.b.settings.earthing='TT';l.evidence.basis=P.lineBasis(f.v,c,f.b);d.evidence.basis=P.deviceBasis(f.v,d,f.b);
 assert.equal(result('trip.current').status,'unknown');l.evidence.minA=220;assert.equal(result('disconnection').status,'pass');
 l.evidence.source='';assert.equal(result('disconnection').status,'unknown');
});
test('thermal budget counts selected apparatus, other losses, incomplete bounds and enclosure conditions',()=>{
 const f=fixture();f.v.enclosure={limitW:25,otherW:0,ambient:35,source:'Zkušební skříň',basis:P.enclosureBasis(f.v),wiringBasis:P.wiringBasis(f.v,f.b)};
 for(const d of f.v.devices)d.evidence={lossW:2,source:'Měřená ztráta',basis:P.deviceBasis(f.v,d,f.b)};
 const thermal=()=>rule(evaluate(f),'assembly.loss')[0];assert.equal(thermal().status,'pass');assert.equal(thermal().inputs.actual,f.v.devices.length*2);
 f.v.devices[1].position={row:1,col:0};assert.equal(thermal().status,'unknown');f.v.devices[1].position=null;delete f.v.devices[1].evidence;assert.equal(thermal().status,'unknown');f.v.enclosure.limitW=1;assert.equal(thermal().status,'fail');
 f.v.railWidth=18;assert.equal(thermal().status,'unknown');assert.equal(P.valid(f.v),true);f.v.enclosure.otherW=-1;assert.equal(P.valid(f.v),false);
});
test('product previews leave all manual choices unchanged and do not assign conditional RCCB capacity as breaking capacity',()=>{
 const f=fixture(),before=json(f.v);const q=P.productCandidate(f.p,f.cs,f.b,f.v,'circuit:10','100008',{});assert.ok(q);assert.equal(json(f.v),before);const d=q.design.devices.find(d=>d.id==='circuit:10');assert.equal(d.rating,16);assert.equal(d.evidence.lossW,1.8);assert.ok(P.valid(q.design));
 const parent=P.productCandidate(f.p,f.cs,f.b,f.v,'rcd:2','108350',{}).design.devices.find(d=>d.id==='rcd:2');assert.equal(parent.breakingKA,null);
 assert.equal(P.productCandidate(f.p,f.cs,f.b,f.v,'circuit:13','107638',{}),null);
});
test('RCCB conditional fault rating requires known backup combination and known upstream rating; PE switching excludes the assembly',()=>{
 const f=fixture(),r=dev(f,'rcd:2');f.v.network.upstreamProtection='Typ X';f.v.network.upstreamA=25;f.v.network.ikKA=6;f.b.settings.confirmed=true;
 r.evidence={basis:P.deviceBasis(f.v,r,f.b),source:'Tabulka přesné dvojice',backupA:25,conditionalKA:6};
 const verdict=id=>rule(evaluate(f),id).find(x=>x.deviceId===r.id).status;
 assert.equal(verdict('rccb.conditional'),'pass');r.evidence.backupA=20;assert.equal(verdict('rccb.backup'),'fail');assert.equal(verdict('rccb.conditional'),'unknown');
 r.switchesPE=true;assert.equal(evaluate(f).billDevices.length,0);
});

test('three-phase Noark preview uses actual supply voltage and all three group phases',()=>{
 const f=fixture(),a=f.items.find(x=>x.id===5);a.mode='3N';a.phases=[0,1,2];f.b.settings.assignments['r:13']=a.phases;f.b=L.aggregate(f.items,f.b.settings,x=>x.watts??null,()=>null,f.cs);
 const q=P.productCandidate(f.p,f.cs,f.b,f.v,'circuit:13','111530',{});assert.equal(q.design.devices.find(x=>x.id==='circuit:13').poles,'3P+N');
 f.b.settings.ll=415;assert.equal(P.productCandidate(f.p,f.cs,f.b,f.v,'circuit:13','111530',{}),null);
});
test('SPD coordination, relay links and DC ratings use documented inputs and reject an incompatible apparatus',()=>{
 const f=fixture(),spd=P.device('manual:1','SPD'),relay=P.device('manual:2','RELAY'),psu=P.device('manual:3','PSU');
 spd.spdType='T3';relay.contactorId='manual:4';f.v.spd.requiredType='T1';f.v.devices.push(spd,relay,psu);
 spd.evidence={basis:P.deviceBasis(f.v,spd,f.b),source:'Testovací podklad SPD',uc:100,requiredUc:200,leadM:2,maxLeadM:1};
 psu.evidence={basis:P.deviceBasis(f.v,psu,f.b),source:'Testovací zdroj',dcV:24,requiredV:12,loadA:4,dutyA:3};
 let m=evaluate(f);for(const id of ['spd.voltage','spd.leads','spd.type','relay.contactor','dc.voltage','aux.current'])assert.ok(rule(m,id).some(r=>r.status==='fail'),id);
 f.v.devices.push(P.device('manual:4','CONTACTOR'));assert.equal(rule(evaluate(f),'relay.contactor').length,0);
});

test('TT test current and touch voltage use the actual differential branch; changing its product invalidates the record',()=>{
 const f=fixture(),c=f.cs.find(c=>c.id===10),d=dev(f,'rcd:2');d.deltaMA=30;f.b.settings.earthing='TT';f.v.lines[10]={};
 const e={source:'Zkušební měření',basis:P.lineBasis(f.v,c,f.b),earthOhm:1000,touchLimit:30,rcdTestMA:30,rcdTestS:.2,rcdLimitS:.2};f.v.lines[10].evidence=e;
 const result=id=>rule(evaluate(f),id).find(r=>r.circuitId===10);
 assert.equal(result('tt.touch').status,'pass');assert.equal(result('rcd.test').status,'pass');e.earthOhm=1001;assert.equal(result('tt.touch').status,'fail');
 d.deltaMA=100;assert.equal(result('tt.touch').status,'unknown');assert.equal(result('rcd.test').status,'unknown');
});
test('a later manual rating incompatible with the Noark code is kept and excluded from purchasing',()=>{
 const f=fixture(),v=P.productCandidate(f.p,f.cs,f.b,f.v,'circuit:10','100008',{}).design;
 const d=v.devices.find(d=>d.id==='circuit:10');d.rating=32;const m=P.evaluate(f.p,f.cs,f.b,v);
 assert.ok(rule(m,'product.parameters').some(r=>r.deviceId===d.id));assert.equal(m.billDevices.some(x=>x.id===d.id),false);assert.equal(d.rating,32);
});
