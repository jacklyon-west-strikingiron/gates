// The workshop drawing for a paid order, as a page to open and print. The link is in the office's order email (lib/pay.mjs).
import {getOrder,unpackCfg,printSigOk} from '../lib/pay.mjs';
import {drawings,needsDrawing} from '../lib/pricer.mjs';
import {dueDate} from '../lib/orders.mjs';
export const config={path:'/api/drawing'};
const H={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'};
const say=(code,t)=>new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><p style="font:17px Arial;margin:40px">${t}</p>`,{status:code,headers:H});
const ukDay=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/London'});
export default async req=>{const q=new URL(req.url).searchParams,ref=String(q.get('ref')||'');
  if(!/^SI-\d{6}-[A-Z0-9]{4}$/.test(ref)||!printSigOk('view:'+ref,q.get('sig')))return say(403,'This link isn’t right. Open it again from the order email.');
  try{const o=await getOrder(ref);if(!o)return say(404,`Order ${ref} wasn’t found.`);
    const cfg=o.cfg||(o.cfgPacked?unpackCfg(o.cfgPacked):null);if(!cfg)return say(404,`Order ${ref} has no gate to draw.`);
    if(!needsDrawing(cfg))return say(200,'These gates come ready-made, so there is no workshop drawing.');
    const S=await drawings(cfg,{ref:o.live===false?ref+' (TEST, not a real order)':ref,customer:(o.customer&&o.customer.name)||'',
      deliv:cfg.deliv==='collect'?'Collect from the workshop':(cfg.install==='yes'?'Fitted, ':'Delivered, ')+(cfg.postcode||'').toUpperCase(),date:ukDay(o.created||Date.now()),due:ukDay(dueDate(o.created||Date.now()))});
    const n=Math.min(S.length,Math.max(1,Number(q.get('sheet'))||1)),link=i=>`?ref=${encodeURIComponent(ref)}&sig=${encodeURIComponent(q.get('sig'))}&sheet=${i}`;
    const bar=`<style>@media print{.pbar{display:none}}</style><div class="pbar" style="display:flex;gap:10px;align-items:center;padding:10px;margin-bottom:8px;background:#eef2f7;font:15px Arial"><button onclick="print()" style="font:700 15px Arial;padding:9px 18px;background:#1b2f5e;color:#fff;border:0;border-radius:6px">Print</button>${S.length>1?S.map((_,i)=>i+1===n?`<b>Sheet ${i+1}</b>`:`<a href="${link(i+1)}">Sheet ${i+1}</a>`).join(' ')+'<span>Print both sheets</span>':''}</div>`;
    return new Response(S[n-1].replace('<body>','<body>'+bar),{headers:H});}
  catch(e){console.error('drawing page failed',ref,e.message);return say(500,`The drawing for ${ref} couldn’t be made. Tell Jack.`);}};
