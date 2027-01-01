// A small SMTP sender (implicit TLS on port 465, AUTH PLAIN) for emailing PDFs, so the server needs no mail library.
// Used with a Gmail account and an app password: SMTP_USER / SMTP_PASS in Netlify (Jack enters them; nobody else sees them).
import tls from 'node:tls';
import crypto from 'node:crypto';
const enc=s=>/^[\x20-\x7e]*$/.test(s)?s:'=?UTF-8?B?'+Buffer.from(s,'utf8').toString('base64')+'?=';
const wrap=b64=>b64.replace(/.{1,76}/g,'$&\r\n');
export function buildMessage({from,fromName,to,cc=[],replyTo,subject,text,attachments=[]}){
  const b='si-'+crypto.randomBytes(12).toString('hex'),dom=(from.split('@')[1]||'localhost');
  const line=s=>String(s).replace(/[\r\n]+/g,' ');
  const head=[`From: ${fromName?`"${fromName}" <${from}>`:from}`,`To: ${[].concat(to).map(line).join(', ')}`,...(cc.length?[`Cc: ${cc.map(line).join(', ')}`]:[]),...(replyTo?[`Reply-To: ${line(replyTo)}`]:[]),`Subject: ${enc(line(subject))}`,`Date: ${new Date().toUTCString().replace('GMT','+0000')}`,
    `Message-ID: <${crypto.randomUUID()}@${dom}>`,'MIME-Version: 1.0',`Content-Type: multipart/mixed; boundary="${b}"`];
  const parts=[`--${b}\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap(Buffer.from(text||'','utf8').toString('base64'))}`];
  for(const a of attachments)parts.push(`--${b}\r\nContent-Type: ${a.type||'application/pdf'}; name="${a.filename}"\r\nContent-Disposition: attachment; filename="${a.filename}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap(Buffer.from(a.content).toString('base64'))}`);
  return head.join('\r\n')+'\r\n\r\n'+parts.join('\r\n')+`\r\n--${b}--\r\n`;}
export function sendMail(opt){
  const {host='smtp.gmail.com',port=465,user,pass,from=user,to,tlsOptions={}}=opt;
  if(!user||!pass)return Promise.reject(new Error('SMTP_USER / SMTP_PASS are not set'));
  const rcpts=[...[].concat(to),...(opt.cc||[])].filter(Boolean);if(!rcpts.length)return Promise.reject(new Error('no recipient'));
  const msg=buildMessage({...opt,from}).replace(/\r\n\./g,'\r\n..');
  return new Promise((resolve,reject)=>{
    const sock=tls.connect({host,port,servername:host,...tlsOptions});let buf='',done=false;const got=[],waiting=[];
    const fail=e=>{if(done)return;done=true;try{sock.destroy();}catch(_){}reject(e instanceof Error?e:new Error(String(e)));};
    sock.setTimeout(30000,()=>fail(new Error('SMTP timed out')));sock.on('error',fail);
    sock.on('data',d=>{buf+=d.toString('utf8');
      for(;;){const L=buf.split('\r\n');let end=-1;for(let k=0;k<L.length-1;k++)if(/^\d{3}( |$)/.test(L[k])){end=k;break;}
        if(end<0)break;const r={code:+L[end].slice(0,3),text:L.slice(0,end+1).join('\n')};buf=L.slice(end+1).join('\r\n');
        const w=waiting.shift();if(w)w(r);else got.push(r);}});
    const next=()=>got.length?Promise.resolve(got.shift()):new Promise(r=>waiting.push(r));
    const cmd=async(line,ok)=>{if(line!=null)sock.write(line+'\r\n');const r=await next();if(!ok.includes(r.code))throw new Error(`SMTP ${r.code}: ${r.text.slice(0,200)}`);return r;};
    (async()=>{await cmd(null,[220]);await cmd('EHLO strikingiron',[250]);
      await cmd('AUTH PLAIN '+Buffer.from(`\0${user}\0${pass}`).toString('base64'),[235]);
      await cmd(`MAIL FROM:<${from}>`,[250]);for(const r of rcpts)await cmd(`RCPT TO:<${r}>`,[250,251]);
      await cmd('DATA',[354]);sock.write(msg);await cmd('.',[250]);try{await cmd('QUIT',[221]);}catch(_){}
      done=true;sock.end();resolve(true);})().catch(fail);});}
