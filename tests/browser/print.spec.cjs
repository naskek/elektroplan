const {test,expect}=require('@playwright/test');
const {point,appliance,project,circuit,start,open,data}=require('./helpers.cjs');

test.beforeEach(async({page})=>{await start(page);});

async function interceptPrint(page){
 await page.evaluate(()=>{
  window.__printCalls=0;
  window.print=()=>{window.__printCalls++;};
 });
}
test('Tisknout projekt prints four sections without modifying a project',async({page})=>{
 const model=project([point(1,'panel',100,100),point(2,'socket',220,200)],[circuit(20,'socket',[2])]);
 await open(page,model);
 await page.locator('[data-step=report]').click();
 await interceptPrint(page);
 const before=await data(page);
 await page.locator('#printProject').click();
 expect(await page.evaluate(()=>window.__printCalls)).toBe(1);
 const root=page.locator('#printRoot');
 await expect(root.locator('.printSheet')).toHaveCount(4);
 expect(await root.textContent()).toContain('Půdorys');
 expect(await root.textContent()).toContain('Elektrické schéma');
 expect(await root.textContent()).toContain('Kabelové trasy');
 expect(await root.textContent()).toContain('Zakázka');
 await expect(root.locator('.printCanvas')).toHaveCount(2);
 await expect(root.locator('.printCircuit')).toHaveCount(1);
 expect(await data(page)).toEqual(before);
 await page.emulateMedia({media:'print'});
 await expect(root).toBeVisible();
 await expect(page.locator('header')).toBeHidden();
 await page.emulateMedia({media:'screen'});
 await expect(root).toBeHidden();
});
test('Jen výkaz prints inventory and bill without diagrams',async({page})=>{
 await open(page,project([point(1,'panel',100,100),point(2,'socket',200,200)],[circuit(3,'socket',[2])]));
 await page.locator('[data-step=report]').click();
 await page.locator('#printScope').selectOption('report');
 await interceptPrint(page);
 await page.locator('#printProject').click();
 expect(await page.evaluate(()=>window.__printCalls)).toBe(1);
 const root=page.locator('#printRoot');
 await expect(root.locator('.printSheet')).toHaveCount(1);
 await expect(root.locator('.printCanvas')).toHaveCount(0);
 await expect(root.getByText('Soupis prvků podle místností')).toHaveCount(1);
 expect(await root.textContent()).toContain('Materiál');
 expect(await root.textContent()).toContain('Práce');
 await expect(root.locator('input,select,button')).toHaveCount(0);
});
test('printable schema shows 16 circuits as independent readable rows',async({page},info)=>{
 const pts=[point(1,'panel',100,100)];
 const cs=[];
 for(let i=0;i<16;i++){
  const id=20+i;
  pts.push(point(id,'socket',150+(i%4)*120,150+Math.floor(i/4)*100));
  cs.push(circuit(100+i,'socket',[id]));
 }
 await open(page,project(pts,cs));
 await page.locator('[data-step=report]').click();
 await interceptPrint(page);
 await page.locator('#printProject').click();
 await expect(page.locator('#printRoot .printCircuit')).toHaveCount(16);
 expect(await page.locator('#printRoot').textContent()).toContain('k odbornému ověření');
 await page.emulateMedia({media:'print'});
 await page.pdf({path:info.outputPath('projekt-16-okruhu.pdf'),preferCSSPageSize:true,printBackground:true});
});

test('print includes hidden points, routes and dimensions regardless of zoom, without changing editor state',async({page},info)=>{
 const p=project([{id:9,type:'room',points:[{x:100,y:100},{x:800,y:650}],thickness:150},point(1,'panel',160,200),point(2,'socket',650,500),point(3,'name',350,250,{name:'Kuchyň'}),{id:30,type:'route',circuit:true,circuitId:20,kind:'socket',cable:'CYKY-J 3×2,5',vertical:2,points:[{x:160,y:200,componentId:1},{x:650,y:200},{x:650,y:500,componentId:2}]}],[circuit(20,'socket',[2])]);
 await open(page,p);
 await page.evaluate(()=>{viewport={x:550,y:450,z:4};applyViewport();for(const id of ['showElements','showAppliances','showSockets','showMarkings','allDimensions'])$(id).checked=false;render();});
 await page.locator('[data-step=report]').click();await interceptPrint(page);
 const before=await data(page),screen=await page.locator('#plan').innerHTML(),viewBox=await page.locator('#plan').getAttribute('viewBox');
 await page.locator('#printProject').click();
 const canvases=page.locator('#printRoot .printCanvas');
 for(const svg of await canvases.all()){
  await expect(svg.locator('[data-component-id="2"]')).toHaveCount(1);
  expect(await svg.textContent()).toContain('Z-2');expect(await svg.textContent()).toContain('mm');
  expect(await svg.getAttribute('viewBox')).not.toBe(viewBox);
 }
 await expect(canvases.first().locator('[data-route-id]')).toHaveCount(0);
 await expect(canvases.last().locator('[data-route-id="30"]')).toHaveCount(1);
 await expect(page.locator('#printRoot .printSectionMeta')).toHaveCount(4);
 expect(await data(page)).toEqual(before);expect(await page.locator('#plan').innerHTML()).toBe(screen);expect(await page.locator('#plan').getAttribute('viewBox')).toBe(viewBox);
 expect(await page.locator('#printRoot [id]').count()).toBe(0);
 await page.emulateMedia({media:'print'});await page.screenshot({path:info.outputPath('tisk-pudorys.png'),fullPage:true});
 await page.pdf({path:info.outputPath('projekt-pudorys.pdf'),preferCSSPageSize:true,printBackground:true});
});

test('printed protections retain actual lighting RCD failures and unknown supply',async({page})=>{
 const p=project([point(1,'panel',100,100),point(2,'socket',200,200),point(3,'light',300,300,{watts:40})],[circuit(10,'socket',[2]),circuit(11,'lighting',[3])]);p.loadSettings.earthing='TN-S';p.loadSettings.mainA=null;p.loadSettings.confirmed=true;
 await open(page,p);
 await page.evaluate(()=>{const panel=items[0];panel.panelDesign=PanelEngine.propose(panel,circuits,getLoadBalance(),null,'grouped');const light=panel.panelDesign.devices.find(d=>d.id==='circuit:11'),socket=panel.panelDesign.devices.find(d=>d.id==='circuit:10');light.rcdId=socket.rcdId;render();});
 await page.locator('[data-step=report]').click();await interceptPrint(page);const before=await data(page);await page.locator('#printProject').click();
 const root=page.locator('#printRoot');expect(await root.textContent()).toContain('Hlavní jistič: Nezadáno');expect(await root.textContent()).not.toContain('null A');
 expect(await root.textContent()).toContain('Návrh rozvaděče obsahuje závady');expect(await root.textContent()).toContain('vlastní chránič do 30 mA');
 expect(await data(page)).toEqual(before);
});

test('print preserves fixed 2N branches and unplaced loads, image print preserves its background',async({page})=>{
 const p=project([{id:1,type:'panel'},{id:2,type:'outlet'},appliance(3,'hob',null,{connectionPointId:2,phases:[0,1]})],[circuit(4,'fixed',[2],{cable:'CYKY-J 5×2,5'})]);p.verze=16;p.topologyState={version:1,reviewed:null};p.loadSettings.assignments={'r:4':[0,1]};p.loadSettings.socketReserveMode='known';
 await open(page,p);await page.locator('[data-step=report]').click();await interceptPrint(page);const before=await data(page);await page.locator('#printProject').click();
 const root=page.locator('#printRoot');await expect(root).toContainText('L1: 15,65 A');await expect(root).toContainText('L2: 15,65 A');await expect(root).toContainText('3 prvků zatím není umístěno');await expect(root).toContainText('Neznámá');expect(await data(page)).toEqual(before);
 const image=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=100;return canvas.toDataURL('image/png');});
 await open(page,{verze:1,podklad:image,rozmery:{sirka:100,vyska:100},meritko:null,kalibrace:null,rezerva:10,prvky:[]});await page.locator('[data-step=report]').click();const imageBefore=await data(page);await page.locator('#printProject').click();await expect(root.locator('image')).toHaveCount(2);await expect(root).toContainText('Měřítko nebylo zadáno');expect(await data(page)).toEqual(imageBefore);
});

test('print retains opening widths and appliance power with hidden layers and fits distant dimensions',async({page},info)=>{
 const p=project([{id:9,type:'room',points:[{x:100,y:100},{x:800,y:650}],thickness:150},
  {id:10,type:'door',wall:9,side:0,pos:200,width:90,hinge:'start',swing:1},
  {id:11,type:'window',wall:9,side:2,pos:300,width:120,hinge:'start',swing:1},
  {id:12,type:'dimension',points:[{x:100,y:900},{x:800,y:900}]},
  appliance(13,'hob',{x:450,y:400})]);
 await open(page,p);await page.locator('[data-step=report]').click();await interceptPrint(page);
 await page.evaluate(()=>{for(const id of ['showMarkings','showAreas','allDimensions','doorDimensions','windowDimensions'])$(id).checked=false;render();});
 const before=await data(page);await page.locator('#printProject').click();
 const svg=page.locator('#printRoot .printCanvas').first();
 await expect(svg).toContainText('900 mm');await expect(svg).toContainText('1\u00a0200 mm');await expect(svg).toContainText('7200 W');
 await page.emulateMedia({media:'print'});
 for(const canvas of await page.locator('#printRoot .printCanvas').all()){
  const bounds=await canvas.evaluate(s=>{const b=s.getBBox(),v=s.viewBox.baseVal;return {inside:b.x>=v.x&&b.y>=v.y&&b.x+b.width<=v.x+v.width&&b.y+b.height<=v.y+v.height,b:{x:b.x,y:b.y,width:b.width,height:b.height},v:{x:v.x,y:v.y,width:v.width,height:v.height}};});
  expect(bounds.inside,JSON.stringify(bounds)).toBe(true);
 }
 await page.pdf({path:info.outputPath('opening-dimensions.pdf'),preferCSSPageSize:true,printBackground:true});
 expect(await data(page)).toEqual(before);
});
