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
