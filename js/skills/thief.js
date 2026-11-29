// Навык «Искусный вор». За 20 маны на 45 с всё получаемое золото (награды за врагов, «Удар насквозь»)
// увеличивается на 100% (× skillPower(11)), затем 15 с перезарядки — как у «Неистовой ярости».
// Множитель отдаётся ядру через window.goldGainMultiplier (функция goldGain в index.html).
// Время действия идёт по реальному времени и сохраняется, перезагрузка навык не снимает.
(()=>{
const KEY='forest-frontier-thief-v1',NAME='Искусный вор',INDEX=11;
const MANA_COST=20,DURATION=45000,COOLDOWN=15000,BONUS=1;
const ICON=`<img class="thief-icon" src="assets/thief-icon.webp" alt="" aria-hidden="true" draggable="false">`;

let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{};}catch{}
let unlocked=saved.unlocked===true,activeUntil=Number(saved.activeUntil)||0,readyAt=Number(saved.readyAt)||0;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({unlocked,activeUntil,readyAt}));}catch{}};
const active=()=>Date.now()<activeUntil;
// Таланты (skill-talents.js): бонус золота, длительность и перезарядка. talent-base
const T=key=>window.skillTalents?.rank(key)||0,duration=()=>DURATION+T('thief_long')*3000,cooldown=()=>COOLDOWN-T('thief_cool')*1000,manaCost=()=>MANA_COST-T('thief_mana')*1.5,secs=ms=>String(Math.round(ms/100)/10).replace('.',',');// talent-base
const bonus=()=>(BONUS+T('thief_power')*.1)*(window.skillPower?.(INDEX)??1);
const pct=()=>Math.round(bonus()*100);

// Множитель золота для ядра: пока навык действует — 1 + бонус. Цепочка сохраняется, если множитель задаёт кто-то ещё.
const previousMultiplier=window.goldGainMultiplier;
// «Двойное дно» умножает золото ещё раз, «Заначка» оставляет половину бонуса на перезарядке.
const stash=()=>!active()&&unlocked&&T('thief_stash')>0&&Date.now()<readyAt;
window.goldGainMultiplier=()=>(previousMultiplier?.()??1)*(active()?(1+bonus())*(1+T('thief_greed')*.2):stash()?1+bonus()*.5:1);
let seenSerial=enemySerial;

const style=document.createElement('style');
style.textContent=`
.thief-icon{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover}
#thiefSkill .thief-icon{position:absolute;inset:3px;width:calc(100% - 6px);height:calc(100% - 6px);pointer-events:none}
#thiefSkill:not(.skill-unlocked) .thief-icon{opacity:.4;filter:grayscale(.6)}
#thiefSkill.skill-cooling .thief-icon{opacity:.35}
#thiefSkill.mana-insufficient:not(.thief-on) .thief-icon{filter:saturate(.4) brightness(.7)}
#thiefSkill .thief-time{position:absolute;inset:0;display:grid;place-items:center;font-size:18px;font-weight:700;color:#fff;pointer-events:none;text-shadow:0 1px 5px #000,0 0 5px #000;z-index:3}
#thiefSkill.skill-cooling::before,#thiefSkill.thief-on::before{content:'';position:absolute;inset:-2px;border-radius:50%;background:conic-gradient(from 0deg,var(--thief-ring) 0deg var(--cooldown-angle),#ffd25a14 var(--cooldown-angle) 360deg);mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));pointer-events:none;z-index:2}
#thiefSkill .skill-number,#thiefSkill .skill-mana-cost{z-index:4}
#thiefSkill.skill-cooling{--thief-ring:#edc77b}
#thiefSkill.thief-on{--thief-ring:#ffd25a;box-shadow:0 0 14px #ffc02a99,inset 0 0 10px #ffd25a;animation:thief-pulse 1.4s ease-in-out infinite}
.skill-bar .skill-slot.thief-on{filter:none}
@keyframes thief-pulse{50%{box-shadow:0 0 22px #ffc02acc,inset 0 0 14px #fff0b0}}
.gold-wallet.thief-on{box-shadow:0 0 0 2px #ffd25a88,0 0 18px #ffc02a99!important;animation:thief-wallet 1.4s ease-in-out infinite}
@keyframes thief-wallet{50%{box-shadow:0 0 0 2px #ffe9a0cc,0 0 26px #ffc02acc}}
.gold-wallet .thief-x2{margin-left:6px;padding:1px 6px;border-radius:999px;background:#ffd25a;color:#2a1b00;font:900 11px/1.4 Manrope,system-ui,sans-serif;vertical-align:middle}
.thief-gold-pop{position:fixed;z-index:60;translate:-50% 0;font:900 20px 'Russo One',Manrope,sans-serif;color:#ffd25a;text-shadow:0 0 10px #ffb02a,0 2px 3px #000;pointer-events:none;animation:thief-gold-pop 1.1s ease-out forwards}
@keyframes thief-gold-pop{0%{opacity:0;transform:translateY(8px) scale(.7)}15%{opacity:1;transform:scale(1.15)}100%{opacity:0;transform:translateY(-30px) scale(1)}}
.talent-skill-icon .thief-icon,.detail-root .thief-icon{width:100%;height:100%;pointer-events:none}
#talentTreeContent .detail-root>.thief-icon{flex:none;margin:0}
@media (prefers-reduced-motion:reduce){#thiefSkill.thief-on,.gold-wallet.thief-on{animation:none}}
`;
document.head.append(style);

// ── Кнопка навыка (запас и слоты панели ведёт skill-dock.js) ──
const button=document.createElement('button');button.type='button';button.className='skill-slot';button.id='thiefSkill';
button.innerHTML=`${ICON}<span class="skill-placeholder thief-time"></span><span class="skill-placeholder skill-empty-mark" aria-hidden="true">+</span><span class="skill-number">12</span><span class="skill-mana-cost" aria-label="Стоимость: ${manaCost()} маны">${manaCost()}</span>`;
document.querySelector('.skill-bar').append(button);
const wallet=()=>document.querySelector('.gold-wallet');

function use(){
 renderMana();
 if(!unlocked||active()||document.querySelector('dialog[open]'))return;
 if(Date.now()<readyAt)return;
 if(mana<manaCost()){showManaWarning(button);return;}
 spendSkillMana(manaCost());renderMana();window.skillSfx?.play('coins');
 activeUntil=Date.now()+duration();readyAt=activeUntil+(window.skillTalents?.roll('thief_reset',.1)?0:cooldown());save();saveProgress();
 $('message').textContent=NAME+'! Получаемое золото +'+pct()+'% на '+secs(duration())+' с.';
 update();
 // над кошельком всплывает «×2»
 const w=wallet();if(w&&settings.animations){const r=w.getBoundingClientRect(),pop=document.createElement('span');pop.className='thief-gold-pop';pop.textContent='×'+String(Number((1+bonus()).toFixed(2))).replace('.',',');
  pop.style.left=r.left+r.width/2+'px';pop.style.top=r.bottom+4+'px';document.body.append(pop);setTimeout(()=>pop.remove(),1150);}
}

function update(){
 const now=Date.now(),on=active(),cooling=!on&&now<readyAt;
 // Убийства во время навыка: «Азарт» продлевает его, «Чаевые» возвращают ману.
 if(enemySerial!==seenSerial){const kills=enemySerial-seenSerial;seenSerial=enemySerial;if(on&&kills>0&&kills<50){
  if(T('thief_kill')){const add=kills*T('thief_kill')*200;activeUntil+=add;readyAt+=add;save();}
  if(T('thief_tips'))window.skillTalents?.mana(kills*T('thief_tips')*.3);}}
 // кошелёк светится и показывает множитель, пока навык действует
 const w=wallet();if(w){w.classList.toggle('thief-on',on);let tag=w.querySelector('.thief-x2');
  if(on&&!tag){tag=document.createElement('span');tag.className='thief-x2';tag.title=NAME+': получаемое золото +'+pct()+'%';(w.querySelector('.gold-wallet-label')||w).append(tag);}
  if(tag){if(on)tag.textContent='×'+String(Number((1+bonus()).toFixed(2))).replace('.',',');else tag.remove();}}
 button.classList.toggle('skill-unlocked',unlocked);button.classList.toggle('thief-on',on);button.classList.toggle('skill-cooling',cooling);
 {const label=button.querySelector('.skill-mana-cost'),value=String(manaCost()).replace('.',',');if(label&&label.textContent!==value){label.textContent=value;label.setAttribute('aria-label','Стоимость: '+value+' маны');}}
 button.classList.toggle('mana-insufficient',unlocked&&!on&&mana<manaCost());
 const left=on?activeUntil-now:cooling?readyAt-now:0;
 button.style.setProperty('--cooldown-angle',(on?left/duration():cooling?left/cooldown():0)*360+'deg');
 button.querySelector('.thief-time').textContent=left>0?Math.ceil(left/1000)+'с':'';
 button.disabled=!unlocked||on||(cooling&&mana>=manaCost());
 button.title=unlocked?NAME+' · Золото +'+pct()+'% на '+secs(duration())+' с · '+manaCost()+' маны · Перезарядка '+secs(cooldown())+' с'+(on?' · действует ещё '+Math.ceil(left/1000)+' с':''):'';
 button.setAttribute('aria-label',NAME+(on?' — действует':''));
 setSkillHidden(button,!unlocked,12);
 section.classList.toggle('skill-open',unlocked);
 updateTreePoints();
}
setInterval(update,100);
button.addEventListener('click',use);

// ── Окно талантов: ветка в «Дальнем бою» ──
const section=document.createElement('section');section.className='talent-section skill-12 openable-tree';section.tabIndex=0;section.setAttribute('role','button');section.setAttribute('aria-haspopup','dialog');section.setAttribute('aria-label','Открыть древо: '+NAME);
section.innerHTML=`<div class="talent-section-heading"><span class="talent-skill-icon" id="thiefTreeIcon">${ICON}</span><div><h3>${NAME}</h3><span>Древо талантов</span></div><small id="thiefTreePoints"></small></div><div class="talent-preview" aria-hidden="true"><span class="talent-node root-node">12</span></div><p>Золото +100% · 45 с</p>`;
const ranged=TALENT_CATEGORIES.find(c=>c.id==='ranged');ranged.skills.push(INDEX);ranged.box.querySelector('.talent-category-row').append(section);talentTreeNames[INDEX]=NAME;
section.onclick=event=>{if(!event.target.closest('button'))openTalentTree(INDEX);};
section.onkeydown=event=>{if(event.target===section&&(event.key==='Enter'||event.code==='Space')){event.preventDefault();event.stopPropagation();openTalentTree(INDEX);}};

function showInfo(anchor){
 hideItemTooltip(true);(anchor.closest('dialog[open]')||document.body).append(itemTooltip);itemTooltip.replaceChildren();itemTooltip.className='item-tooltip skill-info-tooltip';
 const title=document.createElement('h3');title.textContent=NAME;
 const text=document.createElement('p');text.textContent=secs(duration())+' с всё получаемое золото больше на '+pct()+'%: награды за врагов и «Удар насквозь». Пока навык действует, кошелёк светится и показывает множитель. После окончания — '+secs(cooldown())+' с перезарядки.';
 const state=document.createElement('p');state.className='skill-info-state';state.textContent=unlocked?'Навык открыт · '+(window.skillDockHint?.('thief')||'перетащи на панель'):skillUnlockHint(INDEX);
 itemTooltip.append(title,tooltipRow('💧','Мана',String(manaCost())),tooltipRow('🪙','Золото','+'+pct()+'%'),tooltipRow('⏱','Длительность',secs(duration())+' с'),tooltipRow('⏱','Перезарядка',secs(cooldown())+' с'),text,state);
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
($('adminUnlockHunterMark')||$('adminUnlockRage')||$('adminUnlockAim')).insertAdjacentHTML('afterend','<button id="adminUnlockThief" type="button">Открыть '+NAME+'</button>');
$('adminUnlockThief').addEventListener('click',()=>{unlocked=true;save();update();updateTalentCategories();window.skillDockRefresh?.();adminCommit(NAME+' открыт.');});
// Сброс прогресса закрывает навык, «Вернуть прогресс» в течение минуты возвращает его.
let backup=null;
$('confirmReset').addEventListener('click',()=>{backup={until:Date.now()+60000,unlocked};unlocked=false;activeUntil=0;readyAt=0;save();update();});
$('undoReset').addEventListener('click',()=>{if(backup&&Date.now()<backup.until){unlocked=backup.unlocked;save();update();}backup=null;});

// timers — для подземелья: время действия и перезарядку можно отложить и вернуть.
window.thiefApi={unlocked:()=>unlocked,active,use,timers:{get:()=>({activeUntil,readyAt}),set:s=>{activeUntil=s.activeUntil;readyAt=s.readyAt;save();update();}}};
update();
})();
