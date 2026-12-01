const {test,expect}=require('@playwright/test'),fs=require('node:fs');
const {appliance,point,project,circuit,start,open,saved,data}=require('./helpers.cjs');
const errors=new WeakMap();
test.beforeEach(async({page})=>{const list=[];errors.set(page,list);page.on('pageerror',e=>list.push(e.message));page.on('console',m=>{if(m.type()==='error')list.push(m.text())});await start(page);});
test.afterEach(async({page})=>expect(errors.get(page)).toEqual([]));
function fixture(){
 const p=project([point(1,'panel',100,100),point(2,'outlet',250,200),appliance(3,'hob',{x:350,y:200},{connectionPointId:2,phases:[2,0],branchW:[4600,2600]}),point(4,'socket2',400,300),appliance(5,'fridge',{x:440,y:300},{connectionPointId:4}),
  ...Array.from({length:6},(_,i)=>appliance(10+i,'custom',{x:200+i*50,y:400},{name:'Testovací zátěž '+i,powerW:230+i*23})),
  ...Array.from({length:7},(_,i)=>point(30+i,'light',200+i*50,500,{watts:null,lumens:null}))],
 [circuit(50,'fixed',[2]),circuit(51,'socket',[4]),circuit(52,'lighting',Array.from({length:7},(_,i)=>30+i))]);
 p.loadSettings.assignments={'r:50':[2,0],'r:51':[1]};p.loadSettings.socketReserveMode='reserve';return p;
}
test('audit names every missing object and preserves documented scenarios, phase branches and JSON',async({page},info)=>{
 await open(page,fixture());await page.locator('[data-step=calc]').click();await page.locator('#openLoadBalance').click();
 const audit=page.locator('#loadDetails .loadAudit');await expect(audit).toContainText('Spotřebiče bez platného připojení (6)');await expect(audit).toContainText('Svítidla s neznámým příkonem (7)');await expect(audit).toContainText('nepotvrzeno');await expect(audit).toContainText('Odůvodnění současnosti není zadáno');
 for(const id of [10,11,12,13,14,15,30,31,32,33,34,35,36])await expect(audit.getByRole('button',{name:new RegExp('^(SP|SV)-'+id+' ·')})).toHaveCount(1); // component rows are initially collapsed
 await audit.getByText('Příspěvky jednotlivých prvků do fází',{exact:true}).click();await expect(audit.locator('[data-load-id="3"]')).toContainText('L1: 11,3 A');await expect(audit.locator('[data-load-id="3"]')).toContainText('L3: 20 A');
 const note='Vaření bez praní: provozní předpoklad uživatele, nutno ověřit.';
 await page.getByLabel('Odůvodnění současnosti (provoz, zdroj, omezení)',{exact:true}).fill(note);await page.locator('#applyLoadSettings').click();await expect(audit).toContainText(note);
 await page.getByText('Uživatelské scénáře spotřebičů',{exact:true}).click();await page.getByLabel('Vaření – SP-3 (%)',{exact:true}).fill('50');await page.getByRole('button',{name:'Uložit scénáře',exact:true}).click();await page.locator('#loadBasic').getByLabel('Scénář',{exact:true}).selectOption('cooking');await page.locator('#applyLoadSettings').click();
 const b=await page.evaluate(()=>getLoadBalance());expect(b.groups.find(g=>g.circuitId===50).phases).toEqual([2,0]);expect(b.groups.find(g=>g.circuitId===50).loads[0].currents).toEqual([10,1300/230]);
 await audit.getByText('Příspěvky jednotlivých prvků do fází',{exact:true}).click();
 for(const width of [390,768,1024,1440]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(await audit.evaluate(e=>e.getBoundingClientRect().right<=innerWidth)).toBe(true);await page.screenshot({path:info.outputPath('audit-'+width+'.png')});}
 const contractDownload=page.waitForEvent('download');await page.locator('#exportLoadContract').click();const contract=JSON.parse(fs.readFileSync(await (await contractDownload).path(),'utf8'));expect(contract.audit.unlinked).toHaveLength(6);expect(contract.audit.unknownLights).toHaveLength(7);expect(contract.audit.scenarioNote).toBe(note);
 await page.locator('#closeLoadBalance').click();await saved(page);const before=await data(page);const download=page.waitForEvent('download');await page.locator('#export').click();expect(JSON.parse(fs.readFileSync(await (await download).path(),'utf8'))).toEqual(before);
 await page.reload();await saved(page);expect(await data(page)).toEqual(before);await open(page,before);expect(await data(page)).toEqual(before);
 await page.locator('[data-step=calc]').click();await page.locator('#openLoadBalance').click();await page.locator('#loadDetails .loadAudit').getByRole('button',{name:/^SV-36 ·/}).first().click();await expect(page.locator('#loadDialog')).not.toBeVisible();await expect(page.locator('#selectionEditor')).toContainText('36');
});

test('scenario justification supports undo and invalid JSON cannot replace the project',async({page})=>{
 await open(page,fixture());await page.locator('[data-step=calc]').click();await page.locator('#openLoadBalance').click();await page.getByLabel('Odůvodnění současnosti (provoz, zdroj, omezení)',{exact:true}).fill('Test zdroje');await page.locator('#applyLoadSettings').click();await page.locator('#closeLoadBalance').click();await page.keyboard.press('Control+z');expect((await data(page)).loadSettings.scenarioNote).toBeUndefined();await page.keyboard.press('Control+y');expect((await data(page)).loadSettings.scenarioNote).toBe('Test zdroje');
 const before=await data(page);for(const scenarioNote of [null,7,'x'.repeat(1001)]){const p=JSON.parse(JSON.stringify(before));p.loadSettings.scenarioNote=scenarioNote;await open(page,p);await expect(page.locator('#status')).toContainText('Projekt nelze otevřít');expect(await data(page)).toEqual(before);}
});

test('print uses the same component phases, unknown object IDs and justification without mutation',async({page},info)=>{
 const p=fixture();p.loadSettings.scenarioNote='Scénář k odbornému ověření.';await open(page,p);await page.locator('[data-step=report]').click();await page.evaluate(()=>window.print=()=>{});const before=await data(page);await page.locator('#printProject').click();
 const root=page.locator('#printRoot');await expect(root.locator('.loadAudit')).toHaveCount(1);await expect(root.locator('.loadAudit')).toContainText(p.loadSettings.scenarioNote);await expect(root.locator('[data-load-id="3"]')).toContainText('L3: 20 A');await expect(root.locator('[data-load-id="36"]')).toContainText('?');await expect(root.locator('.loadAudit [data-scenario]')).toHaveCount(4);expect(await data(page)).toEqual(before);
 await page.emulateMedia({media:'print'});await page.pdf({path:info.outputPath('load-audit.pdf'),preferCSSPageSize:true,printBackground:true});
});

test('private apartment audit reconciles import, loads, phases, export and print (opt-in)',async({page},info)=>{
 test.skip(!process.env.ELEKTROPLAN_PRIVATE_PROJECT,'Set private JSON path for local apartment acceptance');
 await open(page,process.env.ELEKTROPLAN_PRIVATE_PROJECT);await saved(page);const before=await data(page);
 const result=await page.evaluate(()=>{const b=getLoadBalance();return {balance:b,audit:LoadEngine.audit(items,b),supply:LoadEngine.assessSupply(b)};});
 expect(result.balance.installedW).toBe(before.prvky.filter(a=>a.type==='appliance').reduce((n,a)=>n+(a.powerW??0),0));
 for(let i=0;i<before.loadSettings.phaseCount;i++)expect(result.audit.rows.reduce((n,r)=>n+(r.scenarioA[i]??0),0)).toBeCloseTo(result.balance.phaseA[i],8);
 expect(result.audit.unlinked.map(r=>r.id).sort()).toEqual(before.prvky.filter(a=>a.type==='appliance'&&a.connectionPointId==null).map(a=>a.id).sort());
 await page.locator('[data-step=calc]').click();await page.locator('#openLoadBalance').click();await expect(page.locator('#loadDetails .loadAudit')).toContainText('Spotřebiče bez platného připojení ('+result.audit.unlinked.length+')');await page.locator('#closeLoadBalance').click();
 await page.locator('[data-step=report]').click();await page.evaluate(()=>window.print=()=>{});await page.locator('#printProject').click();await expect(page.locator('#printRoot .loadAudit')).toContainText('Svítidla s neznámým příkonem ('+result.audit.unknownLights.length+')');await page.pdf({path:info.outputPath('private-load-audit.pdf'),preferCSSPageSize:true,printBackground:true});expect(await data(page)).toEqual(before);
 const download=page.waitForEvent('download');await page.locator('#export').click();const exported=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'));expect(exported).toEqual(before);await open(page,exported);await page.reload();await saved(page);expect(await data(page)).toEqual(before);fs.writeFileSync(info.outputPath('private-audit.json'),JSON.stringify(result,null,2));
});

test('connection and phase provenance agree in audit export and print without changing the saved topology',async({page},info)=>{
 const p=fixture();p.loadSettings.assignments={'r:50':[2,0]};await open(page,p);await saved(page);const before=await data(page);
 await page.locator('[data-step=calc]').click();await page.locator('#openLoadBalance').click();const audit=page.locator('#loadDetails .loadAudit');await audit.getByText('Příspěvky jednotlivých prvků do fází',{exact:true}).click();
 await expect(audit.locator('[data-load-id="3"]')).toContainText('Zvolený bod V-2 · Ruční zadání fází · Příkon: šablona');await expect(audit.locator('[data-load-id="10"]')).toContainText('Připojovací bod není zvolen · Automatický návrh fází');
 const download=page.waitForEvent('download');await page.locator('#exportLoadContract').click();const exported=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'));expect(exported.audit.rows.find(r=>r.id===3)).toMatchObject({connectionPointId:2,connectionState:'selected',phaseOrigin:'manual',powerSource:'template',phases:[2,0]});expect(exported.audit.rows.find(r=>r.id===10)).toMatchObject({connectionPointId:null,connectionState:'missing',phaseOrigin:'automatic'});
 await page.setViewportSize({width:390,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:info.outputPath('provenance-mobile.png')});
 await page.locator('#closeLoadBalance').click();await page.locator('[data-step=report]').click();await page.evaluate(()=>window.print=()=>{});await page.locator('#printProject').click();await expect(page.locator('#printRoot [data-load-id="3"]')).toContainText('Zvolený bod V-2 · Ruční zadání fází');await expect(page.locator('#printRoot [data-load-id="10"]')).toContainText('Připojovací bod není zvolen · Automatický návrh fází');await page.pdf({path:info.outputPath('provenance.pdf'),preferCSSPageSize:true});expect(await data(page)).toEqual(before);
});
