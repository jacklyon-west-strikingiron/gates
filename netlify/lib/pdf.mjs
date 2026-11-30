// HTML page -> PDF with headless Chromium, using Chrome's own print-to-PDF (the page's @page rule sets A4 landscape).
// On Netlify the browser comes from @sparticuz/chromium-min: the first run downloads the Chromium pack from GitHub to /tmp
// (a few seconds), later runs on the same server reuse it. CHROME_PATH (tests only) points at a local Chrome instead.
import {execFile} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const PACK=process.env.CHROMIUM_PACK||'https://github.com/Sparticuz/chromium/releases/download/v149.0.0/chromium-v149.0.0-pack.x64.tar';
async function browser(){
  if(process.env.CHROME_PATH)return {exe:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu']};
  const {default:chromium}=await import('@sparticuz/chromium-min');
  return {exe:await chromium.executablePath(PACK),args:chromium.args};}
const run=(exe,args,ms,env)=>new Promise((res,rej)=>execFile(exe,args,{timeout:ms,maxBuffer:4<<20,env},(e,out,err)=>e?rej(new Error((e.message||'chrome failed')+' '+String(err||'').slice(-400))):res()));
export async function htmlToPdf(html){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ws-')),inF=path.join(dir,'drawing.html'),outF=path.join(dir,'drawing.pdf');
  try{await fs.writeFile(inF,html,'utf8');const {exe,args}=await browser();
    // on Netlify the profile goes in /tmp (the only place that can be written to); a local test Chrome uses its own
    const local=!!process.env.CHROME_PATH;
    const flags=[...args.filter(a=>!/^--(print-to-pdf|user-data-dir)/.test(a)),'--headless','--hide-scrollbars','--no-pdf-header-footer','--no-first-run',
      ...(local?[]:[`--user-data-dir=${path.join(dir,'profile')}`]),`--print-to-pdf=${outF}`,'file://'+inF];
    await run(exe,flags,90000,local?process.env:{...process.env,HOME:os.tmpdir()});
    const pdf=await fs.readFile(outF);if(pdf.length<1000||pdf.subarray(0,5).toString()!=='%PDF-')throw new Error('Chrome made no PDF');
    return pdf;}
  finally{fs.rm(dir,{recursive:true,force:true}).catch(()=>{});}}
