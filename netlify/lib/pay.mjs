// Shared bits for the payment functions: replies, order references, the order store, Stripe and GoCardless calls, webhook checks.
// No packages are needed apart from @netlify/blobs: Stripe and GoCardless are called straight over HTTPS.
// Keys live only in the Netlify site's environment variables, pasted in by Jack: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET,
// GOCARDLESS_ACCESS_TOKEN, GOCARDLESS_WEBHOOK_SECRET. PAGE_URL (optional) is where customers come back to after paying.
import crypto from 'node:crypto';

export const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
export const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json',...CORS}});
export const PAGE_URL=()=>process.env.PAGE_URL||'https://jacklyon-west-strikingiron.github.io/gates/3d-gate-builder.html';

// same pattern as the page's quote references: SI-YYMMDD-XXXX
export function newRef(){const d=new Date(),p=n=>String(n).padStart(2,'0'),A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let r='';for(const b of crypto.randomBytes(4))r+=A[b%A.length];
  return`SI-${String(d.getUTCFullYear()).slice(2)}${p(d.getUTCMonth()+1)}${p(d.getUTCDate())}-${r}`;}

// orders kept in Netlify Blobs (store "orders", key = reference). If the store can't be reached, payments still go ahead:
// the reference, price and the gate's setup also travel with the payment itself (Stripe metadata, GoCardless metadata).
async function store(){try{const {getStore}=await import('@netlify/blobs');return getStore({name:'orders',consistency:'strong'});}catch(e){return null;}}
export async function saveOrder(ref,data){const s=await store();if(!s)return false;try{await s.setJSON(ref,data);return true;}catch(e){return false;}}
export async function getOrder(ref){const s=await store();if(!s)return null;try{return await s.get(ref,{type:'json'});}catch(e){return null;}}
// true only for the first caller: the store itself refuses a second claim for the same order
export async function claimOrder(ref){const s=await store();if(!s)return false;const me=crypto.randomUUID(),k='claim-'+ref,r=await s.set(k,me,{onlyIfNew:true});
  if(!r||!r.modified)return false;await new Promise(f=>setTimeout(f,2000));return await s.get(k)===me;}   // then look again: only the one whose mark is still there goes on
// what has been ordered is kept apart from the order itself, so two steps saving at once can't wipe each other's record
export async function getProcess(ref){const s=await store();return s?(await s.get('process-'+ref,{type:'json'}))||null:null;}
export async function saveProcess(ref,p){const s=await store();if(s)await s.setJSON('process-'+ref,p);}
export async function updateOrder(ref,change){const o=await getOrder(ref);if(!o)return null;const n={...o,...change,history:[...(o.history||[]),{at:new Date().toISOString(),...change}]};await saveOrder(ref,n);return n;}

// the gate's setup, squeezed small enough to ride along with a payment
import zlib from 'node:zlib';
export const packCfg=cfg=>zlib.deflateRawSync(JSON.stringify(cfg),{level:9}).toString('base64');
export const unpackCfg=s=>JSON.parse(zlib.inflateRawSync(Buffer.from(s,'base64')).toString('utf8'));
export const chunks=(s,n)=>{const out=[];for(let i=0;i<s.length;i+=n)out.push(s.slice(i,i+n));return out;};

// ---- Stripe (cards and Klarna). Checkout Session for the exact amount, for the one method the customer picked (Apple Pay and Google Pay come under card).
// The API version is fixed (2026-10-28.endive, the account's version and the webhook's) so a Stripe update can't change how our calls behave (2026-09-30 replaced payment_method_types with allowed_payment_method_types).
function form(obj,prefix,out=[]){for(const[k,v]of Object.entries(obj)){if(v===undefined||v===null)continue;const key=prefix?`${prefix}[${k}]`:k;
  if(typeof v==='object')form(v,key,out);else out.push(encodeURIComponent(key)+'='+encodeURIComponent(String(v)));}return out;}
export async function stripe(path,params,idem){const key=(process.env.STRIPE_SECRET_KEY||'').trim();if(!key)throw new Error('STRIPE_SECRET_KEY is not set');
  if(!/^(sk|rk)_(test|live)_[A-Za-z0-9]{20,}$/.test(key))throw new Error('STRIPE_SECRET_KEY looks wrong: it should be one long unbroken line starting sk_test_ or sk_live_ (a shortened copy with dots in it won\'t work)');
  const r=await fetch('https://api.stripe.com/v1/'+path,{method:'POST',headers:{Authorization:'Bearer '+key,'Stripe-Version':'2026-10-28.endive','Content-Type':'application/x-www-form-urlencoded',...(idem?{'Idempotency-Key':idem}:{})},body:form(params).join('&')});
  const j=await r.json();if(!r.ok)throw new Error('Stripe: '+((j.error&&j.error.message)||r.status));return j;}
export const stripeLive=()=>/^(sk|rk)_live_/.test((process.env.STRIPE_SECRET_KEY||'').trim());

// Stripe-Signature: t=<time>,v1=<hex HMAC-SHA256 of "t.body">; refused if more than 5 minutes old
export function stripeSigOk(body,header,secret){if(!header||!secret)return false;const parts=Object.fromEntries(header.split(',').map(x=>x.split('=')).map(([k,...v])=>[k,v.join('=')]));
  const sigs=header.split(',').filter(x=>x.startsWith('v1=')).map(x=>x.slice(3));const t=+parts.t;if(!t||Math.abs(Date.now()/1000-t)>300)return false;
  const want=crypto.createHmac('sha256',secret).update(`${t}.${body}`).digest('hex');
  return sigs.some(s=>s.length===want.length&&crypto.timingSafeEqual(Buffer.from(s),Buffer.from(want)));}

// ---- GoCardless (Pay by bank: Instant Bank Pay through a Billing Request). Sandbox or live is told apart by the access token.
export async function gocardless(path,body,idem){const tok=(process.env.GOCARDLESS_ACCESS_TOKEN||'').trim();if(!tok)throw new Error('GOCARDLESS_ACCESS_TOKEN is not set');
  if(!/^(sandbox|live)_[A-Za-z0-9_-]{20,}$/.test(tok))throw new Error('GOCARDLESS_ACCESS_TOKEN looks wrong: it should be one long unbroken line starting sandbox_ or live_');
  const base=tok.startsWith('live_')?'https://api.gocardless.com':'https://api-sandbox.gocardless.com';
  const r=await fetch(base+'/'+path,{method:'POST',headers:{Authorization:'Bearer '+tok,'GoCardless-Version':'2015-07-06','Content-Type':'application/json',Accept:'application/json',...(idem?{'Idempotency-Key':idem}:{})},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error('GoCardless: '+((j.error&&(j.error.message+(j.error.errors?' '+j.error.errors.map(e=>e.field+' '+e.message).join('; '):'')))||r.status));return j;}
// Webhook-Signature: hex HMAC-SHA256 of the body
export function gcSigOk(body,header,secret){if(!header||!secret)return false;const want=crypto.createHmac('sha256',secret).update(body).digest('hex');
  return header.length===want.length&&crypto.timingSafeEqual(Buffer.from(header),Buffer.from(want));}

// ---- Paid-order email to the office. Sent through Netlify Forms: the server posts the order to the "order" form
// (netlify/site/order-form.html), and Netlify emails every submission to info@ (set in Netlify: Forms > order > notifications).
// Sent once per order; if it fails the webhook answers 500, so Stripe or GoCardless tries again later.
export const SITE=()=>process.env.URL||'https://strikingiron-pay.netlify.app';
export const ORDER_FIELDS=['subject','Reference','Paid','Paid by','Test or live','Name','Email','Phone','Address','Postcode','Gate','Price','Salesperson','Commission','Workshop notes','Payment ID','Design code'];
const money=v=>(v<0?'−£':'£')+Math.abs(Number(v)).toLocaleString('en-GB',{minimumFractionDigits:Number(v)%1?2:0,maximumFractionDigits:2});
export function orderEmail(o,paid){const c=o.customer||{},s=o.sale;
  const f={subject:`Paid ${o.kind==='shop'?'SHOP ':''}order ${o.ref}: ${money(paid.amount!=null?paid.amount:o.tot)}${o.live?'':' (TEST)'} – ${c.name||''}`,
    Reference:o.ref,Paid:money(paid.amount!=null?paid.amount:o.tot)+' inc VAT',
    'Paid by':paid.by==='bank'?'Bank (GoCardless Instant Bank Pay)':paid.by==='klarna'?'Klarna (through Stripe)':'Card (Stripe)','Test or live':o.live?'LIVE – real money':'TEST – no real money',
    Name:c.name||'',Email:c.email||'',Phone:c.phone||'',Address:[c.addr1,c.addr2,c.town].filter(Boolean).join(', '),Postcode:c.postcode||'',
    Gate:(o.summary||[]).map(([k,v])=>v==='-'?k:`${k}: ${v}`).join('\n')||'(no summary)',
    Price:(o.lines||[]).map(([k,v])=>`${k}: ${typeof v==='number'?(v===0?'Free':money(v)):v}`).join('\n')+`\nTotal: ${money(o.tot)} inc VAT`,
    Salesperson:s?`${s.repName} (code ${s.code})`:(o.discount?`code ${o.discount}`:'none'),
    Commission:s?`${Math.round(s.rate*100)}% of ${money(s.base)} ex VAT = ${money(s.amount)}`:'none',
    'Workshop notes':drawingNote(o)+((o.cfg&&o.cfg.notes)||(o.cfg?'No notes from the customer':'none')),'Payment ID':paid.id||'',
    'Design code':o.cfg?JSON.stringify(o.cfg):o.kind==='shop'?'Online shop order, no gate design':'(not kept: see the Stripe payment)'};
  return f;}
export async function sendOrderEmail(o,paid){
  const f=orderEmail(o,paid),body=new URLSearchParams({'form-name':'order','bot-field':''});
  for(const k of ORDER_FIELDS)body.append(k,String(f[k]==null?'':f[k]).slice(0,5000));
  const r=await fetch(SITE()+'/order-form.html',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body.toString(),redirect:'manual'});
  if(!(r.status>=200&&r.status<400))throw new Error('order email: Netlify Forms answered '+r.status);
  return true;}
// mark paid and email the office once; returns false if the email failed (so the webhook can ask to be sent again)
// fallback = what we know from the payment itself, used if the order store can't be reached
export async function markPaid(ref,paid,extra,fallback){const was=await getOrder(ref)||fallback;if(!was)return true;
  const change={status:'paid',paidBy:paid.by,paid:paid.amount,paymentId:paid.id,...(extra||{})};
  const o=await updateOrder(ref,change)||{...was,...change};
  if(o.kind!=='shop'&&!(o.cfg&&o.cfg.style==='rmg')&&!o.printQueued&&await queuePrint(ref)){o.printQueued=new Date().toISOString();await updateOrder(ref,{printQueued:o.printQueued});}
  if(o.kind!=='shop'&&!o.processQueued&&await queueProcess(ref))await updateOrder(ref,{processQueued:new Date().toISOString()});
  if(o.emailed)return true;
  try{await sendOrderEmail(o,paid);await updateOrder(ref,{emailed:new Date().toISOString()});console.log('order email sent',ref);return true;}
  catch(e){console.error('order email failed',ref,e.message);return false;}}

// A private link to the workshop drawing goes in the office email, so it can be opened and printed by hand from any computer.
// The link carries a signature only this server can make, so nobody can open another order's drawing by changing the reference.
export const drawingLink=ref=>`${SITE()}/api/drawing?ref=${encodeURIComponent(ref)}&sig=${printSig('view:'+ref)}`;
export const ordersLink=ref=>`${SITE()}/api/supplier-orders?ref=${encodeURIComponent(ref)}&sig=${printSig('orders:'+ref)}`;
function drawingNote(o){if(!o.cfg||!printKey())return '';
  if(o.cfg.style==='rmg')return `Ready-made gates: nothing for the workshop to make. What to order: ${ordersLink(o.ref)}\n\n`;
  return `Supplier orders and job card (what’s done and what needs doing by hand): ${ordersLink(o.ref)}\n\nWorkshop drawing (open and print): ${drawingLink(o.ref)}\n${o.printQueued?'Also sent to the workshop printer.':'NOT sent to the workshop printer, so print it from the link.'}\n\n`;}

// ---- Workshop drawing (Jack, 30 Nov 2026): every paid order's drawing is made into a PDF and emailed to the workshop printer
// (Epson Email Print, PRINTER_EMAIL in Netlify) by the workshop-print-background function, which can take a minute without
// holding up the payment webhook. Only this server can start it: the request carries a signature made with a server-only key.
const printKey=()=>(process.env.PRINT_KEY||process.env.STRIPE_WEBHOOK_SECRET||'').trim();
export const printSig=ref=>crypto.createHmac('sha256','workshop-print:'+printKey()).update(String(ref)).digest('hex');
export function printSigOk(ref,sig){if(!printKey()||!sig)return false;const a=Buffer.from(printSig(ref)),b=Buffer.from(String(sig));return a.length===b.length&&crypto.timingSafeEqual(a,b);}
export async function queuePrint(ref){
  if(!(process.env.PRINTER_EMAIL||'').trim()){console.log('no PRINTER_EMAIL set, drawing not printed',ref);return false;}
  try{const r=await fetch(SITE()+'/.netlify/functions/workshop-print-background',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({ref,sig:printSig(ref)}),signal:AbortSignal.timeout(8000)});
    console.log('workshop drawing queued',ref,r.status);return r.status>=200&&r.status<300;}
  catch(e){console.error('workshop drawing not queued',ref,e.message);return false;}}
// the job card and the supplier orders (lib/process.mjs), started in the background so the payment webhook isn't held up
export async function queueProcess(ref){
  try{const r=await fetch(SITE()+'/.netlify/functions/paid-gate-background',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ref,sig:printSig('process:'+ref)}),signal:AbortSignal.timeout(8000)});
    console.log('paid gate queued',ref,r.status);return r.status>=200&&r.status<300;}
  catch(e){console.error('paid gate not queued',ref,e.message);return false;}}
