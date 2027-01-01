// Background function: adds a paid gate to monday.com and orders its materials (lib/process.mjs). Started by markPaid() with a signed request.
import {printSigOk} from '../lib/pay.mjs';
import {runOrder} from '../lib/process.mjs';
export const config={background:true};
export default async req=>{let b={};try{b=await req.json();}catch(e){}
  const ref=String(b.ref||'');if(!/^SI-\d{6}-[A-Z0-9]{4}$/.test(ref)||!printSigOk('process:'+ref,b.sig)){console.error('paid gate request refused');return;}
  try{const d=await runOrder(ref);console.log('paid gate processed',ref,JSON.stringify(d&&{monday:d.monday&&(d.monday.how||d.monday.skipped||d.monday.error),emails:Object.fromEntries(Object.entries(d.emails||{}).map(([k,v])=>[k,v.at?'sent':v.error?'failed':'by hand']))}));}
  catch(e){console.error('paid gate failed',ref,e.message);}};
