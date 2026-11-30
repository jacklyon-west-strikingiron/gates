// The full (staff) gate builder, which has the workshop drawing, can't sit in the public GitHub repo as it is: it holds supplier
// prices and margins. So it's kept there encrypted (staff.enc.json, made by make_staff.js), and only this server can read it.
// The server's key is worked out from a secret only Netlify holds (PRINT_KEY if set, otherwise STRIPE_WEBHOOK_SECRET), so nobody has
// to copy a key anywhere. /api/drawing-key shows the matching public key, which is all that's needed to encrypt the builder.
// If that secret ever changes, the key changes too: run make_staff.js again with the new public key.
import crypto from 'node:crypto';
import zlib from 'node:zlib';
const PK8=Buffer.from('302e020100300506032b656e04220420','hex'),SPKI=Buffer.from('302a300506032b656e032100','hex');
function priv(){const s=(process.env.PRINT_KEY||process.env.STRIPE_WEBHOOK_SECRET||'').trim();if(!s)throw new Error('no server secret for the drawing key');
  const seed=Buffer.from(crypto.hkdfSync('sha256',s,'striking-iron','workshop-drawing-x25519-v1',32));
  return crypto.createPrivateKey({key:Buffer.concat([PK8,seed]),format:'der',type:'pkcs8'});}
export function publicKey(){const der=crypto.createPublicKey(priv()).export({format:'der',type:'spki'});return der.subarray(der.length-32).toString('base64url');}
export const keyCheck=k=>crypto.createHash('sha256').update(k).digest('hex').slice(0,8);
export function decryptStaff(box){
  if(!box||box.v!==1)throw new Error('staff script: unknown format');
  const pub=publicKey();if(box.to!==pub)throw new Error('staff script was encrypted for a different server key (run make_staff.js again)');
  const epkRaw=Buffer.from(box.epk,'base64url'),epk=crypto.createPublicKey({key:Buffer.concat([SPKI,epkRaw]),format:'der',type:'spki'});
  const shared=crypto.diffieHellman({privateKey:priv(),publicKey:epk});
  const key=Buffer.from(crypto.hkdfSync('sha256',shared,Buffer.concat([epkRaw,Buffer.from(pub,'base64url')]),'staff-script-v1',32));
  const d=crypto.createDecipheriv('aes-256-gcm',key,Buffer.from(box.iv,'base64'));d.setAuthTag(Buffer.from(box.tag,'base64'));
  return zlib.gunzipSync(Buffer.concat([d.update(Buffer.from(box.ct,'base64')),d.final()])).toString('utf8');}
