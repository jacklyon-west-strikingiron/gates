// The workshop drawing: one A4 landscape page for each gate on an order. It is drawn from the live gate builder's own parts
// (the parts() hook in 3d-gate-builder.html), so it always matches the gate that was sold. No prices, and no supplier names in this file:
// supplier names and part codes come from the encrypted staff.enc.json when the server can open it, and are left off when it can't.
export function workshopHTML(part,order,P_={}){const{c,BG,t,ground:GROUND}=part,F=BG.frame,P=BG.post,W=c.W,H=c.H,o=order||{};
  const esc=v=>String(v==null?'':v).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
  const dz=part.design,SUP=P_.sup||{},lab=l=>(P_.labels&&P_.labels[l])||l;
  const colName=part.colour;
  const typeName={double:'Double swing gate',single:'Single swing gate',ped:'Pedestrian gate',slide:'Sliding gate',bifold:'Bi-fold gate'}[c.type]||c.type;
  const posts=c.type!=='slide'&&c.mount!=='wall'&&c.posts,postIt=t.list.find(i=>/box post/.test(i.label));
  const ph=postIt?Math.round(postIt.cuts[0]):0,pAbove=ph?ph-BG.pdep:0;
  const hingeIt=t.list.find(i=>/^Hinge|wrap hinge/i.test(i.label)),HK=c.extras&&c.extras.auto&&c.aType==='under'&&c.type!=='slide'?'wrap':hingeIt&&/eye bolt/i.test(hingeIt.label)?'eye':'adj';
  const tfAtL=(L,x)=>{const P=L.topPts;if(x<=P[0][0])return P[0][1];for(let k=1;k<P.length;k++)if(x<=P[k][0]){const [x0,y0]=P[k-1],[x1,y1]=P[k];return y0+(y1-y0)*(x-x0)/((x1-x0)||1);}return P[P.length-1][1];};
  const headShL=(L,e)=>{if(e.done||L.topBase==null)return 0;let mn,cx;if(e.t==='r'){mn=e.y;cx=e.x+e.w/2;}else if(e.t==='p'&&e.pts){mn=Math.min(...e.pts.map(q=>q[1]));cx=e.pts.reduce((a,q)=>a+q[0],0)/e.pts.length;}else return 0;return mn>=L.y1+5?tfAtL(L,cx)-L.topBase:0;};
  const opTop=(L,e)=>{const v=(e.t==='r'?e.y+e.h:e.t==='p'&&e.pts?Math.max(...e.pts.map(q=>q[1])):e.t==='c'?e.cy+e.r:0)+headShL(L,e);const cl=e.c>=0&&L.o.clips&&L.o.clips[e.c];return cl?Math.min(v,cl[3]):v;};   // clipped infill (e.g. Chevron) is cut at its clip box, as in the 3D model
  const top=Math.round(Math.max(...BG.take.flatMap(L=>[...L.topPts.map(q=>q[1]),...(L.sT0!=null?[L.sT0,L.sT1]:[]),...L.o.filter(e=>!(e.f==='none'&&e.t==='r')).map(e=>opTop(L,e))])));
  // drawing area in mm, with room for dimension lines
  const SL=c.type==='slide',BIP=SL&&c.slideKind==='bipart',BF1=c.type==='bifold'&&c.bfSides===1,MIR=SL?c.slideDir==='R'&&!BIP:c.type==='bifold'?BF1&&c.hinge==='R':c.type!=='double'&&c.hinge==='R';
  const ends=BG.take.flatMap(L=>MIR?[W-L.lx-L.lw,W-L.lx]:[L.lx,L.lx+L.lw]),lo=Math.min(0,...ends),hi=Math.max(W,...ends);
  const mx=posts?P+260:SL?360:260,X0=lo-mx,X1=hi+mx,Y0=-(posts?420:260+(SL?120*(BG.take.length-1):0)),Y1=top+300,vw=X1-X0,vh=Y1-Y0;
  const Y=y=>Y1-y,line=(x1,y1,x2,y2,cl='ln')=>`<line class="${cl}" x1="${x1}" y1="${Y(y1)}" x2="${x2}" y2="${Y(y2)}"/>`;
  const dimH=(x1,x2,y,txt)=>`${line(x1,y,x2,y,'dm')}${line(x1,y-40,x1,y+40,'dm')}${line(x2,y-40,x2,y+40,'dm')}<text class="dt" x="${(x1+x2)/2}" y="${Y(y)-22}" text-anchor="middle">${txt}</text>`;
  const dimV=(x,y1,y2,txt,side=-1)=>`${line(x,y1,x,y2,'dm')}${line(x-40,y1,x+40,y1,'dm')}${line(x-40,y2,x+40,y2,'dm')}<text class="dt" transform="translate(${side>0?x+95:x-30},${Y((y1+y2)/2)}) rotate(-90)" text-anchor="middle">${txt}</text>`;
  let g=`<rect x="${X0}" y="${Y(0)}" width="${vw}" height="${Y0<0?-Y0:0}" class="gnd"/>${line(X0,0,X1,0,'gl')}`;
  if(posts)for(const px of[-P,W]){g+=`<rect class="post" x="${px}" y="${Y(pAbove)}" width="${P}" height="${pAbove}"/><rect class="postB" x="${px}" y="${Y(0)}" width="${P}" height="300"/>${line(px-30,-280,px+P+30,-320,'brk')}${line(px-30,-300,px+P+30,-340,'brk')}`;}
  const KEY=new Set(c.type!=='slide'?['hinge']:[]),POSTTXT=[],LEAFDIM=[];let lgAll='';const gOuter=g;g='';
  if(HK!=='wrap'&&c.quality==='Budget'&&c.type!=='slide'&&BG.take[0].lx>=40)KEY.add('block');
  for(const L of BG.take){const id='cl'+L.li;
    // infill, clipped to the leaf outline
    const tp=L.topPts.map(([x,y])=>`${x},${Y(y)}`).join(' ');
    g+=(L.o.clips||[]).map((r,k)=>`<clipPath id="${id}_${k}"><rect x="${r[0]}" y="${Y(r[3])}" width="${r[2]-r[0]}" height="${r[3]-r[1]}"/></clipPath>`).join('')+`<g class="inf">`;
        const headSh=e=>headShL(L,e);
    for(const e of L.o){if(e.f==='none'&&e.t!=='p'&&e.t!=='c')continue;if(e.t==='r'&&(e.w<5||e.h<5)&&!/^#1/.test(e.f||''))continue;const sh=headSh(e);if(sh)g+=`<g transform="translate(0,${-sh})">`;const cw=e.c>=0&&L.o.clips&&L.o.clips[e.c];if(cw)g+=`<g clip-path="url(#${id}_${e.c})">`;
      if(e.t==='r'&&e.seal)continue;   // louvre filler blades sit inside the rails and stiles, so the drawing doesn't show them
      if(e.t==='r')g+=`<rect x="${e.x}" y="${Y(e.y+e.h)}" width="${e.w}" height="${e.h}"${e.board?' class="bd"':''}/>`;
      else if(e.t==='c')g+=`<circle cx="${e.cx}" cy="${Y(e.cy)}" r="${e.r}" class="ring" style="stroke-width:${e.sw||10}"/>`;
      else if(e.t==='p'&&e.pts){const pts=e.pts.map(([x,y])=>`${x},${Y(y)}`).join(' ');g+=e.s?`<polyline points="${pts}" class="ring" style="stroke-width:${e.sw||10}"/>`:`<polygon points="${pts}"/>`;}
      else if(e.t==='fin')g+=`<rect x="${(e.x0??e.x-5)}" y="${Y(e.y1)}" width="10" height="${e.y1-e.y0}"/>`;   // upright blades, 80 x 10 flat seen edge on
      else if(e.t==='sheet'){g+=`<clipPath id="${id}s"><polygon points="${L.topPts.map(([x,y])=>`${x},${Y(y)}`).join(' ')} ${L.lx+L.lw},${Y(0)} ${L.lx},${Y(0)}"/></clipPath><rect x="${e.x0}" y="${Y(e.y1)}" width="${e.x1-e.x0}" height="${e.y1-e.y0}" class="sheet" clip-path="url(#${id}s)"/>`;
        // the 20 x 20 x 3 angle behind the sheet: its inside edge dashed, 20 mm in from the frame all round (follows a curved top rail)
        const tp=L.topPts,fl=tp.every(p=>Math.abs(p[1]-tp[0][1])<0.5),tA=x=>{if(fl)return e.y1;for(let k=1;k<tp.length;k++)if(x<=tp[k][0]+1e-6){const u=(x-tp[k-1][0])/((tp[k][0]-tp[k-1][0])||1);return tp[k-1][1]+u*(tp[k][1]-tp[k-1][1])-F;}return tp[tp.length-1][1]-F;};
        const xa=e.x0+20,xb=e.x1-20,pts=[[xa,e.y0+20]];for(let k=0;k<=24;k++){const x=xa+(xb-xa)*k/24;pts.push([x,tA(x)-20]);}pts.push([xb,e.y0+20]);
        g+=`<path d="M${pts.map(([x,y])=>`${x.toFixed(1)},${Y(y).toFixed(1)}`).join('L')}Z" class="ang"/>`;KEY.add('angle');}
      if(cw)g+=`</g>`;if(sh)g+=`</g>`;}
    g+=`</g>`;
    // frame: stiles, bottom rail, top rail following the top shape
    const sl=L.sT0!=null?L.sT0:L.topPts[0][1],sr=L.sT1!=null?L.sT1:L.topPts[24][1],gb=GROUND;
    const rx=L.lx+L.lw-F,pg=pts=>`<polygon points="${pts.map(([x,y])=>`${x},${Y(y)}`).join(' ')}"/>`;
    g+=`<g class="frm">${L.ch?pg([[L.lx,gb],[L.lx+F,gb],[L.lx+F,sl-15],[L.lx+F*2/3,sl],[L.lx,sl]])+pg([[rx,gb],[rx+F,gb],[rx+F,sr],[rx+F/3,sr],[rx,sr-15]]):`<rect x="${L.lx}" y="${Y(sl)}" width="${F}" height="${sl-gb}"/><rect x="${rx}" y="${Y(sr)}" width="${F}" height="${sr-gb}"/>`}<rect x="${L.lx}" y="${Y(gb+F)}" width="${L.lw}" height="${F}"/>`;
    g+=`<polygon points="${L.topPts.map(([x,y])=>`${x},${Y(y)}`).join(' ')} ${L.topPts.slice().reverse().map(([x,y])=>`${x},${Y(y-F)}`).join(' ')}"/></g>`;
    if(L.curls)for(const q of L.curls)g+=`<polyline points="${q.map(([x,y])=>`${x},${Y(y)}`).join(' ')}" class="curl"/>`;
    if(L.hingeYs&&c.type!=='slide'){const hl=(c.type==='single'||c.type==='ped')?true:L.hingeLeft,face=hl?0:W,sg=hl?1:-1,gp=hl?L.lx:(W-L.lx-L.lw),X=v=>face+sg*v;
      const box=(a,b,y0,y1,cl)=>`<rect class="${cl}" x="${Math.min(X(a),X(b))}" y="${Y(y1)}" width="${Math.abs(X(b)-X(a))}" height="${y1-y0}"/>`;
      // front view: what you actually see from the road, the hinge barrel standing in the gap between post and stile
      const bw=Math.max(14,Math.min(34,gp-4)),bc=gp/2;
      if(HK==='wrap'){const y=L.hingeYs[1];g+=box(bc-bw/2-6,bc+bw/2+6,y-30,y+30,'hb')+box(gp-2,gp+10,y-55,y+55,'hn')+box(gp-10,gp+70,GROUND-22,GROUND,'hs');}
      else for(const y of L.hingeYs){const pc=Math.min(26,gp*0.5),pr=Math.max(5,Math.min(10,gp*0.18)),er=Math.max(pr+4,Math.min(20,gp*0.42));
        // as built: plate on the post, lug off the plate carrying the pin, pin (ball top) through the eye of the adjustable bolt
        g+=box(0,6,y-75,y+30,'hn')+box(6,pc+pr,y-75,y-55,'hn')+box(pc-pr,pc+pr,y-75,y+42,'hpn')+`<circle class="hpn" cx="${X(pc)}" cy="${Y(y+42)}" r="${pr}"/>`+box(pc+er-2,gp,y-13,y+3,'hb')+box(pc-er,pc+er,y-22,y+12,'hb');}   // eye-bolt shank across the gap into the stile
      if(HK!=='wrap'&&c.quality==='Budget'&&gp>=40)for(const y of L.hingeYs)g+=box(gp-30,gp,y-27.5,y+17.5,'rbk');   // reinforcing block on the stile at each eye bolt
      const realLeft=MIR?!hl:hl,px=realLeft?-P/2:W+P/2,ymid=(L.hingeYs[0]+L.hingeYs[1])/2;
      if(posts)POSTTXT.push(`<text class="ht" transform="translate(${px+22},${Y(ymid)}) rotate(-90)" text-anchor="middle">${HK==='wrap'?'WRAP HINGE + MOTOR PIVOT':'ADJUSTABLE HINGES'}</text>`);}
    LEAFDIM.push([L,MIR?W-L.lx-L.lw:L.lx]);}
  // hardware the fabricators must fit, colour coded (key on the drawing)
  {const X=c.extras||{},L0=BG.take[0],L1=BG.take[1],BF=c.type==='bifold',LM=BF?BG.take[1]:L0,meet=LM.lx+LM.lw,G=GROUND,R=(x0,x1,y0,y1,cl)=>`<rect class="${cl}" x="${Math.min(x0,x1)}" y="${Y(Math.max(y0,y1))}" width="${Math.abs(x1-x0)}" height="${Math.abs(y1-y0)}"/>`;
    const hard=t.list.filter(i=>i.sup==='hard').map(i=>i.label).join(' | ');
    if(c.type!=='slide'&&/[Ll]atch|lock with Euro|gate lock/.test(hard)){const ly=G+1180,far=c.type==='double'&&L1?L1.lx:BF&&BG.take[3]?BG.take[3].lx:W;
      if(c.quality==='Premium'){g+=R(meet-45,meet-5,ly-80,ly+80,'k-latch')+R(far+5,far+45,ly-60,ly+60,'k-latch');KEY.add('latch');}
      else{g+=R(meet-70,meet-25,ly-30,ly+30,'k-latch')+R(meet-170,far+40,ly-8,ly+8,'k-latch')+R(far+5,far+45,ly-35,ly+25,'k-latch');KEY.add('latch');}}
    if(X.handle&&c.type!=='slide'){g+=R(meet-50,meet-18,G+910,G+1090,'k-handle')+R(meet-170,meet-30,G+1030,G+1052,'k-handle');KEY.add('handle');}
    const dl=[];if(/drop bolt made in the workshop/i.test(hard)&&c.type!=='bifold')dl.push(...BG.take);
    for(const L of dl){const xd=L.li===0?L.lx+L.lw-130:L.lx+130;g+=R(xd-8,xd+8,0,940,'k-drop')+R(xd-8,xd+8,-80,0,'k-dropb')+R(xd-22,xd+22,160,200,'k-drop')+R(xd-22,xd+22,760,800,'k-drop')+R(xd,xd+60,900,920,'k-drop');KEY.add('drop');}
    if(X.postbox&&c.type!=='slide'){const cx=L0.lx+L0.lw/2;g+=R(cx-170,cx+170,G+1050,G+1300,'k-post')+R(cx-150,cx+150,G+1220,G+1265,'k-slot');KEY.add('post');}
    if(c.quality==='Premium'&&c.type!=='slide'){const x0=L0.lx+F+60;g+=R(x0,x0+160,G+(F-32)/2,G+(F-32)/2+32,'k-plate');KEY.add('plate');}}
  lgAll=g;g=gOuter+(MIR?`<g transform="matrix(-1 0 0 1 ${W} 0)">${lgAll}</g>`:lgAll)+POSTTXT.join('');
  LEAFDIM.forEach(([L,rx],k)=>{g+=dimH(rx,rx+L.lw,SL?-170-120*k:-170,`${SL?(BG.take.length>1?'Panel '+(L.li+1):'Gate'):'Leaf '+(L.li+1)}: ${Math.round(L.lw)} mm`);});
  if(SL)for(const x of BIP?[0,W/2]:[0,W])g+=line(x,0,x,top+170,'opn');
  // gaps: hinge side, between leaves, latch side
  {const L0=BG.take[0],L1=BG.take[1],gy=GROUND+F+110,gd=(x1,x2,txt)=>x2-x1<1?'':`${line(x1,gy,x2,gy,'dg')}${line(x1,gy-30,x1,gy+30,'dg')}${line(x2,gy-30,x2,gy+30,'dg')}<text class="gt" x="${(x1+x2)/2}" y="${Y(gy)-38}" text-anchor="middle">${txt}</text>`;
    if(c.type==='bifold'){for(let k=0;k<BG.take.length;k++){const a=BG.take[k];if(a.hingeYs){const left=a.hingeLeft||BF1;g+=left?gd(MIR?W-a.lx:0,MIR?W:a.lx,`${Math.round(a.lx)} mm hinge gap`):gd(a.lx+a.lw,W,`${Math.round(W-a.lx-a.lw)} mm hinge gap`);}}}
    else if(c.type==='double'&&L1){g+=gd(0,L0.lx,`${Math.round(L0.lx)} mm hinge gap`)+gd(L0.lx+L0.lw,L1.lx,`${Math.round(L1.lx-L0.lx-L0.lw)} mm centre gap`)+gd(L1.lx+L1.lw,W,`${Math.round(W-L1.lx-L1.lw)} mm hinge gap`);}
    else if(c.type!=='slide'){const hg=Math.round(L0.lx),lg2=Math.round(W-L0.lx-L0.lw);g+=MIR?gd(0,lg2,`${lg2} mm latch gap`)+gd(W-hg,W,`${hg} mm hinge gap`):gd(0,hg,`${hg} mm hinge gap`)+gd(W-lg2,W,`${lg2} mm latch gap`);}}
  // dimensions
  g+=BIP?dimH(0,W/2,top+170,`Half of the clear opening: ${W/2} mm of ${W} mm`):dimH(0,W,top+170,`Clear opening ${W} mm`);
  const L0=BG.take[0],fH=Math.round(Math.max(...L0.topPts.map(p=>p[1])));
  g+=dimV(X0+90,0,top,`Overall height ${Math.round(top)} mm`,-1)+dimV(X0+260,0,fH,`Frame top ${fH} mm`,-1)+`<text class="dt" x="${L0.lx+L0.lw/2}" y="${Y(GROUND/2)+18}" text-anchor="middle" style="font-size:60px">${GROUND} mm gap under gate</text>`;
  if(posts)g+=dimV(W+P+120,0,pAbove,`Post ${ph} mm (${pAbove} + ${BG.pdep} mm in ground)`,1);
  const svg=`<svg viewBox="${X0} 0 ${vw} ${vh}" xmlns="http://www.w3.org/2000/svg">${g}</svg>`;
  const KEYS={hinge:['#2e6fd8',HK==='wrap'?'Wrap hinge + motor pivot':'Hinges'],block:['#18a7a0','Reinforcing blocks'],latch:['#8e44ad','Latch and catch'],drop:['#2e9e4f','Drop bolt'],handle:['#d8342e','Locking handle'],post:['#d4a017','Letter box'],plate:['#f08c00','Stainless name plate'],angle:['#4a4f57','20 × 20 × 3 angle behind the sheet, all round (dashed)']};
  const keyHtml=[...KEY].map(k=>`<span><i style="background:${KEYS[k][0]}"></i>${KEYS[k][1]}</span>`).join('');
  // cut list
  const grp=cuts=>{const m=new Map();for(const v of cuts){const k=Math.round(v);m.set(k,(m.get(k)||0)+1);}return[...m].sort((a,b)=>b[0]-a[0]).map(([l,n])=>`${n} × ${l}`).join(', ');};
  const metal=t.list.filter(i=>i.unit==='m'),each=t.list.filter(i=>i.unit==='each'),area=t.list.filter(i=>i.unit==='m²');
  const sup=SUP;
  const rowsM=metal.map(i=>`<tr><td>${esc(lab(i.label))}</td><td>${esc(grp(i.cuts))}</td><td class="n">${i.bars||'—'}</td><td class="n">${Math.round(i.kg||0)}</td><td>${sup[i.sup]||''}</td></tr>`).join('');
  const rowsE=[...area,...each].map(i=>`<tr><td>${esc(lab(i.label))}</td><td class="n">${i.unit==='m²'?i.qty.toFixed(2)+' m²':Math.round(i.qty)}</td><td>${sup[i.sup]||''}</td></tr>`).join('');
  const gear=t.fin.filter(f=>f[1]==='running gear'||f[1]==='steel by weight').map(f=>`<tr><td>${esc(lab(f[0]))}</td><td class="n">1 set</td><td>${/workshop/.test(f[0])?'Workshop':sup.gear||''}</td></tr>`).join('');
  const fin=[c.mat==='alu'?'Aluminium':c.galv?'Hot-dip galvanised':'Not galvanised',c.colour===4?'No paint':`Powder coat ${colName}`].join(', ');
  const spec=[['Gate',part.ped?'Matching pedestrian gate (second sheet of this order)':typeName],['Style',`${part.style}${dz?' '+dz[0]+' “'+dz[1]+'”':''}`],['Quality',c.quality],['Material',c.mat==='alu'?'Aluminium':'Steel'],['Size',`${W} × ${H} mm, ${c.top==='flat'?'flat top':c.top+' top'}`],
    ['Frame',`${F} × ${F} mm box`],SL?['Overlap',BIP?'See the drawing':`${Math.round(-lo)} mm past the left of the opening, ${Math.round(hi-W)} mm past the right`]:c.type==='bifold'?['Gaps',`${Math.round(BG.take[0].lx)} mm hinge side, ${Math.round(BG.take[1].lx-BG.take[0].lx-BG.take[0].lw)} mm at the fold`]:['Gaps',`${Math.round(BG.take[0].lx)} mm hinge side${BG.take.length>1?', '+Math.round(BG.take[1].lx-BG.take[0].lx-BG.take[0].lw)+' mm between leaves':', '+Math.round(c.W-BG.take[0].lx-BG.take[0].lw)+' mm latch side'}`],['Posts',SL?(()=>{const q=t.list.find(x=>/box post/.test(x.label));return q?`${q.n} × ${P} × ${P} mm, ${Math.round(q.cuts[0])} mm long: ${q.label.split('): ')[1]||''}`:'None supplied';})():posts?`${P} × ${P} mm with caps, ${ph} mm long, ${BG.pdep} mm in ground`:c.mount==='wall'?'Wall fixed, no posts':'None supplied'],['Hang',SL?(BIP?'Two gates, one sliding each way from the middle':`${BG.take.length>1?`Telescopic, ${BG.take.length} panels, `:c.level==='no'?'Cantilever, ':'On a ground track, '}slides to the ${c.slideDir==='R'?'right':'left'}`):c.type==='bifold'?`Bi-fold, ${BF1?'2 panels, folds to the '+(c.hinge==='R'?'right':'left'):'4 panels, 2 each side'}, opens ${c.swing==='out'?'outwards':'inwards'}`:`${c.type==='double'?'Pair':'Hinged '+(c.hinge==='R'?'right':'left')}, opens ${c.swing==='out'?'outwards':'inwards'}`],
    ['Hinges',c.type==='slide'?'None (sliding gate)':HK==='wrap'?`WRAP HINGE at the top of each leaf, centre ${Math.round(BG.take[0].hingeYs?BG.take[0].hingeYs[1]:0)} mm up from the ground; bottom sits in the motor pivot shoe`:`ADJUSTABLE HINGES, 2 per leaf, centres ${[...new Set(BG.take.filter(L=>L.hingeYs).flatMap(L=>L.hingeYs.map(Math.round)))].sort((a,b)=>a-b).join(' and ')} mm up from the ground${HK==='eye'?', reinforcing block on the stile at each one':''} (parts in the hardware list)`],
    ['Finish',fin],['Weight',`${t.leafKg.map(k=>Math.round(k)+' kg').join(' + ')} per leaf${t.postKg?', posts '+Math.round(t.postKg)+' kg each':''}`],['Labour',`${t.hrs} h each, two people`]];
  if(c.style==='comp')spec.push(['Boards',`${part.board}, ${c.fixing==='hidden'?'hidden fixings':'visible bolts'}`]);
  if(c.extras&&c.extras.auto&&t.kit)spec.push(['Automation',t.kit.lines.join('; ')]);
  // hinge detail: plan view looking down on the hinge, post on the left, gate stile on the right
  const hingeDetail=c.type==='slide'?'':(()=>{const gpp=Math.max(12,Math.round(BG.take[0].lx)),Fs=F,Pv=38;let d='';
    // drawn to scale in mm: a slice of the post (left, broken off), the gap, the hinge, then the stile in section
    const R=(x,y,w,h,cl)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" class="${cl}"/>`,C=(x,y,r,cl)=>`<circle cx="${x}" cy="${y}" r="${r}" class="${cl}"/>`,T=(x,y,t,a='start')=>`<text x="${x}" y="${y}" class="dl" text-anchor="${a}">${t}</text>`;
    const top=22,cy=top+Fs/2+6,px0=0,pf=Pv,sx=pf+gpp,wall=Math.max(1.5,Fs*0.05),ln=(x1,y1,x2,y2)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="dlead"/>`;
    d+=R(px0,top-6,Pv,Fs+24,'dp')+`<path d="M${px0},${top-6} l6,6 l-6,6 l6,6" class="dbrk"/>`+T(Pv/2,top+Fs+30,'Post','middle');
    d+=R(sx,cy-Fs/2,Fs,Fs,'ds')+R(sx+wall,cy-Fs/2+wall,Fs-2*wall,Fs-2*wall,'dh')+T(sx+Fs/2,top+Fs+30,'Stile '+Fs+' × '+Fs,'middle');
    if(HK==='wrap'){const bx=sx-9;d+=R(pf-14,cy-3,bx-(pf-14),6,'db')+C(bx,cy,9,'de')+C(bx,cy,4.5,'dk')+R(pf,cy-6,4,12,'dk');
      d+=ln(pf+6,cy-4,pf+6,8)+T(pf+6,6,'Threaded bar into post')+ln(bx,cy+9,bx,top+Fs+12)+T(bx+2,top+Fs+19,'Collar round boss','middle');}
    else{const pin=pf+Math.min(14,gpp*0.5);d+=R(pf,cy-12,3,24,'dk')+R(pf+3,cy-3.5,pin-pf-3,7,'dk')+C(pin,cy,6,'de')+C(pin,cy,3.2,'dpn')+R(pin+5,cy-2.5,sx+Fs+8-(pin+5),5,'db')+R(sx-4,cy-6,3.5,12,'dk')+R(sx+Fs+0.5,cy-6,3.5,12,'dk');
      d+=ln(pin,cy-6,pin,8)+T(pin-2,6,HK==='eye'?'Pin on lug, plate on post':'Connection pin on lug, plate on post')+ln(sx+Fs+4,cy+6,sx+Fs+14,cy+16)+T(sx+Fs+15,cy+19,HK==='eye'?'M16 eye bolt':'Adjustable hinge')+T(sx+Fs+15,cy+27,'nut each side');}
    const w=sx+Fs+75,h=top+Fs+34;
    return `<div style="margin-top:5px;border-top:1px solid #ddd;padding-top:3px"><b style="font-size:9px;color:#1b2f5e">HINGE DETAIL, looking down (to scale)</b><svg viewBox="-4 0 ${w+8} ${h}" style="width:100%;height:27mm;display:block">${d}</svg></div>`;})();
  const nRows=metal.length+area.length+each.length,specLen=spec.reduce((a,[k,v])=>a+String(v).length,0),ZM=Math.min(1,Math.max(0.68,0.97-Math.max(0,nRows-6)*0.03-Math.max(0,specLen-550)/1600)).toFixed(3);
  if(BIP)spec.push(['MAKE TWO','One as drawn and one mirrored. The cut list is for ONE gate (the posts are for both).']);
  {const q=BG.take.find(L=>L.curls&&L.curls.length);if(q)spec.splice(6,0,['Stile tops',`CURL on top of every stile: 40 × 10 mm flat bar scrolled the easy way (10 mm showing from the road), welded on the stile top with its outside face in line with the outside edge of the stile, curling in towards the middle of its own leaf. ${Math.round(Math.max(...q.curls[0].map(v=>v[1]))-q.topPts[0][1])} mm high from the top rail. See the drawing`]);}
  if(part.ped)spec.push(['Goes with','The main gates on this order, '+({shared:'sharing one of their posts: MAKE ONE POST ONLY',own:'on its own two posts',pillar:'hung on the pillar, no posts'})[part.ped]]);
  const head=[['Order',o.ref||'SAMPLE'],['Customer',o.customer||'—'],['Delivery',o.deliv||'—'],['Ordered',o.date||'—'],['Due',o.due||'—']];
  return`<!doctype html><html><head><meta charset="utf-8"><title>Workshop drawing ${esc(o.ref||'')}</title><style>
@page{size:A4 landscape;margin:8mm}*{box-sizing:border-box}body{margin:0;font:9px/1.3 Arial,Helvetica,sans-serif;color:#111;zoom:${ZM};width:${(279/ZM).toFixed(1)}mm}
.hd{display:flex;align-items:flex-end;justify-content:space-between;border-bottom:2.5px solid #1b2f5e;padding-bottom:5px;margin-bottom:6px}
.hd h1{margin:0;font:700 19px Georgia,serif;color:#1b2f5e}.hd h1 small{font:600 11px Arial;color:#555;margin-left:8px;letter-spacing:.06em;text-transform:uppercase}
.hd dl{display:grid;grid-template-columns:repeat(5,auto);gap:0 16px;margin:0}.hd dt{font-size:8px;color:#666;text-transform:uppercase;letter-spacing:.05em}.hd dd{margin:0;font-weight:700;font-size:11px}
.top{display:grid;grid-template-columns:1fr 64mm;gap:8px}.dr{border:1px solid #bbb;height:100mm;padding:2px}.dr svg{width:100%;height:100%}
.spec{border:1px solid #bbb;padding:6px}.spec table{width:100%;border-collapse:collapse}.spec td{padding:1.8px 3px;border-bottom:1px solid #e3e3e3;vertical-align:top}.spec td:first-child{color:#555;width:19mm}
h2{font-size:10px;margin:7px 0 3px;color:#1b2f5e;text-transform:uppercase;letter-spacing:.05em}
.lists{display:grid;grid-template-columns:1.55fr 1fr;gap:8px}table.cl{width:100%;border-collapse:collapse}.cl th{background:#1b2f5e;color:#fff;text-align:left;padding:3px;font-weight:600}.cl td{padding:2.5px 3px;border-bottom:1px solid #e3e3e3;vertical-align:top}.n{text-align:right;white-space:nowrap}
.chk{margin-top:6px;display:flex;gap:18px;font-size:9px;color:#333}.chk span{border-bottom:1px solid #999;min-width:30mm;display:inline-block}
.ln{stroke:#111;stroke-width:4}.opn{stroke:#c0392b;stroke-width:5;stroke-dasharray:36 24}.gl{stroke:#555;stroke-width:6}.gnd{fill:#e8e4dc}.post{fill:#d4d7db;stroke:#111;stroke-width:5}.postB{fill:none;stroke:#555;stroke-width:5;stroke-dasharray:40 25}
.inf rect,.inf polygon{fill:#4a4f57}.inf rect.bd{fill:#ece5d8;stroke:#8d8779;stroke-width:3}.ring{fill:none;stroke:#4a4f57}.sheet{fill:#9aa0a8;stroke:#4a4f57;stroke-width:4}.curl{fill:none;stroke:#1b1d21;stroke-width:10;stroke-linejoin:round}.ang{fill:none;stroke:#2b2f36;stroke-width:5;stroke-dasharray:24 14}.frm rect,.frm polygon{fill:#1b1d21}
.hb{fill:#2e6fd8;stroke:#0f2a5c;stroke-width:4}.hn{fill:#2e6fd8;stroke:#0f2a5c;stroke-width:2}.hpn{fill:#2e6fd8;stroke:#0f2a5c;stroke-width:3}.dpn{fill:#2e6fd8;stroke:#0f2a5c;stroke-width:.8}.hs{fill:#2e6fd8;stroke:#0f2a5c;stroke-width:3}.dp{fill:#d4d7db;stroke:#333;stroke-width:.8}.ds{fill:#1b1d21}.dh{fill:#fff}.db{fill:#2e6fd8;stroke:#0f2a5c;stroke-width:.6}.de{fill:none;stroke:#2e6fd8;stroke-width:3}.dk{fill:#2e6fd8;stroke:#0f2a5c;stroke-width:.6}.dl{font:600 6.5px Arial;fill:#222}.dlead{stroke:#666;stroke-width:.6}.dbrk{fill:none;stroke:#fff;stroke-width:2}.ht{fill:#163a78;font:700 46px Arial;letter-spacing:2px}.rbk{fill:#18a7a0;stroke:#0b5e5a;stroke-width:3}.k-latch{fill:#8e44ad;stroke:#4a1f5e;stroke-width:3}.k-handle{fill:#d8342e;stroke:#7a1410;stroke-width:3}.k-drop{fill:#2e9e4f;stroke:#145a2a;stroke-width:3}.k-dropb{fill:none;stroke:#2e9e4f;stroke-width:4;stroke-dasharray:14 8}.k-post{fill:#d4a017;stroke:#6e5208;stroke-width:4}.k-slot{fill:#3b2c05}.k-plate{fill:#f08c00;stroke:#7a4700;stroke-width:3}
.dg{stroke:#c0392b;stroke-width:4}.gt{fill:#c0392b;font:700 64px Arial;paint-order:stroke;stroke:#fff;stroke-width:12px}
.dr{position:relative}.dr{display:flex;flex-direction:column}.dr svg{flex:1;min-height:0}.key{font-size:8px;display:flex;flex-wrap:wrap;gap:3px 9px;padding:2px 4px}.key i{display:inline-block;width:9px;height:9px;margin-right:3px;vertical-align:-1px;border:1px solid #333}.dm{stroke:#c0392b;stroke-width:5}.dt{fill:#c0392b;font:700 78px Arial}.brk{stroke:#555;stroke-width:5}
</style></head><body>
<div class="hd"><h1>Striking Iron<small>Workshop drawing</small></h1><dl>${head.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>${c.notes&&String(c.notes).trim()?`<div style="border:2px solid #d8342e;background:#fff4f3;padding:5px 8px;margin:0 0 6px;font-size:11px;white-space:pre-wrap"><b style="color:#d8342e">CUSTOMER NOTES, READ BEFORE BUILDING:</b> ${esc(String(c.notes).trim())}</div>`:''}
<div class="top"><div class="dr">${keyHtml?`<div class="key"><b>FIT:</b>${keyHtml}</div>`:''}${svg}</div><div class="spec"><table>${spec.map(([k,v])=>`<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join('')}</table>
${hingeDetail}<p style="margin:6px 0 0;color:#555;font-size:8.5px">All sizes in mm. Viewed from the road. Build to the opening size above, not the price band. Check the opening against the customer's photo before cutting.</p></div></div>
<div class="lists"><div><h2>Cut list</h2><table class="cl"><tr><th>Section</th><th>Cuts (number × length in mm)</th><th class="n">Bars</th><th class="n">kg</th><th>From</th></tr>${rowsM}</table></div>
<div><h2>Hardware and bought-in</h2><table class="cl"><tr><th>Item</th><th class="n">Qty</th><th style="width:20mm">From</th></tr>${rowsE}${gear}</table></div></div>
<div class="chk">Cut by <span></span> Welded by <span></span> Checked by <span></span> To finishing <span></span></div>
</body></html>`;}

// every sheet for an order: the gate, and a second sheet when a matching pedestrian gate was bought with it. priv = {sup,labels} or {}.
export function sheets(parts,order,priv={}){return parts.map((p,i)=>{
  if(p.ped==='shared'){const post=p.t.list.find(x=>/box post/.test(x.label));   // it hangs off one of the main gate's posts, so only one more is made
    if(post&&post.n===2){post.n=1;post.cuts=[post.cuts[0]];post.len/=2;post.qty/=2;post.kg/=2;post.bars=1;}}
  return workshopHTML(p,{...order,ref:parts.length>1?`${order.ref||'SAMPLE'} (sheet ${i+1} of ${parts.length})`:order.ref},priv);});}
