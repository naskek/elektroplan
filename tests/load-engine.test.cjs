// Spuštění: node tests/load-engine.test.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const E=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','load-engine.js'),'utf8')+';LoadEngine');
const s=E.defaults(),base=E.makeAppliance('custom');let n=0;
const test=(name,fn)=>{fn();n++;console.log('OK '+name)};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
const calc=(mode,powerW,extras={})=>E.calculate({...base,mode,powerW,pf:1,...extras},s);
for(const [mode,power,amps] of [['1N',2300,10],['2N',7200,7200/460],['2L',7200,18],['3N',11000,11000/(Math.sqrt(3)*400)],['3L',11000,11000/(Math.sqrt(3)*400)]])test(mode,()=>calc(mode,power).currents.forEach(a=>close(a,amps)));
test('Nerovnoměrné větve 2N',()=>{const a=calc('2N',7200,{branchW:[4600,2600]});close(a.currents[0],20);close(a.currents[1],2600/230)});
test('Účiník',()=>close(calc('1N',2300,{pf:.5}).currents[0],20));
test('Štítkový proud má přednost',()=>{const a=calc('1N',2300,{nameplateA:[12]});close(a.currents[0],12);assert.ok(a.diagnostics.some(d=>d.msg.includes('Štítkový')))});
test('Neznámý příkon není nula',()=>assert.equal(E.calculate(base,s).currents,null));
test('Neplatný účiník',()=>assert.equal(calc('1N',2300,{pf:0}).currents,null));
test('Nepodporované zapojení',()=>assert.equal(calc('bad',2300).currents,null));
const point=(id,type='socket')=>({id,type}),route=(id,ids,kind='socket')=>({id,type:'route',kind,circuit:true,cable:'Neurčený',points:ids.map(componentId=>({componentId}))});
const appliance=(id,key,connectionPointId,extra={})=>({...E.makeAppliance(key),id,type:'appliance',connectionPointId,...extra});
const list=[point(1,'panel'),point(2),point(3),route(4,[1,2,3]),appliance(5,'kettle',2)];
test('Společný okruh a žádné dvojí započtení',()=>{const b=E.aggregate(list,s);assert.equal(b.groups.length,1);assert.equal(b.designW,2200);assert.equal(b.groups[0].n,1)});
test('Volné zásuvky pouze jednou na okruh',()=>assert.equal(E.aggregate(list.slice(0,4),s).designW,1500));
test('Odstraněná zásuvka zachová zátěž',()=>{const b=E.aggregate(list.filter(x=>x.id!==2&&x.id!==4),s);assert.equal(b.installedW,2200);assert.ok(b.diagnostics.some(d=>d.id===5&&d.level==='missing'))});
test('Odstraněný okruh zachová spotřebič',()=>{const b=E.aggregate(list.filter(x=>x.id!==4),s);assert.equal(b.installedW,2200);assert.ok(b.diagnostics.some(d=>d.level==='missing'))});
test('Scénář nemění instalovaný příkon',()=>{const a=appliance(5,'kettle',2,{factors:{cooking:0,laundry:1,heating:1}});const b=E.aggregate([...list.slice(0,4),a],{...s,scenario:'cooking'});assert.equal(b.installedW,2200);assert.equal(b.designW,1500)});
test('Přetížení',()=>assert.ok(E.aggregate(list,{...s,mainA:5}).diagnostics.some(d=>d.level==='error')));
const multi=[point(1,'panel'),point(2,'outlet'),route(4,[1,2]),appliance(5,'hob',2,{phases:[0,1]}),point(6),route(7,[1,6]),appliance(8,'kettle',6)];
test('2N a jednofázová zátěž',()=>{const b=E.aggregate(multi,s);close(b.phaseA[0],7200/460);close(b.phaseA[1],7200/460);close(b.phaseA[2],2200/230)});
test('Konflikt fixací',()=>{const b=E.aggregate(multi,{...s,assignments:{'r:4':[1,2]}});assert.equal(b.groups[0].phases.length,0);assert.ok(b.diagnostics.some(d=>d.msg.includes('Konflikt')))});
test('Nedostatek fází',()=>{const b=E.aggregate(multi,{...s,phaseCount:1});assert.ok(b.incomplete);assert.equal(b.groups[0].phases.length,0)});
test('Světlo zahrnuto',()=>{const b=E.aggregate([{id:1,type:'light',watts:30}],s);assert.equal(b.installedW,30)});
test('Neznámé světlo',()=>assert.ok(E.aggregate([{id:1,type:'light'}],s).incomplete));
test('Stejný vstup, stejný výsledek',()=>assert.equal(JSON.stringify(E.aggregate(multi,s)),JSON.stringify(E.aggregate(multi,s))));
test('Platná a neplatná data',()=>{assert.ok(E.validAppliance(E.makeAppliance('fridge')));assert.ok(!E.validAppliance({...base,phases:[0,1]}));assert.ok(!E.validSettings({...s,mainA:0}))});
test('Nerovnoměrné 2N větve lze automaticky prohodit mezi fázemi',()=>{
 const b=E.aggregate([
  appliance(1,'custom',null,{powerW:4600,phases:[0]}),
  appliance(2,'custom',null,{powerW:2300,phases:[1]}),
  appliance(3,'custom',null,{powerW:6900,phases:[2]}),
  appliance(4,'hob',null,{powerW:6900,branchW:[4600,2300]})
 ],{...s,mainA:30});
 b.phaseA.forEach(a=>close(a,30));
});
test('Nerovnoměrné 3N větve lze automaticky přiřadit v jiném pořadí',()=>{
 const list=[appliance(1,'custom',null,{powerW:3450,phases:[0]}),appliance(2,'custom',null,{powerW:1150,phases:[1]}),appliance(3,'custom',null,{powerW:2300,phases:[2]}),appliance(4,'ev',null,{powerW:6900,branchW:[3450,2300,1150]})];
 const b=E.aggregate(list,{...s,mainA:20});b.phaseA.forEach(a=>close(a,20));
 const locked=E.aggregate(list.map(a=>a.id===4?{...a,phases:[0,1,2]}:a),{...s,mainA:20});
 assert.deepEqual(Array.from(locked.groups.find(g=>g.id==='a:4').phases),[0,1,2]);assert.ok(locked.phaseA[0]>20);
});


for(const mode of ['known','reserve'])test('Volitelny rezervni rezim '+mode,()=>{const settings={...s,socketReserveMode:mode,assignments:{'r:4':[2]}};const b=E.aggregate(list.slice(0,4),settings);assert.equal(b.designW,mode==='known'?0:1500);assert.equal(b.breakdown.nominalA[2],mode==='known'?0:1500/230);assert.equal(b.groups[0].phases[0],2);if(mode==='known'){assert.equal(E.assessSupply(b).status,'incomplete');assert.equal(E.assessSupply(b).candidateA,null)}});
test('Zname zateze bez rezervy se nezdvojuji',()=>{const b=E.aggregate(list,{...s,socketReserveMode:'known'});assert.equal(b.installedW,2200);assert.equal(b.designW,2200);assert.equal(b.breakdown.reserveW,0);assert.ok(b.incomplete)});

console.log(n+' testů prošlo.');
