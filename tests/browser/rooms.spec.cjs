const {test,expect}=require('@playwright/test'),fs=require('node:fs');
const {appliance,point,project,circuit,start,open,saved,data,at}=require('./helpers.cjs');
const room=(id,x,y,X,Y)=>({id,type:'room',points:[{x,y},{x:X,y:Y}],thickness:150});
const fixture=()=>{const p=project([room(1,100,100,700,600),{id:2,type:'wall',points:[{x:400,y:100},{x:400,y:600}],thickness:100},point(3,'name',200,180,{name:'Kuchyň',ceilingHeight:3}),point(4,'name',500,180,{name:'Pokoj'}),point(5,'panel',150,250),point(6,'socket',250,300),point(7,'socket2',550,300),appliance(8,'fridge',{x:260,y:350},{connectionPointId:6}),point(9,'light',500,400,{watts:30,lumens:3000}),{id:10,type:'route',kind:'socket',circuit:true,circuitId:11,cable:'CYKY-J 3×2,5',vertical:2,points:[{x:150,y:250,componentId:5},{x:250,y:300,componentId:6}]}],[circuit(11,'socket',[6],{panelId:5}),circuit(12,'socket',[7],{panelId:5}),circuit(13,'lighting',[9],{panelId:5})]);p.loadSettings.assignments={'r:11':[2],'r:12':[1]};return p;};
const memberships=p=>p.prvky.filter(a=>a.roomId!=null).map(a=>[a.id,a.roomId]);
test.beforeEach(async({page})=>{const errors=[];page.on('pageerror',e=>errors.push(e.message));page._roomErrors=errors;await start(page);});
test.afterEach(async({page})=>expect(page._roomErrors).toEqual([]));
async function report(page){await page.locator('[data-step=report]').click();await page.locator('#roomInventory > details.inventoryRoom').evaluateAll(ds=>ds.forEach(d=>d.open=true));}
async function editGeometry(page,code){await page.evaluate(code);await saved(page);}
test('room rename and height, small wall move and changed cell order keep IDs, circuits, locks and routes through four steps',async({page},info)=>{
 await open(page,fixture());const initial=await data(page),ids=memberships(initial),left=initial.prvky.find(a=>a.id===6).roomId,right=initial.prvky.find(a=>a.id===7).roomId;expect(left).not.toBe(right);
 await page.locator('[data-step=plan]').click();await page.getByRole('button',{name:'Plochy a kontrola stěn',exact:true}).click();await page.locator('#selectionEditor').getByRole('button',{name:'Upravit Kuchyň',exact:true}).click();await page.locator('#selectionEditor').getByLabel('Název místnosti',{exact:true}).fill('Pracovna');await page.locator('#selectionEditor input[type=number]').fill('3.15');await page.locator('#selectionEditor').getByRole('button',{name:'Uložit místnost'}).click();
 expect(memberships(await data(page))).toEqual(ids);expect((await data(page)).roomState.rooms.find(r=>r.id===left)).toMatchObject({name:'Pracovna',ceilingHeight:3.15});
 await page.locator('#closeProperties').click();await page.locator('h1').click();await page.keyboard.press('Control+z');expect((await data(page)).roomState.rooms.find(r=>r.id===left).name).toBe('Kuchyň');await page.keyboard.press('Control+y');
 await editGeometry(page,()=>{recordChange();items.find(a=>a.id===2).points.forEach(p=>p.x+=5);render();});
 expect(memberships(await data(page))).toEqual(ids);expect((await data(page)).prvky.some(a=>a.roomConflict)).toBeFalsy();const rec=(await data(page)).roomState.rooms.find(r=>r.id===left);expect(rec.area).toBeCloseTo(15.25);expect(rec.perimeter).toBeCloseTo(16.1);
 await editGeometry(page,()=>{recordChange();items.reverse();items.push({id:++seq,type:'room',points:[{x:20,y:20},{x:70,y:70}],thickness:100});render();});
 let after=await data(page);expect(after.okruhy).toEqual(initial.okruhy);expect(after.loadSettings).toEqual(initial.loadSettings);expect(after.prvky.find(a=>a.id===10)).toEqual(initial.prvky.find(a=>a.id===10));for(const [id,roomId] of ids)expect(after.prvky.find(a=>a.id===id).roomId).toBe(roomId);
 await page.locator('[data-step=calc]').click();await page.locator('#calculateProject').click();await page.getByRole('button',{name:'Použít návrh',exact:true}).click();expect((await data(page)).okruhy.filter(c=>initial.okruhy.some(x=>x.id===c.id))).toEqual(initial.okruhy);
 await page.locator('[data-step=routes]').click();await page.locator('[data-step=report]').click();await expect(page.locator('#roomInventory')).toContainText('Pracovna');await expect(page.locator('#roomInventory')).toContainText('3,15 m');await expect(page.locator('#roomInventory')).toContainText('15,25 m²');
 for(const mode of ['number','type']){await page.getByLabel('Řazení soupisu',{exact:true}).selectOption(mode);await expect(page.locator('#roomInventory tr[data-item-id]')).toHaveCount(5);const ids=await page.locator('#roomInventory details[data-room-id=\"'+left+'\"] tr[data-item-id]').evaluateAll(rows=>rows.map(r=>Number(r.dataset.itemId)));expect(ids).toEqual(mode==='number'?[5,6,8]:[8,6,5]);}
 const down=page.waitForEvent('download');await page.locator('#exportEstimate').click();expect(fs.readFileSync(await (await down).path(),'utf8')).toContain('Pracovna');
 await saved(page);after=await data(page);await page.reload();await saved(page);expect(await data(page)).toEqual(after);await open(page,after);expect(await data(page)).toEqual(after);await report(page);await page.screenshot({path:info.outputPath('stable-rooms.png')});
});
test('shared wall never guesses from linked appliance, outer wall assigns and manual room choice has undo, sorting and F5',async({page},info)=>{
 const p=fixture();p.prvky.push(point(14,'socket',400,350),point(15,'socket',100,400),point(16,'socket',850,700));p.prvky.find(a=>a.id===8).connectionPointId=14;
 await open(page,p);let d=await data(page);const left=d.prvky.find(a=>a.id===6).roomId,right=d.prvky.find(a=>a.id===7).roomId;
 expect(d.prvky.find(a=>a.id===14)).toMatchObject({roomId:null,roomConflict:'boundary'});expect(d.prvky.find(a=>a.id===15).roomId).toBe(left);expect(d.prvky.find(a=>a.id===16).roomConflict).toBe('outside');
 await report(page);const select=page.getByLabel('Místnost Z-14',{exact:true});await select.selectOption(String(right));await saved(page);expect((await data(page)).prvky.find(a=>a.id===14)).toMatchObject({roomId:right,roomMode:'manual'});
 await page.locator('h1').click();await page.keyboard.press('Control+z');expect((await data(page)).prvky.find(a=>a.id===14).roomConflict).toBe('boundary');await page.keyboard.press('Control+y');
 await page.getByLabel('Řazení soupisu',{exact:true}).selectOption('number');expect(await page.locator('#roomInventory tr[data-item-id]').count()).toBe(8);
 // An explicit Nezařazeno remains unassigned even inside a room.
 const row=page.locator('#roomInventory [data-item-id="6"]');await row.locator('details > summary').click();await row.getByLabel('Místnost Z-6',{exact:true}).selectOption('');expect((await data(page)).prvky.find(a=>a.id===6)).toMatchObject({roomId:null,roomMode:'manual'});
 await saved(page);d=await data(page);await page.reload();await saved(page);expect(await data(page)).toEqual(d);await report(page);for(const width of [390,768,1024,1440]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:info.outputPath('assignment-'+width+'.png')});}
});
test('split, merge, deletion retain original IDs and require explicit assignment with undo/redo and reload',async({page},info)=>{
 const p=fixture();p.prvky=p.prvky.filter(a=>a.id!==2&&a.id!==4);await open(page,p);const initial=await data(page),old=initial.prvky.find(a=>a.id===6).roomId;
 await editGeometry(page,()=>{recordChange();items.push({id:++seq,type:'wall',points:[{x:400,y:100},{x:400,y:600}],thickness:100});render();});
 let split=await data(page);for(const a of split.prvky.filter(a=>a.p))expect(a).toMatchObject({roomId:old,roomConflict:'split'});expect(split.roomState.rooms.find(r=>r.id===old)).toMatchObject({active:false,name:'Kuchyň'});expect(split.okruhy).toEqual(initial.okruhy);expect(split.loadSettings).toEqual(initial.loadSettings);
 await page.locator('h1').click();await page.keyboard.press('Control+z');expect((await data(page)).prvky.some(a=>a.roomConflict)).toBeFalsy();await page.keyboard.press('Control+y');expect((await data(page)).prvky.find(a=>a.id===6).roomConflict).toBe('split');
 await report(page);await expect(page.locator('#roomInventory')).toContainText('Původně: Kuchyň');const newId=split.roomState.rooms.find(r=>r.active&&r.rects.some(q=>q[0]===100)).id;await page.getByLabel('Místnost Z-6',{exact:true}).selectOption(String(newId));expect((await data(page)).prvky.find(a=>a.id===6).roomConflict).toBeUndefined();
 await page.locator('[data-step=plan]').click();await page.getByRole('button',{name:'Plochy a kontrola stěn',exact:true}).click();await page.locator('#selectionEditor').getByLabel('Místnost 3',{exact:true}).selectOption(String(newId));expect((await data(page)).prvky.find(a=>a.id===3).roomConflict).toBeUndefined();expect((await data(page)).roomState.rooms.find(r=>r.id===newId)).toMatchObject({name:'Kuchyň',ceilingHeight:3});
 await saved(page);split=await data(page);await page.reload();await saved(page);expect(await data(page)).toEqual(split);
 await editGeometry(page,()=>{recordChange();items=items.filter(a=>!(a.type==='wall'));render();});const merged=await data(page);expect(merged.prvky.find(a=>a.id===6)).toMatchObject({roomId:newId,roomConflict:'merge'});expect(merged.prvky.find(a=>a.id===8).connectionPointId).toBe(6);
 await report(page);await expect(page.locator('#roomInventory')).toContainText('Místnosti byly sloučeny');await page.screenshot({path:info.outputPath('merge-conflict.png')});
 const mergedId=merged.roomState.rooms.find(r=>r.active).id;await page.getByLabel('Místnost Z-6',{exact:true}).selectOption(String(mergedId));
 await editGeometry(page,()=>{recordChange();items=items.filter(a=>a.type!=='room');render();});expect((await data(page)).prvky.find(a=>a.id===6)).toMatchObject({roomId:mergedId,roomConflict:'missing'});expect((await data(page)).okruhy).toEqual(initial.okruhy);expect((await data(page)).prvky.find(a=>a.id===10)).toEqual(initial.prvky.find(a=>a.id===10));
 await saved(page);const removed=await data(page);await page.reload();await saved(page);expect(await data(page)).toEqual(removed);
});
test('legacy v1–v15 preserve rooms, optional metadata roundtrips, malformed room references never overwrite current project',async({page})=>{
 const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';
 await open(page,{verze:1,podklad:image,rozmery:{sirka:1,vyska:1},meritko:null,kalibrace:null,rezerva:10,prvky:[]});await saved(page);let v1=await data(page);await open(page,v1);expect(await data(page)).toEqual(v1);
 for(let version=2;version<=15;version++){const p=project([room(1,100,100,700,600),point(2,'name',200,200,{name:'Starý pokoj',ceilingHeight:2.9}),point(3,'socket',300,300)]);p.verze=version;if(version<15)delete p.okruhy;await open(page,p);await saved(page);const d=await data(page);expect(d.prvky.find(a=>a.id===3).roomId).toBe(d.prvky.find(a=>a.id===2).roomId);expect(d.roomState.rooms.find(r=>r.active)).toMatchObject({name:'Starý pokoj',ceilingHeight:2.9});await open(page,d);expect(await data(page)).toEqual(d);}
 const before=await data(page),bad=structuredClone(before);bad.prvky.find(a=>a.id===3).roomId=9999;await open(page,bad);expect(await data(page)).toEqual(before);await expect(page.locator('#status')).toContainText('Projekt nelze otevřít');
});

test('geometry only apartment with two rooms and doors, default height and draft diagnostics',async({page},info)=>{
 await page.locator('[data-tool=room]').click();await at(page,100,100);await at(page,400,500);await at(page,400,100);await at(page,700,500);
 await page.locator('[data-tool=door]').click();await at(page,400,300);await page.locator('#closeProperties').click();
 let p=await data(page);expect(p.roomState.rooms.filter(r=>r.active)).toHaveLength(2);expect(p.prvky.filter(a=>a.type==='door')).toHaveLength(1);expect(p.prvky.filter(a=>a.p)).toHaveLength(0);expect(p.okruhy).toHaveLength(0);
 await page.getByRole('button',{name:'Plochy a kontrola stěn',exact:true}).click();await expect(page.locator('#selectionEditor')).toContainText('2 uzavřených místností');await page.locator('#selectionEditor').getByText('Výchozí výška stropu',{exact:true}).click();await page.locator('#selectionEditor input[type=number]').fill('3.2');await page.locator('#selectionEditor').getByRole('button',{name:'Použít výchozí výšku'}).click();expect((await data(page)).lightingSettings.height).toBe(3.2);await expect(page.locator('#selectionEditor')).toContainText('3,2 m');await page.screenshot({path:info.outputPath('geometry-only.png')});await page.locator('#closeProperties').click();
 await page.locator('[data-step=calc]').click();await expect(page.locator('#schemaGraph')).not.toContainText('Koncept půdorysu');
 // A non-closing wall remains a draft, without blocking editing or discarding the closed rooms.
 await editGeometry(page,()=>{recordChange();items.push({id:++seq,type:'wall',points:[{x:850,y:100},{x:850,y:400}],thickness:100});render();});await expect(page.locator('#schemaGraph')).toContainText('některé stěny netvoří uzavřený obrys');
 await page.locator('[data-step=report]').click();await expect(page.locator('#roomInventory')).toContainText('Koncept půdorysu');await saved(page);p=await data(page);await page.reload();await saved(page);expect(await data(page)).toEqual(p);
});

test('moving a point across rooms preserves its old link as a conflict, explicit property choice retains circuit and fixed phase',async({page})=>{
 await open(page,fixture());const initial=await data(page),left=initial.prvky.find(a=>a.id===6).roomId,right=initial.prvky.find(a=>a.id===7).roomId;
 await page.locator('[data-step=plan]').click();await editGeometry(page,()=>{commitComponentMove(6,{x:500,y:450},0);render();selectObject(6);});
 expect((await data(page)).prvky.find(a=>a.id===6)).toMatchObject({roomId:left,roomConflict:'position'});await expect(page.locator('#selectionEditor')).toContainText('Bod je mimo původní místnost');
 await page.locator('#selectionEditor').getByLabel('Místnost Z-6',{exact:true}).selectOption(String(right));const after=await data(page);expect(after.prvky.find(a=>a.id===6)).toMatchObject({roomId:right,roomMode:'manual'});expect(after.prvky.find(a=>a.id===6).roomConflict).toBeUndefined();expect(after.okruhy).toEqual(initial.okruhy);expect(after.loadSettings.assignments).toEqual(initial.loadSettings.assignments);expect(after.prvky.find(a=>a.id===8).connectionPointId).toBe(6);expect(after.prvky.find(a=>a.id===10).id).toBe(10);
 await page.locator('[data-step=calc]').click();await expect(page.locator('#schemaGraph [data-circuit-id="11"]')).toContainText('L3');await saved(page);await page.reload();await saved(page);expect(await data(page)).toEqual(after);
});
