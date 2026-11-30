const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const I=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','inventory-engine.js'),'utf8')+';InventoryEngine');
const rooms=[{id:1,area:12,name:'Kuchyň'},{id:2,area:14,name:'Ložnice'}];
const run=(items,cs=[])=>I.build(items,rooms,a=>a.room??null,id=>rooms.find(r=>r.id===id)?.name||'Místnost '+id,cs,a=>({socket:'Z',socket2:'Z',light:'SV',appliance:'SP'}[a.type]||'X')+'-'+a.id,a=>({socket:'Zásuvka',socket2:'Dvojzásuvka',light:'Svítidlo'}[a.type]||'Spotřebič'),a=>a.watts??null);
test('rooms and marks are derived without duplicating objects',()=>{
 const v=run([{id:1,type:'socket',room:1},{id:2,type:'appliance',name:'Lednice',powerW:150,mode:'1N',room:1},{id:3,type:'light',room:2,watts:30}]);
 assert.equal(v.count,3);assert.equal(v.groups.length,2);assert.equal(v.groups[0].entries[0].mark,'SP-2');assert.equal(v.groups[0].entries[1].mark,'Z-1');assert.equal(v.entries[1].detail,'150 W · 1N');
});
test('double sockets count as one entity',()=>{const v=run([{id:5,type:'socket2',room:1,mechanisms:1}]);assert.equal(v.count,1);assert.match(v.entries[0].detail,/2 zásuvková místa/);});
test('boundary objects are unassigned',()=>{const v=run([{id:1,type:'socket',room:null},{id:2,type:'socket',room:1}]);assert.equal(v.unassigned,1);assert.equal(v.groups.at(-1).name,'Nezařazeno');});
test('connected appliance has circuit without counting as a socket',()=>{
 const v=run([{id:1,type:'socket',room:1},{id:2,type:'appliance',room:1,connectionPointId:1,name:'Lednice',powerW:150,mode:'1N'}],[{id:10,kind:'socket',pointIds:[1],applianceIds:[]}]);
 assert.equal(v.count,2);assert.deepEqual(Array.from(v.entries[0].circuits),['Z10']);assert.deepEqual(Array.from(v.entries[1].circuits),['Z10']);
});
test('moving between rooms does not change ID',()=>{
 const a={id:5,type:'socket',room:1},before=run([a]),after=run([{...a,room:2}]);assert.equal(before.entries[0].id,after.entries[0].id);assert.equal(after.groups[1].entries.length,1);
});
test('unknown power is not zero',()=>{const v=run([{id:2,type:'appliance',room:1,name:'Unknown',powerW:null,mode:'1N'},{id:3,type:'light',room:1,watts:null}]);assert.equal(v.entries[0].detail,'Příkon neznámý · 1N');assert.equal(v.entries[1].detail,'Příkon neznámý');});

test('sorting can switch between type with numeric ID and global ID order',()=>{
 const v=run([{id:20,type:'socket',room:1},{id:5,type:'light',room:1,watts:20},{id:10,type:'socket',room:1},{id:2,type:'appliance',room:1,name:'Lednice',powerW:150}]);
 const g=v.groups[0];assert.deepEqual(Array.from(g.entries.map(e=>e.id)),[2,10,20,5]);
 assert.deepEqual(Array.from(I.sortEntries(g.entries,'number').map(e=>e.id)),[2,5,10,20]);
 assert.deepEqual(Array.from(I.sortEntries(g.entries,'type').map(e=>e.id)),[2,10,20,5]);
});
