// Runs the gate builder's page script with no screen and asks it to price an order (see the __PRICE_HOOK__ block in the page).
// Only postcodes.io is reachable from inside the page; nothing else it tries to load goes anywhere.
import vm from 'node:vm';
import bundled from './page_script.cjs';
import {decryptStaff} from './staff.mjs';
// The page script comes live from the gate builder on GitHub Pages, so updating the builder never needs a Netlify deploy
// (each production deploy costs 15 of the free plan's 300 monthly credits). It's checked again every 5 minutes; the copy
// bundled at the last deploy is only used if GitHub can't be reached.
const PAGE='https://jacklyon-west-strikingiron.github.io/gates/3d-gate-builder.html';
let HOOK=null,script=bundled,loadedAt=0,source='bundled';
async function freshScript(){
  if(Date.now()-loadedAt<5*60*1000&&HOOK)return;
  try{const r=await fetch(PAGE+'?t='+Math.floor(Date.now()/300000),{signal:AbortSignal.timeout(6000)});if(!r.ok)throw new Error('GitHub Pages '+r.status);
    const html=await r.text(),a=html.indexOf('<script>'),b=html.indexOf('</script>',a),code=a<0||b<0?'':html.slice(a+8,b);
    if(!code.includes('__PRICE_HOOK__'))throw new Error('page has no __PRICE_HOOK__');
    if(code!==script||!HOOK){script=code;HOOK=null;}source='live';}
  catch(e){console.error('using the bundled page script:',e.message);if(!HOOK)script=bundled;source='bundled';}
  loadedAt=Date.now();}
function runPage(code){
  function mk(name){const f=function(){};return new Proxy(f,{get(t,k){if(k===Symbol.toPrimitive)return()=>0;if(k==='then')return undefined;if(k==='length')return 0;
    if(k==='getContext')return()=>mk('gl');if(k==='children'||k==='childNodes')return[];if(k==='firstChild'||k==='lastChild'||k==='firstElementChild')return null;
    if(k===Symbol.iterator)return function*(){};if(k==='style'||k==='dataset')return t[k]||(t[k]={});if(k==='closest'||k==='querySelector')return()=>mk(name+'>');if(k==='querySelectorAll')return()=>[];
    if(Object.prototype.hasOwnProperty.call(t,k)&&k!=='name'&&k!=='length')return t[k];return mk(name+'.'+String(k));},
    set(t,k,v){try{t[k]=v;}catch(e){}return true;},apply(){return mk(name+'()');},construct(){return mk('new '+name);}});}
  const el=()=>mk('el');
  const document={getElementById:()=>el(),querySelector:()=>el(),querySelectorAll:()=>[],createElement:()=>el(),createElementNS:()=>el(),addEventListener(){},
    body:el(),documentElement:el(),head:el(),fonts:{ready:Promise.resolve()},visibilityState:'visible'};
  const pcFetch=(u,o)=>String(u).startsWith('https://api.postcodes.io/postcodes/')?fetch(u,{...o,signal:AbortSignal.timeout(5000)}):new Promise(()=>{});
  const ctx={console:{log(){},warn(){},error(){},info(){}},Math,JSON,Date,Promise,Float32Array,Float64Array,Uint32Array,Uint16Array,Uint8Array,Int32Array,Array,Object,Number,String,Symbol,Map,Set,WeakMap,RegExp,Error,
    setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},requestAnimationFrame:()=>0,cancelAnimationFrame(){},
    document,navigator:{userAgent:'node',clipboard:{}},location:{search:'',hash:'',href:'https://server/',hostname:'server',pathname:'/',protocol:'file:'},history:{replaceState(){}},
    localStorage:{getItem:()=>null,setItem(){},removeItem(){}},sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},matchMedia:()=>({matches:false,addEventListener(){},addListener(){}}),
    addEventListener(){},removeEventListener(){},devicePixelRatio:1,innerWidth:1280,innerHeight:800,fetch:pcFetch,performance:{now:()=>0},
    ResizeObserver:function(){return{observe(){},disconnect(){}}},IntersectionObserver:function(){return{observe(){}}},Image:function(){return el();},URL,URLSearchParams,
    Blob:function(){},FileReader:function(){return el();},FormData:function(){return el();},getComputedStyle:()=>({}),scrollTo(){},alert(){},open:()=>null,CSS:{supports:()=>false},HTMLElement:function(){},Event:function(){},DataTransfer:function(){return el();}};
  let got=null;ctx.window=ctx;ctx.self=ctx;ctx.globalThis=ctx;ctx.top=ctx;ctx.__PRICE_HOOK__=api=>{got=api;};
  vm.createContext(ctx);vm.runInContext(code,ctx,{timeout:20000});
  if(!got)throw new Error('the page did not hand over its pricing');return got;}
function stubPage(){HOOK=runPage(script);}
// price an order exactly as the page does: delivery from the postcode (looked up here, never taken from the browser), then every line
export async function reprice(cfg){
  await freshScript();if(!HOOK)stubPage();
  const deliv=cfg.postcode?await HOOK.delivery(cfg.postcode):null;
  return {...HOOK.price(cfg,deliv),deliv};}
// load the page's pricing without pricing anything (wakes a cold server)
export async function warm(){await freshScript();if(!HOOK)stubPage();}
// for tests: price with a delivery result given directly
export function priceWith(cfg,deliv){if(!HOOK)stubPage();return HOOK.price(cfg,deliv);}
// The workshop drawing for an order: a list of complete A4 landscape HTML pages (one, or two with a matching pedestrian gate),
// drawn from the live gate builder's own parts (lib/drawing.mjs). Supplier names and part codes are in the encrypted staff.enc.json
// (lib/staff.mjs). If that can't be opened the drawing is still made, just without them.
import {sheets} from './drawing.mjs';
const PRIV_URL='https://jacklyon-west-strikingiron.github.io/gates/staff.enc.json';
let priv=null,privAt=0;
async function privateNames(){
  if(priv&&Date.now()-privAt<5*60*1000)return priv;
  let box=null;try{const r=await fetch(PRIV_URL+'?t='+Math.floor(Date.now()/300000),{signal:AbortSignal.timeout(8000)});if(!r.ok)throw new Error('GitHub Pages '+r.status);box=await r.json();}
  catch(e){try{box=(await import('./staff_enc.cjs')).default;}catch(_){}}
  try{priv=JSON.parse(decryptStaff(box));}catch(e){console.error('supplier names not opened, drawing made without them:',e.message);priv=priv||{};}
  privAt=Date.now();return priv;}
// ready-made gates come finished from the supplier, so there is nothing for the workshop to make
export const needsDrawing=cfg=>!!cfg&&cfg.style!=='rmg';
export async function drawings(cfg,order){
  await freshScript();if(!HOOK)stubPage();if(typeof HOOK.parts!=='function')throw new Error('this copy of the gate builder has no workshop drawing hook');
  return sheets(HOOK.parts(cfg),order||{},await privateNames());}
// everything lib/orders.mjs needs to work out a gate's supplier orders
export async function orderData(cfg){
  await freshScript();if(!HOOK)stubPage();if(typeof HOOK.stock!=='function')throw new Error('this copy of the gate builder has no order hook');
  const parts=HOOK.parts(cfg);for(const q of parts)if(q.ped==='shared'){const post=q.t.list.find(x=>/box post/.test(x.label));if(post&&post.n===2){post.n=1;post.cuts=[post.cuts[0]];}}
  return {parts,stock:HOOK.stock(cfg),priv:await privateNames()};}
