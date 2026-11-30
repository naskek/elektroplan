const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const R=vm.runInNewContext(fs.readFileSync('room-engine.js','utf8')+';RoomEngine');
const plain=x=>JSON.parse(JSON.stringify(x));
function raw(rects){const rooms=rects.map((rects,i)=>({id:i+20,rects,area:rects.reduce((n,r)=>n+(r[2]-r[0])*(r[3]-r[1]),0)/10000,perimeter:0,point:{x:rects[0][0]+1,y:rects[0][1]+1},edges:[]}));return {rooms,at:p=>rooms.find(r=>r.rects.some(q=>p.x>=q[0]&&p.x<q[2]&&p.y>=q[1]&&p.y<q[3]))||null};}
const rect=(x,y,X,Y)=>[[x,y,X,Y]],item=(id,x,y,type='socket')=>({id,type,p:{x,y}});
test('permanent IDs survive reordering, grid subdivision, new earlier room and a small wall edit',()=>{
 const s=R.empty(),a=item(1,200,200),n={...item(2,200,200,'name'),name:'Kuchyň',ceilingHeight:3};
 let r=R.reconcile(raw([rect(100,100,500,500),rect(600,100,900,500)]),s,[a,n],[]);const id=a.roomId;
 r=R.reconcile(raw([rect(600,100,900,500),[[100,100,300,500],[300,100,505,500]],rect(0,0,50,50)]),s,[a,n],[]);
 assert.equal(r.rooms[1].id,id);assert.equal(a.roomId,id);assert.equal(a.roomConflict,undefined);assert.equal(r.rooms[1].record.name,'Kuchyň');assert.equal(r.rooms[1].record.ceilingHeight,3);assert.equal(r.rooms[1].area,16.2);
 n.name='Pracovna';R.sync(r,s,[a,n],[]);assert.equal(r.rooms[1].record.name,'Pracovna');assert.equal(n.roomId,id);
 assert(R.valid(plain(s),plain([a,n])));
});
test('split retains original references and metadata, never assigns either child implicitly',()=>{
 const s=R.empty(),a=item(1,200,200),b=item(2,400,200);let r=R.reconcile(raw([rect(100,100,500,500)]),s,[a,b],[]);const id=a.roomId;s.rooms[0].name='Původní';
 r=R.reconcile(raw([rect(100,100,300,500),rect(300,100,500,500)]),s,[a,b],[]);
 assert.equal(a.roomId,id);assert.equal(b.roomId,id);assert.equal(a.roomConflict,'split');assert.equal(b.roomConflict,'split');assert(!r.rooms.some(r=>r.id===id));assert.equal(s.rooms[0].name,'Původní');
 R.sync(r,s,[a,b],[]);assert.equal(a.roomConflict,'split');assert(R.valid(plain(s),plain([a,b])));
});
test('merge and deletion preserve old IDs and manual assignments become explicit conflicts',()=>{
 const s=R.empty(),a=item(1,200,200),b=item(2,400,200);R.reconcile(raw([rect(100,100,300,500),rect(300,100,500,500)]),s,[a,b],[]);a.roomMode='manual';const old=[a.roomId,b.roomId];
 let r=R.reconcile(raw([rect(100,100,500,500)]),s,[a,b],[]);assert.equal(a.roomConflict,'merge');assert.deepEqual([a.roomId,b.roomId],old);
 a.roomId=r.rooms[0].id;delete a.roomConflict;R.sync(r,s,[a,b],[]);assert.equal(a.roomConflict,undefined);
 R.reconcile(raw([]),s,[a,b],[]);assert.equal(a.roomConflict,'missing');assert.equal(b.roomId,old[1]);
});
test('wall candidates are explicit, linked appliance never guesses a shared wall, external wall works',()=>{
 const s=R.empty(),a=item(1,300,200),b={...item(2,200,200,'appliance'),connectionPointId:1},outside=item(3,0,0),external=item(4,100,200);
 const segs=[{a:{x:300,y:100},b:{x:300,y:500}},{a:{x:100,y:100},b:{x:100,y:500}}];
 const r=R.reconcile(raw([rect(100,100,300,500),rect(300,100,500,500)]),s,[a,b,outside,external],segs);
 assert.equal(a.roomId,null);assert.equal(a.roomConflict,'boundary');assert.equal(outside.roomConflict,'outside');assert.equal(external.roomId,b.roomId);
 a.roomId=r.rooms[1].id;a.roomMode='manual';delete a.roomConflict;R.sync(r,s,[a,b],segs);assert.equal(a.roomId,r.rooms[1].id);assert.equal(a.roomConflict,undefined);
 a.roomId=null;a.roomConflict='outside';R.sync(r,s,[a,b],segs);assert.equal(a.roomId,null);
});
test('position changes keep links pending explicit choice and validation rejects dangling or malformed records',()=>{
 const s=R.empty(),a=item(1,200,200);const r=R.reconcile(raw([rect(100,100,300,500),rect(300,100,500,500)]),s,[a],[]),id=a.roomId;
 a.p.x=400;R.sync(r,s,[a],[]);assert.equal(a.roomId,id);assert.equal(a.roomConflict,'position');
 assert(!R.valid({...plain(s),nextId:1},[a]));assert(!R.valid(s,[{...a,roomId:9999}]));assert(!R.valid({...plain(s),version:2},[a]));
 const invalid=plain(s);invalid.rooms[0].rects[0][2]=NaN;assert(!R.valid(invalid,[a]));
});

test('a small wall edit preserves the membership of an unmoved wall point',()=>{
 const s=R.empty(),a=item(1,100,200),segs=[{a:{x:100,y:100},b:{x:100,y:500}}];R.reconcile(raw([rect(100,100,500,500)]),s,[a],segs);const id=a.roomId;
 R.reconcile(raw([rect(105,100,500,500)]),s,[a],[{a:{x:105,y:100},b:{x:105,y:500}}]);assert.equal(a.roomId,id);assert.equal(a.roomConflict,undefined);
 const loaded=plain(s),copy=plain(a);R.reconcile(raw([rect(105,100,500,500)]),loaded,[copy],[]);assert.equal(copy.roomId,id);assert.equal(copy.roomConflict,undefined);
});
