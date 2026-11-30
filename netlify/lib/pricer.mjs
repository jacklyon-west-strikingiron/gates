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
// the workshop drawing for an order, as a complete A4 landscape HTML page (the builder's own workshopHTML)
// It comes from the full (staff) builder, which is on GitHub Pages only in encrypted form (lib/staff.mjs); checked every 5 minutes,
// with the copy bundled at the last deploy as a fallback.
const STAFF_URL='https://jacklyon-west-strikingiron.github.io/gates/staff.enc.json';
let SHOOK=null,staffCode=null,staffAt=0;
async function staffHook(){
  if(SHOOK&&Date.now()-staffAt<5*60*1000)return SHOOK;
  let box=null;try{const r=await fetch(STAFF_URL+'?t='+Math.floor(Date.now()/300000),{signal:AbortSignal.timeout(8000)});if(!r.ok)throw new Error('GitHub Pages '+r.status);box=await r.json();}
  catch(e){console.error('staff builder from GitHub failed, using the bundled copy:',e.message);try{box=(await import('./staff_enc.cjs')).default;}catch(_){}}
  if(!box){if(SHOOK)return SHOOK;throw new Error('no staff builder available for the workshop drawing');}
  const code=decryptStaff(box);if(code!==staffCode||!SHOOK){SHOOK=runPage(code);staffCode=code;}staffAt=Date.now();return SHOOK;}
export async function drawingHTML(cfg,order){
  const H=await staffHook();if(typeof H.drawing!=='function')throw new Error('this copy of the gate builder has no workshop drawing hook');
  const deliv=cfg.postcode?await H.delivery(cfg.postcode):null;
  return H.drawing(cfg,deliv,order);}
