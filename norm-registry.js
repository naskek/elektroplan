/* Veřejná metadata ČAS a omezené výklady TNK 22. Žádný licencovaný text. */
const NormRegistry=(()=>{
 const checkedOn='2026-12-02',version=2;
 const catalog=(id,edition,k,effective,amendments=[],extra={})=>({id,edition,url:'https://csnonline.agentura-cas.cz/Detailnormy.aspx?k='+k,effective,amendments,checkedOn,fullTextVerified:false,clause:null,evidence:'catalog',...extra});
 const sources=[
  catalog('internal','ČSN 33 2130 ed. 4:2024',520530,'2025-01-01',['Opr.1 (521266)']),
  catalog('shock','ČSN 33 2000-4-41 ed. 3:2018',503882,'2018-02-01',['Z1 (509167)','Z2 (509166)']),
  catalog('overcurrent','ČSN 33 2000-4-43 ed. 3:2024',519213,'2024-06-01',[],{predecessor:{edition:'ed. 2:2010',withdrawn:'2026-08-23',url:'https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=86830'}}),
  catalog('wiring','ČSN 33 2000-5-52 ed. 2:2012',89336,'2012-03-01',['Z1 (505640)','Z2 (515865)','Z3 (520887)','Z4 (523843), účinnost 2026-09-01'],{latestEffective:'2026-09-01',changeUrl:'https://csnonline.agentura-cas.cz/DetailZmeny.aspx?k=523843'}),
  catalog('switchgear','ČSN 33 2000-5-53 ed. 3:2022',515910,'2022-12-01',['Opr.1 (522254)'],{replaces:['ČSN 33 2000-5-534 ed. 2','ČSN 33 2000-5-537 ed. 2']}),
  catalog('assembly','ČSN EN IEC 61439-3 ed. 2:2025',522032,'2025-09-01',[],{parallel:{edition:'ČSN EN 61439-3:2012',withdrawn:'2027-11-30',url:'https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=91466'}}),
  catalog('assembly-general','ČSN EN IEC 61439-1 ed. 3:2022',514341,'2022-08-01',['Opr.1 (515944)']),
  catalog('verification','ČSN 33 2000-6 ed. 2:2017',501748,'2017-04-01',['A11 (503255)','Z1 (504814)','Z2 (509485)','Opr.1 (504829)']),
  catalog('earthing','ČSN 33 2000-5-54 ed. 3:2012',90331,'2012-05-01',['Z1 (504589)','Z2 (517082)','Opr.1 (505268)']),
  catalog('thermal','ČSN 33 2000-4-42 ed. 2:2012',89952,'2012-03-01',['Z1 (98068)','Z2 (514903)']),
  catalog('surge','ČSN 33 2000-4-443 ed. 3:2016',501145,'2016-12-01'),
  catalog('bathroom','ČSN 33 2000-7-701 ed. 3:2025',521575,'2025-07-01',['Z1 (521586)','Opr.1 (524076), účinnost 2026-08-01'],{parallel:{edition:'ČSN 33 2000-7-701 ed. 2:2007',withdrawn:'2027-12-06',url:'https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=79175'}}),
  {id:'lighting-rcd',edition:'ČSN 33 2130 ed. 4:2024',clause:'5.2.9',url:'https://dap.agenturacas.gov.cz/PPV/Detail?guid=0be2e8ce-4493-4405-a2b2-fbc0735c544b',published:'2025-07-18',checkedOn,fullTextVerified:false,evidence:'TNK22-public'},
  {id:'socket-rcd',edition:'ČSN 33 2130 ed. 4:2024',clause:'5.3.12',url:'https://dap.agenturacas.gov.cz/PPV/Detail?guid=8b279581-2945-4d7c-b43d-bb4385d28a73',published:'2026-05-07',checkedOn,fullTextVerified:false,evidence:'TNK22-public'}
 ];
 const get=id=>sources.find(s=>s.id===id);
 const labels={pass:'Vyhovuje',fail:'Nevyhovuje',unknown:'Nelze ověřit'};
 function result(ruleId,sourceId,status,msg,inputs={},context={}){const s=get(sourceId);return {ruleId,ruleVersion:1,sourceId,checkedOn,applicability:sourceId==='lighting-rcd'?'Koncový světelný obvod v bytové instalaci':sourceId==='socket-rcd'?'Zásuvkové obvody v bytové instalaci':'Předběžné posouzení; použitelnost plného článku neověřena',edition:s?.edition??null,clause:s?.clause??null,evidence:s?.evidence??'engineering',fullTextVerified:false,status,msg,inputs,...context};}
 // Snapshot není automatická kontrola budoucích změn ani historický archiv.
 function dateCovered(date){return date==='2026-11-30'||date===checkedOn;}
 return {version,checkedOn,sources,get,labels,result,dateCovered};
})();
