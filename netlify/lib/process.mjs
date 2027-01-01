// What happens by itself when a gate is paid for (Jack, 1 Dec 2026 and 1 Jan 2027): the job card on monday.com and the supplier orders.
// (The workshop drawing and the office's order email are in lib/pay.mjs.) Each step is saved on the order, so nothing is sent twice.
// MONDAY_TOKEN switches the job card on. SUPPLIER_EMAILS=on, with SMTP_USER and SMTP_PASS, switches the supplier emails on.
import {getOrder,claimOrder,getProcess,saveProcess,unpackCfg,drawingLink,ordersLink} from './pay.mjs';
import {orderData} from './pricer.mjs';
import {orderList,supplierEmails,dueDate,ukDay} from './orders.mjs';
import {addJob} from './monday.mjs';
import {sendMail} from './mail.mjs';
const OFFICE='info@strikingiron.co.uk';
export const smtpOn=()=>!!((process.env.SMTP_USER||'').trim()&&(process.env.SMTP_PASS||'').trim());
export const suppliersOn=()=>smtpOn()&&(process.env.SUPPLIER_EMAILS||'').trim().toLowerCase()==='on';
const send=m=>sendMail({user:process.env.SMTP_USER.trim(),pass:process.env.SMTP_PASS.replace(/\s+/g,''),fromName:'Striking Iron',replyTo:OFFICE,...m});
export async function plan(o){const cfg=o.cfg||(o.cfgPacked?unpackCfg(o.cfgPacked):null);if(!cfg)return null;
  const {parts,stock,priv}=await orderData(cfg),list=orderList(cfg,parts,stock,priv);
  return {cfg,parts,list,emails:supplierEmails({...o,cfg},list,priv)};}
export function jobCard(o,P){const {cfg,parts}=P,p=parts[0],rmg=cfg.style==='rmg',alu=p.c.mat==='alu',plain=p.c.colour===4;
  const type={double:'Double swing gates',single:'Single swing gate',ped:'Pedestrian gate',slide:'Sliding gate',bifold:'Bi-fold gates'}[p.c.type]||'Gate',design=`${p.style}${p.design?` ${p.design[0]} “${p.design[1]}”`:''}`;
  const c=o.customer||{},by={bank:'bank',klarna:'Klarna'}[o.paidBy]||'card',amt='£'+Number(o.tot).toLocaleString('en-GB');
  return {ref:o.ref,customer:c,group:rmg?'Materials to Order':'To Fabricate',value:Math.round(o.tot/1.2*100)/100,what:type,style:design,alu,galv:!rmg&&!alu&&!!p.c.galv,coat:!rmg&&!plain,colour:p.colour,
    desc:`${type}, ${design}, ${p.c.W} × ${p.c.H} mm, ${rmg?'ready-made':p.c.quality}, ${plain&&!rmg?'galvanised, no paint':p.colour}${parts[1]?', with a matching pedestrian gate':''}${cfg.extras&&cfg.extras.auto?', with motors':''}. ${cfg.deliv==='collect'?'Customer collects':cfg.install==='yes'?'We fit it':'Delivery only'}.`,
    address:[c.addr1,c.addr2,c.town,c.postcode].filter(Boolean).join(', '),sold:o.created||Date.now(),due:dueDate(o.created||Date.now()),hours:rmg?0:parts.reduce((n,q)=>n+q.t.hrs*2,0),rep:o.sale&&o.sale.repName||'',
    notes:`PAID IN FULL online: ${amt} inc VAT by ${by}, ${ukDay(o.created||Date.now())}. Ref ${o.ref}.${rmg?' Ready-made: order it on the supplier’s website, nothing to fabricate.':` Workshop drawing: ${drawingLink(o.ref)}`} Supplier orders: ${ordersLink(o.ref)}${cfg.notes?` CUSTOMER NOTES: ${String(cfg.notes).trim()}`:''}`};}
export async function runOrder(ref){const o=await getOrder(ref);if(!o||o.kind==='shop')return null;
  if(!await claimOrder(ref)){console.log('already processed',ref);return getProcess(ref);}   // once per order, even if two payment messages arrive together
  const P=await plan(o);if(!P){await saveProcess(ref,{error:'no gate setup kept with this order'});return null;}
  const test=o.live===false,done={emails:{}},save=()=>saveProcess(ref,done);
  {if(test)done.monday={skipped:'test order'};else if(!(process.env.MONDAY_TOKEN||'').trim())done.monday={skipped:'monday isn’t connected yet'};
    else try{done.monday={...await addJob(jobCard(o,P)),at:new Date().toISOString()};}catch(e){console.error('monday job failed',ref,e.message);done.monday={error:e.message};}
    await save();}
  for(const m of P.emails){
    if(m.hold)done.emails[m.key]={hold:m.hold};else if(!suppliersOn())done.emails[m.key]={hold:'Automatic supplier emails aren’t switched on yet.'};
    else try{await send(test?{to:[OFFICE],subject:'TEST, not sent to the supplier: '+m.subject,text:m.body}:{to:[m.to],cc:[OFFICE],subject:m.subject,text:m.body});done.emails[m.key]={at:new Date().toISOString(),to:test?OFFICE:m.to};}
    catch(e){console.error('supplier email failed',ref,m.key,e.message);done.emails[m.key]={error:e.message};}
    await save();}
  if(smtpOn()&&!done.told){const todo=[];if(done.monday.error||done.monday.skipped&&!test)todo.push('Add the job to To Fabricate on monday.com.');
    for(const m of P.emails){const s=done.emails[m.key];if(!s.at)todo.push(`${m.supplier}: order this by hand. ${s.error?'The email didn’t send.':s.hold}`);else if(m.tip)todo.push(`${m.supplier}: ${m.tip}`);}
    todo.push(...P.list.hand);
    try{await send({to:[OFFICE],subject:`${test?'TEST ':''}Order ${ref}: ${todo.length?todo.length+' thing'+(todo.length>1?'s':'')+' to do by hand':'all supplier orders sent'}`,
      text:`${P.emails.filter(m=>done.emails[m.key].at).length} of ${P.emails.length} supplier orders were sent automatically.\n\n${todo.length?'To do by hand:\n'+todo.map(x=>'- '+x).join('\n'):'Nothing to do by hand.'}\n\nEvery order, ready to copy or send: ${ordersLink(ref)}\n`});done.told=new Date().toISOString();await save();}
    catch(e){console.error('office summary failed',ref,e.message);}}
  return done;}
