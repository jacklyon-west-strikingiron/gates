// The office's page for a paid gate: every supplier order, what was sent by itself and what still needs doing. Linked from the order email and the job card.
import {getOrder,getProcess,printSigOk,drawingLink} from '../lib/pay.mjs';
import {plan} from '../lib/process.mjs';
import {dueDate,ukDay} from '../lib/orders.mjs';
export const config={path:'/api/supplier-orders'};
const esc=v=>String(v==null?'':v).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const page=(code,b)=>new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Supplier orders</title><style>
body{font:16px/1.5 Arial,sans-serif;max-width:820px;margin:24px auto;padding:0 16px;color:#17212b;background:#fff}h1{font:700 24px Georgia,serif;color:#1b2f5e;margin:0 0 4px}h2{font-size:18px;color:#1b2f5e;margin:0}
section{border:1px solid #d5dce8;border-radius:8px;padding:14px 16px;margin:14px 0}pre{white-space:pre-wrap;font:14px/1.45 Arial;background:#f4f6fa;padding:10px 12px;border-radius:6px;overflow-wrap:anywhere}
.s{display:inline-block;font-weight:700;border-radius:5px;padding:2px 9px;margin:6px 0}.ok{background:#dff3e4;color:#125c2a}.do{background:#fdebd0;color:#6b3d00}
a.b,button{display:inline-block;font:700 15px Arial;background:#1b2f5e;color:#fff;border:0;border-radius:6px;padding:9px 16px;text-decoration:none;margin-right:8px}li{margin:4px 0}</style></head><body>${b}</body></html>`,{status:code,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'}});
export default async req=>{const q=new URL(req.url).searchParams,ref=String(q.get('ref')||'');
  if(!/^SI-\d{6}-[A-Z0-9]{4}$/.test(ref)||!printSigOk('orders:'+ref,q.get('sig')))return page(403,'<p>This link isn’t right. Open it again from the order email.</p>');
  try{const o=await getOrder(ref);if(!o)return page(404,`<p>Order ${ref} wasn’t found.</p>`);const P=await plan(o);if(!P)return page(404,`<p>Order ${ref} has no gate kept with it.</p>`);
    const d=await getProcess(ref)||{},E=d.emails||{},m=d.monday||{};
    const card=(ok,t)=>`<div class="s ${ok?'ok':'do'}">${esc(t)}</div>`;
    return page(200,`<h1>Supplier orders, ${esc(ref)}${o.live===false?' (TEST)':''}</h1><p>${esc((o.customer||{}).name||'')}. Ready by ${ukDay(dueDate(o.created||Date.now()))}. ${P.cfg.style==='rmg'?'':`<a href="${esc(drawingLink(ref))}">Workshop drawing</a>`}</p>
<section><h2>Job card on monday.com</h2>${card(!!m.id,m.id?`Added (${m.how})`:`Add it by hand: ${m.error?'monday gave an error':m.skipped||'not done yet'}`)}</section>
${P.cfg.notes?`<section style="border-color:#d8342e"><h2>Customer notes</h2><pre>${esc(P.cfg.notes)}</pre></section>`:''}
${P.emails.map((e,i)=>{const s=E[e.key]||{};return `<section><h2>${esc(e.supplier)}</h2>${card(!!s.at,s.at?`Sent ${ukDay(s.at)} to ${s.to}`:`Order by hand. ${s.error?'The email didn’t send.':e.hold||s.hold||'Not sent yet.'}`)}${e.tip?`<p>${esc(e.tip)}</p>`:''}<p><b>To:</b> ${esc(e.to||'see the supplier list')}<br><b>Subject:</b> ${esc(e.subject)}</p><pre id="t${i}">${esc(e.body)}</pre>${s.at?'':`<a class="b" href="mailto:${esc(e.to)}?cc=info@strikingiron.co.uk&subject=${encodeURIComponent(e.subject)}&body=${encodeURIComponent(e.body)}">Open as an email</a>`}<button onclick="navigator.clipboard.writeText(document.getElementById('t${i}').innerText);this.textContent='Copied'">Copy</button></section>`;}).join('')}
${P.list.hand.length?`<section><h2>Buy in by hand</h2><ul>${P.list.hand.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`:''}${P.list.workshop.length?`<section><h2>Made in the workshop or from stock</h2><ul>${P.list.workshop.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`:''}`);}
  catch(e){console.error('supplier orders page failed',ref,e.message);return page(500,`<p>The orders for ${ref} couldn’t be worked out. Tell Jack.</p>`);}};
