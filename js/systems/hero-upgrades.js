// Прокачка за золото (как герои в Tap Titans). Кнопка — табличка урона у панели навыков.
// Уровень атаки умножает урон удара (а значит и автоатаки, и всех навыков): ×1,2 за уровень.
// Цена уровня растёт ×1,075, золото за врага — ×1,135 за этап (enemyGold в index.html).
// С 230-го уровня (≈ этап 100) цена растёт ×1,08, и этапы постепенно тяжелеют.
// Уровень навыка добавляет урон именно этому навыку (у «Ярости» — силе бонуса, у «Фантомного клинка» — доле копии):
// первый купленный уровень +50%, каждый следующий — на 10% больше предыдущего (50; 55; 60,5…), всего 500% × (1,1^(ур.−1) − 1).
// Цена уровня растёт ×60: золота, которого по прежней кривой (×1,12 за уровень) хватало до 1000-го уровня, теперь хватает до 30-го.
// Сохранения без skillCurve: 2 переносятся один раз: уровень навыка пересчитывается по потраченному золоту, остаток возвращается.
(()=>{
const KEY='forest-frontier-upgrades-v1';
const ATTACK={costBase:10,costGrowth:1.075,costGrowthLate:1.08,softLevel:230,damageGrowth:1.2};
const SKILL={costBase:50,costGrowth:60,powerStep:.5,powerGrowth:1.1};
const OLD_SKILL={costBase:50,costGrowth:1.12};// прежняя кривая — только для переноса старых сохранений
// Число навыков берётся из списка древ талантов: модули навыков грузятся раньше этого файла и вписывают туда свои имена,
// поэтому новый навык попадает в прокачку сам. В старых сохранениях уровней для новых навыков нет — они начинают с 1-го.
const SKILL_COUNT=Math.max(12,typeof talentTreeNames==='undefined'?0:talentTreeNames.length),MAX_BUY=5000;
const state={attack:1,skills:Array(SKILL_COUNT).fill(1),skillCurve:2};
const level=x=>Number.isInteger(x)&&x>=1?x:1;
const bigFromLog=log=>Big.of(10**(log-Math.floor(log)),Math.floor(log));
// Золото на подъём с 1-го уровня до l по геометрической цене (логарифм, чтобы не переполняться на больших уровнях).
const spentLog=(curve,l)=>{const k=l-1,g=curve.costGrowth;return Math.log10(curve.costBase)+k*Math.log10(g)+Math.log10(1-g**-k)-Math.log10(g-1);};
// Старый уровень навыка → новый по тому же потраченному золоту. refund — остаток золота (Big) или null.
function convertSkillLevel(old){
 if(!(old>1))return {level:1,refund:null};
 const spent=spentLog(OLD_SKILL,old),x=spent-Math.log10(SKILL.costBase)+Math.log10(SKILL.costGrowth-1);
 const steps=Math.max(0,Math.floor((x>15?x:Math.log10(10**x+1))/Math.log10(SKILL.costGrowth)+1e-9));
 let refund=bigFromLog(spent);if(steps)refund=refund.sub(bigFromLog(spentLog(SKILL,steps+1)));
 return {level:steps+1,refund:refund.cmp(0)>0?refund:null};
}
// Читает сохранённые уровни; старую кривую переводит на новую и копит возврат золота.
function readSaved(saved){
 let refund=null;const fresh=saved.skillCurve===2;
 state.attack=level(saved.attack);
 state.skills=state.skills.map((_,i)=>{const l=level(saved.skills?.[i]);if(fresh)return l;const c=convertSkillLevel(l);if(c.refund)refund=refund?refund.add(c.refund):c.refund;return c.level;});
 return refund;
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}}
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved){const refund=readSaved(saved);if(saved.skillCurve!==2){if(refund)addGold(refund);save();saveProgress();}}}catch{}

const attackMultiplier=(l=state.attack)=>10**Math.min(300,(l-1)*Math.log10(ATTACK.damageGrowth));
function attackCost(l=state.attack){const early=Math.min(l,ATTACK.softLevel)-1,late=Math.max(l-ATTACK.softLevel,0);return bigFromLog(Math.log10(ATTACK.costBase)+early*Math.log10(ATTACK.costGrowth)+late*Math.log10(ATTACK.costGrowthLate));}
const skillPower=(i,l=state.skills[i]||1)=>1+SKILL.powerStep*(SKILL.powerGrowth**(l-1)-1)/(SKILL.powerGrowth-1);
const skillCost=(i,l=state.skills[i]||1)=>bigFromLog(Math.log10(SKILL.costBase)+(l-1)*Math.log10(SKILL.costGrowth));
// Итоговая сила навыка: уровень за золото × бонус за вложенные очки талантов (talentSkillPower в index.html, ×1,1 за каждое очко).
// В подземелье «Прокачка» не действует (ни уровень атаки, ни уровни навыков), и бонус ×1,1 за каждое вложенное очко талантов
// тоже: сила навыка там всегда ×1. Сами таланты (их эффекты) продолжают работать.
const off=()=>!!window.dungeonApi?.active?.();
// В подземелье прокачка за золото не действует: там навыки усиливают только звёзды предметов (gear-converter.js).
window.skillPower=i=>off()?(window.starBonuses?.skill(i)??1):skillPower(i)*(typeof talentSkillPower==='function'?talentSkillPower(i):1);

// Урон удара × множитель уровня атаки. Ярость (rage.js) обёрнута раньше — множители просто перемножаются.
const previousStats=combatStats;
combatStats=function(...args){const stats=previousStats.apply(this,args);if(stats&&Number.isFinite(stats.damage)&&!off())stats.damage=Number((stats.damage*attackMultiplier()).toFixed(2));return stats;};

const canPay=cost=>Big.from(gold).cmp(cost)>=0;
// Покупает до count уровней (Infinity — сколько хватит золота). Возвращает число купленных.
function buy(kind,index,count){
 let bought=0;const limit=Math.min(count,MAX_BUY);
 while(bought<limit){
  const cost=kind==='attack'?attackCost():skillCost(index);if(!canPay(cost))break;
  addGold(Big.of(-cost.m,cost.e));if(kind==='attack')state.attack++;else state.skills[index]=(state.skills[index]||1)+1;bought++;
 }
 if(bought){save();saveProgress();render();renderDamagePlaque?.();}
 return bought;
}
// Цена n уровней подряд — для подписи на кнопке «×10».
function costOf(kind,index,n){let total=Big.of(0);const start=kind==='attack'?state.attack:state.skills[index]||1;for(let k=0;k<n;k++)total=total.add(kind==='attack'?attackCost(start+k):skillCost(index,start+k));return total;}

const style=document.createElement('style');
style.textContent=`
.damage-plaque.upgrade-button{cursor:pointer;transition:border-color .15s,box-shadow .15s,transform .1s}
.damage-plaque.upgrade-button:hover,.damage-plaque.upgrade-button:focus-visible{border-color:#7fe6c2;box-shadow:0 0 14px #3fd6a866;outline:none}
.damage-plaque.upgrade-button:active{transform:scale(.97)}
.damage-plaque .upgrade-ready{position:absolute;top:-9px;right:-9px;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(#ffe08a,#c9902a);color:#3a2205;font:900 14px/1 Manrope,system-ui,sans-serif;box-shadow:0 0 10px #ffd56a99,0 1px 3px #000;animation:upgradeReady 1.6s ease-in-out infinite}
.damage-plaque .upgrade-ready[hidden]{display:none}
@keyframes upgradeReady{50%{transform:translateY(-2px);box-shadow:0 0 16px #ffd56acc,0 1px 3px #000}}
#upgradesDialog{width:min(560px,calc(100% - 24px));max-height:90dvh;overflow:auto;padding:22px;border-radius:18px;border:1px solid #7fe6c266;background:#0c1d22f7;color:#e8f5ee;box-shadow:0 18px 60px #000a}
#upgradesDialog::backdrop{background:#020806b3}
#upgradesDialog .upg-head{display:flex;align-items:center;gap:12px;margin-bottom:14px}
#upgradesDialog .upg-head h2{margin:0;font-size:22px;color:#7fe6c2}
#upgradesDialog .upg-head small{display:block;color:#8fb3a6;font-size:12px}
#upgradesDialog .upg-gold{margin-left:auto;display:flex;align-items:center;gap:6px;font-weight:900;color:#ffe08a;white-space:nowrap}
#upgradesDialog .upg-gold img{width:20px;height:20px}
#upgradesDialog .upg-close{border:1px solid #7fe6c255;background:#112a2f;color:#cfe;border-radius:10px;width:34px;height:34px;font-size:18px;cursor:pointer}
#upgradesDialog .upg-row{display:grid;grid-template-columns:52px 1fr auto;gap:12px;align-items:center;padding:10px;border-radius:14px;background:#102a2e;border:1px solid #7fe6c22e;margin-top:8px}
#upgradesDialog .upg-row.upg-attack{background:linear-gradient(90deg,#1d3a2c,#102a2e);border-color:#7fe6c266}
#upgradesDialog .upg-icon{width:52px;height:52px;border-radius:12px;display:grid;place-items:center;background:#08171a;overflow:hidden}
#upgradesDialog .upg-icon img,#upgradesDialog .upg-icon svg{width:44px;height:44px;object-fit:contain}
#upgradesDialog .upg-name{font-weight:900;font-size:15px}
#upgradesDialog .upg-name span{color:#7fe6c2;font-weight:800;margin-left:6px}
#upgradesDialog .upg-effect{font-size:12px;color:#a9c9bd;margin-top:3px}
#upgradesDialog .upg-effect b{color:#fff}
#upgradesDialog .upg-buttons{display:flex;gap:6px}
#upgradesDialog .upg-buttons button{min-width:74px;padding:6px 8px;border-radius:10px;border:1px solid #c9a35a88;background:linear-gradient(#2c4a2a,#163018);color:#ffe08a;font:800 12px/1.2 Manrope,system-ui,sans-serif;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px}
#upgradesDialog .upg-buttons button small{color:#e8f5ee;font-weight:700;font-size:11px;display:flex;align-items:center;gap:3px}
#upgradesDialog .upg-buttons button small img{width:12px;height:12px}
#upgradesDialog .upg-buttons button:disabled{opacity:.45;cursor:default;filter:grayscale(.5)}
#upgradesDialog .upg-buttons button:not(:disabled):hover{border-color:#ffe08a;box-shadow:0 0 8px #ffd56a55}
#upgradesDialog .upg-section{margin:16px 0 0;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8fb3a6}
#upgradesDialog .upg-empty{color:#8fb3a6;font-size:13px;margin-top:6px}
@media(max-width:560px){#upgradesDialog .upg-row{grid-template-columns:44px 1fr}#upgradesDialog .upg-buttons{grid-column:1/-1}#upgradesDialog .upg-buttons button{flex:1}}`;
document.head.append(style);

const dialog=document.createElement('dialog');dialog.id='upgradesDialog';dialog.setAttribute('aria-label','Прокачка за золото');
document.body.append(dialog);
const coin='<img src="assets/coin-gold.svg" alt="">';
const ATTACK_ICON='<img src="assets/stat-damage.webp" alt="">';
function skillIcon(i){const icon=document.querySelector('#talentsDialog .talent-section.skill-'+(i+1)+' .talent-skill-icon');return icon?icon.innerHTML:'';}
const pct=x=>formatNumber(x*100,x<10?1:0)+'%';
function row(kind,index,name,lvl,effect){
 const el=document.createElement('div');el.className='upg-row'+(kind==='attack'?' upg-attack':'');
 const one=kind==='attack'?attackCost():skillCost(index),ten=costOf(kind,index,10);
 el.innerHTML=`<div class="upg-icon">${kind==='attack'?ATTACK_ICON:skillIcon(index)}</div><div><div class="upg-name">${name}<span>ур. ${formatNumber(lvl,0)}</span></div><div class="upg-effect">${effect}</div></div>
 <div class="upg-buttons"><button type="button" data-n="1">+1<small>${coin}${formatAmount(one)}</small></button><button type="button" data-n="10">+10<small>${coin}${formatAmount(ten)}</small></button><button type="button" data-n="max">Макс</button></div>`;
 const [b1,b10,bMax]=el.querySelectorAll('button');b1.disabled=!canPay(one);b10.disabled=!canPay(ten);bMax.disabled=!canPay(one);
 el.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{buy(kind,index,b.dataset.n==='max'?Infinity:Number(b.dataset.n));draw();}));
 return el;
}
function draw(){
 if(!dialog.open)return;
 const head=document.createElement('div');head.className='upg-head';
 head.innerHTML=`<div><h2>Прокачка</h2><small>Уровни за золото · урон растёт вместе с этапами</small></div><div class="upg-gold">${coin}<span>${formatAmount(gold)}</span></div><button type="button" class="upg-close" aria-label="Закрыть">×</button>`;
 head.querySelector('.upg-close').addEventListener('click',()=>dialog.close());
 const mult=attackMultiplier(),next=attackMultiplier(state.attack+1);
 const parts=[head,row('attack',null,'Атака',state.attack,`Урон удара <b>×${formatNumber(mult,2)}</b> → ×${formatNumber(next,2)} · сейчас ${formatNumber(combatStats().damage,1)} за удар`)];
 const section=document.createElement('div');section.className='upg-section';section.textContent='Навыки';parts.push(section);
 // Только навыки, которые сейчас стоят на панели (skill-dock.js), в порядке слотов.
 const docked=window.skillDockIndexes?.()??[];
 docked.forEach(i=>{const l=state.skills[i]||1,what=i===7||i===10||i===11||i===17?'Сила бонуса':i===5?'Доля копии':'Урон навыка';
  parts.push(row('skill',i,talentTreeNames[i],l,`${what} <b>${pct(skillPower(i,l))}</b> → ${pct(skillPower(i,l+1))}`));});
 if(!docked.length){const empty=document.createElement('div');empty.className='upg-empty';empty.textContent=skillsOpen().some(Boolean)?'На панели нет навыков: перетащи их в слоты в окне талантов.':'Навыки откроются с уровнями героя.';parts.push(empty);}
 dialog.replaceChildren(...parts);
}
function open(){if(dialog.open)return;dialog.showModal();draw();}
dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});

// Табличка урона становится кнопкой; значок ▲ — когда хватает золота на уровень атаки.
const plaque=document.querySelector('.damage-plaque');
let badge=null;
if(plaque){
 plaque.classList.add('upgrade-button');plaque.tabIndex=0;plaque.setAttribute('role','button');plaque.setAttribute('aria-haspopup','dialog');plaque.title='Прокачка за золото';
 if(getComputedStyle(plaque).position==='static')plaque.style.position='relative';
 badge=document.createElement('span');badge.className='upgrade-ready';badge.textContent='▲';badge.hidden=true;badge.setAttribute('aria-hidden','true');plaque.append(badge);
 plaque.addEventListener('click',open);
 plaque.addEventListener('keydown',event=>{if(event.key==='Enter'||event.code==='Space'){event.preventDefault();open();}});
}
let lastGold='';
setInterval(()=>{
 if(badge)badge.hidden=!canPay(attackCost());
 const now=String(gold);if(dialog.open&&now!==lastGold)draw();lastGold=now;
 if(document.querySelector('#talentTreeContent .detail-root')?.offsetParent)updateTreeSkillBonus?.();// модули древ могут перерисовать корень
},400);
// Подпись бонуса талантов — сразу после открытия любого древа (все модули уже обернули openTalentTree).
const previousOpenTree=openTalentTree;
openTalentTree=function(...args){const result=previousOpenTree.apply(this,args);requestAnimationFrame(()=>updateTreeSkillBonus?.());return result;};

window.heroUpgrades={
 state,attackMultiplier,attackCost,skillCost,skillPower,buy,open,
 snapshot:()=>JSON.parse(JSON.stringify(state)),
 reset(){state.attack=1;state.skills.fill(1);save();},
 restore(saved){if(!saved)return;const refund=readSaved(saved);if(refund)addGold(refund);save();},
};
renderDamagePlaque?.();
})();
