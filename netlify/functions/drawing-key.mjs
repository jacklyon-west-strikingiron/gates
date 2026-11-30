// Shows the server's public key for encrypting the staff gate builder (see lib/staff.mjs). Public by design: it can only lock, not unlock.
import {publicKey,keyCheck} from '../lib/staff.mjs';
export const config={path:'/api/drawing-key'};
export default async()=>{try{const k=publicKey();return new Response(JSON.stringify({key:k,check:keyCheck(k)}),{headers:{'Content-Type':'application/json'}});}
  catch(e){return new Response(JSON.stringify({error:e.message}),{status:500,headers:{'Content-Type':'application/json'}});}};
