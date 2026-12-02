const {test,expect}=require('@playwright/test');
const {point,appliance,project,circuit,start,open,saved,data}=require('./helpers.cjs');
test.beforeEach(async({page})=>{await start(page)});
test('socket reserve is optional, incomplete, saved and reversible without changing circuits or locks',async({page})=>{
 const p=project([point(1,'panel',100,100),point(2,'socket2',200,200),appliance(4,'fridge',{x:200,y:300},{connectionPointId:2})],[circuit(3,'socket',[2])]);p.loadSettings.assignments={'r:3':[2]};await open(page,p);
 await page.locator('[data-step=calc]').click();await page.getByText('Zatížení a chybějící údaje',{exact:true}).click();await page.getByRole('button',{name:'Parametry přívodu a bilance',exact:true}).click();
 await page.getByText('Další parametry',{exact:true}).click();
 await page.getByLabel('Zátěž volných zásuvek',{exact:true}).selectOption('known');await page.locator('#applyLoadSettings').click();
 const b=await page.evaluate(()=>getLoadBalance());expect(b.designW).toBe(150);expect(b.breakdown.reserveW).toBe(0);expect(b.incomplete).toBe(true);expect(b.groups[0].phases).toEqual([2]);
 await saved(page);const known=await data(page);await page.locator('#closeLoadBalance').click();await page.keyboard.press('Control+z');expect((await data(page)).loadSettings.socketReserveMode).toBeUndefined();await page.keyboard.press('Control+y');expect((await data(page)).loadSettings.socketReserveMode).toBe('known');
 await page.reload();await saved(page);expect(await data(page)).toEqual(known);
 expect(known.okruhy).toEqual(p.okruhy);expect(known.loadSettings.assignments).toEqual(p.loadSettings.assignments);
});

function panelFixture(){const p=project([point(1,'panel',100,100),point(2,'socket',200,200),point(3,'socket',300,200),point(4,'light',200,300,{watts:40}),appliance(5,'hob',{x:400,y:400},{phases:[0,1]})],[circuit(10,'socket',[2]),circuit(11,'socket',[3]),circuit(12,'lighting',[4]),circuit(13,'fixed',[],{applianceIds:[5]})]);p.loadSettings.earthing='TN-S';p.loadSettings.socketReserveMode='known';p.loadSettings.assignments={'r:10':[2],'r:11':[2],'r:12':[2],'r:13':[0,1]};return p;}
async function builder(page){await page.locator('[data-step=calc]').click();await page.locator('#openPanel').click();}
async function createDesign(page){await page.getByRole('button',{name:'Vytvořit a uložit návrh',exact:true}).click();await saved(page);}
async function editDevice(page,id){await page.getByText(/^Přístroje a ruční úpravy/).click();const d=page.locator('[data-device-id="'+id+'"]');await d.locator(':scope > summary').click();return d;}
test('working panel constructor, strategy, manual values, DIN, schema, bill CSV and persistence',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));const p=panelFixture();await open(page,p);await builder(page);await expect(page.locator('#panelEditor')).toContainText('Žádné přístroje nejsou zvoleny');await createDesign(page);
 let design=(await data(page)).prvky.find(p=>p.id===1).panelDesign;expect(design.version).toBe(1);expect(design.devices.filter(d=>d.type==='MCB')).toHaveLength(2);expect(design.devices.filter(d=>d.type==='RCBO')).toHaveLength(2);expect(design.devices.find(d=>d.id==='circuit:13').poles).toBe('2P+N');
 const d=await editDevice(page,'circuit:13');await d.getByLabel('Jmenovitý proud (A)',{exact:true}).fill('20');await d.getByLabel('Skutečná šířka (DIN)',{exact:true}).fill('3');await d.getByLabel('Společné odpojení živých vodičů',{exact:true}).selectOption('true');await d.getByRole('button',{name:'Uložit přístroj QF13',exact:true}).click();
 const edited=await data(page);expect(edited.prvky.find(p=>p.id===1).panelDesign.devices.find(d=>d.id==='circuit:13').rating).toBe(20);
 await page.getByLabel('Strategie ochrany',{exact:true}).selectOption('individual');await page.getByRole('button',{name:'Doplnit automatický návrh',exact:true}).click();design=(await data(page)).prvky.find(p=>p.id===1).panelDesign;expect(design.strategy).toBe('individual');expect(design.devices.find(d=>d.id==='circuit:13').rating).toBe(20);expect(design.devices.find(d=>d.id==='circuit:13').manual).toBe(true);
 const diagnostic=page.getByText(/^Kontroly a zdroje/);await diagnostic.click();await expect(page.locator('[data-rule-id="disconnection"]').first()).toContainText('Nelze ověřit');await expect(page.locator('[data-rule-id="sources.full-text"]')).toContainText('licencované');
 await page.getByText('Jednopólové schéma vybraných přístrojů',{exact:true}).click();await expect(page.locator('[aria-label="Vybraná ochranná topologie rozvaděče"]')).toContainText('QF13');
 for(const width of [390,768,1024,1440]){await page.setViewportSize({width,height:900});expect(await page.locator('#panelDialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1)).toBe(true);await page.screenshot({path:info.outputPath('panel-'+width+'.png')});}
 await page.locator('#closePanel').click();await expect(page.locator('#schemaGraph')).toContainText('RCBO · 20 A');expect((await data(page)).okruhy).toEqual(p.okruhy);expect((await data(page)).loadSettings.assignments).toEqual(p.loadSettings.assignments);
 await page.locator('[data-step=report]').click();await expect(page.locator('#estimateBill')).toContainText('Jističochránič (RCBO) · 20 A');const price=page.getByLabel('Cena Jističochránič (RCBO) · 20 A · 2P+N',{exact:true});await price.fill('1200');await price.press('Tab');await saved(page);const before=await data(page);expect(before.estimateSettings.prices['panel:1:circuit:13']).toBe(1200);
 const down=page.waitForEvent('download');await page.locator('#exportEstimate').click();const fs=require('node:fs'),csv=fs.readFileSync(await (await down).path(),'utf8');expect(csv).toContain('vybraný předběžný přístroj');expect(csv).toContain('1200');
 await page.reload();await saved(page);expect(await data(page)).toEqual(before);await open(page,before);expect(await data(page)).toEqual(before);expect(errors).toEqual([]);
});
test('manual invalid grouping, neutral conflict, PEN and wrong poles stay diagnosed and do not enter bill',async({page})=>{
 await open(page,panelFixture());await builder(page);await createDesign(page);const d=await editDevice(page,'circuit:12');await d.getByLabel('Druh přístroje',{exact:true}).selectOption('MCB');await d.getByLabel('Nadřazený proudový chránič',{exact:true}).selectOption('rcd:2');await d.getByRole('button',{name:'Uložit přístroj QF12',exact:true}).click();await page.getByText(/^Kontroly a zdroje/).click();await expect(page.locator('[data-rule-id="lighting.individual"]').first()).toContainText('Nevyhovuje');
 await page.locator('#closePanel').click();await page.locator('[data-step=report]').click();const m=await page.evaluate(()=>estimateModel());expect(m.bill.rows.some(r=>r.key==='panel:1:rcd:2')).toBe(false);expect(m.bill.rows.some(r=>r.key==='panel:1:circuit:12')).toBe(false);await expect(page.locator('#estimateBill')).toContainText('nevyhovující přístroje nezahrnuty');
 await page.evaluate(()=>{const p=items.find(p=>p.id===1),v=p.panelDesign;v.lines[10]={neutralBar:'N-SHARED'};v.lines[13]={neutralBar:'N-SHARED'};v.devices.find(d=>d.id==='circuit:13').poles='1P+N';v.devices.find(d=>d.id==='main').switchesPen=true;render();});
 const bad=await page.evaluate(()=>PanelEngine.evaluate(items[0],circuits,getLoadBalance()));expect(bad.results.some(r=>r.ruleId==='neutral.mixed'&&r.status==='fail')).toBe(true);expect(bad.results.some(r=>r.ruleId==='poles'&&r.status==='fail')).toBe(true);expect(bad.billDevices).toHaveLength(0);
});
test('fixed DIN placement rejects collisions and survives undo redo and topology recalculation',async({page})=>{
 await open(page,panelFixture());await builder(page);await createDesign(page);const d=await editDevice(page,'circuit:13');await d.getByLabel('Řada (od 1)',{exact:true}).fill('3');await d.getByLabel('Pozice v řadě (od 0 DIN)',{exact:true}).fill('2');await d.getByRole('button',{name:'Uložit pevnou polohu QF13',exact:true}).click();
 const locked=(await data(page)).prvky[0].panelDesign;expect(locked.devices.find(d=>d.id==='circuit:13').position).toEqual({row:2,col:2});
 const main=page.locator('[data-device-id="main"]');await main.locator(':scope > summary').click();await main.getByLabel('Řada (od 1)',{exact:true}).fill('3');await main.getByLabel('Pozice v řadě (od 0 DIN)',{exact:true}).fill('2');await main.getByRole('button',{name:'Uložit pevnou polohu QS1',exact:true}).click();await expect(page.locator('#panelStatus')).toContainText('koliduje');expect((await data(page)).prvky[0].panelDesign).toEqual(locked);
 await page.locator('#closePanel').click();await page.keyboard.press('Control+z');expect((await data(page)).prvky[0].panelDesign.devices.find(d=>d.id==='circuit:13').position).toBeNull();await page.keyboard.press('Control+y');expect((await data(page)).prvky[0].panelDesign).toEqual(locked);
 await page.locator('#calculateProject').click();await page.getByRole('button',{name:'Použít návrh',exact:true}).click();expect((await data(page)).prvky[0].panelDesign).toEqual(locked);
});
test('two panels have independent saved strategies and invalid design import is atomic',async({page})=>{
 const p=panelFixture();p.prvky.push(point(30,'panel',600,100));p.okruhy[1].panelId=30;p.posledniId=30;await open(page,p);await builder(page);await createDesign(page);const first=(await data(page)).prvky[0].panelDesign;
 await page.getByLabel('Rozvaděč',{exact:true}).selectOption('30');await expect(page.locator('#panelEditor')).toContainText('Žádné přístroje');await page.getByLabel('Strategie ochrany',{exact:true}).selectOption('grouped');await page.getByRole('button',{name:'Doplnit automatický návrh',exact:true}).click();const before=await data(page);expect(before.prvky[0].panelDesign).toEqual(first);expect(before.prvky.find(p=>p.id===30).panelDesign.devices.some(d=>d.circuitIds.includes(13))).toBe(false);
 await page.locator('#closePanel').click();const invalid=JSON.parse(JSON.stringify(before));invalid.prvky[0].panelDesign.version=2;await open(page,invalid);await expect(page.locator('#status')).toContainText('Neplatná konfigurace rozvaděče');expect(await data(page)).toEqual(before);
});
test('panel opens from selected floor-plan symbol and protects manual decisions across reload',async({page})=>{
 await open(page,panelFixture());await page.locator('[data-tool=select]').click();await require('./helpers.cjs').at(page,100,100,{clickCount:2});await expect(page.locator('#panelDialog')).toBeVisible();await createDesign(page);await saved(page);const before=await data(page);await page.reload();await saved(page);expect(await data(page)).toEqual(before);
});

test('DIN device can be dragged to a free slot without changing electrical connections',async({page},info)=>{
 await open(page,panelFixture());await builder(page);await createDesign(page);const before=await data(page),rail=page.locator('[data-rail-row="1"]'),box=await rail.boundingBox();await page.locator('.panelModule').filter({hasText:'QS1'}).dragTo(rail,{targetPosition:{x:box.width/2,y:70}});await saved(page);const after=await data(page);expect(after.prvky[0].panelDesign.devices.find(d=>d.id==='main').position).toEqual({row:1,col:6});expect(after.okruhy).toEqual(before.okruhy);expect(after.loadSettings).toEqual(before.loadSettings);await page.screenshot({path:info.outputPath('din-drag.png')});
});
