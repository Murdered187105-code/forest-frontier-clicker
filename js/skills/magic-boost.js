// Навык «Магическое усиление» (магия, переключаемый). Пока включён, каждую секунду сжигает 1, 2, 3, 4 или 5% максимума маны
// (сколько именно — выбирается в окне древа навыка) и за каждую единицу маны, сгорающую в секунду, увеличивает урон навыков
// на 50% × skillPower(17). Множитель отдаётся ядру через window.skillDamageBoost: его применяет attack ко всем ударам
// навыков (кроме ударов с готовым числом урона), а «Острошип» и «Ледяная глыба» — в своих расчётах.
// Пока навык поддерживается, шкала маны меняет цвет и горит: вид — варианты 1 «Пламя над шкалой» и 6 «Тлеющий край»
// вместе (variants/magic-boost-variants.html). У каждого процента свой цвет шкалы и эффекта. Пламя, искры и дым —
// текстуры Kenney из fx-textures.js.
(()=>{
const KEY='forest-frontier-magic-boost-v1',NAME='Магическое усиление',INDEX=17,SLOT=18;
const LEVELS=[1,2,3,4,5],MIN_MANA=1,BONUS=.5;
// Цвета по проценту сжигания: a и b — заливка шкалы сверху вниз, fx — цвет пламени, искр и рамки; beat — период пульса шкалы.
const PALETTE=[
 {a:'#6ab8ff',b:'#2a6fd0',fx:'#7fc8ff',beat:1.5},
 {a:'#8a8cff',b:'#3a3fc8',fx:'#9aa0ff',beat:1.25},
 {a:'#b070ff',b:'#5a28c0',fx:'#c890ff',beat:1},
 {a:'#ff6ac0',b:'#b0207a',fx:'#ff8ad0',beat:.8},
 {a:'#ff7a4a',b:'#c02a10',fx:'#ffa050',beat:.6}
];
const ICON=`<svg class="magic-boost-icon" viewBox="0 0 48 48" aria-hidden="true"><defs><radialGradient id="magicBoostBg" cx=".5" cy=".4" r=".72"><stop offset="0" stop-color="#3a1f5c"/><stop offset="1" stop-color="#0c0718"/></radialGradient><linearGradient id="magicBoostFlame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6ab8ff"/><stop offset=".55" stop-color="#b070ff"/><stop offset="1" stop-color="#ff7a4a"/></linearGradient></defs><circle cx="24" cy="24" r="23" fill="url(#magicBoostBg)"/><path d="M24 6c2 7 9 10 9 19a9 9 0 0 1-18 0c0-4 2-6 4-9 1 3 2 4 3 4 0-5 0-9 2-14z" fill="url(#magicBoostFlame)" stroke="#fff3d0" stroke-width="1.2" stroke-linejoin="round"/><path d="M24 40V28m0 0-5 5m5-5 5 5" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

let unlocked=false,level=3;
try{const saved=JSON.parse(localStorage.getItem(KEY));unlocked=saved?.unlocked===true;if(LEVELS.includes(saved?.level))level=saved.level;}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({unlocked,level}));}catch{}};
const num=x=>String(Math.round(x*100)/100).replace('.',',');
// Маны в секунду при выбранном проценте и прибавка к урону навыков (1 = +100%).
const T=key=>window.skillTalents?.rank(key)||0;// таланты навыка — skill-talents.js
const rate=()=>maxMana()*level/100,burnRate=()=>rate()*(1-T('boost_save')*.03);
const bonus=()=>BONUS*rate()*(1+T('boost_power')*.1)*(window.skillPower?.(INDEX)??1)*talentState();
// Таланты, которые зависят от боя: запас маны, время работы, босс и раненый враг.
function talentState(){
 const S=window.skillTalents,share=maxMana()>0?mana/maxMana():0;let k=1;
 if(share>.5)k*=1+T('boost_full')*.03;if(share<.3)k*=1+T('boost_low')*.04;
 if(on)k*=1+Math.min(30,heat)*T('boost_heat')*.002;
 return S?k*S.boss('boost_boss',.2)*S.low('boost_exec',.2):k;
}

const style=document.createElement('style');
style.textContent=`
#magicBoostSkill{cursor:pointer}
#magicBoostSkill:disabled{cursor:default}
.magic-boost-icon{display:block;width:100%;height:100%}
#magicBoostSkill .magic-boost-icon{position:absolute;inset:3px;width:calc(100% - 6px);height:calc(100% - 6px);pointer-events:none}
#magicBoostSkill:not(.skill-unlocked) .magic-boost-icon{opacity:.4;filter:grayscale(.6)}
#magicBoostSkill.mana-insufficient .magic-boost-icon{filter:saturate(.4) brightness(.7)}
/* Шкала маны, пока навык поддерживается: цвет по проценту сжигания, раскалённый край, ровный пульс */
#manaBar.magic-boost-on{border-color:var(--boost-fx);box-shadow:inset 0 0 0 1px #102a3a,0 0 14px var(--boost-fx);transition:border-color .4s,box-shadow .4s}
#manaBar.magic-boost-on .mana-fill{background:linear-gradient(to left,rgba(255,255,255,.95),rgba(255,255,255,0) 70px),linear-gradient(var(--boost-a),var(--boost-b));box-shadow:inset 0 0 2px #fff,0 0 8px var(--boost-fx);animation:magic-boost-pulse var(--boost-beat) ease-in-out infinite}
@keyframes magic-boost-pulse{50%{filter:brightness(1.28)}}
#magicBoostFx{position:absolute;left:-24px;top:-66px;width:calc(100% + 120px);height:calc(100% + 90px);pointer-events:none;z-index:2}
.magic-boost-level .spin-mode-buttons button{min-width:52px}
.talent-skill-icon .magic-boost-icon,.detail-root .magic-boost-icon{width:100%;height:100%;pointer-events:none}
#talentTreeContent .detail-root>.magic-boost-icon{flex:none;margin:0}
@media (prefers-reduced-motion:reduce){#manaBar.magic-boost-on .mana-fill{animation:none}}
`;
document.head.append(style);

// ── Кнопка навыка (запас и слоты панели ведёт skill-dock.js) ──
const button=document.createElement('button');button.type='button';button.className='skill-slot';button.id='magicBoostSkill';
button.innerHTML=`${ICON}<span class="skill-placeholder skill-empty-mark" aria-hidden="true">+</span><span class="skill-number">${SLOT}</span><span class="skill-mana-cost"></span>`;
document.querySelector('.skill-bar').append(button);
const burn=manaBurnFx(button,1),costLabel=button.querySelector('.skill-mana-cost');

// ── Полотно над шкалой маны: пламя по кромке, искры, уголёк и дым на краю маны ──
const arena=$('arena'),bar=$('manaBar'),fill=$('manaFill');
const canvas=document.createElement('canvas');canvas.id='magicBoostFx';canvas.setAttribute('aria-hidden','true');bar.append(canvas);
const ctx=canvas.getContext('2d');
const TAU=Math.PI*2,rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),pick=a=>a[Math.floor(Math.random()*a.length)];
const FL=['flame_01','flame_02','flame_04','flame_05'],SP=['spark_01','spark_04','spark_05'],SM=['smoke_01','smoke_05','smoke_07'];
const preload=()=>window.fxTextures?.preload(...FL,...SP,...SM);
const tex=(n,x,y,s,o)=>window.fxTextures?.draw(ctx,n,x,y,s,o);
const quietFx=()=>!settings.animations||matchMedia('(prefers-reduced-motion: reduce)').matches;
const rgb=h=>{const n=parseInt(h.slice(1),16);return `${n>>16&255},${n>>8&255},${n&255}`;};
function glow(x,y,r,color,a){if(r<=0||a<=0)return;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${color},${Math.min(1,a)})`);g.addColorStop(1,`rgba(${color},0)`);ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();ctx.restore();}

let on=false,heat=0,emberUntil=0,seenSerial=0,running=false,last=0,time=0,tickTimer=0,saveTimer=0,manaUiTimer=0,acc={};
const parts=[];
const paused=()=>arena.classList.contains('dungeon-calm');
// Множитель урона навыков для ядра. Цепочка сохраняется, если множитель задаёт кто-то ещё.
const previousBoost=window.skillDamageBoost;
window.skillDamageBoost=()=>(previousBoost?.()??1)*(paused()?1:on?1+bonus():Date.now()<emberUntil&&T('boost_ember')?1+bonus()*.5:1);// «Остаточный жар» — половина усиления ещё 5 с

function paintBar(){
 const p=PALETTE[level-1];
 bar.classList.toggle('magic-boost-on',on);
 if(on){bar.style.setProperty('--boost-a',p.a);bar.style.setProperty('--boost-b',p.b);bar.style.setProperty('--boost-fx',p.fx);bar.style.setProperty('--boost-beat',p.beat+'s');}
}
function setOn(value,noCooldown=false){
 if(on===value)return;on=value;burn.setOn(on,noCooldown);button.setAttribute('aria-pressed',on);
 paintBar();acc={};heat=0;seenSerial=enemySerial;emberUntil=on||noCooldown?0:Date.now()+5000;
 if(on){tickTimer=0;start();}else saveProgress();
 updateUI();
}
function toggle(){
 if(on){setOn(false);return;}
 renderMana();checkBossTimer();
 if(!unlocked||document.querySelector('dialog[open]')||!burn.ready())return;
 if(mana<MIN_MANA){showManaWarning(button);return;}
 window.skillSfx?.play('boostOn');setOn(true);
 $('message').textContent=NAME+': сгорает '+level+'% маны в секунду, урон навыков +'+Math.round(bonus()*100)+'%.';
}
function updateUI(){
 button.classList.toggle('skill-unlocked',unlocked);
 button.classList.toggle('mana-insufficient',unlocked&&!on&&mana<MIN_MANA);
 button.disabled=!unlocked;
 costLabel.textContent=level+'%/с';costLabel.setAttribute('aria-label','Стоимость: '+level+'% маны в секунду');
 button.title=unlocked?NAME+' · сжигает '+level+'% маны в секунду ('+num(burnRate())+' ед.) · урон навыков +'+Math.round(bonus()*100)+'% · '+(on?'выключить':'включить'):'';
 button.setAttribute('aria-label',NAME+(on?' — включено':''));
 setSkillHidden(button,!unlocked,SLOT);
 section.classList.toggle('skill-open',unlocked);
 const levelBox=$('talentTreeDialog').open&&$('talentTreeDialog').querySelector('.magic-boost-level');if(levelBox)fillLevel(levelBox);
 updateTreePoints();
}

// ── Мана: по реальному времени, как у остальных навыков с тратой в секунду ──
function burnMana(dt){
 if(!on)return;
 // Навык вынесли из слота: кнопки выключения больше нет, поэтому он выключается сам.
 if(!button.closest('.skill-bar')){setOn(false);return;}
 if(paused())return;
 const r=burnRate();heat+=dt;tickTimer+=dt;saveTimer+=dt;manaUiTimer+=dt;
 if(enemySerial!==seenSerial){const kills=enemySerial-seenSerial;seenSerial=enemySerial;if(kills>0&&kills<50&&T('boost_kill'))window.skillTalents.mana(kills*T('boost_kill')*.3);}
 regenerateMana();mana=Math.max(0,Number((mana-r*dt).toFixed(6)));
 if(manaUiTimer>=.1){manaUiTimer=0;renderMana();}
 if(tickTimer>=1){tickTimer-=1;burn.tick(num(r));}
 if(saveTimer>=3){saveTimer=0;saveProgress();}
 if(mana<=0){renderMana();setOn(false);showManaWarning(button);}
}
function spawn(o){if(parts.length<260)parts.push(Object.assign({x:0,y:0,vx:0,vy:0,life:.6,age:0,size:14,grow:0,tex:'spark_01',color:'#fff',rot:rnd(0,TAU),vr:rnd(-2,2),grav:0,add:true,alpha:1},o));}
const every=(key,perSecond,dt,fn)=>{acc[key]=(acc[key]||0)+perSecond*dt;while(acc[key]>=1){acc[key]--;fn();}};
function frame(now){
 // После скрытой вкладки время не навёрстывается (потолок 1 с).
 const dt=clamp((now-last)/1000,0,1);last=now;time+=dt;burnMana(dt);
 for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.age+=dt;if(p.age>=p.life){parts.splice(i,1);continue;}p.vy+=p.grav*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;}
 // размеры полотна и место заполненной части шкалы — в пикселях полотна (без масштаба арены)
 const cr=canvas.getBoundingClientRect(),w=canvas.offsetWidth||1,h=canvas.offsetHeight||1,z=cr.width/w||1,dpr=Math.min(1.5,devicePixelRatio||1)*z,pw=Math.round(w*dpr),ph=Math.round(h*dpr);
 if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 if(on&&!paused()&&!quietFx()){
  const fr=fill.getBoundingClientRect(),x0=(fr.left-cr.left)/z,y0=(fr.top-cr.top)/z,fw=fr.width/z,fh=fr.height/z,ex=x0+fw,ey=y0+fh/2,L=level,p=PALETTE[L-1],color=rgb(p.fx),step=Math.min(dt,.05);
  // вариант 1: языки пламени по верхней кромке маны и искры от её края
  every('flame',10+L*9,step,()=>spawn({x:x0+rnd(0,fw),y:y0+2,vx:rnd(-8,8),vy:-rnd(14,26+L*8),life:rnd(.4,.7),size:rnd(14,20+L*4),grow:-.4,tex:pick(FL),color:p.fx}));
  every('spark',6+L*6,step,()=>spawn({x:ex,y:ey+rnd(-8,8),vx:rnd(10,110),vy:rnd(-90,-10),grav:150,life:rnd(.3,.7),size:rnd(7,13),tex:pick(SP),color:Math.random()<.5?p.fx:p.a}));
  // вариант 6: дым от тлеющего края
  every('smoke',2+L*1.2,step,()=>spawn({x:ex,y:ey-8,vx:rnd(-4,14),vy:-rnd(16,30),life:rnd(.8,1.3),size:rnd(16,24),grow:1,tex:pick(SM),color:'#8a94a0',add:false,alpha:.3}));
  for(const q of parts){const k=q.age/q.life,al=q.alpha*(k<.12?k/.12:1-(k-.12)/.88);if(al>0)tex(q.tex,q.x,q.y,q.size*(1+q.grow*k),{color:q.color,alpha:al,rotation:q.rot,additive:q.add});}
  // уголёк на краю маны
  const beat=.75+.25*Math.sin(time*14);glow(ex,ey,(22+L*6)*beat,color,.7);glow(ex,ey,7+L,'255,255,255',.9);
  tex('flame_04',ex,ey-6,22+L*6,{color:p.fx,alpha:.8,rotation:Math.sin(time*6)*.3,additive:true});
 }else if(parts.length){
  for(const q of parts){const k=q.age/q.life,al=q.alpha*(k<.12?k/.12:1-(k-.12)/.88);if(al>0)tex(q.tex,q.x,q.y,q.size*(1+q.grow*k),{color:q.color,alpha:al,rotation:q.rot,additive:q.add});}
 }
 if(on||parts.length)requestAnimationFrame(frame);else{running=false;ctx.clearRect(0,0,w,h);}
}
function start(){if(running)return;running=true;last=performance.now();requestAnimationFrame(frame);}
// Свёрнутое приложение: кадров нет, мана продолжает сгорать от фоновых тиков.
window.hiddenTick?.(()=>{if(!on)return;const now=performance.now(),dt=clamp((now-last)/1000,0,5);last=now;burnMana(dt);});
button.addEventListener('click',toggle);
setInterval(updateUI,200);

// ── Окно талантов: ветка в «Магии» ──
const section=document.createElement('section');section.className='talent-section skill-'+SLOT+' openable-tree';section.tabIndex=0;section.setAttribute('role','button');section.setAttribute('aria-haspopup','dialog');section.setAttribute('aria-label','Открыть древо: '+NAME);
section.innerHTML=`<div class="talent-section-heading"><span class="talent-skill-icon" id="magicBoostTreeIcon">${ICON}</span><div><h3>${NAME}</h3><span>Древо талантов</span></div><small id="magicBoostTreePoints"></small></div><div class="talent-preview" aria-hidden="true"><span class="talent-node root-node">${SLOT}</span></div><p>Сжигает ману · урон навыков выше</p>`;
const magic=TALENT_CATEGORIES.find(c=>c.id==='magic');magic.skills.push(INDEX);magic.box.querySelector('.talent-category-row').append(section);talentTreeNames[INDEX]=NAME;
section.onclick=event=>{if(!event.target.closest('button'))openTalentTree(INDEX);};
section.onkeydown=event=>{if(event.target===section&&(event.key==='Enter'||event.code==='Space')){event.preventDefault();event.stopPropagation();openTalentTree(INDEX);}};

function showInfo(anchor){
 hideItemTooltip(true);(anchor.closest('dialog[open]')||document.body).append(itemTooltip);itemTooltip.replaceChildren();itemTooltip.className='item-tooltip skill-info-tooltip';
 const title=document.createElement('h3');title.textContent=NAME;
 const text=document.createElement('p');text.textContent='Переключаемый навык: пока он включён, каждую секунду сгорает выбранная доля маны — от '+LEVELS[0]+' до '+LEVELS[LEVELS.length-1]+'% её максимума. За каждую единицу маны, сгорающую в секунду, урон навыков растёт на '+Math.round(BONUS*100)+'%. Процент выбирается в этом окне, под значком навыка. Шкала маны при этом горит своим цветом для каждого процента. Когда мана кончается, навык выключается.';
 const state=document.createElement('p');state.className='skill-info-state';state.textContent=unlocked?'Навык открыт · '+(window.skillDockHint?.('magicBoost')||'перетащи на панель'):skillUnlockHint(INDEX);
 itemTooltip.append(title,tooltipRow('💧','Мана',level+'% в секунду ('+num(burnRate())+' ед.)'),tooltipRow('⚔','Урон навыков','+'+Math.round(bonus()*100)+'%'),tooltipRow('⏱','Перезарядка','5 с после выключения'),text,state);
 itemTooltip.hidden=false;if(itemTooltip.showPopover&&!itemTooltip.matches(':popover-open'))itemTooltip.showPopover();placeItemTooltip(anchor);
}
skillUnlockers[INDEX]=()=>unlock();
function unlock(){
 if(unlocked||!spendSkillUnlock(INDEX))return;
 unlocked=true;save();saveProgress();render();updateUI();updateTalentCategories();window.skillDockRefresh?.();preload();
}
const originalOpenTree=openTalentTree;
openTalentTree=function(index){
 originalOpenTree(index);
 $('talentTreeDialog').querySelector('.magic-boost-level')?.remove();
 if(index!==INDEX)return;
 const old=$('talentTreeContent').querySelector('.detail-root'),root=document.createElement('button');
 root.type='button';root.className='detail-root talent-node';root.innerHTML=ICON;root.classList.toggle('talent-learned',unlocked);root.setAttribute('aria-label',NAME);
 const info=()=>showInfo(root);
 root.addEventListener('mouseenter',info);root.addEventListener('mouseleave',hideItemTooltip);root.addEventListener('focus',info);root.addEventListener('blur',hideItemTooltip);
 root.addEventListener('click',()=>{unlock();root.classList.toggle('talent-learned',unlocked);info();renderLevel();});
 old?.replaceWith(root);
 renderLevel();
};
// Выбор процента сжигания в окне древа (оформление — общие стили .spin-mode из sword-spin.js).
function setLevel(value){
 if(!LEVELS.includes(value)||level===value)return;level=value;save();paintBar();updateUI();
 const box=$('talentTreeDialog').querySelector('.magic-boost-level');if(box)fillLevel(box);
}
function fillLevel(box){
 box.querySelectorAll('button').forEach(b=>{const n=Number(b.dataset.level),on=n===level;b.setAttribute('aria-pressed',String(on));b.style.borderColor=on?PALETTE[n-1].fx:'';b.style.color=on?PALETTE[n-1].fx:'';});
 box.querySelector('small').textContent='Сгорает '+num(burnRate())+' маны в секунду, урон навыков +'+Math.round(bonus()*100)+'%.';
}
function renderLevel(){
 let box=$('talentTreeDialog').querySelector('.magic-boost-level');
 if(!unlocked){box?.remove();return;}
 if(!box){
  box=document.createElement('div');box.className='spin-mode magic-boost-level';box.setAttribute('role','group');box.setAttribute('aria-label','Сколько маны сжигать в секунду');
  box.innerHTML='<span class="spin-mode-label">Сжигать маны в секунду</span><div class="spin-mode-buttons">'+LEVELS.map(n=>`<button type="button" data-level="${n}">${n}%</button>`).join('')+'</div><small></small>';
  box.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>setLevel(Number(b.dataset.level))));
  $('talentTreeContent').before(box);
 }
 fillLevel(box);
}

// Сброс боя (этап, вход и выход из подземелья, отступление) выключает навык, как остальные навыки с тратой маны в секунду.
const originalClearBattle=clearBattle;
clearBattle=function(){originalClearBattle.apply(this,arguments);setOn(false,true);};
// Админ-панель.
($('adminUnlockIceBlock')||$('adminUnlockFireball')||$('adminUnlockAim')).insertAdjacentHTML('afterend','<button id="adminUnlockMagicBoost" type="button">Открыть '+NAME+'</button>');
$('adminUnlockMagicBoost').addEventListener('click',()=>{unlocked=true;save();updateUI();updateTalentCategories();window.skillDockRefresh?.();preload();adminCommit(NAME+' открыто.');});
// Сброс прогресса закрывает навык, «Вернуть прогресс» в течение минуты возвращает его.
let backup=null;
$('confirmReset').addEventListener('click',()=>{backup={until:Date.now()+60000,unlocked};setOn(false,true);unlocked=false;save();updateUI();});
$('undoReset').addEventListener('click',()=>{if(backup&&Date.now()<backup.until){unlocked=backup.unlocked;save();updateUI();}backup=null;});

window.magicBoostApi={unlocked:()=>unlocked,active:()=>on,toggle,level:()=>level,setLevel,rate,bonus};
if(unlocked)preload();
updateUI();
})();
