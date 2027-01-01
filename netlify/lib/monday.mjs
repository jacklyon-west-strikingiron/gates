// Puts a paid gate on the JOBS board in monday.com. MONDAY_TOKEN is Jack's monday API token, kept only in Netlify.
// If the customer already has one job card before fabrication (from a survey or quote), that card is updated and moved instead of
// making a second one. Column and group names on this board must not change: the Striking Iron app uses them too.
const BOARD='18434054110',GROUP={'To Fabricate':'group_mm9mx2b2','Materials to Order':'group_mm9mgxdt'};
const EARLY=['group_mm7v7vqx','group_mm9mvv6b','group_mm7vy540','group_mm7vzdcx','group_mm7vxpzv'];
const C={email:'email_mkxcty8',phone:'phone_mkxcsrf6_w',addr:'text_mkxcgtph_w',value:'numeric_mm51n6tn_w',desc:'text_mkxcwtv9_w',what:'text_mkxdd6c4_w',style:'text_mkxdjcmc_w',metal:'dropdown_mkxd4yqm_w',galvYN:'dropdown_mkxc8rx4_w',pcYN:'dropdown_mkxcasxq_w',ral:'text_mkxcm6fy_w',notes:'text_mkxjksqd_w',status:'color_mm9mwwz7',sold:'date_mm9e12xr',rep:'dropdown_mm9eqxw1',area:'text_mm9m7911',cat:'dropdown_mm9mj41g',galv:'boolean_mm9myf7n',pc:'boolean_mm9mjtcm',promised:'date_mm9mpqp3',hours:'numeric_mm9qf6wr',source:'color_mm9qxc4y'};
async function gql(query,variables={}){const t=(process.env.MONDAY_TOKEN||'').trim();if(!t)throw new Error('MONDAY_TOKEN is not set');
  const r=await fetch('https://api.monday.com/v2',{method:'POST',headers:{'Content-Type':'application/json',Authorization:t},body:JSON.stringify({query,variables}),signal:AbortSignal.timeout(25000)});
  const j=await r.json().catch(()=>({}));if(!r.ok||j.errors||j.error_message)throw new Error('monday: '+(j.error_message||(j.errors&&j.errors[0]&&j.errors[0].message)||r.status));return j.data;}
const tail=p=>{const d=String(p||'').replace(/\D/g,'');return d.length>=10?d.slice(-10):'';},iso=d=>new Date(d).toISOString().slice(0,10);
async function pages(groups,ids){const out=[];for(const g of groups){let d=await gql(`query($b:[ID!],$g:[String],$c:[String!]){boards(ids:$b){groups(ids:$g){items_page(limit:500){cursor items{id name column_values(ids:$c){id text}}}}}}`,{b:[BOARD],g:[g],c:ids});
  let p=((d.boards[0]||{}).groups||[])[0];p=p&&p.items_page;while(p){out.push(...p.items);if(!p.cursor)break;p=(await gql(`query($k:String!,$c:[String!]){next_items_page(limit:500,cursor:$k){cursor items{id name column_values(ids:$c){id text}}}}`,{k:p.cursor,c:ids})).next_items_page;}}
  return out.map(i=>({id:i.id,name:i.name,v:Object.fromEntries(i.column_values.map(x=>[x.id,x.text||'']))}));}
// job = what goes on the card (see lib/process.mjs)
export async function addJob(job){
  const g=job.group,cust=job.customer||{},all=await pages([...Object.values(GROUP),...EARLY],[C.email,C.phone,C.notes]);
  const same=all.find(i=>i.v[C.notes].includes(job.ref));if(same)return {id:same.id,how:'already there'};   // never twice
  const em=String(cust.email||'').trim().toLowerCase(),ph=tail(cust.phone);
  const early=(await pages(EARLY,[C.email,C.phone,C.notes])).filter(i=>(em&&i.v[C.email].toLowerCase().includes(em))||(ph&&tail(i.v[C.phone])===ph)),old=early.length===1?early[0]:null;
  const v={[C.value]:String(job.value),[C.desc]:job.desc.slice(0,1900),[C.what]:job.what,[C.style]:job.style,[C.metal]:{labels:[job.alu?'Welded Aluminium':'Steel']},[C.galvYN]:{labels:[job.galv?'Yes':'No']},[C.pcYN]:{labels:[job.coat?'Yes':'No']},[C.ral]:job.coat?job.colour:'',
    [C.status]:{label:g},[C.cat]:{labels:['Gate']},[C.sold]:{date:iso(job.sold)},[C.promised]:{date:iso(job.due)},[C.addr]:job.address,[C.area]:cust.town||'',[C.hours]:job.hours?String(job.hours):'',
    [C.notes]:((old&&old.v[C.notes]?old.v[C.notes]+'\n\n':'')+job.notes).slice(0,1900)};
  if(job.galv)v[C.galv]={checked:'true'};if(job.coat)v[C.pc]={checked:'true'};
  if(em)v[C.email]={email:em,text:em};if(ph)v[C.phone]={phone:'+44'+ph,countryShortName:'GB'};
  if(job.rep)v[C.rep]={labels:[job.rep]};else if(!old)v[C.source]={label:'Website form'};
  if(old){await gql('mutation($b:ID!,$i:ID!,$v:JSON!){change_multiple_column_values(board_id:$b,item_id:$i,column_values:$v){id}}',{b:BOARD,i:old.id,v:JSON.stringify(v)});
    await gql('mutation($i:ID!,$g:String!){move_item_to_group(item_id:$i,group_id:$g){id}}',{i:old.id,g:GROUP[g]});return {id:old.id,how:'existing card moved'};}
  const d=await gql('mutation($b:ID!,$g:String!,$n:String!,$v:JSON!){create_item(board_id:$b,group_id:$g,item_name:$n,column_values:$v){id}}',{b:BOARD,g:GROUP[g],n:(cust.name||job.ref).slice(0,200),v:JSON.stringify(v)});
  return {id:d.create_item.id,how:early.length>1?`new card (${early.length} earlier cards match this customer, so check them)`:'new card'};}
