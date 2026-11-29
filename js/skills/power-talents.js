// Таланты «Мощного удара» (ветка 1). Три столбца по три линии:
//  урон  — «Тяжёлая рука» → «Раскол» → «Добивание»;
//  темп  — «Ледяная выдержка» → «Второе дыхание» → «Холодный расчёт»;
//  мороз — «Экономия сил» → «Морозный отголосок» → «Ледяные оковы».
// Ядро вызывает window.powerTalents.damageFactor() и afterHit() из powerStrikeHit, а перезарядку и ману
// берёт из POWER_COOLDOWN / POWER_MANA — их выставляет apply(). Уровни лежат в KEY и входят в черновик древа.
(()=>{
const INDEX=1,KEY='forest-frontier-power-talents-v1';
const HEAVY_STEP=.1,SHATTER_STEP=.05,SHATTER_MS=5000,EXECUTE_STEP=.4,EXECUTE_HP=.3,COOL_STEP=300,SECOND_STEP=.04,THRIFT_STEP=1,ECHO_STEP=.1,ECHO_DELAY=500,CHAINS_STEP=400;
const pct=x=>String(Math.round(x*1000)/10).replace('.',',')+'%';
const sec=ms=>String(ms/1000).replace('.',',')+' с';
const svg=body=>`<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
// Порядок — как слоты древа: первая линия слева направо, затем вторая и третья.
const TALENTS=[
 {key:'heavy',name:'Тяжёлая рука',max:20,cost:r=>r+1,
  icon:svg('<path d="M10 38L30 18" stroke="#8fdcff" stroke-width="7" stroke-linecap="round"/><path d="M24 8l16 16-8 8-16-16z" fill="#1d4a66" stroke="#e8fbff" stroke-width="2.5" stroke-linejoin="round"/><path d="M8 40l4-4" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'),
  rows:r=>[['⚔','Урон мощного удара','+'+pct(r*HEAVY_STEP)]],
  text:()=>'Каждый уровень: +'+pct(HEAVY_STEP)+' к урону мощного удара (и удара «Клинка Затмения»). Цена уровня растёт: 1, 2, 3… очков.'},
 {key:'cool',name:'Ледяная выдержка',max:10,cost:()=>2,
  icon:svg('<circle cx="24" cy="26" r="16" fill="#123047" stroke="#8fdcff" stroke-width="3"/><path d="M24 14v12l8 5" fill="none" stroke="#e8fbff" stroke-width="3" stroke-linecap="round"/><path d="M18 5h12" stroke="#8fdcff" stroke-width="3" stroke-linecap="round"/>'),
  rows:r=>[['◷','Перезарядка',sec(5000-r*COOL_STEP)]],
  text:()=>'Каждый уровень: перезарядка мощного удара на '+sec(COOL_STEP)+' короче (5 с → '+sec(5000-10*COOL_STEP)+'). 2 очка за уровень.'},
 {key:'thrift',name:'Экономия сил',max:10,cost:()=>2,
  icon:svg('<path d="M24 6C16 18 12 24 12 30a12 12 0 0024 0c0-6-4-12-12-24z" fill="#1d4a66" stroke="#8fdcff" stroke-width="3" stroke-linejoin="round"/><path d="M17 31h14" stroke="#e8fbff" stroke-width="3.5" stroke-linecap="round"/>'),
  rows:r=>[['💧','Мана за удар',String(20-r*THRIFT_STEP)]],
  text:()=>'Каждый уровень: мощный удар тратит на '+THRIFT_STEP+' ману меньше (20 → '+(20-10*THRIFT_STEP)+'). 2 очка за уровень.'},
 {key:'shatter',name:'Раскол',max:10,cost:()=>3,
  icon:svg('<path d="M24 4l18 10v20L24 44 6 34V14z" fill="#123047" stroke="#8fdcff" stroke-width="3" stroke-linejoin="round"/><path d="M24 9l-5 12 7 5-5 9 3 9M19 21l-9-3M26 26l11-5M26 26l7 12" fill="none" stroke="#e8fbff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'),
  rows:r=>[['✦','Враг получает урона','+'+pct(r*SHATTER_STEP)],['◷','Длительность',sec(SHATTER_MS)]],
  text:()=>'Мощный удар раскалывает защиту врага: '+sec(SHATTER_MS)+' все удары по нему наносят на '+pct(SHATTER_STEP)+' больше урона за уровень. Значок «Раскол» появляется под полоской здоровья. 3 очка за уровень.'},
 {key:'second',name:'Второе дыхание',max:10,cost:()=>3,
  icon:svg('<path d="M8 20c6-8 16-8 22-2M40 28c-6 8-16 8-22 2" fill="none" stroke="#8fdcff" stroke-width="3.5" stroke-linecap="round"/><path d="M30 10l1 9-9 1M18 38l-1-9 9-1" fill="none" stroke="#e8fbff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
  rows:r=>[['◎','Шанс без перезарядки',pct(r*SECOND_STEP)]],
  text:()=>'Каждый уровень: +'+pct(SECOND_STEP)+' шанса, что после мощного удара не будет перезарядки — его можно сразу применить снова. 3 очка за уровень.'},
 {key:'echo',name:'Морозный отголосок',max:10,cost:r=>r+1,
  icon:svg('<path d="M24 6v36M8 15l32 18M8 33l32-18" stroke="#8fdcff" stroke-width="3" stroke-linecap="round"/><path d="M24 6l-4 5h8zM24 42l-4-5h8z" fill="#e8fbff"/><circle cx="24" cy="24" r="5" fill="#e8fbff"/>'),
  rows:r=>[['❄','Сила отголоска',pct(r*ECHO_STEP)+' мощного удара']],
  text:()=>'Через '+sec(ECHO_DELAY)+' после мощного удара по тому же врагу приходит ледяной отголосок: '+pct(ECHO_STEP)+' урона мощного удара за уровень (до '+pct(10*ECHO_STEP)+'). Как и сам мощный удар, всегда критический. Цена уровня растёт: 1, 2, 3… очков.'},
 {key:'execute',name:'Добивание',max:5,cost:()=>6,
  icon:svg('<path d="M24 6v24" stroke="#e8fbff" stroke-width="4" stroke-linecap="round"/><path d="M14 22l10 12 10-12" fill="none" stroke="#8fdcff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><rect x="8" y="38" width="32" height="5" rx="2" fill="#1d4a66" stroke="#8fdcff" stroke-width="2"/><rect x="10" y="39.5" width="7" height="2" fill="#ff6a5a"/>'),
  rows:r=>[['⚔','Урон по раненому','+'+pct(r*EXECUTE_STEP)],['♥','Порог здоровья','ниже '+pct(EXECUTE_HP)]],
  text:()=>'Если у врага меньше '+pct(EXECUTE_HP)+' здоровья, мощный удар наносит на '+pct(EXECUTE_STEP)+' больше урона за уровень (до +'+pct(5*EXECUTE_STEP)+'). 6 очков за уровень.'},
 {key:'calc',name:'Холодный расчёт',max:1,cost:()=>30,
  icon:svg('<path d="M24 4l6 14 14 2-10 10 3 14-13-7-13 7 3-14L4 20l14-2z" fill="#1d4a66" stroke="#8fdcff" stroke-width="2.5" stroke-linejoin="round"/><path d="M17 24l5 5 9-10" fill="none" stroke="#e8fbff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>'),
  rows:r=>[['☠','Убийство мощным ударом',r?'мана назад, без перезарядки':'—']],
  text:()=>'Если мощный удар убил врага, потраченная мана возвращается, а перезарядки нет — можно сразу ударить следующего. 30 очков.'},
 {key:'chains',name:'Ледяные оковы',max:5,cost:()=>6,
  icon:svg('<ellipse cx="17" cy="24" rx="9" ry="6" fill="none" stroke="#8fdcff" stroke-width="4"/><ellipse cx="31" cy="24" rx="9" ry="6" fill="none" stroke="#e8fbff" stroke-width="4"/><path d="M24 4v6M24 38v6M10 8l4 4M38 8l-4 4" stroke="#8fdcff" stroke-width="2.5" stroke-linecap="round"/>'),
  rows:r=>[['⏳','Таймер босса','+'+sec(r*CHAINS_STEP)+' за удар']],
  text:()=>'Каждый мощный удар по боссу леса добавляет '+sec(CHAINS_STEP)+' к его таймеру за уровень (не больше полного времени на бой). В подземельях не действует. 6 очков за уровень.'}
];
const UPPER=new Set(['shatter','second','echo','execute','calc','chains']);
const ranks=Object.fromEntries(TALENTS.map(t=>[t.key,0]));
try{const saved=JSON.parse(localStorage.getItem(KEY))?.ranks||{};for(const t of TALENTS){const v=Math.floor(Number(saved[t.key]));ranks[t.key]=Number.isFinite(v)?Math.max(0,Math.min(t.max,v)):0;}}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({ranks}));}catch{}};
const spentOn=t=>{let s=0;for(let i=0;i<ranks[t.key];i++)s+=t.cost(i);return s;};
const spent=(filter=()=>true)=>TALENTS.filter(filter).reduce((s,t)=>s+spentOn(t),0);

// Перезарядка и мана — общие переменные ядра.
function apply(){POWER_COOLDOWN=5000-ranks.cool*COOL_STEP;POWER_MANA=20-ranks.thrift*THRIFT_STEP;updatePowerUI?.();}
apply();

// «Раскол»: метка на конкретном враге (enemySerial), все удары по нему сильнее.
let shatterUntil=0,shatterSerial=-1;
const shattered=()=>ranks.shatter>0&&shatterSerial===enemySerial&&Date.now()<shatterUntil;
const originalCombatStats=combatStats;
combatStats=function(){const stats=originalCombatStats.apply(this,arguments);if(shattered()&&stats)stats.damage=Number((stats.damage*(1+ranks.shatter*SHATTER_STEP)).toFixed(4));return stats;};

function flashButton(){const b=$('powerSkill');if(!b||!settings.animations)return;b.classList.remove('power-free-flash');void b.offsetWidth;b.classList.add('power-free-flash');}
const style=document.createElement('style');style.textContent=`
#powerSkill.power-free-flash{animation:powerFreeFlash .7s ease-out}
@keyframes powerFreeFlash{0%{box-shadow:0 0 0 0 #8fdcff,0 0 0 #8fdcff}40%{box-shadow:0 0 0 4px #8fdcffaa,0 0 22px #8fdcff}100%{box-shadow:0 0 0 0 #8fdcff00,0 0 0 #8fdcff00}}
.power-talent .talent-node svg{width:36px;height:36px}
`;document.head.append(style);

window.powerTalents={
 damageFactor(){let k=1+ranks.heavy*HEAVY_STEP;if(ranks.execute&&maxHp>0&&hp/maxHp<EXECUTE_HP)k*=1+ranks.execute*EXECUTE_STEP;return k;},
 afterHit({killed,scale}){
  if(killed){if(ranks.calc){mana=Math.min(maxMana(),Number((mana+POWER_MANA).toFixed(6)));renderMana();powerFreeNext=true;flashButton();}return;}
  if(ranks.shatter){shatterUntil=Date.now()+SHATTER_MS;shatterSerial=enemySerial;window.debuffs?.add?.('shatter',0,SHATTER_MS);}
  if(ranks.chains&&!window.dungeonApi?.active()&&isTimedBoss()&&bossDeadline)bossDeadline=Math.min(Date.now()+bossTimeLimit(),bossDeadline+ranks.chains*CHAINS_STEP);
  if(!powerFreeNext&&ranks.second&&Math.random()<ranks.second*SECOND_STEP){powerFreeNext=true;flashButton();}
  if(ranks.echo){const serial=enemySerial;setTimeout(()=>{if(serial!==enemySerial||locked||hp<=0)return;forceCrit=true;try{attack(true,scale*ranks.echo*ECHO_STEP);}finally{forceCrit=false;}},ECHO_DELAY);}
 }
};

// Узлы древа.
function talentState(t){
 const r=ranks[t.key];
 if(r>=t.max)return {text:'Максимальный уровень'};
 if(!powerUnlocked)return {text:'Сначала открой Мощный удар'};
 const cost=t.cost(r);if(talentPoints<cost)return {text:'Нужно очков талантов: '+cost+' · у тебя '+talentPoints};
 return {text:'Нажми для прокачки · '+cost+' очк. талантов',ready:true};
}
function showInfo(t,anchor){
 hideItemTooltip(true);(anchor.closest('dialog[open]')||document.body).append(itemTooltip);itemTooltip.replaceChildren();itemTooltip.className='item-tooltip skill-info-tooltip';
 const title=document.createElement('h3');title.textContent=t.name;itemTooltip.append(title,tooltipRow('◇','Уровень таланта',ranks[t.key]+' / '+t.max),...t.rows(ranks[t.key]).map(([i,l,v])=>tooltipRow(i,l,v)));
 const p=document.createElement('p');p.textContent=t.text();const s=document.createElement('p');s.className='skill-info-state';s.textContent=talentState(t).text;
 itemTooltip.append(p,s);itemTooltip.hidden=false;if(itemTooltip.showPopover&&!itemTooltip.matches(':popover-open'))itemTooltip.showPopover();placeItemTooltip(anchor);
}
function talentNode(t){
 const node=document.createElement('button');node.type='button';node.className='detail-talent rapid-damage-talent power-talent';
 const icon=document.createElement('span');icon.className='talent-node';icon.innerHTML=t.icon;const label=document.createElement('span');node.append(icon,label);
 const refresh=()=>{const r=ranks[t.key];label.textContent=t.name+' · '+r+' / '+t.max;node.classList.toggle('talent-invested',r>0);node.setAttribute('aria-label',t.name+' '+r+' из '+t.max);};
 refresh();node._refresh=refresh;
 node._talentCost=()=>powerUnlocked&&ranks[t.key]<t.max?t.cost(ranks[t.key]):null;
 const info=()=>showInfo(t,node);
 node.addEventListener('mouseenter',info);node.addEventListener('mouseleave',hideItemTooltip);node.addEventListener('focus',info);node.addEventListener('blur',hideItemTooltip);
 node.addEventListener('click',()=>{
  if(!talentState(t).ready){info();return;}
  talentPoints-=t.cost(ranks[t.key]);ranks[t.key]++;save();apply();saveProgress();render();
  document.querySelectorAll('#talentTreeContent .power-talent').forEach(n=>n._refresh?.());updateTalentResetButtons();info();
 });
 return node;
}
const originalOpen=openTalentTree;
openTalentTree=function(index){
 originalOpen(index);if(index!==INDEX)return;
 const slots=$('talentTreeContent').querySelectorAll('.detail-talent');
 TALENTS.forEach((t,i)=>slots[i]?.replaceWith(talentNode(t)));
 const note=document.querySelector('#talentTreeDialog .tree-detail-note');if(note)note.textContent='Урон, темп или мороз: каждый столбец открывается сверху вниз.';
 updateTalentTiers?.();
};
// Очки второй и третьей линий — для порогов открытия линий.
talentUpperSpent[INDEX]=()=>spent(t=>UPPER.has(t.key));
const originalSpent=spentTalentPoints;
spentTalentPoints=function(index=null){return originalSpent(index)+(index===null||index===INDEX?spent():0);};
const originalReset=resetTalentPoints;
resetTalentPoints=function(index=null){
 const ours=(index===null||index===INDEX)&&spent()>0;
 originalReset(index);if(!ours)return;
 for(const t of TALENTS)ranks[t.key]=0;save();apply();saveProgress();
 if($('talentTreeDialog').open&&activeTalentTree===INDEX)openTalentTree(INDEX);
 updateTalentResetButtons();
};
// Сброс прогресса обнуляет таланты; «Вернуть прогресс» в течение минуты возвращает их (копия лежит в localStorage и переживает перезагрузку).
const UNDO=KEY+'-undo';
$('confirmReset').addEventListener('click',()=>{
 try{localStorage.setItem(UNDO,JSON.stringify({until:Date.now()+60000,ranks}));}catch{}
 for(const t of TALENTS)ranks[t.key]=0;save();apply();render();updateTalentResetButtons();
});
$('undoReset').addEventListener('click',()=>{
 let backup=null;try{backup=JSON.parse(localStorage.getItem(UNDO));localStorage.removeItem(UNDO);}catch{}
 if(!backup||!(Date.now()<backup.until))return;
 for(const t of TALENTS){const v=backup.ranks?.[t.key];if(Number.isInteger(v)&&v>=0)ranks[t.key]=Math.min(t.max,v);}
 save();apply();render();updateTalentResetButtons();
});
// Черновик древа: «Отмена» возвращает уровни, какими они были при открытии.
window.powerTalentsApi={
 ranks:()=>Object.fromEntries(TALENTS.map(t=>['power_'+t.key,ranks[t.key]])),
 setRanks(saved){for(const t of TALENTS){const v=saved?.['power_'+t.key];if(Number.isFinite(v))ranks[t.key]=v;}save();apply();},
 TALENTS,get:key=>ranks[key]
};
})();
