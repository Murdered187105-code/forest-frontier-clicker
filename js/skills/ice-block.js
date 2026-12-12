// Навык «Ледяная глыба» (магия). За 20 маны враг постепенно замерзает на 40 секунд и застывает в позе получения урона (его анимация останавливается).
// Пока он во льду, урон навыков магии (Огненный шар, Острошип, Грозовое облако, Круг арканы) не наносится, а копится:
// модули этих навыков перед ударом спрашивают iceBlockApi.absorb(...). От каждого такого удара лёд трескается.
// Лёд взрывается и наносит всё накопленное одним ударом в двойном размере: через 40 секунд, после 10 ударов магией,
// когда до конца боя с боссом остаётся 2 секунды (и применить навык при меньшем остатке нельзя) — или сразу, как только
// накопленного урона хватает, чтобы убить врага. Голубой участок на полоске здоровья показывает урон, который будет нанесён.
// Вид — вариант 3 «Иней» (variants/ice-block-variants.html): глыбы нет, врага покрывает корка инея; трещины и иней
// обрезаются по силуэту врага и за его пределы не выходят. Снег и искры — текстуры Kenney из fx-textures.js.
(()=>{
const KEY='forest-frontier-ice-block-v1',NAME='Ледяная глыба',INDEX=16,SLOT=17;
const MANA_COST=20,DURATION=40000,MAX_HITS=10,BOSS_MARGIN=2000,MULT=2,FREEZE_MS=900;
const ICE='#bfe8ff',SHARD='rgba(225,244,255,.85)';
const ICON=`<img class="ice-block-icon" src="assets/ice-block-icon.webp" alt="" aria-hidden="true" draggable="false">`;

let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{};}catch{}
let unlocked=saved.unlocked===true;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({unlocked}));}catch{}};
const secs=ms=>String(Math.round(ms/100)/10).replace('.',',');
// Во сколько раз взрыв умножает накопленный урон: MULT × сила навыка (прокачка за золото, очки талантов, звёзды предметов).
const T=key=>window.skillTalents?.rank(key)||0;// таланты навыка — skill-talents.js
const manaCost=()=>MANA_COST-T('ice_mana'),manaText=()=>String(manaCost()),duration=()=>DURATION+T('ice_long')*2000,maxHits=()=>MAX_HITS+T('ice_hits');
const mult=()=>MULT*(1+T('ice_power')*.1)*(window.skillTalents?.boss('ice_boss',.2)??1)*(window.skillPower?.(INDEX)??1),xMult=()=>String(Math.round(mult()*100)/100).replace('.',',');

const style=document.createElement('style');
style.textContent=`
.ice-block-icon{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover}
#iceBlockSkill .ice-block-icon{position:absolute;inset:3px;width:calc(100% - 6px);height:calc(100% - 6px);pointer-events:none}
#iceBlockSkill:not(.skill-unlocked) .ice-block-icon{opacity:.4;filter:grayscale(.6)}
#iceBlockSkill.ice-on .ice-block-icon{opacity:.4}
#iceBlockSkill.mana-insufficient:not(.ice-on) .ice-block-icon{filter:saturate(.4) brightness(.7)}
#iceBlockSkill .ice-time{position:absolute;inset:0;display:grid;place-items:center;font-size:18px;font-weight:700;color:#fff;pointer-events:none;text-shadow:0 1px 5px #000,0 0 5px #000;z-index:3}
#iceBlockSkill.ice-on::before{content:'';position:absolute;inset:-2px;border-radius:50%;background:conic-gradient(from 0deg,#8fd8ff 0deg var(--cooldown-angle),#8fd8ff22 var(--cooldown-angle) 360deg);mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));pointer-events:none;z-index:2}
#iceBlockSkill .skill-number,#iceBlockSkill .skill-mana-cost{z-index:4}
#iceBlockSkill.ice-on{box-shadow:0 0 14px #6ac8ff99,inset 0 0 10px #bfe8ff}
.skill-bar .skill-slot.ice-on{filter:none}
/* Замёрзший враг: анимация стоит, цвет постепенно уходит в голубой */
#monster.ice-frozen>svg:not(.slash-effect),#monster.ice-frozen>svg:not(.slash-effect) *{animation-play-state:paused!important}
#monster.ice-frozen>svg:not(.slash-effect){transition:filter .9s ease-out;filter:grayscale(.5) sepia(.85) hue-rotate(165deg) saturate(1.8) brightness(1.16)}
#iceBlockBack,#iceBlockFront{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}
#iceBlockFront{z-index:1}
/* Участок полоски здоровья, который снесёт взрыв льда */
/* Вид «Трещины» (вариант 3 из variants/ice-bar-variants.html): светлый лёд со скруглением как у заливки (#fill — радиус берёт
   showPending), трещины проступают и лёд разгорается по мере накопления ударов (--charge = hits / maxHits), удар — вспышка .hit. */
/* z-index 1: над заливкой #fill (тоже 1, но лёд позже в разметке), под цифрой здоровья .hp-value (2). */
#hpBar .ice-pending{position:absolute;top:0;bottom:0;z-index:1;pointer-events:none;overflow:hidden;border-radius:7px 14px 14px 7px;background:linear-gradient(180deg,#e6f8ff 0%,#a8defa 25%,#6cbaea 70%,#4a9fd8 100%);box-shadow:inset 0 0 0 1px #ffffffaa,0 0 10px #7fd0ff88}
#hpBar .ice-pending::before,#hpBar .ice-pending::after{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none}
#hpBar .ice-pending::before{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='26' viewBox='0 0 90 26'%3E%3Cg fill='none' stroke='%23ffffff' stroke-width='1.3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M0 9L12 13 20 6 31 11 38 3M20 6 24 0M31 11 34 22 46 18 55 24M46 18 52 8 63 11 70 2M63 11 68 20 80 16 90 19M80 16 84 6'/%3E%3C/g%3E%3C/svg%3E") 0 0/90px 100% repeat-x;opacity:calc(.25 + var(--charge,0)*.75);filter:drop-shadow(0 0 2px #e8f8ff) drop-shadow(0 0 4px #7fd0ff)}
#hpBar .ice-pending::after{background:radial-gradient(ellipse at 50% 50%,#ffffff66,transparent 70%);opacity:calc(var(--charge,0)*.9);animation:ice-pending 1s ease-in-out infinite alternate}
@keyframes ice-pending{to{opacity:calc(var(--charge,0)*.35)}}
#hpBar .ice-pending.hit{animation:ice-pending-hit .3s ease-out}
@keyframes ice-pending-hit{40%{filter:brightness(1.6)}}
.float.ice-float{color:#bfe8ff!important;font-size:40px!important;text-shadow:0 1px 3px #000,0 0 10px #2aa8ff!important}
.float.ice-absorb{color:#bfe8ff!important;font-size:20px!important;opacity:.95}
.talent-skill-icon .ice-block-icon,.detail-root .ice-block-icon{width:100%;height:100%;pointer-events:none}
#talentTreeContent .detail-root>.ice-block-icon{flex:none;margin:0}
/* В подземелье: лёд на полосе брони (.ice-armor — над бронёй .dg-armor, z 3, под её числами .dg-armor-value, z 5). Если взрыв
   снесёт всю броню, она заранее скрывается (#hpBar.ice-armor-gone): видна полоска здоровья, её число и лёд на здоровье. */
#hpBar .ice-pending.ice-armor{z-index:4}
#hpBar.ice-armor-gone .dg-armor,#hpBar.ice-armor-gone .dg-armor-value{opacity:0;transition:opacity .2s}
#hpBar.dg-armored.ice-armor-gone #health{visibility:visible}
@media (prefers-reduced-motion:reduce){#hpBar .ice-pending,#hpBar .ice-pending::after{animation:none}}
`;
document.head.append(style);

// ── Кнопка навыка (запас и слоты панели ведёт skill-dock.js) ──
const button=document.createElement('button');button.type='button';button.className='skill-slot';button.id='iceBlockSkill';
button.innerHTML=`${ICON}<span class="skill-placeholder ice-time"></span><span class="skill-placeholder skill-empty-mark" aria-hidden="true">+</span><span class="skill-number">${SLOT}</span><span class="skill-mana-cost" aria-label="Стоимость: ${MANA_COST} маны">${MANA_COST}</span>`;
document.querySelector('.skill-bar').append(button);

// ── Два полотна в арене: сияние и лёд на земле — под врагом, иней, трещины и снег — над ним (но под надписями) ──
const arena=$('arena'),monster=$('monster');
const back=document.createElement('canvas');back.id='iceBlockBack';back.setAttribute('aria-hidden','true');arena.insertBefore(back,monster);
const front=document.createElement('canvas');front.id='iceBlockFront';front.setAttribute('aria-hidden','true');arena.append(front);
const bg=back.getContext('2d'),fg=front.getContext('2d'),layer=document.createElement('canvas'),lg=layer.getContext('2d');
const pending=document.createElement('div');pending.className='ice-pending';pending.hidden=true;$('hpBar').append(pending);
// Лёд на полосе брони босса подземелья (dungeonApi.armorLeft): та часть брони, которую снесёт взрыв.
const armorPending=document.createElement('div');armorPending.className='ice-pending ice-armor';armorPending.hidden=true;$('hpBar').append(armorPending);
function hidePending(){pending.hidden=true;armorPending.hidden=true;$('hpBar').classList.remove('ice-armor-gone');}
const TAU=Math.PI*2,rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k,easeOut=k=>1-(1-k)**3,pick=a=>a[Math.floor(Math.random()*a.length)];
const PUFF=['whitePuff00','whitePuff05','whitePuff10'],SP=['spark_01','spark_04'];
const preload=()=>window.fxTextures?.preload(...PUFF,...SP);
const tex=(g,n,x,y,s,o)=>window.fxTextures?.draw(g,n,x,y,s,o);
const quietFx=()=>!settings.animations||matchMedia('(prefers-reduced-motion: reduce)').matches;
const enemySprite=()=>document.querySelector('#monster > svg:not(.slash-effect)')||monster;
const zoomOf=()=>arena.currentCSSZoom||1;
// Враг в пикселях арены (без её масштаба): рамка, центр и линия земли.
function readEnemy(){
 const zoom=zoomOf(),box=arena.getBoundingClientRect(),r=enemySprite().getBoundingClientRect();
 const x=(r.left-box.left)/zoom,y=(r.top-box.top)/zoom,w=r.width/zoom,h=r.height/zoom;
 return {x,y,w,h,cx:x+w/2,cy:y+h/2,ground:y+h,k:clamp(Math.max(w,h)/240,.6,1.6)};
}
function fit(canvas,g){
 const zoom=zoomOf(),box=arena.getBoundingClientRect(),w=box.width/zoom,h=box.height/zoom,pw=Math.round(w*zoom),ph=Math.round(h*zoom);
 if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
 g.setTransform(zoom,0,0,zoom,0,0);g.clearRect(0,0,w,h);
}
function glow(g,x,y,r,rgb,a){if(r<=0||a<=0)return;const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,`rgba(${rgb},${Math.min(1,a)})`);gr.addColorStop(1,`rgba(${rgb},0)`);g.save();g.globalCompositeOperation='lighter';g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();g.restore();}
const snowflake=(g,x,y,r,rot)=>{g.save();g.translate(x,y);g.rotate(rot);g.beginPath();for(let i=0;i<3;i++){const a=i*Math.PI/3,c=Math.cos(a)*r,s=Math.sin(a)*r;g.moveTo(-c,-s);g.lineTo(c,s);for(const k of [-1,1]){const bx=c*.55*k,by=s*.55*k;g.moveTo(bx,by);g.lineTo(bx+Math.cos(a+k*.9)*r*.3*k,by+Math.sin(a+k*.9)*r*.3*k);g.moveTo(bx,by);g.lineTo(bx+Math.cos(a-k*.9)*r*.3*k,by+Math.sin(a-k*.9)*r*.3*k);}}g.stroke();g.restore();};
function zig(x0,y0,x1,y1,rough,depth){let pts=[[x0,y0],[x1,y1]];for(let d=0;d<depth;d++){const n=[];for(let i=0;i<pts.length-1;i++){const [ax,ay]=pts[i],[bx,by]=pts[i+1];n.push(pts[i],[(ax+bx)/2+rnd(-rough,rough),(ay+by)/2+rnd(-rough,rough)]);}n.push(pts[pts.length-1]);pts=n;rough*=.55;}return pts;}

// ── Состояние ──
// on — враг во льду; until — когда лёд растает; hits и stored — удары магией и накопленный ими урон (в обычных единицах урона);
// cracks — трещины в долях рамки врага (−0,5…0,5), чтобы они ложились на любого врага.
let on=false,until=0,t0=0,hits=0,stored=0,serial=0,castMax=0,raf=0,last=0,time=0,melt=0,flash=0,hitFx=null,layerDirty=true;
const cracks=[],parts=[],shards=[],rings=[],paused=new Set();
const FLAKES=Array.from({length:9},(_, i)=>({a:i*2.4,r:.1+((i*37)%40)/170,s:.03+(i%3)*.012,rot:i}));
// Сколько времени осталось до конца боя с боссом: лесной босс — bossDeadline, подземелье — таймер попытки.
function bossLeft(){
 if(window.dungeonApi?.active?.())return window.dungeonApi.timeLeft?.()??Infinity;
 return isTimedBoss()&&bossDeadline?bossDeadline-Date.now():Infinity;
}
// Урон, который дойдёт до здоровья: в подземелье часть удара сначала принимает броня.
function toHealth(damage){
 const a=window.dungeonApi?.armorLeft?.();if(!a)return damage;
 const onArmor=damage*a.rate;return onArmor<=a.armor?0:(onArmor-a.armor)/a.rate;
}
const health=()=>hp*10**hpExp;
const lethal=()=>stored>0&&toHealth(stored*mult())>=health();

// Силуэт врага для обрезки инея и трещин. Враг — <svg>: с картинкой внутри (берём саму картинку) или нарисованный
// (превращаем его разметку в картинку). Пока картинка грузится или враг собран из частей — обрезка по овалу.
let maskFor=null,maskImg=null;
function silhouette(){
 const svg=enemySprite();if(svg===maskFor)return maskImg;
 maskFor=svg;maskImg=null;layerDirty=true;
 if(!(svg instanceof SVGElement))return null;
 const images=svg.querySelectorAll('image'),img=new Image();
 if(images.length>1)return null;
 if(images.length===1)img.src=images[0].getAttribute('href')||images[0].getAttributeNS('http://www.w3.org/1999/xlink','href')||'';
 else{const copy=svg.cloneNode(true),r=svg.getBoundingClientRect();copy.querySelectorAll('.slash-effect').forEach(n=>n.remove());copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.setAttribute('width',Math.max(1,Math.round(r.width)));copy.setAttribute('height',Math.max(1,Math.round(r.height)));copy.removeAttribute('class');copy.removeAttribute('style');
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(copy));}
 img.onload=()=>{if(maskFor===svg&&img.naturalWidth){maskImg=img;layerDirty=true;}};
 return null;
}
// Слой инея и трещин в размере врага, обрезанный по его силуэту: за модель врага ничего не выходит.
function renderLayer(e){
 const w=Math.max(8,Math.round(e.w)),h=Math.max(8,Math.round(e.h));if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h;}
 lg.setTransform(1,0,0,1,0,0);lg.globalCompositeOperation='source-over';lg.clearRect(0,0,w,h);
 // иней: белеет от краёв к середине
 const m=Math.max(w,h),gr=lg.createRadialGradient(w/2,h/2,m*.12,w/2,h/2,m*.62);gr.addColorStop(0,'rgba(235,248,255,0)');gr.addColorStop(1,'rgba(235,248,255,.6)');lg.fillStyle=gr;lg.fillRect(0,0,w,h);
 lg.strokeStyle='rgba(240,251,255,.9)';lg.lineWidth=Math.max(1,m*.006);lg.lineCap='round';
 for(const f of FLAKES)snowflake(lg,w/2+Math.cos(f.a)*f.r*w*1.3,h/2+Math.sin(f.a)*f.r*h*.9,f.s*m,f.rot);
 // трещины от ударов магией
 lg.lineJoin='round';
 for(const [lw,col] of [[m*.022,'rgba(190,230,255,.3)'],[Math.max(1.2,m*.007),'rgba(255,255,255,.95)']]){lg.strokeStyle=col;lg.lineWidth=lw;lg.beginPath();for(const lines of cracks)for(const l of lines)l.forEach(([x,y],i)=>i?lg.lineTo(w/2+x*w,h/2+y*h):lg.moveTo(w/2+x*w,h/2+y*h));lg.stroke();}
 lg.globalCompositeOperation='destination-in';
 const mask=silhouette();
 if(mask){const s=Math.min(w/mask.naturalWidth,h/mask.naturalHeight),mw=mask.naturalWidth*s,mh=mask.naturalHeight*s;lg.drawImage(mask,(w-mw)/2,(h-mh)/2,mw,mh);}
 else{lg.fillStyle='#000';lg.beginPath();lg.ellipse(w/2,h/2,w*.42,h*.44,0,0,TAU);lg.fill();}
 lg.globalCompositeOperation='source-over';layerDirty=false;
}
function burst(e,n,power){
 if(quietFx())return;
 for(let i=0;i<n&&shards.length<120;i++){const a=rnd(0,TAU),v=rnd(120,400)*power*e.k,s=rnd(6,15)*e.k*(.6+power*.5),k=3+Math.floor(rnd(0,2)),pts=Array.from({length:k},(_, j)=>{const b=j/k*TAU+rnd(-.4,.4);return [Math.cos(b)*s*rnd(.6,1),Math.sin(b)*s*rnd(.6,1)];});
  shards.push({x:e.cx+rnd(-.2,.2)*e.w,y:e.cy+rnd(-.2,.2)*e.h,vx:Math.cos(a)*v,vy:Math.sin(a)*v-120*power*e.k,rot:rnd(0,TAU),vr:rnd(-8,8),age:0,life:rnd(.6,1.1),pts});}
 for(let i=0;i<n&&parts.length<300;i++)parts.push({x:e.cx+rnd(-.3,.3)*e.w,y:e.cy+rnd(-.3,.3)*e.h,vx:rnd(-60,60)*e.k,vy:rnd(-90,-20)*e.k,grav:0,life:rnd(.6,1.1),age:0,size:rnd(40,70)*power*e.k,grow:.9,tex:pick(PUFF),color:'#e6f6ff',add:false,alpha:.5,rot:rnd(0,TAU),vr:rnd(-1,1)});
 for(let i=0;i<n*.6&&parts.length<300;i++){const a=rnd(0,TAU),v=rnd(80,300)*power*e.k;parts.push({x:e.cx,y:e.cy,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,grav:200*e.k,life:rnd(.4,.8),age:0,size:rnd(9,16)*e.k,grow:0,tex:pick(SP),color:'#d8f0ff',add:true,alpha:1,rot:rnd(0,TAU),vr:rnd(-3,3)});}
}
// Анимация врага встаёт: CSS-анимации — правилом .ice-frozen, анимации из кода (боссы из частей) — паузой здесь.
function holdAnimations(){for(const a of monster.getAnimations({subtree:true})){const node=a.effect?.target;if(a.playState==='running'&&node&&node!==monster&&!node.closest?.('.slash-effect,.float,.dg-armor-pulse')){a.pause();paused.add(a);}}}
// Значок в ряду дебафов: число — сколько ударов магией лёд ещё выдержит, затемнение — сколько он ещё продержится.
const showDebuff=()=>window.debuffs?.set('frozen',on?maxHits()-hits:0,until,duration());
// Враг застывает в позе получения урона. У обычных врагов это картинка «-hurt» (её на миг ставит showMonsterHurt в ядре) —
// здесь она держится всё время льда. У боссов из частей (boss-puppets.js) это анимация удара: она запускается и через
// POSE_MS останавливается на середине вместе со всеми остальными анимациями.
const POSE_MS=140;let pose=null,poseAt=0;
function hurtPose(){
 const image=monster.querySelector('svg:not(.slash-effect) image'),href=image?.getAttribute('href');
 if(!href||!href.startsWith('assets/monster-'))return null;
 const ext=href.endsWith('.webp')?'.webp':'.svg',normal=href.replace('-hurt'+ext,ext);
 return {image,normal,hurt:normal.replace(ext,'-hurt'+ext)};
}
const keepPose=()=>{if(pose&&pose.image.isConnected&&pose.image.getAttribute('href')!==pose.hurt)pose.image.setAttribute('href',pose.hurt);};
// Пока враг во льду, он не дёргается от ударов: его поза уже задана.
const baseHurt=showMonsterHurt;showMonsterHurt=function(){if(on)return;return baseHurt.apply(this,arguments);};
function thaw(){window.debuffs?.set('frozen',0);monster.classList.remove('ice-frozen');if(pose?.image.isConnected)pose.image.setAttribute('href',pose.normal);pose=null;for(const a of paused){try{a.play();}catch{}}paused.clear();hidePending();}
function showPending(){
 if(!on||!(stored>0)||!(maxHp>0)){hidePending();return;}
 // Броня: взрыв бьёт по ней с коэффициентом rate. Снесёт часть — лёд на полосе брони; снесёт всю — броня заранее скрыта.
 const armor=window.dungeonApi?.armorLeft?.(),bar=$('hpBar'),charge=clamp(hits/maxHits()).toFixed(2);
 const armorHit=armor?stored*mult()*armor.rate:0,armorGone=!!armor&&armorHit>=armor.armor;
 bar.classList.toggle('ice-armor-gone',armorGone);
 const armorEl=bar.querySelector('.dg-armor');
 if(armor&&!armorGone&&armor.max>0&&armorEl){
  const broken=Math.min(armor.armor,armorHit);
  armorPending.hidden=false;armorPending.style.left=clamp((armor.armor-broken)/armor.max)*100+'%';armorPending.style.width=clamp(broken/armor.max)*100+'%';
  armorPending.style.borderRadius=getComputedStyle(armorEl).borderRadius;armorPending.style.setProperty('--charge',charge);
 }else armorPending.hidden=true;
 const part=Math.min(hp,toHealth(stored*mult())/10**hpExp);
 if(!(part>0)){pending.hidden=true;return;}
 pending.hidden=false;pending.style.left=clamp((hp-part)/maxHp)*100+'%';pending.style.width=clamp(part/maxHp)*100+'%';
 // Скругление — как у красной заливки полоски здоровья; яркость трещин — доля накопленных ударов.
 pending.style.borderRadius=getComputedStyle($('fill')).borderRadius;pending.style.setProperty('--charge',charge);
}
function floatText(text,cls){
 if(!settings.damage)return;const pop=document.createElement('div');pop.className='float '+cls;pop.textContent=text;pop.style.marginLeft=(Math.random()*120-60)+'px';arena.append(pop);setTimeout(()=>pop.remove(),1125);
}
// Удар навыка магии по замёрзшему врагу: урон не наносится, а копится; лёд трескается.
function absorbDamage(damage){
 if(!on||enemySerial!==serial||locked||hp<=0||!(damage>0))return false;
 damage*=(1+T('ice_store')*.02*hits)*(window.skillTalents?.hit('ice_crit')??1);
 stored+=damage;hits++;window.skillSfx?.play('iceCrack');for(const el of [pending,armorPending]){el.classList.remove('hit');void el.offsetWidth;el.classList.add('hit');}floatText('❄ '+formatAmount(Number(damage.toFixed(2))),'ice-absorb');
 const x=rnd(-.18,.18),y=rnd(-.2,.15),n=2+Math.floor(hits/4),lines=[];
 for(let i=0;i<n;i++){const a=rnd(0,TAU),len=rnd(.14,.24)+hits*.016;lines.push(zig(x,y,x+Math.cos(a)*len,y+Math.sin(a)*len,.035,3));}
 cracks.push(lines);layerDirty=true;hitFx={x,y,t:0};
 if(!quietFx()){const e=readEnemy();burst({...e,cx:e.cx+x*e.w,cy:e.cy+y*e.h},3,.45);}
 showPending();showDebuff();update();start();
 if(hits>=maxHits()||lethal())release();
 return true;
}
// Вызывают модули навыков магии вместо attack(true, scale): true — урон ушёл в лёд, бить не нужно.
function absorb(scale){
 if(!on)return false;
 const stats=combatStats(),crit=forceCrit||Math.random()<stats.crit;
 return absorbDamage(stats.damage*(crit?stats.multiplier:1)*scale*(window.dungeonApi?.damageFactor()??1)*(window.skillDamageBoost?.()??1));
}
// Лёд взрывается: накопленный урон наносится одним ударом в двойном размере. Бьёт и при открытых окнах.
function release(){
 if(!on)return;
 const full=hits>=maxHits()&&T('ice_full')>0,damage=Number((stored*mult()*(full?2:1)).toFixed(2)),alive=enemySerial===serial&&!locked&&hp>0;
 on=false;until=0;thaw();window.skillSfx?.play('iceShatter');
 if(!quietFx()){const e=readEnemy();burst(e,30,1.2);rings.push({x:e.cx,y:e.cy,r0:20*e.k,r1:Math.max(e.w,e.h)*.95,life:.55,age:0,color:ICE,width:5*e.k},{x:e.cx,y:e.cy,r0:10*e.k,r1:Math.max(e.w,e.h)*.6,life:.7,age:0,color:'#ffffff',width:3*e.k});flash=1;melt=1;
  monster.style.setProperty('--power-shake-scale',1.3);monster.classList.remove('hit','power-shaken');void monster.offsetWidth;monster.classList.add('power-shaken');setTimeout(()=>monster.classList.remove('power-shaken'),350);}
 stored=0;hits=0;cracks.length=0;layerDirty=true;update();start();
 if(!alive||!(damage>0))return;
 const long=longDamageFloat,through=hitThroughWindows,before=arena.querySelectorAll('.float').length;
 longDamageFloat=hitThroughWindows=true;try{attack(true,null,false,false,damage);}finally{longDamageFloat=long;hitThroughWindows=through;}
 if(enemySerial!==serial&&T('ice_flow'))window.skillTalents.mana(T('ice_flow'));
 const all=arena.querySelectorAll('.float');if(all.length>before){const pop=all[all.length-1];pop.classList.remove('phantom-float');pop.classList.add('ice-float');}
}
// Враг сменился или бой сброшен: лёд пропадает без взрыва, накопленное теряется.
function cancel(){if(!on)return;on=false;until=0;stored=0;hits=0;cracks.length=0;layerDirty=true;thaw();update();start();}
function use(){
 renderMana();checkBossTimer();
 if(!unlocked||on||locked||hp<=0||document.querySelector('dialog[open]'))return;
 if(bossLeft()<BOSS_MARGIN){$('message').textContent=NAME+': до конца боя меньше '+secs(BOSS_MARGIN)+' с — лёд не успеет.';return;}
 if(mana<manaCost()){showManaWarning(button);return;}
 spendSkillMana(manaCost());renderMana();saveProgress();window.skillSfx?.play('iceFreeze');
 on=true;until=Date.now()+duration();t0=performance.now();hits=0;stored=0;cracks.length=0;layerDirty=true;serial=enemySerial;castMax=maxHp;melt=0;
 pose=hurtPose();
 if(pose){clearTimeout(monsterHurtTimer);keepPose();maskFor=null;monster.classList.add('ice-frozen');holdAnimations();}
 else{baseHurt();poseAt=performance.now()+POSE_MS;}
 showDebuff();
 $('message').textContent=NAME+'! Урон навыков магии копится во льду и будет нанесён ×'+xMult()+' — через '+secs(duration())+' с или после '+maxHits()+' ударов.';
 start();update();
}
// Ход по часам. Зовётся из кадра и по таймеру: в скрытой вкладке кадры не идут, а лёд всё равно должен взорваться вовремя.
function advance(){
 if(!on)return;
 if(enemySerial!==serial||maxHp!==castMax||hp<=0){cancel();return;}
 if(pose)keepPose();else if(!monster.classList.contains('ice-frozen')&&performance.now()>=poseAt)monster.classList.add('ice-frozen');
 if(monster.classList.contains('ice-frozen'))holdAnimations();
 showPending();if(!window.debuffs?.state?.frozen)showDebuff();
 if(Date.now()>=until||bossLeft()<=BOSS_MARGIN||lethal())release();
}

// ── Кадр ──
function frame(now){
 raf=0;const dt=clamp((now-last)/1000,0,.05);last=now;time+=dt;advance();
 melt=Math.max(0,melt-dt*3);flash=Math.max(0,flash-dt*2.6);if(hitFx&&(hitFx.t+=dt)>.3)hitFx=null;
 for(let i=shards.length-1;i>=0;i--){const p=shards[i];p.age+=dt;if(p.age>=p.life){shards.splice(i,1);continue;}p.vy+=560*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;}
 for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.age+=dt;if(p.age>=p.life){parts.splice(i,1);continue;}p.vy+=p.grav*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;}
 for(let i=rings.length-1;i>=0;i--){rings[i].age+=dt;if(rings[i].age>=rings[i].life)rings.splice(i,1);}
 fit(back,bg);fit(front,fg);
 const e=readEnemy(),k=e.k,quiet=quietFx(),f=on?easeOut(clamp((now-t0)/FREEZE_MS)):0,hidden=arena.classList.contains('dungeon-calm');
 if(!hidden&&f>0){
  // под врагом: ледяное сияние и наледь на земле
  glow(bg,e.cx,e.cy,Math.max(e.w,e.h)*.85,'150,215,255',.3*f);
  bg.save();bg.translate(e.cx,e.ground);bg.scale(1,.2);const gr=bg.createRadialGradient(0,0,0,0,0,e.w*.8);gr.addColorStop(0,`rgba(200,236,255,${.5*f})`);gr.addColorStop(1,'rgba(200,236,255,0)');bg.fillStyle=gr;bg.beginPath();bg.arc(0,0,e.w*.8,0,TAU);bg.fill();bg.restore();
  // иней и трещины строго по силуэту врага
  silhouette();if(layerDirty||layer.width!==Math.max(8,Math.round(e.w)))renderLayer(e);
  fg.save();fg.globalAlpha=f;fg.drawImage(layer,e.x,e.y,e.w,e.h);fg.restore();
  // кристаллы у земли растут вместе с заморозкой
  for(const [dx,hh,tilt] of [[-.56,.3,-.3],[-.42,.2,-.1],[.44,.23,.12],[.58,.33,.3],[-.7,.17,-.5],[.72,.18,.5]]){const x=e.cx+dx*e.w,h=hh*e.h*f,w=7*k,g2=fg.createLinearGradient(0,e.ground-h,0,e.ground);g2.addColorStop(0,'rgba(235,250,255,.85)');g2.addColorStop(1,'rgba(110,180,240,.65)');
   fg.beginPath();fg.moveTo(x-w,e.ground);fg.lineTo(x+tilt*h,e.ground-h);fg.lineTo(x+w,e.ground);fg.closePath();fg.fillStyle=g2;fg.fill();fg.strokeStyle='rgba(240,252,255,.85)';fg.lineWidth=1.2*k;fg.lineJoin='round';fg.stroke();}
  if(!quiet){fg.save();fg.strokeStyle=`rgba(235,250,255,${.8*f})`;fg.lineWidth=1.2*k;fg.lineCap='round';
   for(let i=0;i<8;i++){const x=e.cx-e.w*.75+((i*53)%150)/100*e.w,y=e.y-e.h*.25+((time*26*k+i*41)%(e.h*1.25));snowflake(fg,x+Math.sin(time+i)*6*k,y,3.5*k,time+i);}fg.restore();}
  if(hitFx)glow(fg,e.cx+hitFx.x*e.w,e.cy+hitFx.y*e.h,(46*(1-hitFx.t/.3)+10)*k,'220,240,255',.8*(1-hitFx.t/.3));
 }
 if(!hidden){
  for(const p of parts){const q=p.age/p.life,al=p.alpha*(q<.12?q/.12:1-(q-.12)/.88);if(al>0)tex(fg,p.tex,p.x,p.y,p.size*(1+p.grow*q),{color:p.color,alpha:al,rotation:p.rot,additive:p.add});}
  for(const p of shards){const q=p.age/p.life;fg.save();fg.translate(p.x,p.y);fg.rotate(p.rot);fg.globalAlpha=1-q*q;fg.beginPath();p.pts.forEach(([x,y],i)=>i?fg.lineTo(x,y):fg.moveTo(x,y));fg.closePath();fg.fillStyle=SHARD;fg.fill();fg.strokeStyle='rgba(255,255,255,.9)';fg.lineWidth=1;fg.stroke();fg.restore();}
  fg.save();fg.globalCompositeOperation='lighter';
  for(const r of rings){const q=r.age/r.life;fg.globalAlpha=1-q;fg.strokeStyle=r.color;fg.lineWidth=r.width*(1-q)+.5;fg.beginPath();fg.arc(r.x,r.y,Math.max(1,lerp(r.r0,r.r1,easeOut(q))),0,TAU);fg.stroke();}
  fg.restore();
  if(flash>0)glow(fg,e.cx,e.cy,Math.max(e.w,e.h)*1.6,'190,230,255',.5*flash);
 }
 if(on||parts.length||shards.length||rings.length||flash>0||melt>0)raf=requestAnimationFrame(frame);
}
const start=()=>{if(!raf){last=performance.now();raf=requestAnimationFrame(frame);}};

function update(){
 const left=on?Math.max(0,until-Date.now()):0;
 button.classList.toggle('skill-unlocked',unlocked);button.classList.toggle('ice-on',on);
 button.classList.toggle('mana-insufficient',unlocked&&!on&&mana<manaCost());
 button.style.setProperty('--cooldown-angle',(on?left/duration():0)*360+'deg');
 button.querySelector('.ice-time').textContent=on?Math.ceil(left/1000)+'с':'';
 {const l=button.querySelector('.skill-mana-cost'),v=manaText();if(l&&l.textContent!==v){l.textContent=v;l.setAttribute('aria-label','Стоимость: '+v+' маны');}}
 button.disabled=!unlocked||on;
 button.title=unlocked?NAME+' · враг во льду '+secs(duration())+' с: урон навыков магии копится и наносится ×'+xMult()+' одним ударом (или после '+maxHits()+' ударов) · '+manaText()+' маны'+(on?' · ударов: '+hits+'/'+maxHits():''):'';
 button.setAttribute('aria-label',NAME+(on?' — враг во льду, ударов '+hits+' из '+maxHits():''));
 setSkillHidden(button,!unlocked,SLOT);
 section.classList.toggle('skill-open',unlocked);
 updateTreePoints();
}
setInterval(()=>{advance();update();if(on&&!raf)start();},100);
button.addEventListener('click',use);
// Сброс боя (этап, вход и выход из подземелья, отступление): лёд пропадает без взрыва.
const originalClear=clearBattle;clearBattle=function(){originalClear.apply(this,arguments);cancel();parts.length=shards.length=rings.length=0;flash=0;};

// ── Окно талантов: ветка в «Магии» ──
const section=document.createElement('section');section.className='talent-section skill-'+SLOT+' openable-tree';section.tabIndex=0;section.setAttribute('role','button');section.setAttribute('aria-haspopup','dialog');section.setAttribute('aria-label','Открыть древо: '+NAME);
section.innerHTML=`<div class="talent-section-heading"><span class="talent-skill-icon" id="iceBlockTreeIcon">${ICON}</span><div><h3>${NAME}</h3><span>Древо талантов</span></div><small id="iceBlockTreePoints"></small></div><div class="talent-preview" aria-hidden="true"><span class="talent-node root-node">${SLOT}</span></div><p>Урон магии копится во льду · ×${MULT}</p>`;
const magic=TALENT_CATEGORIES.find(c=>c.id==='magic');magic.skills.push(INDEX);magic.box.querySelector('.talent-category-row').append(section);talentTreeNames[INDEX]=NAME;
section.onclick=event=>{if(!event.target.closest('button'))openTalentTree(INDEX);};
section.onkeydown=event=>{if(event.target===section&&(event.key==='Enter'||event.code==='Space')){event.preventDefault();event.stopPropagation();openTalentTree(INDEX);}};

function showInfo(anchor){
 hideItemTooltip(true);(anchor.closest('dialog[open]')||document.body).append(itemTooltip);itemTooltip.replaceChildren();itemTooltip.className='item-tooltip skill-info-tooltip';
 const title=document.createElement('h3');title.textContent=NAME;
 const text=document.createElement('p');text.textContent='Враг замерзает на '+secs(duration())+' с и застывает. Пока он во льду, урон навыков магии не наносится, а копится; лёд трескается от каждого удара. Лёд взрывается и наносит всё накопленное одним ударом ×'+xMult()+': когда выйдет время, после '+maxHits()+' ударов магией, за '+secs(BOSS_MARGIN)+' с до конца боя с боссом или сразу, как только урона хватает, чтобы убить врага. Голубой участок на полоске здоровья показывает будущий урон. Если до конца боя с боссом меньше '+secs(BOSS_MARGIN)+' с, применить навык нельзя.';
 const state=document.createElement('p');state.className='skill-info-state';state.textContent=unlocked?'Навык открыт · '+(window.skillDockHint?.('iceBlock')||'перетащи на панель'):skillUnlockHint(INDEX);
 itemTooltip.append(title,tooltipRow('💧','Мана',manaText()),tooltipRow('❄','Лёд держится',secs(duration())+' с или '+maxHits()+' ударов магией'),tooltipRow('💥','Взрыв','накопленный урон ×'+xMult()),text,state);
 itemTooltip.hidden=false;if(itemTooltip.showPopover&&!itemTooltip.matches(':popover-open'))itemTooltip.showPopover();placeItemTooltip(anchor);
}
skillUnlockers[INDEX]=()=>unlock();
function unlock(){
 if(unlocked||!spendSkillUnlock(INDEX))return;
 unlocked=true;save();saveProgress();render();update();updateTalentCategories();window.skillDockRefresh?.();preload();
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
($('adminUnlockArcane')||$('adminUnlockFireball')||$('adminUnlockAim')).insertAdjacentHTML('afterend','<button id="adminUnlockIceBlock" type="button">Открыть '+NAME+'</button>');
$('adminUnlockIceBlock').addEventListener('click',()=>{unlocked=true;save();update();updateTalentCategories();window.skillDockRefresh?.();preload();adminCommit(NAME+' открыта.');});
// Сброс прогресса закрывает навык, «Вернуть прогресс» в течение минуты возвращает его.
let backup=null;
$('confirmReset').addEventListener('click',()=>{backup={until:Date.now()+60000,unlocked};cancel();unlocked=false;save();update();});
$('undoReset').addEventListener('click',()=>{if(backup&&Date.now()<backup.until){unlocked=backup.unlocked;save();update();}backup=null;});

// absorb(scale) и absorbFixed(damage) зовут модули навыков магии: true — урон ушёл в лёд.
window.iceBlockApi={unlocked:()=>unlocked,use,active:()=>on,absorb,absorbFixed:damage=>absorbDamage(damage),release,
 state:()=>({on,hits,stored,left:on?Math.max(0,until-Date.now()):0,cracks:cracks.length,mask:!!maskImg})};
if(unlocked)preload();
update();
})();
