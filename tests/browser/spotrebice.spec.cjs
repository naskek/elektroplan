const {test,expect}=require('@playwright/test'),fs=require('node:fs');
const {appliance,point,project,circuit,start,open,saved,data,at}=require('./helpers.cjs');
const errors=new WeakMap();
test.beforeEach(async({page})=>{const list=[];errors.set(page,list);page.on('pageerror',e=>list.push(e.message));page.on('console',m=>{if(m.type()==='error')list.push(m.text())});await start(page);});
test.afterEach(async({page})=>expect(errors.get(page)).toEqual([]));
const editor=page=>page.locator('#selectionEditor');
async function select(page,id){await page.evaluate(id=>selectObject(id),id);}
const route=(id,pointId,circuitId,kind='fixed')=>({id,type:'route',kind,circuit:true,circuitId,cable:'Neurčený',vertical:0,points:[{x:100,y:100,componentId:1},{x:300,y:100},{x:300,y:300,componentId:pointId}]});
function rated(extra={}){return appliance(3,'custom',{x:400,y:300},{connectionType:'fixed',connectionPointId:2,powerW:6900,pf:1,source:'nameplate',phases:[0],...extra});}
function complete(a=rated()){return project([point(1,'panel',100,100),point(2,'outlet',300,300),a,route(4,2,5)],[circuit(5,'fixed',[2])]);}

test('nearby offer is explicit, skips wrong 400 V socket, and connection has undo/autosave',async({page},info)=>{
 await open(page,project([point(1,'panel',100,100),point(2,'socket400',300,300),point(3,'socket',320,300)]));
 await page.locator('[data-tool=appliance]').click();await page.locator('[data-preset=fridge]').click();await page.getByRole('button',{name:'Umístit na plán',exact:true}).click();await at(page,300,310);
 const placed=(await data(page)).prvky.find(a=>a.type==='appliance');expect(placed.connectionPointId).toBeNull();await expect(page.locator('#status')).toContainText('Z-3');
 await page.getByRole('button',{name:'Vybrat připojení',exact:true}).click();const choice=editor(page).getByLabel('Připojovací bod (volitelný)',{exact:true});
 await expect(choice).toHaveValue('');await expect(choice.locator('option[value="2"]')).toHaveCount(0);await choice.selectOption('3');expect((await data(page)).prvky.find(a=>a.id===placed.id).connectionPointId).toBeNull();
 await editor(page).getByRole('button',{name:'Uložit připojení',exact:true}).click();await saved(page);const linked=await data(page);expect(linked.prvky.find(a=>a.id===placed.id).connectionPointId).toBe(3);expect(linked.prvky.filter(a=>a.type==='route')).toHaveLength(0);
 await page.locator('#closeProperties').click();await page.keyboard.press('Control+z');expect((await data(page)).prvky.find(a=>a.id===placed.id).connectionPointId).toBeNull();await page.keyboard.press('Control+y');expect(await data(page)).toEqual(linked);
 await page.reload();await saved(page);expect(await data(page)).toEqual(linked);await select(page,placed.id);await page.screenshot({path:info.outputPath('explicit-connection.png')});
});

test('explicit link merges planned demand once and preserves or rejects manual phases',async({page})=>{
 const p=project([point(1,'panel',100,100),point(2,'socket',300,300),appliance(3,'fridge',{x:400,y:300})],[circuit(4,'socket',[],{applianceIds:[3]}),circuit(5,'socket',[2])]);p.loadSettings.assignments={'r:4':[2],'r:5':[0]};await open(page,p);await select(page,3);
 await editor(page).getByLabel('Připojovací bod (volitelný)',{exact:true}).selectOption('2');await editor(page).getByRole('button',{name:'Uložit připojení',exact:true}).click();await expect(page.locator('#status')).toContainText('Konflikt pevných fází');expect((await data(page)).prvky.find(a=>a.id===3).connectionPointId).toBeNull();
 p.loadSettings.assignments={'r:4':[2]};await page.locator('#closeProperties').click();await open(page,p);await select(page,3);await editor(page).getByLabel('Připojovací bod (volitelný)',{exact:true}).selectOption('2');await editor(page).getByRole('button',{name:'Uložit připojení',exact:true}).click();
 const after=await data(page);expect(after.okruhy).toHaveLength(1);expect(after.loadSettings.assignments).toEqual({'r:5':[2]});const b=await page.evaluate(()=>getLoadBalance());expect(b.installedW).toBe(150);expect(b.designW).toBe(150);expect(b.groups.filter(g=>g.applianceIds.includes(3))).toHaveLength(1);
});

test('fixed connection, occupied outlet, unlink, broken link and deletion preserve load/point',async({page})=>{
 const p=project([point(1,'panel',100,100),point(2,'outlet',300,300),point(4,'socket400',500,300),appliance(3,'hob',{x:400,y:300}),appliance(6,'fan',{x:550,y:300},{connectionPointId:2})]);await open(page,p);await select(page,3);
 const choice=editor(page).getByLabel('Připojovací bod (volitelný)',{exact:true});await expect(choice.locator('option')).toHaveCount(1);
 await select(page,6);await editor(page).getByRole('button',{name:'Odpojit spotřebič',exact:true}).click();await select(page,3);await editor(page).getByLabel('Připojovací bod (volitelný)',{exact:true}).selectOption('2');await editor(page).getByRole('button',{name:'Uložit připojení',exact:true}).click();expect((await data(page)).prvky.find(a=>a.id===3).connectionPointId).toBe(2);
 await select(page,2);await editor(page).getByRole('button',{name:'Odstranit',exact:true}).click();const b=await page.evaluate(()=>getLoadBalance());expect(b.installedW).toBe(7220);expect(b.diagnostics.some(d=>d.id===3&&d.msg.includes('odstraněn'))).toBeTruthy();
 await select(page,3);await expect(editor(page)).toContainText('Připojovací bod byl odstraněn');await editor(page).getByRole('button',{name:'Odpojit spotřebič',exact:true}).click();await page.locator('#closeProperties').click();await page.keyboard.press('Control+z');await page.keyboard.press('Control+z');expect((await data(page)).prvky.some(a=>a.id===2)).toBeTruthy();
 await select(page,3);await editor(page).getByRole('button',{name:'Odstranit',exact:true}).click();expect((await data(page)).prvky.some(a=>a.id===2)).toBeTruthy();
});

test('legacy wrong socket is diagnosed without dropping appliance or consuming its socket reserve',async({page})=>{
 const p=project([point(1,'panel',100,100),point(2,'socket',300,300),appliance(3,'hob',{x:400,y:300},{connectionPointId:2}),route(4,2,5,'socket')],[circuit(5,'socket',[2])]);await open(page,p);
 const b=await page.evaluate(()=>getLoadBalance());expect(b.installedW).toBe(7200);expect(b.breakdown.reserveW).toBe(1500);expect(b.groups.find(g=>g.circuitId===5).applianceIds).toEqual([]);
 await select(page,3);await expect(editor(page)).toContainText('Bod neodpovídá');await editor(page).getByRole('button',{name:'Odpojit spotřebič',exact:true}).click();await saved(page);expect((await data(page)).verze).toBe(16);
});

test('main breaker candidate is an orientation, nominal overload stays red and one phase rejects 2N/3N',async({page},info)=>{
 const p=complete();p.loadSettings.confirmed=true;p.loadSettings.demandFactor=.1;await open(page,p);await page.locator('[data-step=calc]').click();const supply=page.locator('#calcOverview .supplyCheck');
 await expect(supply).toHaveAttribute('data-status','overload');await expect(supply).not.toContainText('3×32 A');await expect(supply).toContainText('známá část zvoleného scénáře je pod limitem');await expect(supply).toContainText('souhlas distributora');expect((await data(page)).loadSettings.mainA).toBe(25);await page.screenshot({path:info.outputPath('supply-overload.png')});
 await page.locator('#openLoadBalance').click();await page.locator('#loadBasic').getByLabel('Dostupný přívod',{exact:true}).selectOption('1');await page.locator('#applyLoadSettings').click();await expect(page.locator('#loadDetails .supplyCheck')).toContainText('1×25 A');expect((await data(page)).loadSettings.mainA).toBe(25);await page.locator('#closeLoadBalance').click();
 for(const mode of ['2N','3N']){const q=complete(rated({mode,phases:[],powerW:7200}));q.loadSettings.phaseCount=1;q.loadSettings.confirmed=true;await open(page,q);await page.locator('[data-step=calc]').click();await expect(page.locator('#calcOverview .supplyCheck')).toHaveAttribute('data-status','incomplete');await expect(page.locator('#calcOverview .supplyCheck')).not.toContainText('Výpočtový kandidát');}
});

test('editable cooking/laundry/heating scenarios preserve installed power, locks, JSON, undo and CSV',async({page},info)=>{
 const p=complete(rated({powerW:2300}));p.loadSettings.confirmed=true;await open(page,p);await page.locator('[data-step=calc]').click();await page.locator('#openLoadBalance').click();await page.getByText('Uživatelské scénáře spotřebičů',{exact:true}).click();await expect(page.locator('#loadScenarios')).toContainText('stejné zátěže');
 await page.getByLabel('Vaření – SP-3 (%)',{exact:true}).fill('0');await page.getByLabel('Praní – SP-3 (%)',{exact:true}).fill('50');await page.getByRole('button',{name:'Uložit scénáře',exact:true}).click();
 for(const [scenario,power] of [['cooking',0],['laundry',1150],['heating',2300],['all',2300]]){await page.locator('#loadBasic').getByLabel('Scénář',{exact:true}).selectOption(scenario);await page.locator('#applyLoadSettings').click();const b=await page.evaluate(()=>getLoadBalance());expect(b.installedW).toBe(2300);expect(b.designW).toBe(power);expect(b.groups[0].phases).toEqual([0]);}
 await page.getByLabel('Vaření – SP-3 (%)',{exact:true}).fill('101');await page.getByRole('button',{name:'Uložit scénáře',exact:true}).click();await expect(page.locator('#loadScenarios')).toContainText('0 až 100');expect((await data(page)).prvky.find(a=>a.id===3).factors.cooking).toBe(0);
 await page.screenshot({path:info.outputPath('user-scenarios.png')});await page.locator('#closeLoadBalance').click();await page.keyboard.press('Control+z');expect((await data(page)).loadSettings.scenario).toBe('heating');await page.keyboard.press('Control+y');await saved(page);const before=await data(page);expect(before.verze).toBe(16);
 await page.reload();await saved(page);expect(await data(page)).toEqual(before);await page.locator('[data-step=report]').click();const download=page.waitForEvent('download');await page.locator('#exportEstimate').click();const csv=fs.readFileSync(await (await download).path(),'utf8');expect(csv).toContain('SP-3');expect(csv).toContain('Vlastní spotřebič');expect(csv).toContain('orientační výkaz');
 await page.locator('[data-step=calc]').click();
 for(const width of [390,768,1440]){await page.setViewportSize({width,height:900});await page.locator('#openLoadBalance').click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.locator('#closeLoadBalance').click();}
});

test('advanced proposal requires each physical link approval and supports circuits without links',async({page})=>{
 const p=project([{id:1,type:'room',points:[{x:100,y:100},{x:600,y:500}],thickness:150},point(2,'panel',200,200),point(3,'socket',300,300),appliance(4,'fridge',{x:310,y:310})]);
 await open(page,p);await page.locator('[data-step=calc]').click();await page.locator('#openCircuits').click();await page.locator('#proposeCircuits').click();const apply=page.locator('#circuitProposal').getByRole('button',{name:'Použít návrh',exact:true});await expect(apply).toBeDisabled();expect((await data(page)).prvky.find(a=>a.id===4).connectionPointId).toBeNull();
 await page.getByRole('button',{name:'Pouze okruhy bez připojení',exact:true}).click();await expect(apply).toBeEnabled();await apply.click();expect((await data(page)).prvky.find(a=>a.id===4).connectionPointId).toBeNull();await page.locator('#closeCircuits').click();
 await open(page,p);await page.locator('[data-step=calc]').click();await page.locator('#openCircuits').click();await page.locator('#proposeCircuits').click();await page.getByRole('checkbox',{name:/Potvrdit vazbu SP-4 → Z-3/}).check();await expect(apply).toBeEnabled();await apply.click();expect((await data(page)).prvky.find(a=>a.id===4).connectionPointId).toBe(3);
});

test('advanced editor rejects invalid branch/phase combinations and saves nameplate currents',async({page})=>{
 await open(page,complete(rated({powerW:2300})));await select(page,3);await editor(page).getByText('Připojení a pokročilé údaje',{exact:true}).click();
 const advanced=editor(page).locator('details').first();await advanced.getByLabel('Zapojení',{exact:true}).selectOption('2N');await advanced.getByRole('button',{name:'Uložit spotřebič',exact:true}).click();await expect(page.locator('#status')).toContainText('Neplatné parametry');expect((await data(page)).prvky.find(a=>a.id===3).mode).toBe('1N');
 await advanced.getByLabel('Pevné fáze (např. 1;2)',{exact:true}).fill('1;2');await advanced.getByLabel('Vstupní příkon (W)',{exact:true}).fill('7200');await advanced.getByLabel('Štítkové proudy A (oddělit ;)',{exact:true}).fill('18;17');await advanced.getByRole('button',{name:'Uložit spotřebič',exact:true}).click();await saved(page);
 const b=await page.evaluate(()=>getLoadBalance());expect(b.groups[0].loads[0].fullCurrents).toEqual([18,17]);expect(b.groups[0].phases).toEqual([0,1]);expect(b.diagnostics.some(d=>d.msg.includes('Štítkový'))).toBeTruthy();await expect(editor(page)).toContainText('použity štítkové proudy');
});

test('2L/3L, unequal branches, PF and nameplate precedence work in Chrome and invalid imports retain project',async({page})=>{
 for(const [mode,powerW,current,extra] of [['1N',2300,10,{}],['2N',7200,7200/460,{}],['2L',7200,18,{}],['3N',11000,11000/(Math.sqrt(3)*400),{}],['3L',11000,11000/(Math.sqrt(3)*400),{}],['2N',7200,25,{pf:.8,branchW:[4600,2600]}],['1N',2300,14,{nameplateA:[14]}]]){
  const p=complete(rated({mode,powerW,phases:[],...extra}));await open(page,p);const b=await page.evaluate(()=>getLoadBalance());expect(b.groups[0].loads[0].fullCurrents[0]).toBeCloseTo(current,7);
 }
 const before=await data(page);for(const extra of [{mode:'invalid'},{pf:0},{mode:'2N',phases:[0,0]},{mode:'2N',nameplateA:[12]}]){const p=complete(rated(extra));await open(page,p);await expect(page.locator('#status')).toContainText('Projekt nelze otevřít');expect(await data(page)).toEqual(before);}
});
