// POST /api/stripe-webhook — Stripe tells us when a card or Klarna payment has gone through (or the payment page timed out).
// Set up in Stripe: Developers > Webhooks > add endpoint https://<site>/api/stripe-webhook, events checkout.session.completed,
// checkout.session.async_payment_succeeded, checkout.session.expired. Its signing secret goes in STRIPE_WEBHOOK_SECRET.
import {stripeSigOk,getOrder,saveOrder,updateOrder,unpackCfg,markPaid} from '../lib/pay.mjs';
export default async (req)=>{
  if(req.method!=='POST')return new Response('POST only',{status:405});
  const body=await req.text();
  if(!stripeSigOk(body,req.headers.get('stripe-signature'),(process.env.STRIPE_WEBHOOK_SECRET||'').trim())){
    console.warn('stripe webhook refused: signature does not match. Secret set:',!!process.env.STRIPE_WEBHOOK_SECRET,'starts whsec_:',(process.env.STRIPE_WEBHOOK_SECRET||'').trim().startsWith('whsec_'));
    return new Response('bad signature',{status:400});}
  const ev=JSON.parse(body),s=ev.data&&ev.data.object||{},m=s.metadata||{},ref=m.ref||s.client_reference_id;
  if(!ref)return new Response('ok');
  if(['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(ev.type)&&s.payment_status==='paid'){
    const by=m.method==='klarna'?'klarna':'card';
    // what travelled with the payment, in case the order store missed the order
    let cfg=null;try{const k=Object.keys(m).filter(k=>/^cfg_\d+$/.test(k)).sort((a,b)=>+a.slice(4)-+b.slice(4));if(k.length)cfg=unpackCfg(k.map(x=>m[x]).join(''));}catch(e){}
    const fb={ref,created:new Date().toISOString(),method:by,tot:+m.tot,live:!!ev.livemode,customer:{name:m.name,email:s.customer_details&&s.customer_details.email,phone:m.phone,addr1:m.address,postcode:m.postcode},
      ...(m.kind==='shop'?{kind:'shop'}:{}),discount:m.discount,summary:[[(m.kind==='shop'?'Items':'Gate')+' (from the Stripe payment)',m.gate||'']],lines:m.price?[['Lines (from the Stripe payment)',m.price]]:[],cfg,rebuiltFromStripe:true};
    if(!await getOrder(ref))await saveOrder(ref,fb);
    console.log('paid by',by,ref);
    // mark it paid and email the office (once); if the email fails, answer 500 so Stripe sends the event again later
    if(!await markPaid(ref,{by,amount:(s.amount_total||0)/100,id:s.payment_intent},{live:!!ev.livemode},fb))return new Response('order email failed, try again',{status:500});
  }else if(ev.type==='checkout.session.expired'){await updateOrder(ref,{status:'payment page expired'});}
  return new Response('ok');
};
export const config={path:'/api/stripe-webhook'};
