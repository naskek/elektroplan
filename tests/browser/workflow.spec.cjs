const {test,expect}=require('@playwright/test');
const {point,appliance,circuit,project,start,open,data,saved}=require('./helpers.cjs');
test.beforeEach(async({page})=>{await start(page);});

test('four real steps, blank schema, independent routes and next actions',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await expect(page.locator('.workflowNav button')).toHaveText(['01 Půdorys','02 Schéma','03 Kabelové trasy','04 Zakázka']);
 await page.locator('#nextStep').click();await expect(page.locator('[data-step=calc]')).toHaveAttribute('aria-current','step');
 await expect(page.locator('#schemaGraph svg')).toBeVisible();await expect(page.locator('#schemaGraph')).toContainText('Schéma zatím není navrženo');
 await expect(page.locator('#calcDetails')).not.toHaveAttribute('open','');await expect(page.locator('#roomInventory')).not.toBeVisible();
 await page.locator('#nextStep').click();await expect(page.locator('[data-step=routes]')).toHaveAttribute('aria-current','step');await expect(page.locator('#drawingWorkspace')).toBeVisible();await expect(page.locator('#routeQuick')).toContainText('Schéma');
 await page.locator('#nextStep').click();await expect(page.locator('[data-step=report]')).toHaveAttribute('aria-current','step');await expect(page.locator('#roomInventory')).toBeVisible();await expect(page.locator('#nextStep')).toBeHidden();expect(errors).toEqual([]);
});

test('graph uses IDs, keyboard selection, circuit edits, plan and inventory navigation',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const p=project([{id:1,type:'room',points:[{x:100,y:100},{x:700,y:600}],thickness:150},point(2,'panel',200,200),point(3,'socket',400,300),appliance(4,'fridge',{x:500,y:400},{connectionPointId:3})],[circuit(5,'socket',[3],{panelId:2})]);p.loadSettings.assignments={'r:5':[2]};
 await open(page,p);const initial=await data(page);await page.locator('[data-step=calc]').click();
 const node=page.locator('#schemaGraph [data-circuit-id="5"]');await expect(node).toContainText('L3');await expect(node).toContainText('2 prvků');await node.focus();await page.keyboard.press('Enter');
 await expect(page.locator('#schemaSelection')).toContainText('Z5');await expect(node).toHaveAttribute('aria-pressed','true');
 await page.locator('#schemaSelection').getByText('Název, kabel a ruční fáze',{exact:true}).click();await page.locator('#schemaSelection').getByText('Upravit okruh',{exact:true}).last().click();
 await page.locator('#schemaSelection').getByLabel('Název Z5',{exact:true}).fill('Kuchyň vlastní');await page.locator('#schemaSelection').getByLabel('Pevné fáze Z5',{exact:true}).fill('2');await page.locator('#schemaSelection').getByRole('button',{name:'Uložit úpravu'}).click();
 expect((await data(page)).loadSettings.assignments['r:5']).toEqual([1]);await expect(node).toContainText('L2');
 await page.locator('#schemaSelection').getByRole('button',{name:'Upravit okruh',exact:true}).click();await expect(page.locator('#circuitDialog')).toBeVisible();await expect(page.locator('[data-schema-circuit="5"] details')).toHaveAttribute('open','');await page.locator('#closeCircuits').click();
 await page.locator('#schemaSelection').getByRole('button',{name:'Najít v půdorysu'}).click();await expect(page.locator('[data-step=plan]')).toHaveAttribute('aria-current','step');
 await page.evaluate(()=>selectObject(3));await page.locator('#selectionEditor').getByRole('button',{name:'Zobrazit ve schématu'}).click();await expect(node).toHaveAttribute('aria-pressed','true');
 await page.locator('#schemaSelection').getByRole('button',{name:'Najít v půdorysu'}).click();await page.evaluate(()=>selectObject(3));await page.locator('#selectionEditor').getByRole('button',{name:'Najít v soupisu Zakázka'}).click();
 const row=page.locator('#roomInventory [data-item-id="3"]');await expect(row).toHaveClass('inventorySelected');await expect(row).toContainText('Z-3');await row.getByRole('button').click();expect(await page.evaluate(()=>selectedId)).toBe(3);
 // A physical move and a repeated proposal retain topology, IDs and manual phase.
 await page.evaluate(()=>{commitComponentMove(3,{x:450,y:350},0);render();});await page.locator('[data-step=calc]').click();await page.locator('#calculateProject').click();await page.getByRole('button',{name:'Použít návrh',exact:true}).click();
 const after=await data(page);expect(after.okruhy).toEqual([{...initial.okruhy[0],name:'Kuchyň vlastní'}]);expect(after.loadSettings.assignments).toEqual({'r:5':[1]});expect(after.prvky.find(a=>a.id===4).connectionPointId).toBe(3);
 for(const width of [390,768,1024,1440]){await page.setViewportSize({width,height:900});await expect(page.locator('#schemaGraph svg')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:info.outputPath('schema-'+width+'.png')});}
 await saved(page);await page.reload();await saved(page);expect(await data(page)).toEqual(after);expect(errors).toEqual([]);
});

test('partial topology displays unknown loads, missing panel, unavailable phases and separate panels',async({page},info)=>{
 const p=project([point(1,'panel',100,100),point(2,'panel',200,100),point(3,'socket',300,200),point(4,'light',400,200,{watts:null,lumens:null}),appliance(5,'custom',{x:500,y:200},{mode:'2N',powerW:null,connectionPointId:3})],[circuit(6,'socket',[3],{panelId:1}),circuit(7,'lighting',[4],{panelId:2}),circuit(8,'fixed',[],{panelId:null,applianceIds:[5]})]);p.loadSettings.phaseCount=1;
 await open(page,p);const before=await data(page);await page.locator('[data-step=calc]').click();await expect(page.locator('#schemaGraph [data-circuit-id]')).toHaveCount(3);await expect(page.locator('#schemaGraph [data-circuit-id="6"]')).toContainText('1 prvků');await expect(page.locator('#schemaGraph [data-circuit-id="8"]')).toContainText('1 prvků');await expect(page.locator('#schemaGraph')).toContainText('Rozvaděč neurčen');await expect(page.locator('#schemaGraph')).toContainText('neznámá zátěž');await expect(page.locator('#schemaGraph')).toContainText('Neúplné nebo rozporné');await expect(page.locator('#schemaGraph')).toContainText('R-1');await expect(page.locator('#schemaGraph')).toContainText('R-2');await page.screenshot({path:info.outputPath('partial-schema.png'),fullPage:true});
 await page.locator('#schemaGraph [data-circuit-id="8"]').click();await page.locator('#schemaSelection').getByText(/Chybějící údaje a upozornění/).click();await expect(page.locator('#schemaSelection')).toContainText('fáz');expect(await data(page)).toEqual(before);
});
