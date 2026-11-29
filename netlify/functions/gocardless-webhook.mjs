// POST /api/gocardless-webhook — GoCardless tells us how a "Pay by bank" payment is going.
// Set up in GoCardless: Developers > Webhook endpoints > create, URL https://<site>/api/gocardless-webhook. Its secret goes in GOCARDLESS_WEBHOOK_SECRET.
// billing request fulfilled = the customer approved it in their bank; payment confirmed = the money has been collected.
// Live GoCardless token (re-made 29 Nov 2026 after the first paste was incomplete) and webhook (Striking Iron Fabrications Ltd), live from
// 29 Nov 2026, after two sandbox bank payments worked end to end. Webhook secret regenerated 29 Nov (earlier pastes were incomplete).
import {gcSigOk,getOrder,saveOrder,updateOrder,markPaid} from '../lib/pay.mjs';
export default async (req)=>{
  if(req.method!=='POST')return new Response('POST only',{status:405});
  const body=await req.text();
  if(!gcSigOk(body,req.headers.get('webhook-signature'),(process.env.GOCARDLESS_WEBHOOK_SECRET||'').trim())){
    // never logs the secret itself, only whether it's there, so a wrong paste shows up in the log
    console.warn('gocardless webhook refused: signature does not match. Secret set:',!!process.env.GOCARDLESS_WEBHOOK_SECRET,'length',(process.env.GOCARDLESS_WEBHOOK_SECRET||'').trim().length,'signature header:',!!req.headers.get('webhook-signature'));
    return new Response('bad signature',{status:498});}
  let failed=false;
  for(const ev of (JSON.parse(body).events||[])){const L=ev.links||{};
    console.log('gocardless event',ev.id,ev.resource_type,ev.action,JSON.stringify(L));   // so each bank payment's progress shows in the function log
    if(ev.resource_type==='billing_requests'){const map=L.billing_request&&await getOrder('gc-br-'+L.billing_request);if(!map){console.log('  no order for billing request',L.billing_request);continue;}
      if(ev.action==='fulfilled'){if(L.payment_request_payment)await saveOrder('gc-pay-'+L.payment_request_payment,{ref:map.ref});
        await updateOrder(map.ref,{status:'bank payment approved',gcPayment:L.payment_request_payment||null});}
      else if(['cancelled','failed'].includes(ev.action))await updateOrder(map.ref,{status:'bank payment '+ev.action});}
    else if(ev.resource_type==='payments'){const map=(L.payment&&await getOrder('gc-pay-'+L.payment))||(L.billing_request&&await getOrder('gc-br-'+L.billing_request));if(!map){console.log('  no order for payment',L.payment);continue;}
      if(['confirmed','paid_out'].includes(ev.action)){console.log('paid by bank',map.ref,ev.action);
        if(!await markPaid(map.ref,{by:'bank',amount:null,id:L.payment},{gcEvent:ev.action}))failed=true;
      }else if(['failed','cancelled','charged_back'].includes(ev.action))await updateOrder(map.ref,{status:'bank payment '+ev.action});}}
  return failed?new Response('order email failed, try again',{status:500}):new Response('ok');
};
export const config={path:'/api/gocardless-webhook'};
