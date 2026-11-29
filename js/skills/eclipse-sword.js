// «Клинок Затмения» (предмет из unique-items.js) и его особый эффект «Падение звезды».
// Пока меч надет, «Мощный удар» вместо ледяного взмаха призывает клинок над врагом:
//  • нажатие (20 маны) — меч зависает над врагом остриём вниз, в чёрную дыру на гарде затягиваются искры:
//    50 за 3 с (около 17 в секунду); во время зарядки навык занят, повторное нажатие ничего не делает;
//  • полностью зарядившись, меч сам взмывает и вонзается во врага (если враг как раз умирает или открыто окно — ждёт).
// Урон = урон мощного удара × (1 + искры × бонус). Бонус за искру — 10% на 1-м уровне предмета и +1% за каждый следующий.
// Заряд сбрасывается при отступлении, смене локации и входе в подземелье (clearBattle) или если снять меч.
// Зарядка — вариант 7 из divine-sword-variants-2.html (ореол за гардой, искры-звёзды) плюс подъём и горение клинка;
// удар — вариант 2 «Огненный взрыв» из divine-sword-impact-variants.html.
(()=>{
const EFFECT='eclipse-star',MAX_SPARKS=50,CHARGE_S=3,SPARK_RATE=MAX_SPARKS/CHARGE_S,MANA_COST=20;
const SUMMON_S=.6,REL_S=1.4,HIT_S=.36,SPARK_LEAD=1;

const swordItem=()=>['weapon1','weapon2'].map(s=>wornSet()[s]).filter(i=>i?.uniqueEffect===EFFECT).sort((a,b)=>(b.level||1)-(a.level||1))[0]||null;
const perSpark=item=>10+Math.max(0,wornItemLevel(item)-1);// в подземелье уровень предмета считается первым
const strikeScale=(item,sparks)=>10*(window.skillPower?.(1)??1)*(1+sparks*perSpark(item)/100);

// ── Спрайт: из картинки берётся только самая большая связная область (сам меч), нарисованные искры отбрасываются ──
let sprite=null,hot=null,SW=0,SH=0,HOLE={x:0,y:0},TIP={x:0,y:0},DUST=[];
const swordImg=new Image();swordImg.src='assets/items/eclipse-sword.webp';
function prepareSprite(){
 const w=swordImg.naturalWidth,h=swordImg.naturalHeight,c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(swordImg,0,0);const img=g.getImageData(0,0,w,h),d=img.data;
 const lab=new Int32Array(w*h),boxes=[];let best=0,bestSize=0,n=0;
 for(let p=0;p<w*h;p++){if(lab[p]||d[p*4+3]<=40)continue;n++;let cnt=0;const b=[w,h,0,0],stack=[p];lab[p]=n;
  while(stack.length){const q=stack.pop(),x=q%w,y=(q/w)|0;cnt++;if(x<b[0])b[0]=x;if(y<b[1])b[1]=y;if(x>b[2])b[2]=x;if(y>b[3])b[3]=y;
   for(const o of [q-1,q+1,q-w,q+w]){if(o<0||o>=w*h||lab[o]||Math.abs(o%w-x)>1||d[o*4+3]<=40)continue;lab[o]=n;stack.push(o);}}
  boxes[n]=b;if(cnt>bestSize){bestSize=cnt;best=n;}}
 if(!best)return;
 for(let p=0;p<w*h;p++)if(lab[p]!==best)d[p*4+3]=0;
 g.putImageData(img,0,0);const [x0,y0,x1,y1]=boxes[best];SW=x1-x0+1;SH=y1-y0+1;
 const out=document.createElement('canvas');out.width=SW;out.height=SH;out.getContext('2d').drawImage(c,x0,y0,SW,SH,0,0,SW,SH);
 // чёрная дыра — центр тёмных пикселей в районе гарды; остриё — верхний пиксель меча
 let sx=0,sy=0,k=0;for(let y=Math.round(h*.54);y<Math.round(h*.67);y++)for(let x=Math.round(w*.4);x<Math.round(w*.6);x++){const i=(y*w+x)*4;if(lab[y*w+x]===best&&d[i]+d[i+1]+d[i+2]<40){sx+=x;sy+=y;k++;}}
 HOLE=k?{x:sx/k-x0,y:sy/k-y0}:{x:SW/2,y:SH*.6};
 for(let x=0;x<w;x++)if(lab[y0*w+x]===best){TIP={x:x-x0,y:0};break;}
 // Раскалённая копия клинка: лезвие (от гарды до острия) залито жаром — у острия почти белое, к гарде оранжево-красное.
 const h2=document.createElement('canvas');h2.width=SW;h2.height=SH;const hg=h2.getContext('2d');hg.drawImage(out,0,0);hg.globalCompositeOperation='source-atop';
 const hgr=hg.createLinearGradient(0,0,0,HOLE.y);hgr.addColorStop(0,'#fff4c8');hgr.addColorStop(.3,'#ffb22e');hgr.addColorStop(.8,'#ff5410');hgr.addColorStop(1,'rgba(255,60,0,0)');
 hg.fillStyle=hgr;hg.fillRect(0,0,SW,HOLE.y);hg.globalCompositeOperation='destination-out';hg.fillRect(0,HOLE.y,SW,SH-HOLE.y);hot=h2;
 // Точки клинка для рассыпания в пыль: каждый 6-й пиксель меча и его яркость.
 const od=out.getContext('2d').getImageData(0,0,SW,SH).data;DUST=[];
 for(let y=3;y<SH;y+=6)for(let x=3;x<SW;x+=6){const i=(y*SW+x)*4;if(od[i+3]>120)DUST.push({sx:x,sy:y,light:(od[i]+od[i+1]+od[i+2])/3});}
 sprite=out;
}
if(swordImg.complete&&swordImg.naturalWidth)prepareSprite();else swordImg.addEventListener('load',prepareSprite,{once:true});

// ── Эффекты, нарезанные из картинок assets/effects/eclipse/ ──
// corona.webp — ореол вокруг диска (за гардой) и четырёхлучевая звезда (головы искр); vortex.webp — огненная сфера;
// flare.webp — светящиеся трещины для земли. Координаты — в пикселях исходников 1254×1254; маска — мягкий овал,
// чёрный фон не виден при сложении света ('lighter').
const TEX={},SRC={};
const CUTS={
 halo:{src:'corona',x:327,y:265,w:600,h:600,inner:.7,size:256},
 star:{src:'corona',x:568,y:62,w:120,h:120,inner:.25,size:96},
 orb:{src:'vortex',x:362,y:335,w:500,h:500,inner:.8,size:256},
 cracks:{src:'flare',x:60,y:860,w:1134,h:394,inner:.45,size:512},
};
function cutTextures(src){
 for(const [name,c] of Object.entries(CUTS)){if(c.src!==src)continue;
  const k=c.size/Math.max(c.w,c.h),cw=Math.round(c.w*k),ch=Math.round(c.h*k),cv=document.createElement('canvas');cv.width=cw;cv.height=ch;const g=cv.getContext('2d');
  g.drawImage(SRC[src],c.x,c.y,c.w,c.h,0,0,cw,ch);g.globalCompositeOperation='destination-in';g.translate(cw/2,ch/2);g.scale(1,ch/cw);
  const R=cw/2,gr=g.createRadialGradient(0,0,0,0,0,R);gr.addColorStop(0,'#000');gr.addColorStop(c.inner,'#000');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(-R,-R,2*R,2*R);TEX[name]=cv;}
}
for(const src of ['corona','vortex','flare']){const img=SRC[src]=new Image();img.src=`assets/effects/eclipse/${src}.webp`;
 if(img.complete&&img.naturalWidth)cutTextures(src);else img.addEventListener('load',()=>cutTextures(src),{once:true});}
window.fxTextures?.preload('flame_01','flame_02','flame_03','flame_04','flame_05','flame_06','blackSmoke00','blackSmoke03','blackSmoke06','blackSmoke09');

const ease={out:t=>1-(1-t)**3,in:t=>t*t*t,quadIn:t=>t*t};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,rnd=(a,b)=>a+Math.random()*(b-a),seg=(t,a,b)=>clamp((t-a)/(b-a));
const rot=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
function holeForTip(tx,ty,angle,scale){const [dx,dy]=rot((TIP.x-HOLE.x)*scale,(TIP.y-HOLE.y)*scale,angle);return [tx-dx,ty-dy];}

// ── Состояние ──
// phase: idle → charge (с момента призыва) → release → idle. Число искр считается по времени, поэтому заряд идёт и в фоне.
const st={phase:'idle',token:0,start:0,relStart:0,sparksAt:0,count:0,shown:0,spawned:0,sparks:[],parts:[],dust:[],rings:[],fxs:[],flames:[],flameAcc:0,flash:0,shake:0,pulse:0,last:0,lastPose:null,hole:{x:0,y:0},geo:null};
const charging=()=>st.phase==='charge';
function chargeCount(now=performance.now()){return charging()?Math.min(MAX_SPARKS,Math.floor((now-st.start)/1000*SPARK_RATE)):st.sparksAt;}

// Затемнение фона: слой с backdrop-filter лежит в арене прямо перед #monster, поэтому сереет и темнеет только фон,
// а враг, полоска здоровья и меч остаются цветными. За время зарядки плавно набирает силу, после удара так же плавно уходит.
let dim=null;
function dimBackground(on){
 if(on&&!settings.animations)return;
 if(!dim){dim=document.createElement('div');dim.className='eclipse-dim';}
 const arena=$('arena'),monster=$('monster');
 if(!dim.isConnected){if(monster?.parentElement===arena)arena.insertBefore(dim,monster);else arena.prepend(dim);void dim.offsetWidth;}
 dim.classList.toggle('on',on);
}
function reset(){
 if(st.phase!=='idle'){powerActive=false;powerReadyAt=Date.now()+POWER_COOLDOWN;updatePowerUI();}
 dimBackground(false);
 st.token++;st.phase='idle';st.sparks.length=0;st.count=st.shown=st.spawned=0;st.lastPose=null;updateButton();
}
// Во время зарядки powerActive=true: кнопка занята, как во время анимации обычного мощного удара.
function summon(){
 spendSkillMana(POWER_MANA);renderMana();
 Object.assign(st,{phase:'charge',start:performance.now(),count:0,shown:0,spawned:0,lastPose:null});st.sparks.length=0;
 powerActive=true;powerReadyAt=0;const token=st.token;saveProgress();updatePowerUI();updateButton();run();dimBackground(true);
 setTimeout(()=>{if(token===st.token)tryRelease();},CHARGE_S*1000+20);
}
// Удар после полной зарядки. Пока враг умирает (locked) или открыто окно — ждёт (проверка ещё и в таймере кнопки).
function tryRelease(){if(charging()&&chargeCount()>=MAX_SPARKS&&!locked&&hp>0&&!document.querySelector('dialog[open]'))release();}
function release(){
 const item=swordItem(),sparks=chargeCount(),token=++st.token;
 Object.assign(st,{phase:'release',relStart:performance.now(),sparksAt:sparks,count:sparks,base:st.lastPose});st.sparks.length=0;
 powerActive=true;const coreToken=++powerToken;powerReadyAt=Date.now()+REL_S*1000+POWER_COOLDOWN;saveProgress();updatePowerUI();updateButton();run();
 setTimeout(()=>{
  if(token!==st.token||coreToken!==powerToken)return;
  impact(sparks);
  if(!locked&&hp>0){powerStrikeHit(strikeScale(item,sparks));
   window.phantomApi?.echo(()=>echoFx(),0);
   if(settings.animations){const m=$('monster');m.style.setProperty('--power-shake-scale',1.4);m.classList.remove('hit','power-shaken');void m.offsetWidth;m.classList.add('power-shaken');setTimeout(()=>m.classList.remove('power-shaken'),350);}}
 },HIT_S*1000);
 setTimeout(()=>{if(token!==st.token)return;st.phase='idle';st.count=st.sparksAt=0;dimBackground(false);if(coreToken===powerToken){powerActive=false;powerReadyAt=Date.now()+(powerFreeNext?0:POWER_COOLDOWN);powerFreeNext=false;saveProgress();updatePowerUI();}updateButton();},REL_S*1000);
}

// «Мощный удар» с надетым мечом. Без меча — прежний навык.
const originalUsePower=usePower;
usePower=function(){
 if(!swordItem()&&!charging())return originalUsePower.apply(this,arguments);
 renderMana();checkBossTimer();
 if(!powerUnlocked||powerActive||locked||document.querySelector('dialog[open]'))return;
 if(mana<POWER_MANA){showManaWarning($('powerSkill'));return;}if(Date.now()<powerReadyAt)return;
 summon();
};
$('powerSkill').removeEventListener('click',originalUsePower);$('powerSkill').addEventListener('click',()=>usePower());

const originalClearBattle=clearBattle;
clearBattle=function(){reset();st.parts.length=st.dust.length=st.rings.length=st.fxs.length=st.flames.length=0;st.flash=0;return originalClearBattle.apply(this,arguments);};

// ── Кнопка навыка во время зарядки ──
const button=$('powerSkill'),badge=document.createElement('span');badge.className='eclipse-badge';badge.hidden=true;button.append(badge);
function updateButton(){
 const on=charging(),n=chargeCount();
 button.classList.toggle('eclipse-charging',on);button.classList.toggle('eclipse-full',on&&n>=MAX_SPARKS);
 button.style.setProperty('--eclipse-charge',on?n/MAX_SPARKS:0);
 badge.hidden=!on;if(on){const t='✦'+n;if(badge.textContent!==t)badge.textContent=t;}
}
setInterval(()=>{if(charging()&&!swordItem())reset();else{tryRelease();updateButton();}},100);

// ── Отрисовка ──
let canvas=null,ctx=null,raf=0,dpr=1;
function ensureCanvas(){
 const arena=$('arena');if(!canvas||!canvas.isConnected){canvas=document.createElement('canvas');canvas.className='eclipse-fx';ctx=canvas.getContext('2d');arena.append(canvas);}
 const zoom=arena.currentCSSZoom||1,box=arena.getBoundingClientRect(),w=box.width/zoom,h=box.height/zoom;dpr=Math.min(2,window.devicePixelRatio||1);
 const pw=Math.round(w*dpr),ph=Math.round(h*dpr);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
 return {w,h};
}
function run(){if(!raf){st.last=performance.now();raf=requestAnimationFrame(frame);}}
function busy(){return st.phase!=='idle'||st.parts.length||st.dust.length||st.rings.length||st.fxs.length||st.flames.length||st.flash>0;}
function frame(now){
 raf=0;const dt=clamp((now-st.last)/1000,0,.05);st.last=now;
 if(!settings.animations){if(canvas)canvas.hidden=true;if(busy())raf=requestAnimationFrame(frame);return;}
 step(dt,now);draw(now);
 if(busy())raf=requestAnimationFrame(frame);else if(canvas)ctx.clearRect(0,0,canvas.width,canvas.height);
}
// Геометрия в единицах арены: центр врага, размер (u — масштаб относительно сцены вариантов, где враг 132 px).
// Меч висит под полоской здоровья, остриё доходит примерно до середины врага; при нехватке места меч становится меньше.
function geometry(){
 const g=powerStrikeGeometry(),u=Math.max(.6,Math.min(g.w,g.h*1.1)/160),arena=$('arena'),bar=$('hpBar');
 const top=bar?.offsetParent?(bar.getBoundingClientRect().bottom-arena.getBoundingClientRect().top)/(arena.currentCSSZoom||1)+10:10;
 const room=Math.max(90,g.cy+g.h*.05-top),scale=Math.min(.26*u,room/(SH||886));
 return {...g,u,top,scale,ground:g.cy+g.h*.42};
}
function pose(now,g){
 // Размер меча считается по месту под полоской здоровья, а висит он вдвое выше этого места (над врагом), но не выше края арены.
 const t=(now-st.start)/1000,u=g.u,pommel=((SH||886)-HOLE.y)*g.scale,low=g.top+pommel;
 const base=Math.max(pommel+8,g.cy-2*(g.cy-low));
 // За время зарядки меч поднимается всё быстрее (ease.in) и к концу мелко дрожит, будто набирает разгон.
 const q=clamp(t/CHARGE_S),rise=clamp(base-pommel-6,0,46*u)*q*q,shiver=q*q*1.6*u;
 const hy=base-rise+Math.sin(now/500)*3*u*(1-q)+rnd(-shiver,shiver);
 const p={x:g.cx+rnd(-shiver,shiver),y:hy,angle:Math.PI,scale:g.scale,alpha:1};
 if(t<SUMMON_S){const k=ease.out(t/SUMMON_S);p.alpha=k;p.y-=14*u*(1-k);}
 return p;
}
function spawnSpark(i,now,g){
 // искра i прилетает ровно в момент i/5 с от призыва, поэтому счётчик и картинка совпадают
 const arrive=st.start+i/SPARK_RATE*1000,dur=Math.max(.3,(arrive-now)/1000);
 st.sparks.push({r0:rnd(110,170)*g.u,a0:rnd(0,7),w:rnd(2.5,4)*(Math.random()<.5?-1:1),squash:.8,dur,p:0,trail:[]});
}
function sparkPos(s){const e=ease.quadIn(clamp(s.p)),r=s.r0*(1-e),a=s.a0+s.w*s.p;return [st.hole.x+Math.cos(a)*r,st.hole.y+Math.sin(a)*r*s.squash];}
// Разлёт частиц из точки (размеры, скорости и гравитация умножаются на масштаб u).
// kind: 'line' — раскалённый штрих (уголёк); 'kt' — текстура Kenney: fam 'flame' (flame_01–06) или 'smoke' (blackSmoke).
function spray(x,y,n,o,u){for(let i=0;i<n;i++){const a=o.a0!=null?rnd(o.a0,o.a1):rnd(0,7),v=rnd(o.vmin??60,o.vmax??300)*u;
 st.parts.push({x:x+rnd(-1,1)*(o.jx||0)*u,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:0,max:rnd(o.lmin??.45,o.life??1),drag:o.drag??2.2,grav:(o.grav||0)*u,
  kind:o.kind||'line',size:rnd(1,2.6)*Math.min(1.6,u),trail:[],sz:rnd(o.szMin??10,o.szMax??22)*u,grow:o.grow||0,color:o.color||null,add:o.add??true,amax:o.alpha??1,align:o.align,rot:rnd(0,7),
  name:o.fam==='smoke'?'blackSmoke0'+[0,3,6,9][Math.floor(Math.random()*4)]:o.fam==='flame'?'flame_0'+(1+Math.floor(Math.random()*6)):null});}}
function ring(x,y,o){st.rings.push({x,y,r:o.r??8,vr:o.vr??420,life:0,max:o.max??.6,w:o.w??4,squash:o.squash??1,color:o.color??'255,214,120'});}
// Нарезанный эффект, который вспыхивает, растёт s0→s1 и гаснет.
function addFx(o){st.fxs.push({life:0,max:1,spin:0,hold:.25,rot:rnd(0,7),...o});}
// Нарезанная картинка: w — ширина, высота по пропорциям картинки, sy — сплющивание по вертикали (для земли).
function tex(name,x,y,w,o={}){const t=TEX[name],a=o.alpha??1;if(!t||w<=0||a<=0)return;const h=w*t.height/t.width;
 ctx.save();ctx.globalAlpha=Math.min(1,a);ctx.globalCompositeOperation='lighter';ctx.translate(x,y);ctx.scale(1,o.sy??1);ctx.rotate(o.rot||0);ctx.drawImage(t,-w/2,-h/2,w,h);ctx.restore();}
// Удар «Огненный взрыв» (вариант 2 из divine-sword-impact-variants.html): огненный шар, языки пламени во все стороны,
// столб дыма вверх, раскалённые угли разлетаются и падают, под врагом — обугленные светящиеся трещины.
// Чем больше искр набрано, тем крупнее шар и тем больше огня и углей.
function impact(sparks){
 if(!settings.animations)return;const g=st.geo||geometry(),u=g.u,x=g.cx,y=g.cy,k=.6+.4*sparks/MAX_SPARKS;
 st.flash=.45;st.shake=10*u;
 addFx({tex:'orb',x,y,s0:40*u,s1:250*u*k,max:.55,hold:.15,spin:1.5});
 addFx({tex:'cracks',x,y:g.ground,s0:60*u,s1:300*u,sy:.4,max:2.2,hold:.5,rot:0});
 spray(x,y,Math.round(36*k),{kind:'kt',fam:'flame',vmin:80,vmax:260,lmin:.35,life:.75,szMin:34,szMax:70,grow:.8,drag:3,grav:-120,color:'#ff7a1a',align:true},u);
 spray(x,y,14,{kind:'kt',fam:'flame',vmin:40,vmax:140,lmin:.3,life:.55,szMin:26,szMax:46,grow:.5,drag:3,color:'#ffe08a',align:true},u);
 spray(x,y-55*u,10,{kind:'kt',fam:'smoke',a0:-Math.PI*.8,a1:-Math.PI*.2,vmin:40,vmax:100,lmin:1.2,life:1.9,szMin:45,szMax:80,grow:1.6,drag:1,grav:-40,add:false,alpha:.32,jx:20},u);
 spray(x,y,Math.round(40*k),{a0:-Math.PI*.95,a1:-Math.PI*.05,vmin:150,vmax:420,life:1.4,grav:520,drag:.8},u);
 ring(x,g.ground,{squash:.28,vr:520*u,w:5*u,max:.7,color:'255,150,60'});shatter(g);run();
}
// Меч рассыпается звёздной пылью в момент удара: каждая пылинка стоит на месте своего кусочка клинка
// и летит дальше вниз по инерции, с хвостом, потом тормозит и гаснет.
function shatter(g){
 const b=st.base;if(!b||!DUST.length)return;const u=g.u,[hx,hy]=holeForTip(g.cx,g.cy,Math.PI,b.scale),V=650*u;
 for(const d of DUST){const [dx,dy]=rot((d.sx-HOLE.x)*b.scale,(d.sy-HOLE.y)*b.scale,Math.PI);
  st.dust.push({x:hx+dx,y:hy+dy,vx:rnd(-22,22)*u,vy:V*rnd(.55,.95),drag:rnd(2.4,3.4),grav:140*u,life:0,max:rnd(.8,1.4),size:rnd(1.2,2.2)*Math.min(1.6,u),light:d.light,star:Math.random()<.05,trail:[]});}
}
// Копия удара от «Фантомного клинка» — небольшой огненный хлопок.
function echoFx(){if(!settings.animations)return;const g=geometry(),u=g.u;addFx({tex:'orb',x:g.cx,y:g.cy,s0:30*u,s1:120*u,max:.4,hold:.15,spin:1.5});
 spray(g.cx,g.cy,12,{kind:'kt',fam:'flame',vmin:60,vmax:180,lmin:.3,life:.55,szMin:24,szMax:44,grow:.6,drag:3,grav:-100,color:'#c27bff',align:true},u);run();}

function step(dt,now){
 const g=st.geo=geometry();
 if(charging()){
  const p=pose(now,g);st.lastPose=p;st.hole={x:p.x,y:p.y};
  const t=(now-st.start)/1000;while(st.spawned<MAX_SPARKS&&t>=(st.spawned+1)/SPARK_RATE-SPARK_LEAD){st.spawned++;spawnSpark(st.spawned,now,g);}
  const n=chargeCount(now);if(n>st.shown){st.shown=n;st.pulse=1;}st.count=n;
 }
 for(const s of st.sparks){s.p+=dt/s.dur;s.trail.push(sparkPos(s));if(s.trail.length>8)s.trail.shift();}
 st.sparks=st.sparks.filter(s=>s.p<1);
 // Горение клинка: языки пламени рождаются вдоль лезвия и уходят вниз шлейфом; чем сильнее жар, тем их больше и они крупнее.
 const h=heat(now),bp=st.phase==='release'?releasePose(now,g):st.lastPose;
 if(h>0&&bp&&sprite&&!(st.phase==='release'&&(now-st.relStart)/1000>HIT_S)){
  st.flameAcc=(st.flameAcc||0)+dt*(10+90*h);
  const [tx,ty]=tipOf(bp),dx=tx-bp.x,dy=ty-bp.y,len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,u=g.u;
  while(st.flameAcc>=1){st.flameAcc--;const k=rnd(.08,1),side=rnd(-1,1)*5*bp.scale/.26,v=rnd(40,110)*u*(.5+h);
   st.flames.push({x:bp.x+dx*k-uy*side,y:bp.y+dy*k+ux*side,vx:ux*v+rnd(-12,12)*u,vy:uy*v+rnd(-12,12)*u,life:0,max:rnd(.3,.55)*(.7+h*.5),size:rnd(20,36)*u*(.5+h*.8),tex:'flame_0'+(1+Math.floor(Math.random()*6)),hot:Math.random()});}
 }
 for(const f of st.flames){f.life+=dt;f.x+=f.vx*dt;f.y+=f.vy*dt;}st.flames=st.flames.filter(f=>f.life<f.max);
 for(const f of st.fxs)f.life+=dt;st.fxs=st.fxs.filter(f=>f.life<f.max);
 for(const p of st.parts){p.life+=dt;const k=Math.exp(-(p.drag??2.2)*dt);p.vx*=k;p.vy=p.vy*k+(p.grav||0)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.spin)p.rot+=p.spin*dt;p.trail.push([p.x,p.y]);if(p.trail.length>5)p.trail.shift();}
 st.parts=st.parts.filter(p=>p.life<p.max);
 for(const p of st.dust){p.life+=dt;const k=Math.exp(-p.drag*dt);p.vx*=k;p.vy=p.vy*k+p.grav*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.trail.push([p.x,p.y]);if(p.trail.length>4)p.trail.shift();}
 st.dust=st.dust.filter(p=>p.life<p.max);
 for(const r of st.rings){r.life+=dt;r.r+=r.vr*dt*(1-r.life/r.max);}st.rings=st.rings.filter(r=>r.life<r.max);
 st.flash=Math.max(0,st.flash-dt*2.2);st.shake=Math.max(0,st.shake-dt*30);st.pulse=Math.max(0,st.pulse-dt*4);
}
// Жар клинка 0…1: растёт за время зарядки, держится до удара и быстро остывает после него.
function heat(now){
 if(charging())return clamp((now-st.start)/1000/CHARGE_S);
 if(st.phase==='release'){const t=(now-st.relStart)/1000;return 1-seg(t,HIT_S,HIT_S+.35);}
 return 0;
}
function tipOf(p){const [dx,dy]=rot((TIP.x-HOLE.x)*p.scale,(TIP.y-HOLE.y)*p.scale,p.angle);return [p.x+dx,p.y+dy];}
function releasePose(now,g){
 const t=(now-st.relStart)/1000,b=st.base||pose(now,g),lift=ease.out(seg(t,0,.18)),drop=ease.in(seg(t,.18,HIT_S));
 const [hx,hy]=holeForTip(g.cx,g.cy,Math.PI,b.scale);
 return {...b,y:lerp(b.y-24*g.u*lift,hy,drop),x:lerp(b.x,hx,drop),alpha:t<HIT_S||!settings.animations?1-seg(t,1,REL_S):0};
}
function drawSword(p,glow){
 if(!sprite)return;ctx.save();ctx.globalAlpha=clamp(p.alpha);ctx.translate(p.x,p.y);ctx.rotate(p.angle);
 ctx.shadowColor='rgba(255,196,70,.95)';ctx.shadowBlur=glow;ctx.drawImage(sprite,-HOLE.x*p.scale,-HOLE.y*p.scale,SW*p.scale,SH*p.scale);ctx.restore();
}
function drawHole(p){
 if(!sprite)return;const q=st.count/MAX_SPARKS,r=24*p.scale*(1+q*.6)*(1+st.pulse*.25),a=clamp(p.alpha);
 ctx.save();ctx.globalAlpha=a;ctx.globalCompositeOperation='lighter';
 const R=r*(2.4+q*2.2+st.pulse*.8),gr=ctx.createRadialGradient(p.x,p.y,r*.6,p.x,p.y,R);
 gr.addColorStop(0,`rgba(255,215,120,${.55+q*.4})`);gr.addColorStop(.4,`rgba(255,170,40,${.22+q*.25})`);gr.addColorStop(1,'rgba(255,150,0,0)');
 ctx.fillStyle=gr;ctx.beginPath();ctx.arc(p.x,p.y,R,0,7);ctx.fill();ctx.globalCompositeOperation='source-over';
 ctx.fillStyle='#000';ctx.beginPath();ctx.arc(p.x,p.y,r,0,7);ctx.fill();
 ctx.globalCompositeOperation='lighter';ctx.lineWidth=1.4+q*1.2;const t=performance.now()/250;
 ctx.strokeStyle=`rgba(255,230,160,${.7+q*.3})`;ctx.beginPath();ctx.arc(p.x,p.y,r*1.05,t,t+2.2);ctx.stroke();
 ctx.strokeStyle=`rgba(255,190,70,${.4+q*.4})`;ctx.beginPath();ctx.arc(p.x,p.y,r*1.18,-t*1.3,-t*1.3+1.4);ctx.stroke();
 ctx.restore();
}
function drawSpark(s){
 const t=s.trail;if(t.length<2)return;ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
 for(let i=1;i<t.length;i++){const k=i/t.length;ctx.strokeStyle=`rgba(255,${190+k*50|0},${90+k*90|0},${k*.9})`;ctx.lineWidth=.6+k*1.8;ctx.beginPath();ctx.moveTo(t[i-1][0],t[i-1][1]);ctx.lineTo(t[i][0],t[i][1]);ctx.stroke();}
 ctx.restore();const [x,y]=t[t.length-1];
 // голова искры — четырёхлучевая звезда из короны затмения
 if(TEX.star){tex('star',x,y,(18+Math.sin(s.p*20)*3)*Math.min(1.5,st.geo?.u||1),{rot:s.p*3});return;}
 ctx.save();ctx.globalCompositeOperation='lighter';const gr=ctx.createRadialGradient(x,y,0,x,y,6);gr.addColorStop(0,'rgba(255,245,200,1)');gr.addColorStop(.35,'rgba(255,200,80,.7)');gr.addColorStop(1,'rgba(255,160,0,0)');
 ctx.fillStyle=gr;ctx.beginPath();ctx.arc(x,y,6,0,7);ctx.fill();ctx.restore();
}
function draw(now){
 const {w,h}=ensureCanvas(),g=st.geo,u=g.u;canvas.hidden=false;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 if(st.shake>0)ctx.translate(rnd(-st.shake,st.shake)*.5,rnd(-st.shake,st.shake)*.5);
 let p=null;
 if(charging())p=st.lastPose;else if(st.phase==='release')p=releasePose(now,g);
 if(p&&st.phase==='release')st.hole={x:p.x,y:p.y};
 // ореол затмения за чёрной дырой: растёт с каждой искрой, гаснет в момент удара
 if(p){const rt=(now-st.relStart)/1000,a=charging()?clamp(p.alpha):1-seg(rt,.3,HIT_S+.06);
  tex('halo',p.x,p.y,(46+st.count/MAX_SPARKS*85)*(1+st.pulse*.12)*p.scale/.26,{rot:now/1000*.35,alpha:(.35+st.count/MAX_SPARKS*.65)*a});}
 for(const s of st.sparks)drawSpark(s);
 const hk=heat(now);
 if(p){drawSword(p,6+st.count/MAX_SPARKS*25+st.pulse*10);
  if(hk>0&&hot){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=clamp(p.alpha)*hk*(.75+.25*Math.sin(now/45));ctx.translate(p.x,p.y);ctx.rotate(p.angle);
   ctx.shadowColor='rgba(255,110,20,.9)';ctx.shadowBlur=8+hk*22;ctx.drawImage(hot,-HOLE.x*p.scale,-HOLE.y*p.scale,SW*p.scale,SH*p.scale);ctx.restore();}}
 // каждый язык — цветное пламя и поверх него светлая сердцевина поменьше
 for(const f of st.flames){const k=f.life/f.max,a=Math.min(1,k*6)*(1-k),rotation=Math.atan2(f.vx,-f.vy),s=f.size*(1+k*.6);
  window.fxTextures?.draw(ctx,f.tex,f.x,f.y,s,{color:f.hot>.5?'#ff9a2a':'#ff4a10',alpha:a,rotation,additive:true});
  window.fxTextures?.draw(ctx,f.tex,f.x,f.y,s*.6,{color:'#ffe9a8',alpha:a*.8,rotation,additive:true});}
 if(p)drawHole(p);
 for(const f of st.fxs){const k=f.life/f.max;tex(f.tex,f.x,f.y,lerp(f.s0,f.s1,ease.out(k)),{rot:f.rot+f.spin*f.life,sy:f.sy,alpha:Math.min(1,k/.08)*(1-seg(k,f.hold,1))});}
 // текстуры Kenney: сначала дым обычным смешиванием (иначе он стал бы светлым), потом огонь сложением света
 for(const add of [false,true])for(const q of st.parts){if(q.kind!=='kt'||q.add!==add)continue;const k=q.life/q.max;
  window.fxTextures?.draw(ctx,q.name,q.x,q.y,q.sz*(1+q.grow*k),{color:q.color,alpha:(1-k)*q.amax*Math.min(1,k*8),rotation:q.align?Math.atan2(q.vx,-q.vy):q.rot,additive:add});}
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
 for(const q of st.parts){const a=1-q.life/q.max;if(q.kind==='kt')continue;ctx.strokeStyle=`rgba(255,${200+a*40|0},120,${a})`;ctx.lineWidth=q.size;ctx.beginPath();q.trail.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();}
 // звёздная пыль клинка: первые доли секунды белая, потом золотая
 for(const d of st.dust){const k=d.life/d.max,a=Math.min(1,d.life*10+.5)*(1-k*k)*.6,wt=1-clamp(d.life/.12);
  if(d.star){ctx.restore();tex('star',d.x,d.y,12*Math.min(1.5,u),{rot:d.life*2,alpha:a});ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';continue;}
  const gg=lerp(210+d.light/255*40,255,wt)|0,b=lerp(120+d.light/255*110,245,wt)|0;ctx.strokeStyle=`rgba(255,${gg},${b},${a})`;ctx.lineWidth=d.size*.7;
  ctx.beginPath();d.trail.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();}
 for(const r of st.rings){const a=1-r.life/r.max;ctx.strokeStyle=`rgba(${r.color},${a})`;ctx.lineWidth=r.w*a+.5;ctx.beginPath();ctx.ellipse(r.x,r.y,Math.max(0,r.r),Math.max(0,r.r*r.squash),0,0,7);ctx.stroke();}
 ctx.restore();
 if(st.flash>0){ctx.fillStyle=`rgba(255,240,205,${st.flash*.4})`;ctx.fillRect(0,0,w,h);}
 // бонус к урону над мечом во время зарядки
 if(p&&charging()){const b=st.count*perSpark(swordItem());ctx.save();ctx.globalAlpha=clamp(p.alpha);ctx.font=`800 ${Math.round(15*Math.min(1.4,u))}px system-ui,sans-serif`;ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#1a1000';
  const text='+'+b.toLocaleString('ru-RU')+'%';ctx.textAlign='left';ctx.textBaseline='middle';
  const tx=Math.min(w-ctx.measureText(text).width-8,p.x+34*p.scale/.17),ty=p.y;
  ctx.strokeText(text,tx,ty);ctx.fillStyle=st.count>=MAX_SPARKS?'#ffe28a':'#ff9a2a';ctx.fillText(text,tx,ty);ctx.restore();}
}

// ── Описание эффекта в подсказке предмета и в «Характеристиках» ──
const ICON='<svg viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="eclipse-icon-glow"><stop offset=".3" stop-color="#ffe7a0"/><stop offset=".62" stop-color="#ff9a2a" stop-opacity=".55"/><stop offset="1" stop-color="#ff9a2a" stop-opacity="0"/></radialGradient></defs><circle cx="20" cy="20" r="19.5" fill="url(#eclipse-icon-glow)"/><circle cx="20" cy="20" r="8.6" fill="#000"/><path d="M11.2 17.4a9.4 9.4 0 0 1 14.6-5.6" stroke="#fff3c4" stroke-width="1.7" fill="none" stroke-linecap="round"/><path d="M28.6 23.6a9.4 9.4 0 0 1-6.2 5.4" stroke="#ffc35a" stroke-width="1.3" fill="none" stroke-linecap="round"/><circle cx="5.5" cy="9" r="1.4" fill="#ffd36a"/><circle cx="34.5" cy="31" r="1.2" fill="#ffd36a"/><circle cx="33" cy="7" r="1" fill="#fff8de"/><circle cx="7" cy="32" r=".9" fill="#fff8de"/></svg>';
window.uniqueEffectView=function(item){
 if(item?.uniqueEffect!==EFFECT)return null;
 const box=document.createElement('div');box.className='unique-effect';
 box.innerHTML=`<span class="unique-effect-icon">${ICON}</span><div><b class="unique-effect-name">Падение звезды</b><p>Мощный удар призывает клинок над врагом. За <b>${CHARGE_S} ${CHARGE_S%10===1&&CHARGE_S%100!==11?'секунду':CHARGE_S%10>=2&&CHARGE_S%10<=4&&(CHARGE_S%100<10||CHARGE_S%100>=20)?'секунды':'секунд'}</b> он втягивает искры и сам обрушивается на врага, нанося дополнительно до <span class="unique-effect-damage">${(MAX_SPARKS*perSpark(item)).toLocaleString('ru-RU')}%</span> урона мощного удара.</p></div>`;
 return box;
};

const style=document.createElement('style');
style.textContent=`
.eclipse-fx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:11}
.eclipse-dim{position:absolute;inset:0;z-index:0;pointer-events:none;border-radius:inherit;opacity:0;transition:opacity .9s ease;-webkit-backdrop-filter:grayscale(1) brightness(.45);backdrop-filter:grayscale(1) brightness(.45);box-shadow:inset 0 0 140px #000c}
.eclipse-dim.on{opacity:1;transition:opacity ${CHARGE_S}s linear}
.unique-effect{display:flex;gap:10px;align-items:flex-start;margin:2px 0 12px;padding:9px 11px;border-radius:10px;background:linear-gradient(135deg,#2d1c0799,#0c0a1499);border:1px solid #ffb84a55;text-align:left}
.unique-effect-icon{flex:0 0 36px;height:36px;filter:drop-shadow(0 0 6px #ffb84a99)}
.unique-effect-icon svg{display:block;width:100%;height:100%}
.unique-effect-name{display:block;font-size:13px;color:#ffd36a;letter-spacing:.02em}
.unique-effect p{margin:3px 0 0!important;font-size:12px!important;line-height:1.45;color:#f1e6cc;font-style:normal}
.unique-effect p b{color:#ffe08a}
.unique-effect .unique-effect-damage{color:#ff9a2a;font-weight:900;font-size:1.15em;text-shadow:0 0 8px #ff7a0066}
.character-effect .unique-effect{margin:8px 0 0}
#powerSkill.eclipse-charging{box-shadow:0 0 calc(4px + 16px*var(--eclipse-charge,0)) #ffb84a,inset 0 0 0 2px #ffcf6a}
#powerSkill.eclipse-charging.mana-insufficient{filter:none}
#powerSkill.eclipse-full{animation:eclipse-full 1s ease-in-out infinite}
@keyframes eclipse-full{50%{box-shadow:0 0 26px #ffd36a,inset 0 0 0 2px #fff0b8}}
#powerSkill .eclipse-badge{position:absolute;left:50%;bottom:2px;translate:-50% 0;padding:0 5px;border-radius:7px;background:#1a0f02dd;color:#ffb44a;font:800 11px/15px system-ui,sans-serif;pointer-events:none;white-space:nowrap;z-index:3}
`;
document.head.append(style);
})();
