// Netlify build step: copy the gate builder's own script out of 3d-gate-builder.html, so the payment server prices orders
// with exactly the code customers see. Runs on every deploy, so the two can never drift apart.
import {readFileSync,writeFileSync} from 'node:fs';
const html=readFileSync(new URL('../3d-gate-builder.html',import.meta.url),'utf8');
const a=html.indexOf('<script>'),b=html.indexOf('</script>',a);
if(a<0||b<0)throw new Error('no <script> in 3d-gate-builder.html');
const code=html.slice(a+8,b);
if(!code.includes('__PRICE_HOOK__'))throw new Error('3d-gate-builder.html has no __PRICE_HOOK__, so the server cannot price orders');
writeFileSync(new URL('./lib/page_script.cjs',import.meta.url),'module.exports='+JSON.stringify(code)+';\n');
// the encrypted staff builder (for workshop drawings) is bundled too, as a fallback if GitHub Pages can't be reached
import {existsSync} from 'node:fs';
const enc=new URL('../staff.enc.json',import.meta.url);
writeFileSync(new URL('./lib/staff_enc.cjs',import.meta.url),'module.exports='+(existsSync(enc)?readFileSync(enc,'utf8'):'null')+';\n');
// the shop's customer prices, as a fallback in the same way
const sp=new URL('../shop/prices.json',import.meta.url);
writeFileSync(new URL('./lib/shop_prices.cjs',import.meta.url),'module.exports='+(existsSync(sp)?readFileSync(sp,'utf8'):'null')+';\n');
import {mkdirSync} from 'node:fs';mkdirSync(new URL('./site/',import.meta.url),{recursive:true});
// the Netlify address isn't for customers: send anyone who lands on it to the real gate builder (a copy here would go out of date)
writeFileSync(new URL('./site/index.html',import.meta.url),`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Striking Iron gate builder</title>
<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=https://jacklyon-west-strikingiron.github.io/gates/3d-gate-builder.html">
</head><body><p><a href="https://jacklyon-west-strikingiron.github.io/gates/3d-gate-builder.html">Go to the Striking Iron gate builder</a></p></body></html>`);
// extra pages kept in site_src (the hidden order form Netlify Forms emails paid orders through, Pete's fitting questions)
import {readdirSync} from 'node:fs';
for(const f of readdirSync(new URL('./site_src/',import.meta.url)))writeFileSync(new URL('./site/'+f,import.meta.url),readFileSync(new URL('./site_src/'+f,import.meta.url)));
console.log('page script copied for the payment server:',code.length,'characters');
