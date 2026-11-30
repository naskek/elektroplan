const {test,expect}=require('@playwright/test');
const {point,project,circuit,start,open,data}=require('./helpers.cjs');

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
test('printable schema shows 16 circuits as independent readable rows',async({page})=>{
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
});
