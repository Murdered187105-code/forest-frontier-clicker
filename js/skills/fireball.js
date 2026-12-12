// Навык «Огненный шар» (магия). За 20 маны справа от врага появляется шар и висит 3 секунды. Каждый клик в любой точке экрана умножает
// его урон на 1,05 (множитель не ограничен) и увеличивает шар — наибольший размер после 10 кликов, дальше он только
// раскаляется. Через 3 секунды шар летит во врага и бьёт на 500% урона атаки × множитель кликов × skillPower(12).
// Перезарядки нет: новый шар можно создать, когда прежний попал. Вид — вариант 1 «Классический шар»
// (variants/fireball-variants.html): огонь, дым и искры — текстуры Kenney из fx-textures.js.
// Предметы меняют шар через window.fireHooks (legendary-effects.js): extend() — {step,max} продление заряда за клик,
// burn() — {share,per} сжечь долю максимума маны за клик и +per урона за каждую единицу, ricochet() — шар отскакивает
// от врага и через BOUNCE_MS бьёт ещё раз с тем же уроном (последний удар).
(()=>{
const KEY='forest-frontier-fireball-v1',NAME='Огненный шар',INDEX=12,SLOT=13;
const MANA_COST=20,BASE=5,STEP=1.05,GROW_CLICKS=10,CHARGE_MS=3000,FLY_MS=400,WAIT_MS=2500;
const R0=19,R1=46;// радиус шара без кликов и после GROW_CLICKS кликов (умножается на масштаб врага)
const ICON=`<img class="fireball-icon" src="assets/fireball-icon.webp" alt="" aria-hidden="true" draggable="false">`;

let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{};}catch{}
let unlocked=saved.unlocked===true;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({unlocked}));}catch{}};
const power=()=>BASE*(1+T('fire_power')*.1)*(window.skillPower?.(INDEX)??1),pct=x=>Math.round(x*100),comma=x=>String(x).replace('.',',');
const T=key=>window.skillTalents?.rank(key)||0;// таланты навыка — skill-talents.js
const manaCost=()=>MANA_COST-T('fire_mana'),manaText=()=>comma(manaCost()),chargeMs=()=>CHARGE_MS+T('fire_long')*200;
const fmtMult=m=>comma(m<100?m.toFixed(2):Math.round(m));

const style=document.createElement('style');
style.textContent=`
.fireball-icon{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover}
#fireballSkill .fireball-icon{position:absolute;inset:3px;width:calc(100% - 6px);height:calc(100% - 6px);pointer-events:none}
#fireballSkill:not(.skill-unlocked) .fireball-icon{opacity:.4;filter:grayscale(.6)}
#fireballSkill.mana-insufficient:not(.fireball-on) .fireball-icon{filter:saturate(.4) brightness(.7)}
#fireballSkill .skill-number,#fireballSkill .skill-mana-cost{z-index:4}
#fireballSkill.fireball-on{box-shadow:0 0 14px #ff7a1899,inset 0 0 10px #ffb347;animation:fireball-pulse 1s ease-in-out infinite}
.skill-bar .skill-slot.fireball-on{filter:none}
@keyframes fireball-pulse{50%{box-shadow:0 0 22px #ff7a18cc,inset 0 0 14px #ffe9a8}}
.talent-skill-icon .fireball-icon,.detail-root .fireball-icon{width:100%;height:100%;pointer-events:none}
#talentTreeContent .detail-root>.fireball-icon{flex:none;margin:0}
@media (prefers-reduced-motion:reduce){#fireballSkill.fireball-on{animation:none}}
`;
document.head.append(style);

// ── Кнопка навыка (запас и слоты панели ведёт skill-dock.js) ──
const button=document.createElement('button');button.type='button';button.className='skill-slot';button.id='fireballSkill';
button.innerHTML=`${ICON}<span class="skill-placeholder skill-empty-mark" aria-hidden="true">+</span><span class="skill-number">${SLOT}</span><span class="skill-mana-cost" aria-label="Стоимость: ${MANA_COST} маны">${MANA_COST}</span>`;
document.querySelector('.skill-bar').append(button);
const arena=$('arena');

// ── Полотно поверх экрана ──
const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
canvas.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:8;width:100%;height:100%';document.body.append(canvas);
const ctx=canvas.getContext('2d');let cw=0,ch=0;
const fit=()=>{const w=innerWidth,h=innerHeight;if(w!==cw||h!==ch){cw=w;ch=h;canvas.width=w;canvas.height=h;}ctx.setTransform(1,0,0,1,0,0);};
const TAU=Math.PI*2,rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),easeOut=k=>1-(1-k)**3,easeIn=k=>k*k*k,pick=a=>a[Math.floor(Math.random()*a.length)];
const FL=['flame_01','flame_02','flame_03','flame_04','flame_05','flame_06'],SM=['smoke_01','smoke_03','smoke_05','smoke_07'],SP=['spark_01','spark_04','spark_05'];
const tex=(n,x,y,s,o)=>window.fxTextures?.draw(ctx,n,x,y,s,o);
const preload=()=>window.fxTextures?.preload(...FL,...SM,...SP,'light_01');
// Враг на экране: центр, масштаб эффекта и место шара — справа от врага, но внутри арены.
function target(){
 const el=document.querySelector('#monster > svg:not(.slash-effect)')||$('monster'),r=el.getBoundingClientRect(),a=arena.getBoundingClientRect();
 const u=clamp(Math.max(r.width,r.height)/300,.6,1.6)*1.25,edge=a.right-R1*u-14;
 return {x:r.left+r.width/2,y:r.top+r.height*.5,u,a,bx:Math.max(r.left+r.width*.75,Math.min(r.right+r.width*.22+R1*u,edge)),by:r.top+r.height*.36};
}

// ball: {t0, phase:'charge'|'fly', clicks, r, punch, x, y, time, acc, f0, sx, sy}; token отменяет отложенный удар.
let ball=null,bounce=null,token=0,raf=0,last=0,flash=0;const BOUNCE_MS=1000;
const fuelFactor=b=>1+(b.fuel||0)*(b.fuelPer||0);// «Подпитка пламени»
const parts=[],rings=[],pops=[];
function P(o){if(parts.length>420)return;parts.push(Object.assign({x:0,y:0,vx:0,vy:0,life:.6,age:0,size:24,grow:0,tex:'flame_01',color:'#ff7a18',rot:rnd(0,TAU),vr:0,add:true,grav:0,drag:0,alpha:1},o));}
function every(b,key,rate,dt,fn){b.acc[key]=(b.acc[key]||0)+rate*dt;while(b.acc[key]>=1){b.acc[key]--;fn();}}
const ring=(x,y,r0,r1,life,color,width)=>rings.push({x,y,r0,r1,life,age:0,color,width});
const sparks=(x,y,n,color,s0,s1)=>{for(let i=0;i<n;i++){const a=rnd(0,TAU),sp=rnd(s0,s1);P({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:rnd(.3,.6),size:rnd(8,15),tex:pick(SP),color,grav:200});}};
function glow(x,y,r,rgb,a){if(r<=0||a<=0)return;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${rgb},${Math.min(1,a)})`);g.addColorStop(1,`rgba(${rgb},0)`);ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();ctx.restore();}
function label(text,x,y,font,color,alpha=1){ctx.save();ctx.globalAlpha=alpha;ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='rgba(8,5,3,.85)';ctx.strokeText(text,x,y);ctx.fillStyle=color;ctx.fillText(text,x,y);ctx.restore();}
function drawBall(b,r){
 const heat=clamp(b.clicks/GROW_CLICKS),over=Math.max(0,b.clicks-GROW_CLICKS),x=b.x,y=b.y;
 glow(x,y,r*3.2,'255,96,24',.5+heat*.2);
 for(let i=0;i<3;i++)tex(FL[i*2],x,y,r*(2.8-i*.3),{color:i===1?'#ffb347':'#ff5a14',alpha:.72,rotation:b.time*(i%2?-2:1.5)+i*2.1,additive:true});
 const g=ctx.createRadialGradient(x,y,0,x,y,r*.95);g.addColorStop(0,'#fffdf0');g.addColorStop(.5,'#ffd35a');g.addColorStop(1,'rgba(255,110,24,0)');
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r*.95,0,TAU);ctx.fill();ctx.restore();
 // После GROW_CLICKS кликов шар уже не растёт, а раскаляется добела.
 if(over)glow(x,y,r*1.3,'255,255,255',Math.min(.6,over*.08)*(.6+.4*Math.sin(b.time*30)));
}
function emit(b,dt,u){
 const r=b.r,fly=b.phase==='fly';
 every(b,'f',fly?80:16+Math.min(20,b.clicks)*2,dt,()=>P({x:b.x+rnd(-r,r)*.6,y:b.y+rnd(-r,r)*.6,vx:rnd(-16,16)*u,vy:(fly?rnd(-30,10):rnd(-80,-35))*u,life:rnd(.3,.6),size:r*rnd(.8,1.4),grow:-.5,tex:pick(FL),color:pick(['#ff5a14','#ff9a2a'])}));
 if(fly)every(b,'s',28,dt,()=>P({x:b.x,y:b.y,vy:-20*u,life:.8,size:r*1.2,grow:1.2,tex:pick(SM),color:'#3a2c26',add:false,alpha:.42,vr:rnd(-1,1)}));
 every(b,'k',fly?30:4+Math.min(20,b.clicks),dt,()=>sparks(b.x,b.y,1,'#ffe08a',40*u,120*u));
}
function explode(tg,heat){
 const m=(1+heat*.7)*tg.u,x=tg.x,y=tg.y;
 for(let i=0;i<18;i++){const a=rnd(0,TAU),sp=rnd(90,260)*m;P({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:rnd(.35,.6),size:rnd(34,60)*m,grow:.4,tex:pick(FL),color:pick(['#ff5a14','#ff9a2a','#ffd35a']),drag:2.5,vr:rnd(-3,3)});}
 sparks(x,y,16,'#ffe9a8',120*m,360*m);
 for(let i=0;i<6;i++)P({x:x+rnd(-30,30)*m,y:y+rnd(-20,20)*m,vx:rnd(-25,25)*m,vy:rnd(-70,-25)*m,life:rnd(.8,1.3),size:70*m*rnd(.7,1.2),grow:1.1,tex:pick(SM),color:'#3a2c26',add:false,alpha:.42,vr:rnd(-1,1)});
 P({x,y,tex:'light_01',size:150*m,grow:.8,life:.3,color:'#ffd35a'});
 ring(x,y,24*m,130*m,.45,'#ffb347',5);ring(x,y,10*m,90*m,.6,'#ff5a14',3);flash=.75;
}
function frame(now){
 raf=0;const dt=Math.min(.05,(now-last)/1000);last=now;advance(now);fit();ctx.clearRect(0,0,cw,ch);
 const anim=settings.animations,tg=target(),a=tg.a,u=tg.u,b=ball;
 if(b){
  b.time+=dt;b.punch=Math.max(0,b.punch-dt*5);
  b.r+=((R0+(R1-R0)*clamp(b.clicks/GROW_CLICKS))*u-b.r)*Math.min(1,dt*14);
  if(b.phase==='charge'){b.x=tg.bx;b.y=tg.by+Math.sin(b.time*2.4)*4*u;}
  else{const e=easeIn(clamp((now-b.f0)/FLY_MS));b.x=b.sx+(tg.x-b.sx)*e;b.y=b.sy+(tg.y-b.sy)*e;}
  if(anim)emit(b,dt,u);
 }
 const o=bounce;// «Солнечный рикошет»: шар отлетает назад вверх и возвращается во врага
 if(o){
  const k=clamp((now-o.t0)/BOUNCE_MS),px=tg.x+(tg.bx-tg.x)*.85,py=tg.y-70*u;
  if(k<.55){const e=easeOut(k/.55);o.x=tg.x+(px-tg.x)*e;o.y=tg.y+(py-tg.y)*e;}else{const e=easeIn((k-.55)/.45);o.x=px+(tg.x-px)*e;o.y=py+(tg.y-py)*e;}
  o.time+=dt;o.r+=((R0+(R1-R0)*clamp(o.clicks/GROW_CLICKS))*u*.85-o.r)*Math.min(1,dt*14);if(anim)emit(o,dt,u);
 }
 for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.age+=dt;if(p.age>=p.life){parts.splice(i,1);continue;}p.vy+=p.grav*dt;if(p.drag){const d=Math.exp(-p.drag*dt);p.vx*=d;p.vy*=d;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;}
 for(const list of [rings,pops])for(let i=list.length-1;i>=0;i--){list[i].age+=dt;if(list[i].age>=list[i].life)list.splice(i,1);}
 flash=Math.max(0,flash-dt*2.4);
 ctx.save();ctx.beginPath();ctx.rect(a.left,a.top,a.width,a.height);ctx.clip();
 for(const p of parts){const k=p.age/p.life,al=p.alpha*(k<.12?k/.12:1-(k-.12)/.88),s=p.size*(1+p.grow*k);if(al>0&&s>0)tex(p.tex,p.x,p.y,s,{color:p.color,alpha:al,rotation:p.rot,additive:p.add});}
 if(b)drawBall(b,b.r*(1+.2*b.punch)*(b.phase==='charge'?easeOut(clamp((now-b.t0)/250)):1));
 if(o)drawBall(o,o.r);
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(const r of rings){const k=r.age/r.life;ctx.globalAlpha=1-k;ctx.strokeStyle=r.color;ctx.lineWidth=r.width*(1-k)+.5;ctx.beginPath();ctx.arc(r.x,r.y,Math.max(1,r.r0+(r.r1-r.r0)*easeOut(k)),0,TAU);ctx.stroke();}
 ctx.restore();
 if(flash>0){const g=ctx.createRadialGradient(tg.x,tg.y,0,tg.x,tg.y,300*u);g.addColorStop(0,`rgba(255,200,120,${Math.min(.85,flash*.75)})`);g.addColorStop(1,'rgba(255,200,120,0)');ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle=g;ctx.fillRect(a.left,a.top,a.width,a.height);ctx.restore();}
 if(b&&b.phase==='charge'){
  const frac=1-clamp((now-b.t0)/b.charge),mult=STEP**b.clicks*fuelFactor(b),R=b.r+13;
  ctx.save();ctx.lineCap='round';ctx.lineWidth=3;ctx.strokeStyle='rgba(255,255,255,.13)';ctx.beginPath();ctx.arc(b.x,b.y,R,0,TAU);ctx.stroke();
  if(frac>0){ctx.strokeStyle='#ff9a2a';ctx.beginPath();ctx.arc(b.x,b.y,R,-Math.PI/2,-Math.PI/2+TAU*frac);ctx.stroke();}ctx.restore();
  label('×'+fmtMult(mult),b.x,b.y-b.r-28,'800 '+Math.round(18+b.punch*4)+'px Manrope,system-ui,sans-serif','#ffe9a8');
  label(Math.round(power()*mult*100).toLocaleString('ru-RU')+'% урона',b.x,b.y+b.r+30,'700 13px Manrope,system-ui,sans-serif','#ffcf9a');
 }
 for(const p of pops){const k=p.age/p.life;label(p.text,p.x,p.y-26*easeOut(k),'800 13px Manrope,system-ui,sans-serif','#ffe9a8',k<.7?1:1-(k-.7)/.3);}
 ctx.restore();
 if(ball||bounce||parts.length||rings.length||pops.length||flash>0)raf=requestAnimationFrame(frame);else ctx.clearRect(0,0,cw,ch);
}
const start=()=>{if(!raf){last=performance.now();raf=requestAnimationFrame(frame);}};

// Ход шара по времени. Вызывается и из кадра, и по таймеру: в скрытой вкладке кадры не идут, а шар всё равно должен попасть.
function advance(now){
 if(bounce&&now-bounce.t0>=BOUNCE_MS)bounceLand();
 const b=ball;if(!b)return;
 if(b.phase==='charge'){
  const passed=now-b.t0;if(passed<b.charge)return;
  // Врага сейчас нет (убит, следующий ещё не вышел) — шар ждёт его до WAIT_MS, потом гаснет.
  if(!locked&&hp>0){b.phase='fly';b.f0=now;b.sx=b.x;b.sy=b.y;b.acc={};}
  else if(passed>=b.charge+WAIT_MS){ball=null;update();}
 }else if(now-b.f0>=FLY_MS)land();
}
setInterval(()=>advance(performance.now()),100);
function land(){
 const b=ball,run=token;ball=null;
 window.skillSfx?.play('fireBoom');
 if(settings.animations){explode(target(),clamp(b.clicks/GROW_CLICKS));start();}
 const extra=fuelFactor(b);strike(b.clicks,run,performance.now()+1500,false,extra);
 if(window.fireHooks?.ricochet?.())bounce={t0:performance.now(),phase:'fly',clicks:b.clicks,extra,run,r:b.r*.85,x:b.x,y:b.y,time:0,acc:{},punch:0};
 update();
}
function bounceLand(){
 const o=bounce;bounce=null;if(o.run!==token)return;
 window.skillSfx?.play('fireBoom');
 if(settings.animations){explode(target(),clamp(o.clicks/GROW_CLICKS)*.7);start();}
 strike(o.clicks,o.run,performance.now()+1500,false,o.extra,true);
}
// Удар: 500% урона атаки × STEP за каждый клик × сила навыка × extra (подпитка маной); last — удар рикошета, после него ничего нет. Если врага в этот миг нет, удар достаётся следующему (ждём до полутора секунд).
function strike(clicks,run,until,again=false,extra=1,last=false){
 if(run!==token)return;
 if(locked||hp<=0){if(performance.now()<until)setTimeout(()=>strike(clicks,run,until,again,extra,last),100);return;}
 const S=window.skillTalents,serial=enemySerial,k=power()*STEP**clicks*extra*(again?.5:1)*(S?.hit(null,'fire_boss','fire_exec')??1),long=longDamageFloat,through=hitThroughWindows;
 longDamageFloat=hitThroughWindows=true;try{if(!window.iceBlockApi?.absorb(k))magicStrike(()=>attack(true,k));}finally{longDamageFloat=long;hitThroughWindows=through;}// во льду урон копится («Ледяная глыба»)
 if(enemySerial!==serial&&T('fire_flow'))S.mana(T('fire_flow'));
 if(!again&&!last&&T('fire_second'))setTimeout(()=>{if(run!==token)return;window.skillSfx?.play('fireBoom');if(settings.animations){explode(target(),0);start();}strike(clicks,run,performance.now()+1500,true,extra);},500);// «Повторный взрыв»
 if(settings.animations){const m=$('monster');m.style.setProperty('--power-shake-scale',1+clamp(clicks/GROW_CLICKS)*.6);m.classList.remove('hit','power-shaken');void m.offsetWidth;m.classList.add('power-shaken');setTimeout(()=>m.classList.remove('power-shaken'),350);}
}
function pump(){
 const b=ball;if(!b||b.phase!=='charge'||performance.now()-b.t0>=b.charge)return;
 const twice=window.skillTalents?.roll('fire_double',.04);b.clicks+=twice?2:1;b.punch=1;window.skillSfx?.play('fireCharge');
 if(settings.animations){ring(b.x,b.y,b.r*.9,b.r+34,.32,'#ff9a2a',2.5);sparks(b.x,b.y,5+Math.min(8,b.clicks),'#ff9a2a',70,200);}
 pops.push({text:'×'+comma(STEP)+(twice?' ×2':''),x:b.x+rnd(-26,26),y:b.y-b.r-34,age:0,life:.7});
 const H=window.fireHooks,ext=H?.extend?.(),burn=H?.burn?.();
 if(ext){const add=Math.min(ext.step,ext.max-(b.ext||0));if(add>0){b.ext=(b.ext||0)+add;b.charge+=add;}}// «Концентрация мощи»
 if(burn){const amount=Math.min(mana,maxMana()*burn.share);if(amount>0){mana-=amount;b.fuel=(b.fuel||0)+amount;b.fuelPer=burn.per;renderMana();H.burned?.(amount);
  pops.push({text:'−'+comma(Math.round(amount*10)/10)+' маны',x:b.x+rnd(-20,20),y:b.y+b.r+48,age:0,life:.8});}}// «Подпитка пламени»
}
// Пока шар висит, его накачивает нажатие в любой точке экрана (левая кнопка мыши или палец). Само нажатие при этом
// делает своё обычное дело: удар по врагу, кнопка. Слушаем на захвате, чтобы чужой stopPropagation не съел клик.
document.addEventListener('pointerdown',event=>{if(event.button>0||event.isPrimary===false)return;pump();},true);
function cancel(){token++;bounce=null;if(!ball&&!parts.length)return;ball=null;parts.length=rings.length=pops.length=0;flash=0;update();}
function use(){
 renderMana();checkBossTimer();
 if(!unlocked||ball||document.querySelector('dialog[open]'))return;
 if(mana<manaCost()){showManaWarning(button);return;}
 spendSkillMana(manaCost());renderMana();saveProgress();window.skillSfx?.play('fireCast');
 const tg=target();ball={t0:performance.now(),phase:'charge',charge:chargeMs(),clicks:T('fire_start'),r:R0*tg.u,punch:0,x:tg.bx,y:tg.by,time:0,acc:{}};
 if(settings.animations){ring(tg.bx,tg.by,6*tg.u,54*tg.u,.4,'#ff9a2a',3);sparks(tg.bx,tg.by,10,'#ff9a2a',60*tg.u,180*tg.u);}
 $('message').textContent=NAME+'! Кликай где угодно, пока шар не улетел: каждый клик — урон ×'+comma(STEP)+'.';
 start();update();
}
const originalClear=clearBattle;clearBattle=function(){originalClear();cancel();};

function update(){
 const on=!!ball;
 button.classList.toggle('skill-unlocked',unlocked);button.classList.toggle('fireball-on',on);
 button.classList.toggle('mana-insufficient',unlocked&&!on&&mana<manaCost());
 {const l=button.querySelector('.skill-mana-cost'),v=manaText();if(l&&l.textContent!==v){l.textContent=v;l.setAttribute('aria-label','Стоимость: '+v+' маны');}}
 button.disabled=!unlocked||on;
 button.title=unlocked?NAME+' · '+pct(power())+'% урона атаки, каждый клик, пока шар висит, ×'+comma(STEP)+' · '+manaText()+' маны':'';
 button.setAttribute('aria-label',NAME+(on?' — шар создан':''));
 setSkillHidden(button,!unlocked,SLOT);
 section.classList.toggle('skill-open',unlocked);
 updateTreePoints();
}
setInterval(update,200);
button.addEventListener('click',use);

// ── Окно талантов: ветка в «Магии» ──
const section=document.createElement('section');section.className='talent-section skill-'+SLOT+' openable-tree';section.tabIndex=0;section.setAttribute('role','button');section.setAttribute('aria-haspopup','dialog');section.setAttribute('aria-label','Открыть древо: '+NAME);
section.innerHTML=`<div class="talent-section-heading"><span class="talent-skill-icon" id="fireballTreeIcon">${ICON}</span><div><h3>${NAME}</h3><span>Древо талантов</span></div><small id="fireballTreePoints"></small></div><div class="talent-preview" aria-hidden="true"><span class="talent-node root-node">${SLOT}</span></div><p>Урон 500% · клики ×${comma(STEP)}</p>`;
const magic=TALENT_CATEGORIES.find(c=>c.id==='magic');magic.skills.push(INDEX);magic.box.querySelector('.talent-category-row').append(section);talentTreeNames[INDEX]=NAME;
section.onclick=event=>{if(!event.target.closest('button'))openTalentTree(INDEX);};
section.onkeydown=event=>{if(event.target===section&&(event.key==='Enter'||event.code==='Space')){event.preventDefault();event.stopPropagation();openTalentTree(INDEX);}};

function showInfo(anchor){
 hideItemTooltip(true);(anchor.closest('dialog[open]')||document.body).append(itemTooltip);itemTooltip.replaceChildren();itemTooltip.className='item-tooltip skill-info-tooltip';
 const title=document.createElement('h3');title.textContent=NAME;
 const text=document.createElement('p');text.textContent='Справа от врага появляется огненный шар и висит '+comma(chargeMs()/1000)+' с. Пока он висит, каждый клик в любой точке экрана умножает его урон на '+comma(STEP)+' и увеличивает шар (наибольший размер — после '+GROW_CLICKS+' кликов, множитель не ограничен). Затем шар летит во врага.';
 const state=document.createElement('p');state.className='skill-info-state';state.textContent=unlocked?'Навык открыт · '+(window.skillDockHint?.('fireball')||'перетащи на панель'):skillUnlockHint(INDEX);
 itemTooltip.append(title,tooltipRow('💧','Мана',manaText()),tooltipRow('🔥','Урон',pct(power())+'% урона атаки'),tooltipRow('👆','Каждый клик','урон ×'+comma(STEP)),tooltipRow('⏱','Шар висит',comma(chargeMs()/1000)+' с'),text,state);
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
($('adminUnlockThief')||$('adminUnlockRage')||$('adminUnlockAim')).insertAdjacentHTML('afterend','<button id="adminUnlockFireball" type="button">Открыть '+NAME+'</button>');
$('adminUnlockFireball').addEventListener('click',()=>{unlocked=true;save();update();updateTalentCategories();window.skillDockRefresh?.();preload();adminCommit(NAME+' открыт.');});
// Сброс прогресса закрывает навык, «Вернуть прогресс» в течение минуты возвращает его.
let backup=null;
$('confirmReset').addEventListener('click',()=>{backup={until:Date.now()+60000,unlocked};unlocked=false;cancel();save();update();});
$('undoReset').addEventListener('click',()=>{if(backup&&Date.now()<backup.until){unlocked=backup.unlocked;save();update();}backup=null;});

window.fireballApi={unlocked:()=>unlocked,use,active:()=>!!ball,pump,state:()=>ball&&{phase:ball.phase,clicks:ball.clicks,x:ball.x,y:ball.y,r:ball.r}};
if(unlocked)preload();
update();
})();
