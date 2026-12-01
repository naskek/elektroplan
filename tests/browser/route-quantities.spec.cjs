const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const {point,project,circuit,start,open,data,saved}=require('./helpers.cjs');
test.beforeEach(async({page})=>start(page));

test('shared partial routes keep known cable and labour quantities through CSV, print and reload',async({page})=>{
 const pts=[point(1,'panel',100,100),point(2,'socket',600,100),point(3,'socket',600,100),point(4,'socket',600,100),point(5,'socket',600,300)];
 const cs=[circuit(10,'socket',[2,5]),circuit(11,'socket',[3]),circuit(12,'socket',[4],{cable:'CYKY-J 3×1,5'})];
 const rs=[2,3,4].map((id,i)=>({id:20+i,type:'route',circuit:true,circuitId:10+i,kind:'socket',cable:cs[i].cable,vertical:0,points:[{x:100,y:100,componentId:1},{x:600,y:100,componentId:id}]}));
 const p=project([...pts,...rs],cs);p.rezerva=0;p.loadSettings.assignments={'r:10':[0],'r:11':[1],'r:12':[2]};await open(page,p);
 await page.locator('[data-step=report]').click();
 const quantities=await page.evaluate(()=>{const m=estimateModel();return {unique:m.cables.unique,horizontal:m.cables.horizontalCable,unrouted:m.cables.unrouted,lay:m.bill.rows.find(r=>r.key==='lay')};});
 expect(quantities.unique).toBe(5);expect(quantities.horizontal).toBe(15);expect(quantities.unrouted).toBe(1);expect(quantities.lay.qty).toBe(15);expect(quantities.lay.complete).toBe(false);
 const price=page.getByLabel('Cena CYKY-J 3×2,5',{exact:true});await price.fill('30');await price.press('Tab');await saved(page);const before=await data(page);
 const download=page.waitForEvent('download');await page.locator('#exportEstimate').click();const csv=fs.readFileSync(await (await download).path(),'utf8');expect(csv).toContain('Neúplný rozsah');expect(csv).toContain('"10";"30";"300"');
 await page.evaluate(()=>window.print=()=>{});await page.locator('#printProject').click();await expect(page.locator('#printRoot')).toContainText('Chybějící trasa');await expect(page.locator('#printRoot')).toContainText('15 + ?');expect(await data(page)).toEqual(before);
 await page.reload();await saved(page);expect(await data(page)).toEqual(before);
 await page.keyboard.press('Control+z'); // Reload does not restore an old undo stack.
 expect((await data(page)).loadSettings.assignments).toEqual(p.loadSettings.assignments);
});

test('KV Elektro unit price with evidence survives recalculation, undo, JSON, CSV and print',async({page})=>{
 await open(page,project([point(1,'panel',100,100),point(2,'socket',200,200)],[circuit(3,'socket',[2])]));await page.locator('[data-step=report]').click();
 const row=page.locator('#estimateBill tr').filter({has:page.getByLabel('Cena Zásuvkový mechanismus 230 V',{exact:true})});
 await row.getByText('Cena z KV Elektro',{exact:true}).click();
 await row.getByLabel('Odkaz na výrobek · Zásuvkový mechanismus 230 V',{exact:true}).fill('https://www.kvelektro.cz/test-vyrobek');
 await row.getByLabel('Datum ceny · Zásuvkový mechanismus 230 V',{exact:true}).fill('2026-12-01');
 await row.getByLabel('Cena za 1 ks (Kč) · Zásuvkový mechanismus 230 V',{exact:true}).fill('125.50');
 await row.getByLabel('DPH · Zásuvkový mechanismus 230 V',{exact:true}).selectOption('included');
 await row.getByRole('button',{name:'Uložit cenu KV Elektro',exact:true}).click();await saved(page);const before=await data(page);
 expect(before.estimateSettings.prices['point:socket']).toBe(125.5);expect(before.estimateSettings.priceSources['point:socket'].vat).toBe('included');await expect(row).toContainText('Zadaná cena KV Elektro za 1 ks; 2026-12-01; s DPH');
 await page.locator('h1').click();await page.keyboard.press('Control+z');expect((await data(page)).estimateSettings.prices['point:socket']).toBeUndefined();await page.keyboard.press('Control+y');expect((await data(page)).estimateSettings).toEqual(before.estimateSettings);
 await page.locator('[data-step=calc]').click();await page.locator('#calculateProject').click();await page.getByRole('button',{name:'Použít návrh',exact:true}).click();await page.locator('[data-step=report]').click();expect((await data(page)).estimateSettings).toEqual(before.estimateSettings);
 const download=page.waitForEvent('download');await page.locator('#exportEstimate').click();const csv=fs.readFileSync(await (await download).path(),'utf8');expect(csv).toContain('https://www.kvelektro.cz/test-vyrobek');expect(csv).toContain('125.5');
 await page.evaluate(()=>window.print=()=>{});await page.locator('#printProject').click();await expect(page.locator('#printRoot')).toContainText('Zadaná cena KV Elektro');await expect(page.locator('#printRoot .priceSourceEditor')).toHaveCount(0);
 await saved(page);const recalculated=await data(page);await page.reload();await saved(page);expect(await data(page)).toEqual(recalculated);await open(page,recalculated);expect(await data(page)).toEqual(recalculated);
 const invalid=JSON.parse(JSON.stringify(recalculated));invalid.estimateSettings.priceSources['point:socket'].url='https://evil.example/';await open(page,invalid);expect(await data(page)).toEqual(recalculated);
 await page.locator('[data-step=report]').click();
 await page.getByLabel('Cena Zásuvkový mechanismus 230 V',{exact:true}).fill('130');await page.locator('h1').click();expect((await data(page)).estimateSettings.priceSources['point:socket']).toBeUndefined();
});
