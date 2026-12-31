// Online shop prices and delivery. The shop page and the payment server both use this exact code (the shop's build copies it in),
// so the server can check every order itself and never has to trust a price sent by a browser.
// Data (customer prices only) comes from shop/prices.json. No supplier prices in here: this repo is public.
export const JAN10_ENDS=Date.UTC(2027,1,1);   // 10% off the whole order, delivery included, to the end of 31 January 2027 (Jack, 31 Dec 2026)
export const RUNS_MAX=4;                      // more big items than this: we price delivery by phone, it's a full lorry
export const FIN={b:'Bare steel',p:'Powder coated',g:'Galvanised',gp:'Galvanised and powder coated'};
const finOf=(i,o)=>o.fin||(i.finish==='any'?'b':o.galv?'gp':'p');   // baskets saved before finishes were added have galv instead
export function shopPrice(D,i,o={},q=1){
  const n=(v,d)=>Number.isInteger(v)?v:d,fin=finOf(i,o),other=fin.includes('p')&&o.ral&&!D.std.includes(o.ral);
  if(i.cat==='benches'){const b=D.bench[i.id.slice(6)],s=n(o.size,1);return(fin==='g'?b.z[s]:b.p[s]+(other?b.o[s]:0)+(fin==='gp'?b.g[s]:0))+(o.fix===1?b.b[s]:o.fix===2?b.c[s]:0)+(o.plate?D.plate:0);}
  if(i.ft&&fin!=='b')return i.ft[fin+(other?'o':'')][n(o.opt,i.def)][Math.min(Math.max(q,1),10)-1];   // coating set-up is shared across the quantity
  if(i.tab)return i.tab[n(o.opt,i.def)];
  if(i.bp)return i.bp[o.fix||0][n(o.t,4)][n(o.h,4)];
  if(i.lp){const w=n(o.w,2),h=n(o.h,1);return fin==='g'?i.lz[w][h]:i.lp[w][h]+(other?i.lo[w][h]:0)+(fin==='gp'?i.lg[w][h]:0);}
  return i.price||null;}
export function shopNote(D,i,o={}){const t=[];
  if(i.wild)return o.design||'';
  if(i.cat==='benches')t.push(i.sizes[o.size],['Freestanding','Bolt down','Concrete in'][o.fix||0]);
  if(i.opts)t.push(i.opts[o.opt]+(i.bi||/high$/.test(i.opts[o.opt])?'':' mm'));
  if(i.heights)t.push(i.heights[o.h]+' mm high',i.thick[o.t],o.fix?'Bolt down':'Concrete in');
  if(i.lp)t.push(i.W[o.w]+' wide × '+i.H[o.h]+' high');
  if(i.finish==='powder'||i.finish==='any')t.push(FIN[finOf(i,o)]+(o.ral?' RAL '+o.ral:''));
  if(o.plate)t.push('Memorial plate: '+(o.words||'wording to follow'));
  return t.join(' · ');}
// a basket line that can really be ordered? Returns the line with our own price, or null
export function shopLine(D,b){const i=D.items[b&&b.id];if(!i||!b.o||typeof b.o!=='object')return null;
  const q=b.qty,o={...b.o},ok=(v,len)=>Number.isInteger(v)&&v>=0&&v<len;
  if(!Number.isInteger(q)||q<(i.min||1)||q>99)return null;
  if(i.cat==='benches'&&!(ok(o.size,4)&&ok(o.fix,3)))return null;
  if(i.tab&&!ok(o.opt,i.tab.length))return null;
  if(i.bp&&!(ok(o.h,i.heights.length)&&ok(o.t,i.thick.length)&&ok(o.fix,2)))return null;
  if(i.lp&&!(ok(o.w,i.W.length)&&ok(o.h,i.H.length)))return null;
  if(i.finish==='powder'||i.finish==='any'){o.fin=finOf(i,o);delete o.galv;if(!(i.finish==='any'?['b','p','g','gp']:['p','g','gp']).includes(o.fin))return null;
    if(!o.fin.includes('p'))delete o.ral;else if(!/^\d{4}$/.test(o.ral||''))return null;}else{delete o.fin;delete o.ral;}
  if(i.designs&&!i.designs.includes(o.design))return null;
  if(!i.designs)delete o.design;if(i.cat!=='benches')delete o.plate;
  o.words=String(o.words||'').replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,120);
  const price=shopPrice(D,i,o,q);return price>0?{id:i.id,name:i.tier?`${i.name}, ${i.tier}`:i.name,qty:q,price,note:shopNote(D,i,o),o,i}:null;}

// ---- delivery: the same areas and rates as the gate builder. Free within 5 miles of the workshop, our own van within 20 miles of
// Glasgow or Edinburgh, a courier anywhere else.
const WS=[56.0703,-4.3359],CITY={Glasgow:[55.8611,-4.2502],Edinburgh:[55.9521,-3.189]};
const RATE={"Perth and Kinross":175,"Dundee City":175,Angus:175,"Aberdeen City":215,Aberdeenshire:215,Moray:215,Highland:215,Fife:155,"North Ayrshire":155,"South Ayrshire":155,"East Ayrshire":155,"Scottish Borders":175,"Dumfries and Galloway":175,"Argyll and Bute":215,"North East":195,"North West":195,"Yorkshire and The Humber":195,"East Midlands":225,"West Midlands":225,London:265,"South East":265,"East of England":255,"South West":285,Wales:265,"Northern Ireland":395};
const INNER=/^(PA20|PA4[1-9]|PA6[0-9]|PA7[0-8]|KA27|KA28|IV4[1-9]|IV5[156]|PH4[2-4])$/,OUTER=/^(HS\d+|KW1[5-7]|ZE\d+)$/;
const miles=(a,b)=>{const r=Math.PI/180,s=(b[0]-a[0])*r,t=(b[1]-a[1])*r,x=Math.sin(s/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(t/2)**2;return 2*3958.8*Math.asin(Math.sqrt(x));};
const long=l=>l.i.cat==='benches'?700*(l.o.size+1):l.i.lp?Math.max(l.i.W[l.o.w],l.i.H[l.o.h]):1400;
// at = {lat,lng,district,region,country,out} from postcodes.io. Returns {price,how} or {ask:reason}
export function shopDelivery(lines,at){
  if(!lines.length)return{price:0,how:''};
  // bollards are sent separately: £12, or free once there's £400 of them. UK mainland only.
  const bi=lines.filter(l=>l.i.bi);
  if(bi.length){const rest=shopDelivery(lines.filter(l=>!l.i.bi),at);if(!at)return{ask:'postcode'};if(rest.ask)return rest;
    const o=String(at.out||'').toUpperCase();
    if(OUTER.test(o)||INNER.test(o)||at.country==='Northern Ireland'||['Isle of Man','Channel Islands','Isle of Wight','Isles of Scilly'].some(x=>x===at.country||x===at.district))return{ask:'area'};
    const b=bi.reduce((a,l)=>a+l.price*l.qty,0)>=400?0:12;
    return{price:rest.price+b,how:rest.how?`Bollards ${b?'£12':'free'}, everything else ${rest.price?'£'+rest.price:'free'}`:b?'Bollard delivery. Free when you spend £400 on bollards':'Free, as you have £400 or more of bollards'};}
  const own=lines.filter(l=>!l.i.wild);if(!own.length)return{price:10,how:'WildFire delivery'};   // fire pits on their own: flat £10; with anything we make they travel with it, free
  if(!at)return{ask:'postcode'};
  const drops=[];for(const l of own){if(['benches','logstores'].includes(l.i.cat)||l.id==='firepit-table')for(let k=0;k<l.qty;k++)drops.push(long(l));else for(let k=0;k<l.qty;k+=10)drops.push(1400);}
  if(drops.length>RUNS_MAX)return{ask:'big'};
  const p=[at.lat,at.lng];
  if(['Isle of Man','Channel Islands'].includes(at.country)||['Isle of Man','Channel Islands'].includes(at.district))return{ask:'area'};
  if(miles(p,WS)<=5)return{price:0,how:'Free, you are within 5 miles of our workshop'};
  const dg=miles(p,CITY.Glasgow),de=miles(p,CITY.Edinburgh),c=dg<=de?0:1,band=mm=>(mm<=1000?[100,150]:mm<=2000?[120,170]:[190,240])[c];
  drops.sort((a,b)=>b-a);
  if(dg<=20||de<=20){let s=0;for(let k=0;k<drops.length;k+=2)s+=band(drops[k]);   // two big items to a run
    return{price:s,how:`Our own van, ${dg<=20?'Glasgow':'Edinburgh'} area`};}
  const out=String(at.out||'').toUpperCase();
  const r=OUTER.test(out)?465:INNER.test(out)?345:[at.district,at.region,at.country].map(x=>RATE[x]).find(x=>x!==undefined)??(at.country==='Scotland'?155:null);
  if(r===null)return{ask:'area'};
  return{price:drops.reduce((s,mm)=>s+Math.ceil(Math.max((r+(mm>2600?135:0)+25)*1.2,band(mm))/5)*5,0),how:'By courier'};}
export function shopTotal(lines,del,code,now){
  const sub=lines.reduce((a,l)=>a+l.price*l.qty,0),d=del&&del.price||0,on=code==='JAN10'&&now<JAN10_ENDS;
  const off=on?Math.round((sub+d)*10)/100:0;return{sub,del:d,off,tot:Math.round((sub+d-off)*100)/100};}
export async function findPostcode(pc){const r=await fetch('https://api.postcodes.io/postcodes/'+encodeURIComponent(String(pc).replace(/\s/g,'')),{signal:AbortSignal.timeout(6000)});
  if(r.status===404)return null;const j=await r.json();if(j.status!==200)throw new Error('postcodes.io '+j.status);const x=j.result;
  return{lat:x.latitude,lng:x.longitude,district:x.admin_district,region:x.region,country:x.country,out:x.outcode};}
