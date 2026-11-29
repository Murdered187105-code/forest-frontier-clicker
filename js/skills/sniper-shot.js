// Навык «Снайперский выстрел» (дальний бой). За 50 маны: прицел сжимается на враге, мир теряет цвет,
// затем стрела пробивает врага уроном ×25 от атаки. Перезарядка 20 с после выстрела. Открывается сам на 5 уровне.
// Эффект рисуется на отдельном полотне поверх экрана; без анимаций выстрел бьёт сразу.
(()=>{
const KEY='forest-frontier-sniper-v1',NAME='Снайперский выстрел',INDEX=8;
const MANA_COST=50,DAMAGE=25,COOLDOWN=20000,AIM_MS=1050,HIT_DELAY=80,FX_AFTER=900,FX_SCALE=1.5;
// Таланты (skill-talents.js): урон, перезарядка и мана. talent-base
const T=key=>window.skillTalents?.rank(key)||0,damage=()=>DAMAGE*(1+T('sniper_power')*.1),cooldown=()=>COOLDOWN-T('sniper_cool')*1000,manaCost=()=>MANA_COST-T('sniper_mana')*2;// talent-base
const secs=ms=>String(Math.round(ms/100)/10).replace('.',','),num=x=>String(Math.round(x*100)/100).replace('.',',');
let freeNext=false;// талант «Хладнокровие»: после этого выстрела перезарядки нет
// Шлейф стрелы держится TRAIL_MS после пролёта; холст гасится через TRAIL_END после попадания (перезарядка по-прежнему с FX_AFTER).
const TRAIL_MS=1100,TRAIL_END=1250;
// Наконечник и дымка вырезаны из картинки навыка (assets/effects/sniper/); пока не загрузились — рисуется прежняя стрела.
const ARROW_HEAD=new Image(),ARROW_MIST=new Image();
ARROW_HEAD.src='assets/effects/sniper/sniper-arrowhead.webp';ARROW_MIST.src='assets/effects/sniper/sniper-mist.webp';
const ICON=`<img class="sniper-icon" src="assets/sniper-shot-icon.webp" alt="" aria-hidden="true" draggable="false">`;

let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{};}catch{}
let unlocked=saved.unlocked===true,readyAt=Number(saved.readyAt)||0,busy=false,token=0;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({unlocked,readyAt}));}catch{}};

const style=document.createElement('style');
style.textContent=`
.sniper-icon{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover}
#sniperSkill .sniper-icon{position:absolute;inset:0;pointer-events:none}
#sniperSkill:not(.skill-unlocked) .sniper-icon{opacity:.4;filter:grayscale(.6)}
#sniperSkill.skill-cooling .sniper-icon{opacity:.35}
#sniperSkill.mana-insufficient .sniper-icon{filter:saturate(.4) brightness(.7)}
#sniperSkill .sniper-time{position:absolute;inset:0;display:grid;place-items:center;font-size:18px;font-weight:700;color:#fff;pointer-events:none;text-shadow:0 1px 5px #000,0 0 5px #000;z-index:3}
#sniperSkill.skill-cooling::before{content:'';position:absolute;inset:-2px;border-radius:50%;background:conic-gradient(from 0deg,#edc77b 0deg var(--cooldown-angle),#ff5a4a14 var(--cooldown-angle) 360deg);mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));pointer-events:none;z-index:2}
#sniperSkill .skill-number,#sniperSkill .skill-mana-cost{z-index:4}
#sniperSkill.skill-running{box-shadow:0 0 14px #ff5a4a99,inset 0 0 10px #ff5a4a}
.talent-skill-icon .sniper-icon,.detail-root .sniper-icon{width:100%;height:100%;pointer-events:none}
#talentTreeContent .detail-root>.sniper-icon{flex:none;margin:0}
.sniper-slow{display:none}/* слой «замедления» не используется; раньше он постоянно держал backdrop-filter поверх арены */
`;
document.head.append(style);

// ── Кнопка навыка ──
const button=document.createElement('button');button.type='button';button.className='skill-slot';button.id='sniperSkill';
button.innerHTML=`${ICON}<span class="skill-placeholder sniper-time"></span><span class="skill-placeholder skill-empty-mark" aria-hidden="true">+</span><span class="skill-number">9</span><span class="skill-mana-cost" aria-label="Стоимость: ${manaCost()} маны">${manaCost()}</span>`;
document.querySelector('.skill-bar').append(button);
const arena=$('arena');if(getComputedStyle(arena).position==='static')arena.style.position='relative';
const slow=document.createElement('div');slow.className='sniper-slow';arena.append(slow);

// ── Эффект: полотно поверх экрана ──
const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
canvas.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:8;width:100%;height:100%';document.body.append(canvas);
const ctx=canvas.getContext('2d');let cw=0,ch=0;
// Разрешение полотна — 1 точка на пиксель CSS: эффект состоит из мягкого свечения, а полотно во весь экран
// в двойном разрешении рисуется в 2–4 раза дольше и давало рывки.
const fit=()=>{const dpr=1,w=innerWidth,h=innerHeight;if(w!==cw||h!==ch||canvas.width!==Math.round(w*dpr)){cw=w;ch=h;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}ctx.setTransform(dpr,0,0,dpr,0,0);};
const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=t=>1-Math.pow(1-t,3),easeIn=t=>t*t*t;
const R=(i,k=0)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x);};
function glow(x,y,r,color,a){if(a<=0||r<=0)return;ctx.save();ctx.globalAlpha=Math.min(1,a);const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();}
function arrow(x,y,s,blur){ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.shadowColor='#ffffff';ctx.shadowBlur=blur;ctx.strokeStyle='#c9d3cf';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-56,0);ctx.lineTo(-6,0);ctx.stroke();ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(13,0);ctx.lineTo(-8,-7);ctx.lineTo(-4,0);ctx.lineTo(-8,7);ctx.closePath();ctx.fill();ctx.fillStyle='#ff5a4a';for(const d of [-1,1]){ctx.beginPath();ctx.moveTo(-44,0);ctx.lineTo(-60,d*9);ctx.lineTo(-66,d*9);ctx.lineTo(-54,0);ctx.fill();}ctx.restore();}
function sparks(t,{x,y,n,speed,life,size,color,dir=null,spread=TAU,gravity=0,streak=false,seed=1}){
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(let i=0;i<n;i++){const age=t-R(i,seed)*.04;if(age<0||age>life)continue;const k=age/life,a=dir===null?R(i,seed+1)*TAU:dir+(R(i,seed+1)-.5)*spread,v=speed*(.35+R(i,seed+2)*.9),d=v*(1-Math.exp(-2.5*age))/2.5,px=x+Math.cos(a)*d,py=y+Math.sin(a)*d+gravity*age*age;
  ctx.globalAlpha=1-k;ctx.fillStyle=ctx.strokeStyle=color;
  if(streak){ctx.lineWidth=size*(1-k*.5);ctx.lineCap='round';const l=14*(1-k)+2;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px-Math.cos(a)*l,py-Math.sin(a)*l);ctx.stroke();}
  else{ctx.beginPath();ctx.arc(px,py,size*(1-k*.6),0,TAU);ctx.fill();}}
 ctx.restore();
}
function target(){const el=document.querySelector('#monster > svg:not(.slash-effect)')||$('monster'),r=el.getBoundingClientRect(),a=arena.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height*.5,size:clamp(Math.max(r.width,r.height)/300,.6,1.6),from:a.left+24};}

let raf=0;
// Свечение прицела — вторым широким полупрозрачным проходом: размытая тень (shadowBlur) на большом полотне слишком дорогая.
function crosshair(x,y,r,rot,col,a,lw){ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineCap='round';
 for(const [w,k] of [[lw*3.4,.2],[lw,1]]){ctx.lineWidth=w;ctx.globalAlpha=a*k;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke();ctx.globalAlpha=a*k*.5;ctx.beginPath();ctx.arc(0,0,r*.6,0,TAU);ctx.stroke();ctx.globalAlpha=a*k;
  for(let i=0;i<4;i++){ctx.rotate(TAU/4);ctx.beginPath();ctx.moveTo(r*.3,0);ctx.lineTo(r+18*lw/3,0);ctx.stroke();}}
 ctx.globalAlpha=a;ctx.beginPath();ctx.arc(0,0,lw*1.2,0,TAU);ctx.fill();ctx.restore();}
function beam(x1,x2,y,w,col,a){if(a<=0||w<=0)return;ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';ctx.globalAlpha=Math.min(1,a);ctx.shadowColor=col;ctx.shadowBlur=w*2.5;ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x1,y);ctx.lineTo(x2,y);ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle='#fff';ctx.lineWidth=w*.35;ctx.stroke();ctx.restore();}
// Стрела из картинки: золотое древко со свечением и наконечник; x — острие, k — сила свечения (0…1).
function headArrow(x,y,s,k){
 if(!ARROW_HEAD.naturalWidth)return arrow(x,y,s,6+k*20);
 const hw=62*s,hh=hw*ARROW_HEAD.naturalHeight/ARROW_HEAD.naturalWidth,tail=110*s;
 ctx.save();ctx.globalCompositeOperation='lighter';
 const g=ctx.createLinearGradient(x-hw-tail,0,x-hw*.6,0);g.addColorStop(0,'rgba(255,190,80,0)');g.addColorStop(1,'rgba(255,220,140,1)');
 ctx.strokeStyle=g;ctx.lineWidth=3*s;ctx.lineCap='round';ctx.shadowColor='#ffc860';ctx.shadowBlur=(8+10*k)*s;ctx.beginPath();ctx.moveTo(x-hw-tail,y);ctx.lineTo(x-hw*.6,y);ctx.stroke();
 ctx.restore();
 ctx.save();ctx.shadowColor='#9fe6ff';ctx.shadowBlur=(8+16*k)*s;ctx.drawImage(ARROW_HEAD,x-hw,y-hh/2,hw,hh);ctx.restore();
}
// Шлейф «Искристый след»: дымка с картинки вертикальными полосками — каждая появляется, когда над ней пролетела стрела,
// расползается и тает за TRAIL_MS; вокруг плывут и гаснут золотые искры-чёрточки.
function trail(x0,x1,y,s,t,passAt){
 if(x1<=x0)return;
 ctx.save();ctx.globalCompositeOperation='lighter';
 if(ARROW_MIST.naturalWidth){
  const step=10,n=Math.ceil((x1-x0)/step),mw=ARROW_MIST.naturalWidth,mh=ARROW_MIST.naturalHeight,h=128*s;// полоски по 10 px: вдвое меньше отрисовок, на вид то же
  for(let i=0;i<n;i++){
   const x=x0+i*step,age=(t-passAt(x))/TRAIL_MS;if(age<0||age>1)continue;
   const r=.5+.3*Math.sin(x*.021+6)+.2*Math.sin(x*.057+12),sh=h*(1+age*.9),rise=12*s*age*(.4+r);
   const sx=Math.min(mw-step,((x-x0)/(x1-x0))*mw*.92);
   ctx.globalAlpha=clamp(Math.pow(1-age,1.6)*.85*(age<.06?age/.06:1));
   ctx.drawImage(ARROW_MIST,sx,0,step*mw/(x1-x0)+1,mh,x,y-sh/2-rise,step+.6,sh);
  }
 }
 // Искры без размытой тени: 90 теней на кадр были самой дорогой частью эффекта; свечение даёт сложение цвета («lighter»).
 ctx.lineCap='round';ctx.strokeStyle='#ffd88a';ctx.lineWidth=2.1*s;
 for(let i=0;i<70;i++){const px0=x0+(x1-x0)*R(i,21);const age=(t-passAt(px0))/TRAIL_MS;if(age<0||age>1)continue;
  const px=px0-age*60*s*(.5+R(i,22)),py=y+(R(i,23)-.5)*70*s*(.3+age),len=(8+14*R(i,24))*s;
  ctx.globalAlpha=Math.pow(1-age,1.2);ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+len,py-len*.12*(R(i,25)-.5));ctx.stroke();}
 ctx.restore();
}
function rays(x,y,n,len,col,a,w=.05){if(a<=0)return;ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(x,y);ctx.globalAlpha=a;for(let i=0;i<n;i++){const an=i/n*TAU+R(i,5)*.3,l=len*(.5+R(i,6)*.7),g=ctx.createLinearGradient(0,0,Math.cos(an)*l,Math.sin(an)*l);g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(an-w)*l,Math.sin(an-w)*l);ctx.lineTo(Math.cos(an+w)*l,Math.sin(an+w)*l);ctx.fill();}ctx.restore();}
// Эффект навылет вместо колец вокруг врага: из его спины вправо, по ходу стрелы, вырывается голубой призрачный шлейф,
// а следом летит вихревое кольцо дыма. Текстуры — Kenney из fx-textures.js. Всё считается от времени после попадания
// (h — секунды), частицы не хранятся. ox, oy — точка вылета, u — масштаб под размер врага.
const EXIT_PUFF=i=>'whitePuff0'+i%8,EXIT_FLAME=i=>'flame_0'+(1+i%4);
window.fxTextures?.ready.then(()=>fxTextures.preload(...Array.from({length:8},(_,i)=>EXIT_PUFF(i)),...Array.from({length:4},(_,i)=>EXIT_FLAME(i)),'trace_01','star_06'));
const fly=(v,age,drag=3)=>v*(1-Math.exp(-drag*age))/drag;// быстро вылетает и тормозит
// Текстура, вытянутая вдоль полёта стрелы.
function stretched(name,x,y,len,thick,color,alpha){
 const src=fxTextures.tint(name,color,128);if(!src||alpha<=0||len<=0)return;
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.min(1,alpha);ctx.translate(x,y);ctx.rotate(Math.PI/2);ctx.drawImage(src,-thick/2,-len,thick,len);ctx.restore();
}
function exitBurst(h,ox,oy,u){
 if(!window.fxTextures)return;
 const draw=(name,x,y,size,o)=>{if(size>0&&o.alpha>0)fxTextures.draw(ctx,name,x,y,size,o);};
 glow(ox,oy,100*u,'#9fd8ff',.95-h*3.5);
 // Дымное кольцо: большое и следом поменьше; клубы идут по эллипсу и медленно вращаются.
 for(const [delay,v,ry0,ry1,n,alpha] of [[0,360,26,96,22,.5],[.12,250,14,56,16,.38]]){
  const age=h-delay;if(age<0||age>1)continue;const cx=ox+fly(v*u,age,2.2),ry=(ry0+(ry1-ry0)*ease(age))*u,rx=ry*.28;
  for(let i=0;i<n;i++){const a=i/n*TAU+age*3.2;
   draw(EXIT_PUFF(i),cx+Math.cos(a)*rx,oy+Math.sin(a)*ry-10*u*age,(18+30*age)*u*(.8+R(i,31)*.4),{color:Math.cos(a)>0?'#eef4fb':'#aebccd',alpha:alpha*Math.pow(1-age,1.2)*clamp(age/.05),rotation:a+R(i,32)});}
 }
 for(let i=0;i<9;i++){const age=h-R(i,33)*.1;if(age<0||age>.5)continue;const k=age/.5;
  draw(EXIT_PUFF(i+3),ox+fly(300*u*(.4+R(i,34)),age),oy+(R(i,35)-.5)*18*u,(16+34*k)*u,{color:'#dfe8f2',alpha:.35*(1-k),rotation:R(i,36)*TAU});}
 // Призрачный шлейф: четыре языка пламени вытягиваются и тают, по оси — белая игла, вокруг — гаснущие крупинки.
 for(let i=0;i<4;i++){const age=h-i*.03,life=.55+i*.05;if(age<0||age>life)continue;const k=age/life;
  stretched(EXIT_FLAME(i),ox-10*u+60*u*k,oy+(i-1.5)*5*u*k,(120+330*ease(clamp(age/.22)))*(1-i*.12)*u,(190-i*30)*(1-k*.5)*u,i%2?'#bfe9ff':'#6fb8ff',.75*Math.pow(1-k,1.1));}
 stretched('trace_01',ox,oy,420*u*ease(clamp(h/.18)),16*u*(1-clamp(h/.5)),'#ffffff',.9*(1-clamp(h/.5)));
 for(let i=0;i<26;i++){const age=h-.08-R(i,37)*.2,life=.5+R(i,38)*.4;if(age<0||age>life)continue;const k=age/life;
  draw('star_06',ox+(40+R(i,39)*300)*u+fly(140*u,age,2),oy+(R(i,40)-.5)*46*u*(1+k)-22*u*age,(8+10*R(i,41))*u*(1-k*.6),{color:i%3?'#bfe9ff':'#ffffff',alpha:(1-k)*(.6+.4*Math.sin(age*20+i)),additive:true,rotation:age*3});}
}
// «Навылет»: прицел сжимается, фон темнеет; стрела прошивает врага до края арены, вспышка, лучи, сноп искр и эффект навылет из спины врага (exitBurst).
function play(onHit){
 const run=token,start=performance.now(),H=AIM_MS+HIT_DELAY;
 // Урон и конец выстрела — по таймерам: в фоновой вкладке анимация встаёт, а выстрел всё равно срабатывает.
 setTimeout(()=>{if(run!==token)return;onHit();},H);
 setTimeout(()=>{if(run!==token)return;finish(run);},H+FX_AFTER);
 setTimeout(()=>{if(run!==token)return;cancelAnimationFrame(raf);fit();ctx.clearRect(0,0,cw,ch);},H+TRAIL_END);
 let tg=target();const sx=Math.max(8,tg.from);
 const frame=now=>{
  if(run!==token)return;fit();ctx.clearRect(0,0,cw,ch);
  const t=now-start,h=t-H;if(h<0)tg=target();
  const {x:mx,y:my}=tg,s=tg.size*FX_SCALE,a=arena.getBoundingClientRect(),endX=a.right+30,x0=sx+24+(ARROW_HEAD.naturalWidth?110*s:0);// стрела из картинки длиннее прежней — острие правее, чтобы она не пряталась за краем
  // Когда острие прошло точку x: полёт идёт с ускорением easeIn за HIT_DELAY.
  const passAt=x=>AIM_MS+HIT_DELAY*Math.cbrt(clamp((x-x0)/(endX-x0)));
  ctx.save();ctx.beginPath();ctx.rect(a.left,a.top,a.width,a.height);ctx.clip();
  if(h>=0){const sh=12*s*Math.exp(-h/90);if(sh>.3){const n=Math.floor(now/16);ctx.translate((R(n,1)-.5)*2*sh,(R(n,2)-.5)*2*sh);}}
  const dark=h<0?clamp(t/AIM_MS):1-clamp(h/250);
  if(dark>0){const g=ctx.createRadialGradient(mx,my,80*s,mx,my,Math.max(a.width,a.height)*.75);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${.6*dark})`);ctx.fillStyle=g;ctx.fillRect(a.left-20,a.top-20,a.width+40,a.height+40);}
  if(h<0){const k=clamp(t/AIM_MS);
   crosshair(mx,my,(46+150*(1-ease(k)))*s,(1-k)*2.2,'#ff5a4a',.35+.65*k,3*s);
   if(t<AIM_MS){ctx.save();ctx.globalAlpha=.6*k;ctx.strokeStyle='#ff5a4a';ctx.lineWidth=1.6*s;ctx.setLineDash([6*s,8*s]);ctx.lineDashOffset=-t/18;ctx.beginPath();ctx.moveTo(x0+10,my);ctx.lineTo(mx-64*s,my);ctx.stroke();ctx.restore();
    glow(x0,my,(20+30*k)*s,'#9fe6ff',.3+.6*k);headArrow(x0,my,s,k);}
   else{const x=x0+(endX-x0)*easeIn(clamp((t-AIM_MS)/HIT_DELAY));trail(sx,x,my,s,t,passAt);headArrow(x,my,1.1*s,1);}
  }else{const k2=clamp(h/700),ht=h/1000;
   trail(sx,endX,my,s,t,passAt);
   glow(mx,my,240*s,'#ffffff',1-k2);
   exitBurst(h/1000,mx+110*tg.size,my,s*1.6);
   rays(mx,my,14,300*s,'#ffffff',(1-clamp(h/450))*.9);
   sparks(ht,{x:mx+40*s,y:my,n:80,speed:1100*s,life:.4,size:2.4*s,color:'#e8f6ff',dir:0,spread:.9,streak:true,seed:2});
   sparks(ht,{x:mx-30*s,y:my,n:30,speed:420*s,life:.6,size:3*s,color:'#ff9a8a',dir:Math.PI,spread:1.6,gravity:250*s,seed:7});
  }
  ctx.restore();
  if(h<TRAIL_END)raf=requestAnimationFrame(frame);else ctx.clearRect(0,0,cw,ch);
 };
 raf=requestAnimationFrame(frame);
}
function hit(){
 checkBossTimer();if(locked||hp<=0)return;
 window.skillSfx?.play('sniperShot');
 const S=window.skillTalents,serial=enemySerial;let k=damage()*(window.skillPower?.(8)??1);
 if(S){k*=S.boss('sniper_boss',.1);if(T('sniper_full')&&maxHp>0&&hp/maxHp>=.999)k*=1+T('sniper_full')*.4;}
 longDamageFloat=forceCrit=true;try{rangedStrike(()=>attack(true,k));}finally{longDamageFloat=forceCrit=false;}
 const killed=enemySerial!==serial;
 if(S){
  if(killed&&T('sniper_refund'))S.mana(T('sniper_refund')*2);
  freeNext=killed&&T('sniper_calm')>0;
  // «Сквозной выстрел»: убийство выстрелом пропускает по этапу за уровень таланта (в подземельях не действует).
  if(killed&&T('sniper_pierce')){const skip=skipStages(T('sniper_pierce'));
   if(skip){const text='Сквозной выстрел! Пропущено этапов: '+skip.stages+', врагов: '+skip.enemies+' · +'+formatAmount(skip.gold)+' золота, душ: '+skip.souls+'. Впереди босс!';
    // Через полсекунды ядро пишет «Новый слизень появился…» — сообщение о пропуске ставится ещё раз после него.
    $('message').textContent=text;setTimeout(()=>{$('message').textContent=text;},560);}}
  // «Разрывная стрела»: второй удар по тому же врагу через полсекунды.
  if(!killed&&T('sniper_echo'))setTimeout(()=>{if(serial!==enemySerial||locked||hp<=0)return;longDamageFloat=forceCrit=true;try{rangedStrike(()=>attack(true,k*T('sniper_echo')*.2));}finally{longDamageFloat=forceCrit=false;}},500);
 }
 if(settings.animations){const m=$('monster');m.style.setProperty('--power-shake-scale',1.2);m.classList.remove('hit','power-shaken');void m.offsetWidth;m.classList.add('power-shaken');setTimeout(()=>m.classList.remove('power-shaken'),350);}
}
function finish(run){if(run!==token)return;busy=false;readyAt=Date.now()+(freeNext?0:cooldown());save();update();}
function cancel(){if(!busy)return;token++;cancelAnimationFrame(raf);fit();ctx.clearRect(0,0,cw,ch);slow.classList.remove('on');busy=false;readyAt=Date.now()+cooldown();save();update();}
function use(){
 renderMana();checkBossTimer();
 if(!unlocked||busy||locked||hp<=0||document.querySelector('dialog[open]'))return;
 if(Date.now()<readyAt)return;
 if(mana<manaCost()){showManaWarning(button);return;}
 spendSkillMana(manaCost());renderMana();saveProgress();window.skillSfx?.play('sniperAim');
 freeNext=false;busy=true;token++;readyAt=Date.now()+AIM_MS+HIT_DELAY+FX_AFTER+cooldown();save();update();
 const quick=!settings.animations||matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(quick){const run=token;hit();setTimeout(()=>finish(run),150);return;}
 play(hit);
}
const originalClear=clearBattle;clearBattle=function(){originalClear.apply(this,arguments);cancel();};

function update(){
 const now=Date.now(),cooling=!busy&&now<readyAt,left=cooling?readyAt-now:0;
 button.classList.toggle('skill-unlocked',unlocked);button.classList.toggle('skill-running',busy);button.classList.toggle('skill-cooling',cooling);
 {const label=button.querySelector('.skill-mana-cost'),value=String(manaCost());if(label&&label.textContent!==value){label.textContent=value;label.setAttribute('aria-label','Стоимость: '+value+' маны');}}
 button.classList.toggle('mana-insufficient',unlocked&&!busy&&mana<manaCost());
 button.style.setProperty('--cooldown-angle',(cooling?Math.min(1,left/cooldown()):0)*360+'deg');
 button.querySelector('.sniper-time').textContent=left>0?Math.ceil(left/1000)+'с':'';
 button.disabled=!unlocked||busy||(cooling&&mana>=manaCost());
 button.title=unlocked?NAME+' · Урон ×'+num(damage())+' от атаки · '+manaCost()+' маны · Перезарядка '+secs(cooldown())+' с':'';
 button.setAttribute('aria-label',NAME);
 setSkillHidden(button,!unlocked,9);
 section.classList.toggle('skill-open',unlocked);
 updateTreePoints();
}
setInterval(update,100);
button.addEventListener('click',use);

// ── Окно талантов: ветка в «Дальнем бою» (третьей, после «Теневого обстрела» и «Меткого выстрела») ──
const section=document.createElement('section');section.className='talent-section skill-9 openable-tree';section.tabIndex=0;section.setAttribute('role','button');section.setAttribute('aria-haspopup','dialog');section.setAttribute('aria-label','Открыть древо: '+NAME);
section.innerHTML=`<div class="talent-section-heading"><span class="talent-skill-icon" id="sniperTreeIcon">${ICON}</span><div><h3>${NAME}</h3><span>Древо талантов</span></div><small id="sniperTreePoints"></small></div><div class="talent-preview" aria-hidden="true"><span class="talent-node root-node">9</span></div><p>Урон ×${DAMAGE} · 20 с перезарядки</p>`;
// В ветке стоит перед «Метким выстрелом» (место в ветке задаёт уровень открытия: второе — 2 ур., третье — 5 ур.).
const ranged=TALENT_CATEGORIES.find(c=>c.id==='ranged'),rangedRow=ranged.box.querySelector('.talent-category-row'),aimSection=$('aimTreePoints')?.closest('.talent-section'),aimAt=ranged.skills.indexOf(2);
if(aimAt>=0)ranged.skills.splice(aimAt,0,INDEX);else ranged.skills.push(INDEX);
if(aimSection?.parentElement===rangedRow)aimSection.before(section);else rangedRow.append(section);talentTreeNames[INDEX]=NAME;
section.onclick=event=>{if(!event.target.closest('button'))openTalentTree(INDEX);};
section.onkeydown=event=>{if(event.target===section&&(event.key==='Enter'||event.code==='Space')){event.preventDefault();event.stopPropagation();openTalentTree(INDEX);}};

function showInfo(anchor){
 hideItemTooltip(true);(anchor.closest('dialog[open]')||document.body).append(itemTooltip);itemTooltip.replaceChildren();itemTooltip.className='item-tooltip skill-info-tooltip';
 const title=document.createElement('h3');title.textContent=NAME;
 const text=document.createElement('p');text.textContent='Красный прицел сжимается на враге, время будто замедляется — и стрела пробивает его насквозь уроном ×'+num(damage())+' от атаки. Выстрел всегда критический. Перезарядка '+secs(cooldown())+' с.';
 const state=document.createElement('p');state.className='skill-info-state';state.textContent=unlocked?'Навык открыт · '+(window.skillDockHint?.('sniper')||'перетащи на панель'):skillUnlockHint(INDEX);
 itemTooltip.append(title,tooltipRow('💧','Мана',String(manaCost())),tooltipRow('⚔','Урон','×'+num(damage())+' от атаки'),tooltipRow('⏱','Перезарядка',secs(cooldown())+' с'),text,state);
 itemTooltip.hidden=false;if(itemTooltip.showPopover&&!itemTooltip.matches(':popover-open'))itemTooltip.showPopover();placeItemTooltip(anchor);
}
skillUnlockers[INDEX]=()=>unlock();
function unlock(){
 if(unlocked||!spendSkillUnlock(INDEX))return;
 unlocked=true;save();saveProgress();render();update();updateTalentCategories();window.skillDockRefresh?.();
}
const originalOpenTree=openTalentTree;
openTalentTree=function(index){
 originalOpenTree(index);
 if(index!==INDEX)return;
 const old=$('talentTreeContent').querySelector('.detail-root'),root=document.createElement('button');
 root.type='button';root.className='detail-root talent-node';root.innerHTML=ICON;root.classList.toggle('talent-learned',unlocked);root.setAttribute('aria-label',NAME);
 const info=()=>showInfo(root);
 root.addEventListener('mouseenter',info);root.addEventListener('mouseleave',hideItemTooltip);root.addEventListener('focus',info);root.addEventListener('blur',hideItemTooltip);
 root.addEventListener('click',()=>{unlock();root.classList.toggle('talent-learned',unlocked);info();});
 old?.replaceWith(root);
};

// Админ-панель.
($('adminUnlockRage')||$('adminUnlockAim')).insertAdjacentHTML('afterend','<button id="adminUnlockSniper" type="button">Открыть '+NAME+'</button>');
$('adminUnlockSniper').addEventListener('click',()=>{unlocked=true;save();update();updateTalentCategories();window.skillDockRefresh?.();adminCommit(NAME+' открыт.');});
// Сброс прогресса закрывает навык, «Вернуть прогресс» в течение минуты возвращает его.
let backup=null;
$('confirmReset').addEventListener('click',()=>{backup={until:Date.now()+60000,unlocked};cancel();unlocked=false;readyAt=0;save();update();});
$('undoReset').addEventListener('click',()=>{if(backup&&Date.now()<backup.until){unlocked=backup.unlocked;save();update();}backup=null;});

// timers — для подземелья: перезарядку можно отложить и вернуть.
window.sniperApi={unlocked:()=>unlocked,use,timers:{get:()=>({activeUntil:0,readyAt}),set:s=>{readyAt=s.readyAt;save();update();}}};
update();
})();
