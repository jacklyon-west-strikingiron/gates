// Background function: makes the workshop drawing for a paid order and emails it as a PDF to the workshop printer.
// Started by markPaid() (lib/pay.mjs) with a signed request. Netlify answers 202 at once and lets this run for up to 15 minutes.
// Needs PRINTER_EMAIL (the printer's Epson Connect address), SMTP_USER and SMTP_PASS (the sending Gmail and its app password).
// {sample:true} prints the sample drawing (a 3.5 m pair with motors) to test the printer: at most once every 10 minutes and 10 times
// in all, and only until 31 January 2027 (this code is public on GitHub, so the test can't be left open for anyone to waste paper).
import {getOrder,updateOrder,unpackCfg,printSigOk} from '../lib/pay.mjs';
import {drawings,needsDrawing} from '../lib/pricer.mjs';
import {htmlToPdf} from '../lib/pdf.mjs';
import {sendMail} from '../lib/mail.mjs';
import {dueDate} from '../lib/orders.mjs';
export const config={background:true};
const SAMPLE={type:'double',W:3500,H:1800,quality:'Standard',style:'trad',design:4,install:'yes',postcode:'G1 1AA',
  extras:{postbox:false,handle:true,drop:true,postmix:false,auto:true},aType:'arm'};
const ukDay=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/London'});
function delivText(c){if(c.deliv==='collect')return 'Collect from the workshop';return (c.install==='yes'?'Fitted, ':'Delivered, ')+(c.postcode||'').toUpperCase();}
async function sampleAllowed(){try{const {getStore}=await import('@netlify/blobs');const s=getStore({name:'print',consistency:'strong'});
  if(Date.now()>Date.parse('2027-02-01T00:00:00Z'))return false;
  const last=Number(await s.get('sample-last'))||0,n=Number(await s.get('sample-count'))||0;if(Date.now()-last<10*60*1000||n>=10)return false;
  await s.set('sample-last',String(Date.now()));await s.set('sample-count',String(n+1));return true;}catch(e){return false;}}
export async function printDrawing(ref,cfg,order){
  const pdfs=[];for(const html of await drawings(cfg,order))pdfs.push(await htmlToPdf(html));
  const to=[(process.env.PRINTER_EMAIL||'').trim()];
  const cc=(process.env.WORKSHOP_DRAWING_CC||'').split(',').map(x=>x.trim()).filter(Boolean);
  await sendMail({user:(process.env.SMTP_USER||'').trim(),pass:(process.env.SMTP_PASS||'').replace(/\s+/g,''),to:[...to,...cc],
    subject:`Workshop drawing ${ref}`,text:'',attachments:pdfs.map((content,i)=>({filename:`Workshop drawing ${ref}${i?' sheet '+(i+1):''}.pdf`,content}))});
  return pdfs.reduce((n,p)=>n+p.length,0);}
export default async req=>{
  let b={};try{b=await req.json();}catch(e){}
  try{
    if(b.sample===true){if(!await sampleAllowed()){console.log('sample print refused (one every 10 minutes, 10 in all, until 31 Jan)');return;}
      const n=await printDrawing('SAMPLE',SAMPLE,{ref:'SAMPLE (test print)',customer:'Test print',deliv:delivText(SAMPLE),date:ukDay(Date.now())});
      console.log('sample drawing printed',n,'bytes');return;}
    const ref=String(b.ref||'');if(!/^SI-\d{6}-[A-Z0-9]{4}$/.test(ref)||!printSigOk(ref,b.sig)){console.error('print request refused',ref);return;}
    const o=await getOrder(ref);if(!o){console.error('print: order not found',ref);return;}
    if(o.printed){console.log('print: already printed',ref);return;}
    const cfg=o.cfg||(o.cfgPacked?unpackCfg(o.cfgPacked):null);if(!cfg){console.error('print: order has no gate setup',ref);return;}
    if(!needsDrawing(cfg)){console.log('print: ready-made gates, no workshop drawing',ref);return;}
    const n=await printDrawing(ref,cfg,{ref:o.live===false?ref+' (TEST, not a real order)':ref,customer:(o.customer&&o.customer.name)||'',deliv:delivText(cfg),date:ukDay(o.created||Date.now()),due:ukDay(dueDate(o.created||Date.now()))});
    await updateOrder(ref,{printed:new Date().toISOString()});console.log('workshop drawing printed',ref,n,'bytes');}
  catch(e){console.error('workshop drawing failed',b.ref||'sample',e.message);if(b.ref)await updateOrder(String(b.ref),{printError:e.message}).catch(()=>{});}};
