// Навык «Град стрел» (дальний бой, переключаемый, как «Вихрь»). Пока включён, сжигает 5 маны в секунду.
// Автоматический режим: на врага падает 2 стрелы в секунду. Ручной: каждый клик по арене сбрасывает одну стрелу.
// Стрелы летят сверху конусом над врагом, втыкаются и тают; каждая наносит 100% урона атаки (может критовать, × skillPower(9)).
(()=>{
const KEY='forest-frontier-arrow-rain-v1',NAME='Град стрел',INDEX=9;
const MANA_PER_SECOND=5,MIN_MANA=1,AUTO_RATE=2,DAMAGE=1;
// Таланты (skill-talents.js): урон стрелы, стрел в секунду и мана.
const T=key=>window.skillTalents?.rank(key)||0,manaRate=()=>MANA_PER_SECOND-T('rain_mana')*.3,autoRate=()=>AUTO_RATE+T('rain_rate')*.2,damage=()=>DAMAGE*(1+T('rain_power')*.1),num=x=>String(Math.round(x*100)/100).replace('.',',');
// Попадание стрелы с талантами: множители урона, каждая десятая стрела, возврат маны.
let rainShots=0;
function rainStrike(){
 const S=window.skillTalents;let k=damage()*(window.skillPower?.(INDEX)??1);
 if(S){if(S.roll('rain_crit',.04))k*=2;k*=S.boss('rain_boss',.2)*S.low('rain_exec',.3);if(T('rain_storm')&&++rainShots%10===0)k*=5;}
 window.skillSfx?.play('arrowHit');
 hitThroughWindows=true;try{rangedStrike(()=>attack(true,k,true));}finally{hitThroughWindows=false;}
 if(S?.roll('rain_flow',.03))S.mana(1);
}
// Конус: стрелы прилетают с направлений до CONE_HALF радиан от вертикали (вместе 60°). Скорость полёта — в пикселях арены в секунду.
const CONE_HALF=Math.PI/6,SPEED=900,STICK_S=.9;
const HIT={cx:.5,cy:.5,rx:.34,ry:.32};
const ICON=`<img class="arrow-rain-icon" src="assets/arrow-rain-icon.webp?v=2" alt="" aria-hidden="true" draggable="false">`;

let unlocked=false,auto=true;
// В сохранении нет режима — значит автоматический (режим по умолчанию).
try{const saved=JSON.parse(localStorage.getItem(KEY));unlocked=saved?.unlocked===true;auto=saved?.auto!==false;}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({unlocked,auto}));}catch{}};

const style=document.createElement('style');
style.textContent=`
#arrowRainSkill{cursor:pointer}
#arrowRainSkill:disabled{cursor:default}
.arrow-rain-icon{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover}
#arrowRainSkill .arrow-rain-icon{position:absolute;inset:3px;width:calc(100% - 6px);height:calc(100% - 6px);pointer-events:none}
#arrowRainSkill.mana-insufficient .arrow-rain-icon{filter:saturate(.4) brightness(.7)}
#arrowRainCanvas{position:absolute;left:0;top:0;width:100%;height:100%;z-index:4;pointer-events:none}
.talent-skill-icon .arrow-rain-icon,.detail-root .arrow-rain-icon{width:100%;height:100%;pointer-events:none}
`;
document.head.append(style);

// ── Кнопка навыка (запас и слоты панели ведёт skill-dock.js) ──
const button=document.createElement('button');button.type='button';button.className='skill-slot';button.id='arrowRainSkill';
button.innerHTML=`${ICON}<span class="skill-placeholder skill-empty-mark" aria-hidden="true">+</span><span class="skill-number">10</span><span class="skill-mana-cost"></span>`;
document.querySelector('.skill-bar').append(button);
const burn=manaBurnFx(button,MANA_PER_SECOND),costLabel=button.querySelector('.skill-mana-cost');

const arena=$('arena');
const canvas=document.createElement('canvas');canvas.id='arrowRainCanvas';arena.append(canvas);
const ctx=canvas.getContext('2d');

let on=false,running=false,last=0,acc=0,tickTimer=0,saveTimer=0,manaUiTimer=0;
let arrows=[],stuck=[],parts=[];

const quietFx=()=>!settings.animations||matchMedia('(prefers-reduced-motion: reduce)').matches;
const modalOpen=()=>!!document.querySelector('dialog[open]');
// Автоматический режим не останавливается из-за открытых окон; ручной (стрела за клик) ждёт, пока окно закроют.
const paused=()=>arena.classList.contains('dungeon-calm')||modalOpen()&&!auto;
const enemyKey=()=>(window.dungeonApi?.active()?'dg:':'')+zone+':'+zoneKills+':'+kills;
const enemySprite=()=>document.querySelector('#monster > svg:not(.slash-effect)')||$('monster');
const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),pick=a=>a[Math.floor(Math.random()*a.length)];
function readEnemy(){
 const zoom=arena.currentCSSZoom||1,box=arena.getBoundingClientRect(),r=enemySprite().getBoundingClientRect();
 return {cx:(r.left+r.width*HIT.cx-box.left)/zoom,cy:(r.top+r.height*HIT.cy-box.top)/zoom,rx:r.width*HIT.rx/zoom,ry:r.height*HIT.ry/zoom};
}
window.fxTextures?.preload('whitePuff00','whitePuff03','whitePuff06');

function setOn(value,noCooldown=false){
 if(on===value)return;on=value;burn.setOn(on,noCooldown);button.setAttribute('aria-pressed',on);
 if(on){acc=auto?.75:0;tickTimer=0;start();}else saveProgress();
 updateUI();
}
function toggle(){
 if(on){setOn(false);return;}
 renderMana();checkBossTimer();
 if(!unlocked||modalOpen()||!burn.ready())return;
 if(mana<MIN_MANA){showManaWarning(button);return;}
 setOn(true);
}
function updateUI(){
 button.classList.toggle('skill-unlocked',unlocked);
 button.classList.toggle('mana-insufficient',unlocked&&!on&&mana<MIN_MANA);
 button.disabled=!unlocked;
 costLabel.textContent=num(manaRate())+'/с';costLabel.setAttribute('aria-label','Стоимость: '+num(manaRate())+' маны в секунду');
 button.title=unlocked?NAME+' · '+(auto?'автоматический: '+num(autoRate())+' стрелы в секунду':'ручной: стрела за клик')+' · '+num(manaRate())+' маны в секунду · '+(on?'выключить':'включить'):'';
 button.setAttribute('aria-label',NAME+(on?' — включён':''));
 setSkillHidden(button,!unlocked,10);
 section.classList.toggle('skill-open',unlocked);
 updateTreePoints();
}

// ── Стрелы ──
// Стрела вылетает из-за верхнего края арены под случайным углом конуса и летит в случайную точку врага.
// Стрелы падают и в паузе между врагами (враг убит, следующий ещё не появился): такая стрела без цели (enemy:null)
// ранит того, кто окажется на арене, когда она упадёт.
function fire(extra=false){
 if(!on||paused())return;
 const e=readEnemy(),a=rnd(0,Math.PI*2),r=Math.sqrt(Math.random());
 const tx=e.cx+Math.cos(a)*r*e.rx,ty=e.cy+Math.sin(a)*r*e.ry,tilt=rnd(-CONE_HALF,CONE_HALF),dist=(ty+60)/Math.cos(tilt);
 const sx=tx-Math.sin(tilt)*dist,sy=ty-Math.cos(tilt)*dist,len=clamp(e.rx*1.1,50,100);
 arrows.push({sx,sy,tx,ty,x:sx,y:sy,t:0,dur:dist/SPEED,ang:Math.atan2(ty-sy,tx-sx),len,enemy:!locked&&hp>0?enemyKey():null});start();
 if(!extra&&window.skillTalents?.roll('rain_double',.04))fire(true);// «Двойной залп»
}
function land(a){
 // Враг, в которого целилась стрела, сменился или умирает — стрела просто втыкается без урона.
 if((a.enemy===null||a.enemy===enemyKey())&&!locked&&hp>0&&!paused())rainStrike();
 if(quietFx())return;
 stuck.push({x:a.tx,y:a.ty,ang:a.ang,len:a.len,life:0,depth:rnd(.25,.4)});
 for(let i=0;i<3;i++)parts.push({kind:'puff',x:a.tx,y:a.ty,vx:rnd(-40,40),vy:rnd(-40,40),life:0,max:rnd(.4,.6),size:rnd(18,30)*a.len/46,tex:pick(['whitePuff00','whitePuff03','whitePuff06']),rot:rnd(0,7)});
 for(let i=0;i<5;i++){const ang=rnd(-Math.PI,0),v=rnd(80,180);parts.push({kind:'spark',x:a.tx,y:a.ty,vx:Math.cos(ang)*v,vy:Math.sin(ang)*v,life:0,max:rnd(.25,.35),trail:[]});}
}
// Стрела остриём по +x, остриё в (0,0) — та же форма, что у «Теневого обстрела».
function drawArrow(len){
 const k=len/106;ctx.save();ctx.scale(k,k);ctx.lineCap='round';ctx.shadowColor='rgba(0,0,0,.6)';ctx.shadowBlur=5;
 // светлое древко с тёмной окантовкой — видно и на тёмном лесе, и на светлом враге
 ctx.strokeStyle='#2a1c10';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-94,0);ctx.lineTo(-14,0);ctx.stroke();ctx.shadowBlur=0;
 ctx.strokeStyle='#b8874e';ctx.lineWidth=4.2;ctx.beginPath();ctx.moveTo(-94,0);ctx.lineTo(-14,0);ctx.stroke();
 ctx.fillStyle='#c9ced6';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-23,-7);ctx.lineTo(-17,0);ctx.lineTo(-23,7);ctx.closePath();ctx.fill();
 ctx.fillStyle='#e6e0d2';for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(-75,0);ctx.lineTo(-98,side*9);ctx.lineTo(-106,side*9);ctx.lineTo(-91,0);ctx.fill();}
 ctx.restore();
}
function fitCanvas(){
 const zoom=arena.currentCSSZoom||1,box=arena.getBoundingClientRect(),w=box.width/zoom,h=box.height/zoom,dpr=Math.min(2,devicePixelRatio||1)*zoom,pw=Math.round(w*dpr),ph=Math.round(h*dpr);
 if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
}

// ── Кадр ──
// Мана считается по реальному времени, как у «Вихря».
function burnMana(dt){
 if(!on)return;
 // Навык вынесли из слота: кнопки выключения больше нет, поэтому он выключается сам.
 if(!button.closest('.skill-bar')){setOn(false);return;}
 if(paused())return;
 tickTimer+=dt;saveTimer+=dt;manaUiTimer+=dt;
 regenerateMana();mana=Math.max(0,Number((mana-manaRate()*dt).toFixed(6)));
 if(manaUiTimer>=.1){manaUiTimer=0;renderMana();}
 if(tickTimer>=1){tickTimer-=1;burn.tick(manaRate());}
 if(saveTimer>=3){saveTimer=0;saveProgress();}
 if(mana<=0){renderMana();setOn(false);showManaWarning(button);}
}
function step(dt){
 if(on&&auto&&!paused()){acc+=dt*autoRate();while(acc>=1){acc--;fire();}}
 for(const a of arrows){a.t+=dt;const k=Math.min(1,a.t/a.dur);a.x=a.sx+(a.tx-a.sx)*k;a.y=a.sy+(a.ty-a.sy)*k;if(k>=1&&!a.done){a.done=true;land(a);}}
 arrows=arrows.filter(a=>!a.done);
 for(const s of stuck)s.life+=dt;stuck=stuck.filter(s=>s.life<STICK_S);
 for(const p of parts){p.life+=dt;const d=Math.exp(-(p.kind==='puff'?2:3)*dt);p.vx*=d;p.vy=p.vy*d+(p.kind==='spark'?500*dt:0);p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.trail){p.trail.push([p.x,p.y]);if(p.trail.length>4)p.trail.shift();}}
 parts=parts.filter(p=>p.life<p.max);
}
function draw(){
 if(arena.classList.contains('dungeon-calm'))return;
 for(const s of stuck){ctx.save();ctx.globalAlpha=1-clamp((s.life-STICK_S+.4)/.4,0,1);ctx.translate(s.x+Math.cos(s.ang)*s.len*s.depth,s.y+Math.sin(s.ang)*s.len*s.depth);ctx.rotate(s.ang);drawArrow(s.len);ctx.restore();}
 for(const p of parts)if(p.kind==='puff'){const k=p.life/p.max;window.fxTextures?.draw(ctx,p.tex,p.x,p.y,p.size*(1+.8*k),{color:'#c8bca8',alpha:(1-k)*.35*Math.min(1,k*8),rotation:p.rot});}
 for(const a of arrows){
  // лёгкий след за летящей стрелой
  const tx=a.x-Math.cos(a.ang)*a.len,ty=a.y-Math.sin(a.ang)*a.len,bx=tx-Math.cos(a.ang)*a.len*1.4,by=ty-Math.sin(a.ang)*a.len*1.4,gr=ctx.createLinearGradient(bx,by,tx,ty);
  gr.addColorStop(0,'rgba(255,240,210,0)');gr.addColorStop(1,'rgba(255,240,210,.35)');ctx.save();ctx.strokeStyle=gr;ctx.lineWidth=2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(tx,ty);ctx.stroke();ctx.restore();
  ctx.save();ctx.translate(a.x,a.y);ctx.rotate(a.ang);drawArrow(a.len);ctx.restore();}
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';ctx.lineWidth=1.6;
 for(const p of parts){if(p.kind!=='spark'||p.trail.length<2)continue;ctx.strokeStyle=`rgba(255,230,170,${1-p.life/p.max})`;ctx.beginPath();p.trail.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();}
 ctx.restore();
}
function frame(now){
 // После скрытой вкладки время не навёрстывается (потолок 1 с).
 const dt=clamp((now-last)/1000,0,1);last=now;
 burnMana(dt);
 const steps=Math.max(1,Math.ceil(dt/.033));for(let i=0;i<steps;i++)step(dt/steps);
 fitCanvas();draw();
 if(on||arrows.length||stuck.length||parts.length)requestAnimationFrame(frame);else{running=false;fitCanvas();}
}
function start(){if(running)return;running=true;last=performance.now();requestAnimationFrame(frame);}
// Свёрнутое приложение: кадров нет, поэтому автоматический режим идёт от фоновых тиков — тот же расчёт без рисования.
// last общий с frame: когда окно вернётся, первый кадр продолжит с этого места.
window.hiddenTick?.(()=>{
 if(!on||!auto)return;
 const now=performance.now(),dt=clamp((now-last)/1000,0,5);last=now;
 burnMana(dt);const steps=Math.max(1,Math.ceil(dt/.033));for(let i=0;i<steps;i++)step(dt/steps);
});

// Ручной режим: любой клик по арене (кроме её кнопок) сбрасывает одну стрелу.
arena.addEventListener('pointerdown',event=>{
 if(!on||auto||event.button!==0||event.target.closest('button,a,input,select,dialog'))return;
 fire();
},true);
button.addEventListener('click',toggle);
setInterval(updateUI,200);

// ── Окно талантов: ветка в «Дальнем бою» ──
const section=document.createElement('section');section.className='talent-section skill-10 openable-tree';section.tabIndex=0;section.setAttribute('role','button');section.setAttribute('aria-haspopup','dialog');section.setAttribute('aria-label','Открыть древо: '+NAME);
section.innerHTML=`<div class="talent-section-heading"><span class="talent-skill-icon" id="arrowRainTreeIcon">${ICON}</span><div><h3>${NAME}</h3><span>Древо талантов</span></div><small id="arrowRainTreePoints"></small></div><div class="talent-preview" aria-hidden="true"><span class="talent-node root-node">10</span></div><p>Стрелы с неба · переключаемый</p>`;
const ranged=TALENT_CATEGORIES.find(c=>c.id==='ranged');ranged.skills.push(INDEX);ranged.box.querySelector('.talent-category-row').append(section);talentTreeNames[INDEX]=NAME;
section.onclick=event=>{if(!event.target.closest('button'))openTalentTree(INDEX);};
section.onkeydown=event=>{if(event.target===section&&(event.key==='Enter'||event.code==='Space')){event.preventDefault();event.stopPropagation();openTalentTree(INDEX);}};

function showInfo(anchor){
 hideItemTooltip(true);(anchor.closest('dialog[open]')||document.body).append(itemTooltip);itemTooltip.replaceChildren();itemTooltip.className='item-tooltip skill-info-tooltip';
 const title=document.createElement('h3');title.textContent=NAME;
 const text=document.createElement('p');text.textContent='Переключаемый навык: пока он включён, на врага сверху падают стрелы. В автоматическом режиме — '+num(autoRate())+' стрелы в секунду, в ручном — одна стрела за каждый клик по арене. Каждая стрела наносит '+Math.round(damage()*(window.skillPower?.(INDEX)??1)*100)+'% урона атаки и может быть критической. Режим переключается в этом окне, под значком навыка. Когда мана кончается, навык выключается.';
 const state=document.createElement('p');state.className='skill-info-state';state.textContent=unlocked?'Навык открыт · '+(window.skillDockHint?.('arrowRain')||'перетащи на панель'):skillUnlockHint(INDEX);
 itemTooltip.append(title,tooltipRow('🏹','Режим',auto?'автоматический · '+num(autoRate())+' стрелы в секунду':'ручной · стрела за клик'),tooltipRow('💧','Мана',num(manaRate())+' в секунду'),tooltipRow('⚔','Урон стрелы',Math.round(damage()*(window.skillPower?.(INDEX)??1)*100)+'% от атаки'),tooltipRow('⏱','Перезарядка','5 с после выключения'),text,state);
 itemTooltip.hidden=false;if(itemTooltip.showPopover&&!itemTooltip.matches(':popover-open'))itemTooltip.showPopover();placeItemTooltip(anchor);
}
skillUnlockers[INDEX]=()=>unlock();
function unlock(){
 if(unlocked||!spendSkillUnlock(INDEX))return;
 unlocked=true;save();saveProgress();render();updateUI();updateTalentCategories();window.skillDockRefresh?.();
}
const originalOpenTree=openTalentTree;
openTalentTree=function(index){
 originalOpenTree(index);
 $('talentTreeDialog').querySelector('.arrow-mode')?.remove();
 if(index!==INDEX)return;
 const old=$('talentTreeContent').querySelector('.detail-root'),root=document.createElement('button');
 root.type='button';root.className='detail-root talent-node';root.innerHTML=ICON;root.classList.toggle('talent-learned',unlocked);root.setAttribute('aria-label',NAME);
 const info=()=>showInfo(root);
 root.addEventListener('mouseenter',info);root.addEventListener('mouseleave',hideItemTooltip);root.addEventListener('focus',info);root.addEventListener('blur',hideItemTooltip);
 root.addEventListener('click',()=>{unlock();root.classList.toggle('talent-learned',unlocked);info();renderMode();});
 old?.replaceWith(root);
 renderMode();
};
// Переключатель режима в окне древа (оформление — общие стили .spin-mode из sword-spin.js).
function setMode(value){if(auto===value)return;auto=value;acc=0;save();updateUI();const box=$('talentTreeDialog').querySelector('.arrow-mode');if(box)fillMode(box);}
function fillMode(box){
 box.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.mode==='auto')===auto)));
 box.querySelector('small').textContent=auto?'Стрелы падают сами: 2 в секунду.':'Каждый клик по арене сбрасывает одну стрелу.';
}
function renderMode(){
 let box=$('talentTreeDialog').querySelector('.arrow-mode');
 if(!unlocked){box?.remove();return;}
 if(!box){
  box=document.createElement('div');box.className='spin-mode arrow-mode';box.setAttribute('role','group');box.setAttribute('aria-label','Режим навыка '+NAME);
  box.innerHTML='<span class="spin-mode-label">Режим стрельбы</span><div class="spin-mode-buttons"><button type="button" data-mode="manual">Ручной</button><button type="button" data-mode="auto">Автоматический</button></div><small></small>';
  box.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode==='auto')));
  $('talentTreeContent').before(box);
 }
 fillMode(box);
}

// Сброс боя (этап, вход и выход из подземелья, отступление) выключает навык, как «Вихрь».
const originalClearBattle=clearBattle;
clearBattle=function(){originalClearBattle.apply(this,arguments);setOn(false,true);arrows=[];};
// Админ-панель.
($('adminUnlockSniper')||$('adminUnlockAim')).insertAdjacentHTML('afterend','<button id="adminUnlockArrowRain" type="button">Открыть '+NAME+'</button>');
$('adminUnlockArrowRain').addEventListener('click',()=>{unlocked=true;save();updateUI();updateTalentCategories();window.skillDockRefresh?.();adminCommit(NAME+' открыт.');});
// Сброс прогресса закрывает навык, «Вернуть прогресс» в течение минуты возвращает его.
let backup=null;
$('confirmReset').addEventListener('click',()=>{backup={until:Date.now()+60000,unlocked};setOn(false,true);unlocked=false;save();updateUI();});
$('undoReset').addEventListener('click',()=>{if(backup&&Date.now()<backup.until){unlocked=backup.unlocked;save();updateUI();}backup=null;});

window.arrowRainApi={unlocked:()=>unlocked,active:()=>on,toggle,auto:()=>auto,setAuto:setMode};
updateUI();
})();
