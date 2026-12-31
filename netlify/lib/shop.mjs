// Prices a shop order on the server, from the basket's options only. Prices come live from the shop on GitHub Pages
// (checked every 5 minutes), or the copy bundled at the last deploy if GitHub can't be reached.
import bundled from './shop_prices.cjs';
import {shopLine,shopDelivery,shopTotal,findPostcode} from './shopcore.mjs';
export const SHOP_URL=()=>process.env.SHOP_URL||'https://jacklyon-west-strikingiron.github.io/gates/shop/';
let data=bundled,at=0;
async function prices(){if(Date.now()-at<5*60*1000&&data)return data;
  try{const r=await fetch('https://jacklyon-west-strikingiron.github.io/gates/shop/prices.json?t='+Math.floor(Date.now()/300000),{signal:AbortSignal.timeout(6000)});
    if(!r.ok)throw new Error('GitHub Pages '+r.status);const j=await r.json();if(!j.items||!j.bench)throw new Error('prices.json looks wrong');data=j;}
  catch(e){console.error('using the bundled shop prices:',e.message);}
  at=Date.now();if(!data)throw new Error('no shop prices');return data;}
export const warmShop=()=>prices();
export async function priceShop(basket,postcode,code,D){
  D=D||await prices();if(!Array.isArray(basket)||!basket.length||basket.length>30)return{error:'Your basket is empty.'};
  const lines=basket.map(b=>shopLine(D,b));
  if(lines.some(l=>!l))return{error:'Something in your basket has changed. Please remove it and add it again.'};
  const where=await findPostcode(postcode);if(!where)return{error:"We couldn't find that postcode. Please check it."};
  const del=shopDelivery(lines,where);if(del.ask)return{error:'We need to price this delivery for you. Please call us on 0141 473 7656.'};
  const c=String(code||'').toUpperCase(),T=shopTotal(lines,del,c,Date.now());
  const show=l=>`${l.qty} x ${l.name}`;
  return{...T,delivery:del,code:T.off?c:'',where,summary:lines.map(l=>[show(l),l.note||'-']),
    lines:[...lines.map(l=>[show(l),l.price*l.qty]),['Delivery',T.del],...(T.off?[[`${c}, 10% off`,-T.off]]:[])],
    items:lines.map(l=>({id:l.id,qty:l.qty,o:l.o}))};}
