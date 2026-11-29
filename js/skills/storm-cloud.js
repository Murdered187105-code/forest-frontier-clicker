// Навык «Грозовое облако» (магия). За 40 маны над врагом на 20 секунд появляется грозовая туча и раз в 5 секунд бьёт во врага
// разрядом на 500% урона атаки × skillPower(14). Каждое нажатие в любой точке экрана сокращает время до следующего разряда
// на 0,2 с; длительность облака от этого не меняется. После облака — 10 секунд перезарядки. Время идёт по реальным часам
// и сохраняется, перезагрузка облако не снимает. Вид — вариант 1 «Грозовая туча» (variants/storm-cloud-variants.html):
// клубы и искры — текстуры Kenney из fx-textures.js, молния рисуется кодом.
(()=>{
const KEY='forest-frontier-storm-cloud-v1',NAME='Грозовое облако',INDEX=14,SLOT=15;
const MANA_COST=40,DURATION=20000,INTERVAL=5000,CUT_MS=200,COOLDOWN=10000,MULT=5;
const COLOR='#9fd0ff',RGB='150,200,255',CORE='#ffffff',CLOUD_DARK='#262d3a',CLOUD='#4a5568',CLOUD_LIGHT='#9aa6ba';
const ICON=`<svg class="storm-icon" viewBox="0 0 48 48" aria-hidden="true"><defs><radialGradient id="stormBg" cx=".5" cy=".4" r=".72"><stop offset="0" stop-color="#1c2c48"/><stop offset="1" stop-color="#080d18"/></radialGradient></defs><circle cx="24" cy="24" r="23" fill="url(#stormBg)"/><path d="M14 25a7 7 0 0 1 1.6-13.8A9 9 0 0 1 32.4 9a7.5 7.5 0 0 1 2.2 14.7c-.6.9-1.6 1.3-2.6 1.3z" fill="#5a6678" stroke="#aab6ca" stroke-width="1.4" stroke-linejoin="round"/><path d="M26 22l-8 11h6l-3 10 10-14h-6l3-7z" fill="#fff6c8" stroke="#9fd0ff" stroke-width="1.3" stroke-linejoin="round"/></svg>`;

let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{};}catch{}
let unlocked=saved.unlocked===true,activeUntil=Number(saved.activeUntil)||0,nextAt=Number(saved.nextAt)||0,readyAt=Number(saved.readyAt)||0;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({unlocked,activeUntil,nextAt,readyAt}));}catch{}};
const active=()=>Date.now()<activeUntil;
const power=()=>MULT*(window.skillPower?.(INDEX)??1),pct=x=>Math.round(x*100),secs=ms=>String(Math.round(ms/100)/10).replace('.',',');

const style=document.createElement('style');
style.textContent=`
.storm-icon{display:block;width:100%;height:100%}
#stormSkill .storm-icon{position:absolute;inset:3px;width:calc(100% - 6px);height:calc(100% - 6px);pointer-events:none}
#stormSkill:not(.skill-unlocked) .storm-icon{opacity:.4;filter:grayscale(.6)}
#stormSkill.skill-cooling .storm-icon,#stormSkill.storm-on .storm-icon{opacity:.4}
#stormSkill.mana-insufficient:not(.storm-on) .storm-icon{filter:saturate(.4) brightness(.7)}
#stormSkill .storm-time{position:absolute;inset:0;display:grid;place-items:center;font-size:18px;font-weight:700;color:#fff;pointer-events:none;text-shadow:0 1px 5px #000,0 0 5px #000;z-index:3}
#stormSkill.skill-cooling::before,#stormSkill.storm-on::before{content:'';position:absolute;inset:-2px;border-radius:50%;background:conic-gradient(from 0deg,var(--storm-ring) 0deg var(--cooldown-angle),#9fd0ff14 var(--cooldown-angle) 360deg);mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));pointer-events:none;z-index:2}
#stormSkill .skill-number,#stormSkill .skill-mana-cost{z-index:4}
#stormSkill.skill-cooling{--storm-ring:#edc77b}
#stormSkill.storm-on{--storm-ring:#9fd0ff;box-shadow:0 0 14px #6aa8ff99,inset 0 0 10px #9fd0ff}
.skill-bar .skill-slot.storm-on{filter:none}
.talent-skill-icon .storm-icon,.detail-root .storm-icon{width:100%;height:100%;pointer-events:none}
#talentTreeContent .detail-root>.storm-icon{flex:none;margin:0}
`;
document.head.append(style);

// ── Кнопка навыка (запас и слоты панели ведёт skill-dock.js) ──
const button=document.createElement('button');button.type='button';button.className='skill-slot';button.id='stormSkill';
button.innerHTML=`${ICON}<span class="skill-placeholder storm-time"></span><span class="skill-placeholder skill-empty-mark" aria-hidden="true">+</span><span class="skill-number">${SLOT}</span><span class="skill-mana-cost" aria-label="Стоимость: ${MANA_COST} маны">${MANA_COST}</span>`;
document.querySelector('.skill-bar').append(button);
const arena=$('arena');

// ── Полотно внутри арены, под надписями и индикаторами ──
// z-index 1: выше фона и врага, но ниже имени врага, полоски здоровья, дебафов, кошельков и панелей (у них 2 и больше),
// поэтому туча ничего из этого не закрывает. Координаты на полотне — пиксели арены без её масштаба (CSS zoom).
const canvas=document.createElement('canvas');canvas.id='stormCloudCanvas';canvas.setAttribute('aria-hidden','true');
canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';arena.append(canvas);
const ctx=canvas.getContext('2d');let cw=0,ch=0;
const fit=()=>{const w=arena.clientWidth,h=arena.clientHeight;if(w!==cw||h!==ch){cw=w;ch=h;canvas.width=w;canvas.height=h;}ctx.setTransform(1,0,0,1,0,0);};
const TAU=Math.PI*2,rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k,easeOut=k=>1-(1-k)**3,pick=a=>a[Math.floor(Math.random()*a.length)];
// Клубы — плотные «whitePuff» из набора дыма: полупрозрачные smoke_* на светлом фоне игры почти не видны.
const SM=['whitePuff00','whitePuff05','whitePuff10','whitePuff15','whitePuff20'],SP=['spark_01','spark_04','spark_05'];
const tex=(n,x,y,s,o)=>window.fxTextures?.draw(ctx,n,x,y,s,o);
const preload=()=>window.fxTextures?.preload(...SM,...SP);
// Клубы тучи: место и размер заданы один раз (в единицах масштаба), дальше они только покачиваются.
const PUFFS=Array.from({length:11},(_, j)=>{const u=j/10;return {dx:lerp(-100,100,u)+rnd(-8,8),dy:(j%2?-1:1)*rnd(2,14)-Math.sin(u*Math.PI)*12,size:rnd(92,128)*(.75+.45*Math.sin(u*Math.PI)),tex:pick(SM),rot:rnd(0,TAU),ph:rnd(0,TAU)};});
// Место тучи задано ареной, а не врагом: по центру арены, на высоте полоски здоровья (высоко над врагом). От врага берётся
// только точка, куда бьёт разряд. u — масштаб эффекта, (cx, cy) — центр тучи, (x, y) — цель разряда; всё в пикселях полотна.
function target(){
 const a=arena.getBoundingClientRect(),W=arena.clientWidth,H=arena.clientHeight,z=a.width/(W||a.width)||1;
 const el=document.querySelector('#monster > svg:not(.slash-effect)')||$('monster'),r=el.getBoundingClientRect(),bar=document.querySelector('.hp-metal-frame')?.getBoundingClientRect();
 return {x:(r.left+r.width/2-a.left)/z,y:(r.top+r.height*.35-a.top)/z,u:clamp(W/920,.8,1.5),cx:W/2,cy:bar&&bar.height?(bar.top+bar.height/2-a.top)/z:H*.24};
}
function glow(x,y,r,rgb,a){if(r<=0||a<=0)return;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${rgb},${Math.min(1,a)})`);g.addColorStop(1,`rgba(${rgb},0)`);ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();ctx.restore();}
// Молния: ломаная со случайными изломами (отрезки делятся пополам), три слоя — ореол, свечение, белая сердцевина.
function zigzag(x0,y0,x1,y1,rough,depth=5){let pts=[[x0,y0],[x1,y1]];for(let d=0;d<depth;d++){const n=[];for(let i=0;i<pts.length-1;i++){const [ax,ay]=pts[i],[bx,by]=pts[i+1];n.push(pts[i],[(ax+bx)/2+rnd(-rough,rough),(ay+by)/2+rnd(-rough,rough)*.45]);}n.push(pts[pts.length-1]);pts=n;rough*=.55;}return pts;}
function strokeBolt(pts,w,a){if(a<=0)return;ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';ctx.lineJoin='round';
 for(const [mul,col] of [[5,`rgba(${RGB},${.22*a})`],[2.2,`rgba(${RGB},${.6*a})`],[1,CORE]]){ctx.globalAlpha=mul===1?a:1;ctx.strokeStyle=col;ctx.lineWidth=w*mul;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();}
 ctx.restore();}

// shown — насколько туча проявилась (0…1); bolts, parts, rings — то, что сейчас на экране.
let raf=0,last=0,time=0,shown=0,flash=0,clickFx=0,arc=null;
const bolts=[],parts=[],rings=[];
function sparks(x,y,n,u){for(let i=0;i<n&&parts.length<240;i++){const a=rnd(0,TAU),v=rnd(50,220)*u;parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-30*u,grav:260*u,life:rnd(.3,.6),age:0,size:rnd(8,15)*u,tex:pick(SP),rot:rnd(0,TAU),vr:rnd(-3,3)});}}
function drawCloud(tg,alpha,charge){
 const u=tg.u,x=tg.cx,y=tg.cy;
 // тёмная подложка, чтобы туча читалась на светлом фоне
 {const g=ctx.createRadialGradient(x,y+6*u,0,x,y+6*u,170*u);g.addColorStop(0,`rgba(6,10,18,${.5*alpha})`);g.addColorStop(1,'rgba(6,10,18,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y+6*u,170*u,0,TAU);ctx.fill();}
 for(const p of PUFFS)tex(p.tex,x+p.dx*u+Math.sin(time*.5+p.ph)*4*u,y+(p.dy+8)*u,p.size*u*1.06,{color:CLOUD_DARK,alpha:.9*alpha,rotation:p.rot+time*.03});
 glow(x,y+10*u,125*u,RGB,(.1+.55*charge*charge+(charge>.7?.18*Math.sin(time*28)**2:0)+.5*clickFx)*alpha);
 for(const p of PUFFS)tex(p.tex,x+p.dx*u+Math.sin(time*.5+p.ph)*4*u,y+(p.dy-2)*u,p.size*u*.9,{color:CLOUD,alpha:.8*alpha,rotation:p.rot+time*.03});
 for(const p of PUFFS)if(p.dy<4)tex(p.tex,x+p.dx*u*.9+Math.sin(time*.5+p.ph)*4*u,y+(p.dy-12)*u,p.size*u*.55,{color:CLOUD_LIGHT,alpha:.4*alpha,rotation:p.rot});
 if(clickFx>.5&&arc)strokeBolt(arc.map(([ax,ay])=>[x+ax*u,y+ay*u]),1.4*u,alpha);
}
// Полоска заряда под тучей: сколько осталось до разряда.
function drawMeter(tg,alpha,charge){
 const u=tg.u,w=118*u,x=tg.cx-w/2,y=tg.cy+50*u,h=5*u;
 ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle='rgba(0,0,0,.5)';ctx.fillRect(x-1.5,y-1.5,w+3,h+3);ctx.fillStyle='rgba(255,255,255,.13)';ctx.fillRect(x,y,w,h);ctx.fillStyle=COLOR;ctx.fillRect(x,y,w*charge,h);ctx.restore();
 if(charge>.02)glow(x+w*charge,y+h/2,9*u,RGB,.7*alpha);
}
function frame(now){
 raf=0;const dt=Math.min(.05,(now-last)/1000);last=now;time+=dt;advance();fit();ctx.clearRect(0,0,cw,ch);
 const on=active(),anim=settings.animations,tg=target(),clock=Date.now();
 shown=clamp(shown+(on?dt/.6:-dt/.8));flash=Math.max(0,flash-dt*3);clickFx=Math.max(0,clickFx-dt*5);
 for(let i=bolts.length-1;i>=0;i--){bolts[i].t+=dt;if(bolts[i].t>=bolts[i].life)bolts.splice(i,1);}
 for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.age+=dt;if(p.age>=p.life){parts.splice(i,1);continue;}p.vy+=p.grav*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;}
 for(let i=rings.length-1;i>=0;i--){rings[i].age+=dt;if(rings[i].age>=rings[i].life)rings.splice(i,1);}
 const charge=on?clamp(1-(nextAt-clock)/INTERVAL):0,vis=easeOut(shown);
 ctx.save();
 if(anim){
  for(const b of bolts){const t=b.t,al=t<.06?1:t<.12?.35:t<.2?.95:1-(t-.2)/(b.life-.2);strokeBolt(b.main,b.w,al);for(const br of b.branches)strokeBolt(br,b.w*.5,al*.8);}
  if(vis>0){ctx.save();ctx.translate(tg.cx,tg.cy);ctx.scale(.7+.3*vis,.7+.3*vis);ctx.translate(-tg.cx,-tg.cy);drawCloud(tg,vis,charge);ctx.restore();}
  for(const p of parts){const k=p.age/p.life,al=k<.12?k/.12:1-(k-.12)/.88;tex(p.tex,p.x,p.y,p.size,{color:COLOR,alpha:al,rotation:p.rot,additive:true});}
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(const r of rings){const k=r.age/r.life;ctx.globalAlpha=1-k;ctx.strokeStyle=COLOR;ctx.lineWidth=r.width*(1-k)+.5;ctx.beginPath();ctx.arc(r.x,r.y,Math.max(1,lerp(r.r0,r.r1,easeOut(k))),0,TAU);ctx.stroke();}
  ctx.restore();
  if(flash>0){ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle=`rgba(${RGB},${.22*flash})`;ctx.fillRect(0,0,cw,ch);ctx.restore();glow(tg.x,tg.y,230*tg.u,RGB,.6*flash);}
 }else{bolts.length=parts.length=rings.length=0;flash=0;}
 // полоска заряда видна и без анимаций: по ней понятно, когда ударит разряд
 if(on)drawMeter(tg,anim?vis:1,charge);
 ctx.restore();
 if(on||shown>0||bolts.length||parts.length||rings.length||flash>0)raf=requestAnimationFrame(frame);
}
const start=()=>{if(!raf){last=performance.now();raf=requestAnimationFrame(frame);}};

// Разряд: MULT × урон атаки × сила навыка. Бьёт и при открытых окнах.
function strike(){
 const k=power(),long=longDamageFloat,through=hitThroughWindows;
 window.skillSfx?.play('thunder');
 if(settings.animations){
  const tg=target(),u=tg.u,x0=tg.cx+rnd(-45,45)*u,y0=tg.cy+24*u,x1=tg.x+rnd(-10,10)*u,main=zigzag(x0,y0,x1,tg.y,30*u),branches=[];
  for(let i=0;i<3;i++){const [bx,by]=main[Math.floor(rnd(4,main.length-6))],an=rnd(.2,1.2)*(Math.random()<.5?-1:1)+Math.PI/2,l=rnd(34,78)*u;branches.push(zigzag(bx,by,bx+Math.cos(an)*l,by+Math.sin(an)*l,12*u,3));}
  bolts.push({t:0,life:.42,main,branches,w:2.6*u});flash=.85;sparks(x1,tg.y,14,u);rings.push({x:x1,y:tg.y,r0:14*u,r1:90*u,life:.4,age:0,width:3*u});
  const m=$('monster');m.style.setProperty('--power-shake-scale',1.1);m.classList.remove('hit','power-shaken');void m.offsetWidth;m.classList.add('power-shaken');setTimeout(()=>m.classList.remove('power-shaken'),350);
  start();
 }
 longDamageFloat=hitThroughWindows=true;try{if(!window.iceBlockApi?.absorb(k))attack(true,k);}finally{longDamageFloat=long;hitThroughWindows=through;}// во льду урон копится («Ледяная глыба»)
}
// Ход облака по часам. Зовётся из кадра и по таймеру: в скрытой вкладке кадры не идут, а разряды всё равно должны бить.
function advance(){
 const now=Date.now();
 // Время разряда пришло, пока облако ещё живо. Если врага сейчас нет (убит, следующий ещё не вышел) — разряд ждёт его.
 if(nextAt&&now>=nextAt&&nextAt<=activeUntil+50){
  // Следующий разряд отсчитывается от планового времени, а не от «сейчас»: иначе задержки таймера копятся
  // и последний разряд не успевает до конца облака. Если разряд долго ждал врага — отсчёт идёт от удара.
  if(!locked&&hp>0){strike();nextAt=(now-nextAt>1000?now:nextAt)+INTERVAL;save();}
  else if(now>activeUntil+1500){nextAt=0;save();}
 }
}
// Нажатие в любой точке экрана (левая кнопка мыши или палец), пока облако висит: разряд ближе на CUT_MS.
document.addEventListener('pointerdown',event=>{
 if(!active()||event.button>0||event.isPrimary===false)return;
 const now=Date.now();if(nextAt<=now)return;
 nextAt=Math.max(now,nextAt-CUT_MS);
 if(settings.animations){clickFx=1;arc=zigzag(rnd(-70,-20),rnd(-8,14),rnd(20,70),rnd(-8,14),10,3);}
 advance();start();
},true);
function use(){
 renderMana();
 if(!unlocked||active()||document.querySelector('dialog[open]'))return;
 const now=Date.now();if(now<readyAt)return;
 if(mana<MANA_COST){showManaWarning(button);return;}
 spendSkillMana(MANA_COST);renderMana();window.skillSfx?.play('stormCast');
 activeUntil=now+DURATION;nextAt=now+INTERVAL;readyAt=activeUntil+COOLDOWN;save();saveProgress();
 $('message').textContent=NAME+'! Разряд на '+pct(power())+'% урона раз в '+secs(INTERVAL)+' с. Каждое нажатие приближает разряд на '+secs(CUT_MS)+' с.';
 if(settings.animations){const tg=target();sparks(tg.cx,tg.cy,10,tg.u*.6);}
 start();update();
}

function update(){
 const now=Date.now(),on=active(),cooling=!on&&now<readyAt;
 button.classList.toggle('skill-unlocked',unlocked);button.classList.toggle('storm-on',on);button.classList.toggle('skill-cooling',cooling);
 button.classList.toggle('mana-insufficient',unlocked&&!on&&mana<MANA_COST);
 const left=on?activeUntil-now:cooling?readyAt-now:0;
 button.style.setProperty('--cooldown-angle',(on?left/DURATION:cooling?left/COOLDOWN:0)*360+'deg');
 button.querySelector('.storm-time').textContent=left>0?Math.ceil(left/1000)+'с':'';
 button.disabled=!unlocked||on||(cooling&&mana>=MANA_COST);
 button.title=unlocked?NAME+' · разряд на '+pct(power())+'% урона раз в '+secs(INTERVAL)+' с, '+secs(DURATION)+' с · '+MANA_COST+' маны · Перезарядка '+secs(COOLDOWN)+' с'+(on?' · облако ещё '+Math.ceil(left/1000)+' с':''):'';
 button.setAttribute('aria-label',NAME+(on?' — действует':''));
 setSkillHidden(button,!unlocked,SLOT);
 section.classList.toggle('skill-open',unlocked);
 updateTreePoints();
}
setInterval(()=>{advance();update();if(active()&&!raf)start();},100);
button.addEventListener('click',use);

// ── Окно талантов: ветка в «Магии» ──
const section=document.createElement('section');section.className='talent-section skill-'+SLOT+' openable-tree';section.tabIndex=0;section.setAttribute('role','button');section.setAttribute('aria-haspopup','dialog');section.setAttribute('aria-label','Открыть древо: '+NAME);
section.innerHTML=`<div class="talent-section-heading"><span class="talent-skill-icon" id="stormTreeIcon">${ICON}</span><div><h3>${NAME}</h3><span>Древо талантов</span></div><small id="stormTreePoints"></small></div><div class="talent-preview" aria-hidden="true"><span class="talent-node root-node">${SLOT}</span></div><p>Разряд ${MULT*100}% · раз в ${INTERVAL/1000} с</p>`;
const magic=TALENT_CATEGORIES.find(c=>c.id==='magic');magic.skills.push(INDEX);magic.box.querySelector('.talent-category-row').append(section);talentTreeNames[INDEX]=NAME;
section.onclick=event=>{if(!event.target.closest('button'))openTalentTree(INDEX);};
section.onkeydown=event=>{if(event.target===section&&(event.key==='Enter'||event.code==='Space')){event.preventDefault();event.stopPropagation();openTalentTree(INDEX);}};

function showInfo(anchor){
 hideItemTooltip(true);(anchor.closest('dialog[open]')||document.body).append(itemTooltip);itemTooltip.replaceChildren();itemTooltip.className='item-tooltip skill-info-tooltip';
 const title=document.createElement('h3');title.textContent=NAME;
 const text=document.createElement('p');text.textContent='Над врагом на '+secs(DURATION)+' с появляется грозовая туча и раз в '+secs(INTERVAL)+' с бьёт во врага разрядом. Каждое нажатие в любой точке экрана приближает следующий разряд на '+secs(CUT_MS)+' с; длительность облака от этого не меняется. После облака — '+secs(COOLDOWN)+' с перезарядки.';
 const state=document.createElement('p');state.className='skill-info-state';state.textContent=unlocked?'Навык открыт · '+(window.skillDockHint?.('stormCloud')||'перетащи на панель'):skillUnlockHint(INDEX);
 itemTooltip.append(title,tooltipRow('💧','Мана',String(MANA_COST)),tooltipRow('⚡','Разряд',pct(power())+'% урона атаки'),tooltipRow('⏱','Между разрядами',secs(INTERVAL)+' с'),tooltipRow('👆','Нажатие','−'+secs(CUT_MS)+' с до разряда'),tooltipRow('⏱','Длительность',secs(DURATION)+' с'),tooltipRow('⏱','Перезарядка',secs(COOLDOWN)+' с'),text,state);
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
($('adminUnlockThornspike')||$('adminUnlockFireball')||$('adminUnlockAim')).insertAdjacentHTML('afterend','<button id="adminUnlockStorm" type="button">Открыть '+NAME+'</button>');
$('adminUnlockStorm').addEventListener('click',()=>{unlocked=true;save();update();updateTalentCategories();window.skillDockRefresh?.();preload();adminCommit(NAME+' открыто.');});
// Сброс прогресса закрывает навык, «Вернуть прогресс» в течение минуты возвращает его.
let backup=null;
$('confirmReset').addEventListener('click',()=>{backup={until:Date.now()+60000,unlocked};unlocked=false;activeUntil=0;nextAt=0;readyAt=0;save();update();});
$('undoReset').addEventListener('click',()=>{if(backup&&Date.now()<backup.until){unlocked=backup.unlocked;save();update();}backup=null;});

// timers — для подземелья: время действия и перезарядку можно отложить и вернуть (первый разряд после возврата — через полный интервал).
window.stormCloudApi={unlocked:()=>unlocked,active,use,nextIn:()=>active()?Math.max(0,nextAt-Date.now()):0,
 timers:{get:()=>({activeUntil,readyAt}),set:s=>{activeUntil=s.activeUntil;readyAt=s.readyAt;nextAt=activeUntil>Date.now()?Date.now()+INTERVAL:0;save();update();if(active())start();}}};
if(unlocked)preload();
if(active())start();
update();
})();
