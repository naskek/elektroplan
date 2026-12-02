/* Odvozený soupis prvků: jedna entita = jedna položka, bez změny půdorysu. */
const InventoryEngine=(()=>{
 const kinds={appliance:'Spotřebiče',socket:'Zásuvky a vývody',socket2:'Zásuvky a vývody',socket3:'Zásuvky a vývody',socket400:'Zásuvky a vývody',outlet:'Zásuvky a vývody',data1:'Zásuvky a vývody',data2:'Zásuvky a vývody',tv:'Zásuvky a vývody',switch1:'Vypínače',switch5:'Vypínače',switch6:'Vypínače',switch7:'Vypínače',switch66:'Vypínače',light:'Svítidla',junction:'Ostatní',panel:'Ostatní'};
 const order=['Spotřebiče','Zásuvky a vývody','Vypínače','Svítidla','Ostatní'];
 const sortEntries=(entries,mode='type')=>[...entries].sort((a,b)=>mode==='number'?a.id-b.id:order.indexOf(a.category)-order.indexOf(b.category)||a.id-b.id);
 function build(items,rooms,roomOf,nameOf,circuits,markOf,labelOf,lightPower){
  const groups=new Map(),byId=new Map(),membership=new Map(),list=Array.isArray(items)?items:[];
  for(const room of rooms||[])groups.set(String(room.id),{id:room.id,name:nameOf(room.id),area:room.area,entries:[]});
  const addMember=(id,mark)=>{if(!membership.has(id))membership.set(id,new Set());membership.get(id).add(mark)};
  for(const c of circuits||[]){
   const mark=({socket:'Z',lighting:'S',fixed:'V'}[c.kind]||'O')+c.id;
   for(const id of [...(c.pointIds||[]),...(c.applianceIds||[])])addMember(id,mark);
   for(const a of list)if(a.type==='appliance'&&a.connectionPointId!=null&&(c.pointIds||[]).includes(a.connectionPointId))addMember(a.id,mark);
  }
  for(const a of list){
   const category=kinds[a.type];if(!category||!Number.isSafeInteger(a.id))continue;
   const id=roomOf(a),key=id==null?'?':String(id);
   if(!groups.has(key))groups.set(key,{id:id??null,name:id==null?'Nezařazeno':nameOf(id),area:null,entries:[]});
   const watts=a.type==='appliance'?(typeof a.powerW==='number'?a.powerW:typeof a.area==='number'&&typeof a.density==='number'?a.area*a.density:null):a.type==='light'?(lightPower(a)??null):null;
   let detail='';
   if(a.type==='appliance')detail=(watts==null?'Příkon neznámý':watts+' W')+(a.mode?' · '+a.mode:'');
   if(a.type==='light')detail=watts==null?'Příkon neznámý':watts+' W';
   if(a.type==='socket2')detail='2 zásuvková místa · '+(a.mechanisms??2)+' strojky';
   if(a.type==='socket3')detail='3 zásuvková místa';
   if(a.procurementState)detail+=' · '+({new:'Nový bod',existing:'Stávající – bez nákupu',remove:'Demontáž – bez nákupu'})[a.procurementState];
   if(a.fitting)detail+=' · krabice '+(a.fitting.boxes??'?')+' · rámečky '+(a.fitting.frames??'?')+' · pozice '+(a.fitting.posts??'?')+(a.fitting.frameId?' · společný rámeček '+a.fitting.frameId:'');
   const entry={id:a.id,mark:markOf(a),name:a.type==='appliance'?(a.name||labelOf(a)):labelOf(a),category,detail,circuits:[...(membership.get(a.id)||[])]};
   groups.get(key).entries.push(entry);byId.set(a.id,entry);
  }
  const sorted=[...groups.values()].sort((a,b)=>(a.id==null)-(b.id==null)||a.name.localeCompare(b.name,'cs')||Number(a.id)-Number(b.id));
  for(const g of sorted)g.entries=sortEntries(g.entries);
  return {groups:sorted,entries:[...byId.values()],count:byId.size,unassigned:groups.get('?')?.entries.length||0};
 }
 return {build,kinds,order,sortEntries};
})();
