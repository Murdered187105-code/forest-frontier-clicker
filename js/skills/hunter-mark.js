// Навык «Метка охотника» (дальний бой). За 15 маны стрела помечает врага на 10 с: удары навыков дальнего боя по нему
// (Меткий выстрел, Теневой обстрел, Снайперский выстрел, Град стрел) наносят +100% урона (× skillPower(10)). Обычная атака,
// навыки ближнего боя и магии прибавки не получают. Перезарядка 20 с с момента выстрела.
// Бонус работает через обёртку combatStats(), но только пока жив помеченный враг и только во время удара дальнего боя
// (rangedSkillHit в ядре, его выставляет rangedStrike).
// Метка видна прицелом на враге (своё полотно) и значком в ряду дебафов под полоской здоровья (debuffs.js, тип mark).
(()=>{
const KEY='forest-frontier-hunter-mark-v1',NAME='Метка охотника',INDEX=10;
const MANA_COST=15,DURATION=10000,COOLDOWN=20000,BONUS=1,FLIGHT_MS=240;
const ICON=`<img class="hunter-mark-icon" src="assets/hunter-mark-icon.webp" alt="" aria-hidden="true" draggable="false">`;

let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{};}catch{}
let unlocked=saved.unlocked===true,readyAt=Number(saved.readyAt)||0;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({unlocked,readyAt}));}catch{}};
// Метка привязана к врагу: enemySerial растёт при каждом убийстве, сброс боя снимает метку сам.
let markUntil=0,markSerial=-1,markAt=0,flying=null,busy=false,token=0;
const marked=()=>Date.now()<markUntil&&markSerial===enemySerial&&hp>0;
// Таланты (skill-talents.js): сила метки, длительность и перезарядка. talent-base
const T=key=>window.skillTalents?.rank(key)||0,duration=()=>DURATION+T('mark_long')*1000,cooldown=()=>COOLDOWN-T('mark_cool')*1000,manaCost=()=>MANA_COST-T('mark_mana'),BRAND_MS=600000,secs=ms=>String(Math.round(ms/100)/10).replace('.',',');// talent-base
const bonus=()=>(BONUS+T('mark_power')*.1)*(window.skillPower?.(INDEX)??1);

const style=document.createElement('style');
style.textContent=`
.hunter-mark-icon{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover}
#hunterMarkSkill .hunter-mark-icon{position:absolute;inset:3px;width:calc(100% - 6px);height:calc(100% - 6px);pointer-events:none}
#hunterMarkSkill:not(.skill-unlocked) .hunter-mark-icon{opacity:.4;filter:grayscale(.6)}
#hunterMarkSkill.skill-cooling .hunter-mark-icon{opacity:.35}
#hunterMarkSkill.mana-insufficient .hunter-mark-icon{filter:saturate(.4) brightness(.7)}
#hunterMarkSkill .hunter-mark-time{position:absolute;inset:0;display:grid;place-items:center;font-size:18px;font-weight:700;color:#fff;pointer-events:none;text-shadow:0 1px 5px #000,0 0 5px #000;z-index:3}
#hunterMarkSkill.skill-cooling::before{content:'';position:absolute;inset:-2px;border-radius:50%;background:conic-gradient(from 0deg,#edc77b 0deg var(--cooldown-angle),#ff5a2e14 var(--cooldown-angle) 360deg);mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));pointer-events:none;z-index:2}
#hunterMarkSkill .skill-number,#hunterMarkSkill .skill-mana-cost{z-index:4}
#hunterMarkSkill.hunter-mark-on{box-shadow:0 0 14px #ff5a2e99,inset 0 0 10px #ff5a2e}
#hunterMarkCanvas{position:absolute;left:0;top:0;width:100%;height:100%;z-index:4;pointer-events:none}
.talent-skill-icon .hunter-mark-icon,.detail-root .hunter-mark-icon{width:100%;height:100%;pointer-events:none}
#talentTreeContent .detail-root>.hunter-mark-icon{flex:none;margin:0}
`;
document.head.append(style);

// ── Кнопка навыка (запас и слоты панели ведёт skill-dock.js) ──
const button=document.createElement('button');button.type='button';button.className='skill-slot';button.id='hunterMarkSkill';
button.innerHTML=`${ICON}<span class="skill-placeholder hunter-mark-time"></span><span class="skill-placeholder skill-empty-mark" aria-hidden="true">+</span><span class="skill-number">11</span><span class="skill-mana-cost" aria-label="Стоимость: ${manaCost()} маны">${manaCost()}</span>`;
document.querySelector('.skill-bar').append(button);

const arena=$('arena');
const canvas=document.createElement('canvas');canvas.id='hunterMarkCanvas';arena.append(canvas);
const ctx=canvas.getContext('2d');
let running=false,flash=0,lastFrame=0;
const quietFx=()=>!settings.animations||matchMedia('(prefers-reduced-motion: reduce)').matches;
const enemySprite=()=>document.querySelector('#monster > svg:not(.slash-effect)')||$('monster');
function readEnemy(){
 const zoom=arena.currentCSSZoom||1,box=arena.getBoundingClientRect(),r=enemySprite().getBoundingClientRect();
 return {cx:(r.left+r.width/2-box.left)/zoom,cy:(r.top+r.height*.5-box.top)/zoom,rx:r.width*.34/zoom,ry:r.height*.32/zoom,w:box.width/zoom,h:box.height/zoom};
}

// Урон удара навыка дальнего боя: +100%, пока помеченный враг жив. Шанс крита от таланта метки действует на все удары.
const originalCombatStats=combatStats;
combatStats=function(){const stats=originalCombatStats.apply(this,arguments);if(marked()&&stats){if(rangedSkillHit>0)stats.damage=Number((stats.damage*(1+bonus())*(window.skillTalents?.boss('mark_boss',.2)??1)).toFixed(4));if(T('mark_crit'))stats.crit=Math.min(1,stats.crit+T('mark_crit')*.02);}return stats;};
// Урон за удар на панели рисует отдельная renderDamagePlaque, render() его не трогает.
const refresh=()=>{render();if(typeof renderDamagePlaque==='function')renderDamagePlaque();};

function use(){
 renderMana();checkBossTimer();
 if(!unlocked||busy||locked||hp<=0||document.querySelector('dialog[open]'))return;
 if(Date.now()<readyAt)return;
 if(mana<manaCost()){showManaWarning(button);return;}
 spendSkillMana(manaCost());renderMana();window.skillSfx?.play('bow');
 readyAt=Date.now()+cooldown();save();saveProgress();busy=true;update();
 const my=++token,serial=enemySerial;
 if(quietFx()){apply(serial);busy=false;update();return;}
 // Стрела летит от героя (левый нижний угол арены) в центр врага.
 const e=readEnemy();flying={sx:e.w*.12,sy:e.h*.92,tx:e.cx,ty:e.cy,start:performance.now()};start();
 setTimeout(()=>{if(my!==token)return;flying=null;busy=false;apply(serial);update();},FLIGHT_MS);
}
// Стрела только ставит метку, урона не наносит.
function apply(serial){
 if(serial!==enemySerial||locked||hp<=0)return;
 const before=rangedStrike(()=>combatStats().damage);window.skillSfx?.play('mark');
 const hold=T('mark_brand')>0&&window.skillTalents?.isBoss()?BRAND_MS:duration();// «Клеймо»: на боссе метка не истекает
 markUntil=Date.now()+hold;markSerial=enemySerial;markAt=performance.now();flash=1;
 window.debuffs?.add('mark',0,hold);
 $('message').textContent=NAME+'! Урон навыков дальнего боя по врагу +'+Math.round(bonus()*100)+'% на '+secs(duration())+' с.';
 refresh();start();
 if(!quietFx())showGain(rangedStrike(()=>combatStats().damage)-before);
}
// Прибавка к урону всплывает над табличкой урона, как у ярости.
function showGain(gain){
 const value=$('damageValue');if(!value||!(gain>0))return;
 const rect=value.getBoundingClientRect(),pop=document.createElement('span');pop.className='rage-damage-pop';pop.style.color='#ffb27a';pop.style.textShadow='0 0 10px #ff5a2e,0 2px 3px #000';
 pop.textContent='+'+formatAmount(gain);
 pop.style.left=rect.left+rect.width/2+'px';pop.style.top=rect.top-26+'px';document.body.append(pop);setTimeout(()=>pop.remove(),1150);
}

// ── Рисование: летящая стрела и прицел-метка на враге ──
function fitCanvas(){
 const zoom=arena.currentCSSZoom||1,box=arena.getBoundingClientRect(),w=box.width/zoom,h=box.height/zoom,dpr=Math.min(2,devicePixelRatio||1)*zoom,pw=Math.round(w*dpr),ph=Math.round(h*dpr);
 if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
}
function drawArrow(len){
 const k=len/106;ctx.save();ctx.scale(k,k);ctx.lineCap='round';ctx.shadowColor='rgba(255,90,46,.9)';ctx.shadowBlur=12;
 ctx.strokeStyle='#2a1c10';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-94,0);ctx.lineTo(-14,0);ctx.stroke();ctx.shadowBlur=0;
 ctx.strokeStyle='#d9a868';ctx.lineWidth=4.2;ctx.beginPath();ctx.moveTo(-94,0);ctx.lineTo(-14,0);ctx.stroke();
 ctx.fillStyle='#fff1d6';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-23,-7);ctx.lineTo(-17,0);ctx.lineTo(-23,7);ctx.closePath();ctx.fill();
 ctx.fillStyle='#ff6a3a';for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(-75,0);ctx.lineTo(-98,side*9);ctx.lineTo(-106,side*9);ctx.lineTo(-91,0);ctx.fill();}
 ctx.restore();
}
function drawFlight(now){
 const f=flying,k=Math.min(1,(now-f.start)/FLIGHT_MS),x=f.sx+(f.tx-f.sx)*k,y=f.sy+(f.ty-f.sy)*k,ang=Math.atan2(f.ty-f.sy,f.tx-f.sx);
 const back=Math.min(1,k)*Math.hypot(f.tx-f.sx,f.ty-f.sy),bx=x-Math.cos(ang)*Math.min(back,220),by=y-Math.sin(ang)*Math.min(back,220),gr=ctx.createLinearGradient(bx,by,x,y);
 gr.addColorStop(0,'rgba(255,120,60,0)');gr.addColorStop(1,'rgba(255,170,110,.7)');ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle=gr;ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(x,y);ctx.stroke();ctx.restore();
 ctx.save();ctx.translate(x,y);ctx.rotate(ang);drawArrow(80);ctx.restore();
}
// Прицел: кольцо с четырьмя зубцами сжимается на враге, медленно вращается и пульсирует; дуга показывает оставшееся время.
function drawMark(now){
 const e=readEnemy(),t=(now-markAt)/1000,left=Math.min(1,Math.max(0,(markUntil-Date.now())/duration())),R=Math.max(34,Math.min(e.rx,e.ry)*.85);
 const lock=Math.min(1,t/.35),r=R*(1+1.4*(1-lock)**2),rot=t*.6+(1-lock)*2.5;
 // последние 3 секунды метка мигает
 const blink=left*duration()<3000?.55+.45*Math.abs(Math.sin(now/130)):1,a=Math.min(1,lock*1.5)*blink,pulse=1+.05*Math.sin(now/220);
 ctx.save();ctx.translate(e.cx,e.cy);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=a*.8;
 ctx.shadowColor='rgba(255,80,40,1)';ctx.shadowBlur=14;ctx.lineCap='round';
 ctx.strokeStyle='rgba(255,90,46,.95)';ctx.lineWidth=3;
 ctx.save();ctx.rotate(rot);for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(0,0,r*pulse,i*Math.PI/2+.22,(i+1)*Math.PI/2-.22);ctx.stroke();}
 ctx.fillStyle='rgba(255,140,80,.95)';for(let i=0;i<4;i++){ctx.save();ctx.rotate(i*Math.PI/2);ctx.beginPath();ctx.moveTo(0,-r*pulse+2);ctx.lineTo(-7,-r*pulse-12);ctx.lineTo(7,-r*pulse-12);ctx.closePath();ctx.fill();ctx.restore();}
 ctx.restore();
 // оставшееся время — тонкая дуга снаружи
 ctx.shadowBlur=6;ctx.strokeStyle='rgba(255,215,170,.85)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,r*1.2,-Math.PI/2,-Math.PI/2+Math.PI*2*left);ctx.stroke();
 if(flash>0){ctx.globalAlpha=flash;const g=ctx.createRadialGradient(0,0,0,0,0,R*1.4);g.addColorStop(0,'rgba(255,200,150,.9)');g.addColorStop(1,'rgba(255,90,46,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,R*1.4,0,7);ctx.fill();}
 ctx.restore();
}
function frame(now){
 const dt=Math.min(.1,(now-lastFrame)/1000);lastFrame=now;flash=Math.max(0,flash-dt*3);
 fitCanvas();
 const show=!quietFx()&&!arena.classList.contains('dungeon-calm');
 if(show&&flying)drawFlight(now);
 if(show&&marked())drawMark(now);
 if(flying||marked())requestAnimationFrame(frame);else{running=false;fitCanvas();}
}
function start(){if(running)return;running=true;lastFrame=performance.now();requestAnimationFrame(frame);}

let wasMarked=false;
function update(){
 const now=Date.now(),on=marked(),cooling=!busy&&now<readyAt,left=cooling?readyAt-now:0;
 // метка кончилась или враг погиб — урон за удар на панели возвращается
 if(wasMarked&&!on)refresh();
 wasMarked=on;
 button.classList.toggle('skill-unlocked',unlocked);button.classList.toggle('skill-running',busy);button.classList.toggle('skill-cooling',cooling);button.classList.toggle('hunter-mark-on',on);
 {const label=button.querySelector('.skill-mana-cost'),value=String(manaCost()).replace('.',',');if(label&&label.textContent!==value){label.textContent=value;label.setAttribute('aria-label','Стоимость: '+value+' маны');}}
 button.classList.toggle('mana-insufficient',unlocked&&!busy&&mana<manaCost());
 button.style.setProperty('--cooldown-angle',(cooling?Math.min(1,left/cooldown()):0)*360+'deg');
 button.querySelector('.hunter-mark-time').textContent=left>0?Math.ceil(left/1000)+'с':'';
 button.disabled=!unlocked||busy||(cooling&&mana>=manaCost());
 button.title=unlocked?NAME+' · Урон навыков дальнего боя по врагу +'+Math.round(bonus()*100)+'% на '+secs(duration())+' с · '+manaCost()+' маны · Перезарядка '+secs(cooldown())+' с':'';
 button.setAttribute('aria-label',NAME);
 setSkillHidden(button,!unlocked,11);
 section.classList.toggle('skill-open',unlocked);
 updateTreePoints();
}
setInterval(update,100);
button.addEventListener('click',use);

// Сброс боя (этап, подземелье, отступление) снимает метку и отменяет летящую стрелу.
const originalClear=clearBattle;
clearBattle=function(){originalClear.apply(this,arguments);token++;flying=null;busy=false;if(markUntil){markUntil=0;refresh();}};

// ── Окно талантов: ветка в «Дальнем бою» ──
const section=document.createElement('section');section.className='talent-section skill-11 openable-tree';section.tabIndex=0;section.setAttribute('role','button');section.setAttribute('aria-haspopup','dialog');section.setAttribute('aria-label','Открыть древо: '+NAME);
section.innerHTML=`<div class="talent-section-heading"><span class="talent-skill-icon" id="hunterMarkTreeIcon">${ICON}</span><div><h3>${NAME}</h3><span>Древо талантов</span></div><small id="hunterMarkTreePoints"></small></div><div class="talent-preview" aria-hidden="true"><span class="talent-node root-node">11</span></div><p>Дальний бой: урон по врагу +100% · 10 с</p>`;
const ranged=TALENT_CATEGORIES.find(c=>c.id==='ranged');ranged.skills.push(INDEX);ranged.box.querySelector('.talent-category-row').append(section);talentTreeNames[INDEX]=NAME;
section.onclick=event=>{if(!event.target.closest('button'))openTalentTree(INDEX);};
section.onkeydown=event=>{if(event.target===section&&(event.key==='Enter'||event.code==='Space')){event.preventDefault();event.stopPropagation();openTalentTree(INDEX);}};

function showInfo(anchor){
 hideItemTooltip(true);(anchor.closest('dialog[open]')||document.body).append(itemTooltip);itemTooltip.replaceChildren();itemTooltip.className='item-tooltip skill-info-tooltip';
 const title=document.createElement('h3');title.textContent=NAME;
 const text=document.createElement('p');text.textContent='Стрела помечает врага на '+secs(duration())+' с: удары навыков дальнего боя по нему — «Меткий выстрел», «Теневой обстрел», «Снайперский выстрел» и «Град стрел» — наносят на '+Math.round(bonus()*100)+'% больше урона. Обычная атака и навыки ближнего боя и магии прибавки не получают. Сама стрела урона не наносит. Метка пропадает, когда враг погибает. Перезарядка '+secs(cooldown())+' с с момента выстрела.';
 const state=document.createElement('p');state.className='skill-info-state';state.textContent=unlocked?'Навык открыт · '+(window.skillDockHint?.('hunterMark')||'перетащи на панель'):skillUnlockHint(INDEX);
 itemTooltip.append(title,tooltipRow('💧','Мана',String(manaCost())),tooltipRow('🎯','Урон дальнего боя','+'+Math.round(bonus()*100)+'% на '+secs(duration())+' с'),tooltipRow('⚔','Стрела','без урона'),tooltipRow('⏱','Перезарядка',secs(cooldown())+' с'),text,state);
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
($('adminUnlockArrowRain')||$('adminUnlockSniper')||$('adminUnlockAim')).insertAdjacentHTML('afterend','<button id="adminUnlockHunterMark" type="button">Открыть '+NAME+'</button>');
$('adminUnlockHunterMark').addEventListener('click',()=>{unlocked=true;save();update();updateTalentCategories();window.skillDockRefresh?.();adminCommit(NAME+' открыт.');});
// Сброс прогресса закрывает навык, «Вернуть прогресс» в течение минуты возвращает его.
let backup=null;
$('confirmReset').addEventListener('click',()=>{backup={until:Date.now()+60000,unlocked};token++;flying=null;busy=false;markUntil=0;unlocked=false;readyAt=0;save();update();});
$('undoReset').addEventListener('click',()=>{if(backup&&Date.now()<backup.until){unlocked=backup.unlocked;save();update();}backup=null;});

// timers — для подземелья: перезарядку можно отложить и вернуть.
// Таланты на гибель помеченного врага: «Азарт охоты» сокращает перезарядку, «Перенос метки» вешает метку на следующего врага.
let seenSerial=enemySerial,carry=false;
setInterval(()=>{
 if(enemySerial!==seenSerial){
  const wasMarked=markSerial===seenSerial&&Date.now()<markUntil;seenSerial=enemySerial;carry=false;
  if(wasMarked){
   markUntil=Math.min(markUntil,Date.now()+duration());// «Клеймо» дальше босса не уходит
   if(T('mark_haste')){readyAt=Math.max(Date.now(),readyAt-T('mark_haste')*1000);save();update();}
   carry=!!window.skillTalents?.roll('mark_carry',.1);
  }
 }
 // Новый враг уже на арене — метка переходит на него с оставшимся временем.
 if(carry&&!locked&&hp>0){carry=false;if(Date.now()<markUntil){markSerial=enemySerial;markAt=performance.now();flash=1;window.debuffs?.add('mark',0,markUntil-Date.now());refresh();start();}}
},100);
window.hunterMarkApi={unlocked:()=>unlocked,use,marked,timers:{get:()=>({activeUntil:0,readyAt}),set:s=>{readyAt=s.readyAt;save();update();}}};
update();
})();
