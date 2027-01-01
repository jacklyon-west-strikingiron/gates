// What to order for a paid gate, and the email for each supplier. Worked out from the live gate builder's own parts, like the drawing.
// Supplier names, addresses and part codes are private: they come from the encrypted staff.enc.json (priv.suppliers, priv.labels).
const KERF=3,mmf=v=>Math.round(v).toLocaleString('en-GB');
export const WORKSHOP='Striking Iron, Unit 3 Westerton Workshops, Killearn, Glasgow G63 9LE';
// a date some days on, moved to the next weekday
export function onDay(from,days){const d=new Date(from);d.setUTCDate(d.getUTCDate()+days);while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);return d;}
export const dueDate=from=>onDay(from,42);   // 6 weeks, the same promise the gate builder makes
export const ukDay=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/London'});
// how many stock bars a cut list needs (longest first, 3 mm a cut). Anything longer than a bar is made up from whole bars.
export function bars(cuts,stock){const left=[];let n=0;
  for(const c of [...cuts].sort((a,b)=>b-a)){let len=c+KERF;if(len>stock){const whole=Math.floor(len/stock);n+=whole;len-=whole*stock;if(len<=KERF)continue;}
    const k=left.findIndex(r=>r>=len);if(k<0)left.push(stock-len);else left[k]-=len;}
  return n+left.length;}
// parts = HOOK.parts(cfg); stock = HOOK.stock(cfg). Returns {groups:{key:[{qty,item}]},hold:{key:why},hand:[text],workshop:[text]}
export function orderList(cfg,parts,stock,priv={}){
  const lab=l=>(priv.labels&&priv.labels[l])||l,G={},hold={},hand=[],workshop=[],add=(k,qty,item)=>{(G[k]=G[k]||[]).push({qty:String(qty),item});};
  if(cfg.style==='rmg'){for(const[c,d,n]of stock.lines)add('ready',n,`${c.replace(/^SA/,((priv.suppliers||{}).ready||{}).prefix||'SA')}: ${d}`);hold.ready='These are ordered on the supplier’s trade website, not by email. Put the customer’s address in at checkout.';}
  const metal=new Map(),each=new Map();
  if(cfg.style!=='rmg')for(const p of parts){const{c,BG,t}=p,who=p.ped?'Pedestrian gate':c.type==='slide'?'Gate':'Leaf';
    for(const i of t.list){const label=lab(i.label);
      if(i.sup==='timber'&&i.plan){add('timber',i.plan.text,`${label} (lengths)`);continue;}
      if(i.unit==='m'){const k=i.sup+'|'+label,m=metal.get(k)||{sup:i.sup,label,stock:i.stock||6000,cuts:[]};m.cuts.push(...i.cuts);metal.set(k,m);continue;}
      if(i.sup==='laser'){if(/name plate/i.test(label))workshop.push(`${Math.round(i.qty)} × ${label}, from our own stock`);continue;}   // panels are listed one by one below
      if(/made in the workshop/.test(label)){workshop.push(`${Math.round(i.qty)} × ${label}`);continue;}
      if(/^(Keyed locking handle|Post box|M6 x 35|Post mix)/.test(label)){hand.push(`Buy in ${Math.round(i.qty)} × ${label}`);continue;}
      const k=(i.sup==='hard'?'steel':i.sup)+'|'+label,e=each.get(k)||{sup:i.sup==='hard'?'steel':i.sup,label,n:0,unit:i.unit};e.n+=i.qty;each.set(k,e);}
    BG.take.forEach((L,li)=>{for(let g=0;g<(c.type==='slide'&&c.slideKind==='bipart'?2:1);g++)for(const e of L.o)if(e.t==='sheet'){const nm=(t.list.find(i=>/^Laser-cut screen panels/.test(i.label))||{label:''}).label.replace(/^Laser-cut screen panels, /,'').replace(/ \(.*$/,'');
      add('laser',1,`${who} ${li+1+g}: ${nm}, ${mmf(e.x1-e.x0)} × ${mmf(e.y1-e.y0)} mm${c.top&&c.top!=='flat'?', top edge shaped to the gate':''}`);
      if((e.n||1)!==1||(c.top&&c.top!=='flat'))hold.laser='The cutting drawing (DXF) for each panel has to go with this order.';}});
    for(const[name,,cost]of t.fin){const n=lab(name);if(/rolled to the curve/.test(n)){add('rolled',1,`${n}: ${t.fin.find(f=>f[0]===name)[1].replace(/, minimum charge/,'')}`);hold.rolled='They need the drawing for the curve, and the courier has to be booked.';}
      else if(/^H-beam/.test(n)){workshop.push(n);hand.push(`Buy in the universal column for the foundation frame: ${n}`);}
      else{const f=t.fin.find(f=>f[0]===name);if(f[1]==='running gear')add('gear',/one for each gate/.test(n)?2:1,`set: ${n.replace(/ \(one for each gate\)/,'')}`);}}
    const gv=t.fin.filter(f=>/galvanising/.test(f[0])),pc=t.fin.find(f=>f[0]==='Powder coating');
    for(const f of gv)add('finish',1,`${p.ped?'Pedestrian gate: ':''}${f[0]}, ${f[1].replace(/ \+.*/,'')} of steel`);
    if(pc)add('finish',1,`${p.ped?'Pedestrian gate: ':''}Powder coat ${p.colour}, ${pc[1].replace(/ \(.*\)/,'')}`);}
  for(const m of metal.values())add(m.sup,bars(m.cuts,m.stock),`${m.label}, ${m.stock/1000} m lengths`);
  for(const e of each.values())add(e.sup,e.unit==='each'?Math.round(e.n):e.n.toFixed(2)+' '+e.unit,e.label);
  for(const[code,d]of stock.kit)add('kit',1,/^(EDGESET|SCANSET|BULL2|RACKX|BFKIT)$/.test(code)?d:`${code}: ${d}`);
  if(G.finish)hold.finish='Book this in when the gate is nearly finished.';
  return {groups:G,hold,hand,workshop};}
// the emails. o = {ref,created,customer,cfg}
export function supplierEmails(o,list,priv={}){const S=priv.suppliers||{},out=[],made=ukDay(onDay(o.created||Date.now(),14)),c=o.customer||{},due=dueDate(o.created||Date.now()),kitBy=ukDay(onDay(due,-7));
  const home=o.cfg&&o.cfg.deliv!=='collect',notes=String((o.cfg&&o.cfg.notes)||'').trim();
  for(const k of Object.keys(list.groups)){const s=S[k]||{},po=`${o.ref}-${({steel:'S',alu:'A',laser:'L',comp:'C',timber:'T',gear:'G',kit:'K',rolled:'R',finish:'F',ready:'M'})[k]||'X'}`,L=list.groups[k].map(l=>`- ${l.qty} × ${l.item}`).join('\n');
    let body;
    if(k==='finish')body=`Hi,\n\nPlease could you book in the following for us. It will come over on our Friday run.\n\nPurchase order: ${po}\n\n${L}\n\nPlease let us know when it will be ready to collect.`;
    else if((k==='kit'||k==='ready')&&home)body=`Hi,\n\nPlease could you supply the following and send it straight to our customer.\n\nPurchase order: ${po}\n\n${L}\n\nDeliver to:\n${[c.name,c.addr1,c.addr2,c.town,c.postcode].filter(Boolean).join('\n')}${c.phone?`\nPhone: ${c.phone}`:''}\n\nPlease deliver by ${k==='kit'?kitBy:ukDay(due)}. Please leave our account details, prices and paperwork out of the parcel, and send those to us instead.\n\nPlease confirm the price and delivery date.`;
    else body=`Hi,\n\nPlease could you supply the following for us.\n\nPurchase order: ${po}\n\n${L}\n\nDeliver to:\n${WORKSHOP.replace(/, /g,'\n')}\n\nWe need it by ${made}.\n\nPlease confirm the price and delivery date.`;
    const why=list.hold[k]||(notes?'The customer left notes. Check they don’t change what’s needed, then send it.':!s.to?'No email address on file for this supplier.':'');
    out.push({key:k,po,supplier:s.name||({steel:'Steel and hardware',alu:'Aluminium',laser:'Laser panels',comp:'Composite boards',timber:'Timber boards',gear:'Sliding gear',kit:'Motor kit',rolled:'Rolled rails',finish:'Galvanising and powder coating',ready:'Ready-made gates'})[k]||k,to:s.to||'',tip:s.tip||'',hold:why,
      subject:`Purchase order ${po} – Striking Iron`,body:body+'\n\nThanks,\n\nJack Lyon\nStriking Iron\nmetalgatesglasgow.com'});}
  return out;}
