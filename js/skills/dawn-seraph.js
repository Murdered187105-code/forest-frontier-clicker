// Особые эффекты комплекта «Рассветный серафим» (uniqueEffect задаётся словарём UNIQUE в tools/make_set_items.py).
// Каждый эффект работает, пока предмет надет в действующий набор (основной или подземелья), и не растёт с уровнем предмета.
//  • Венец, «Мудрость ангела» (angel-wisdom) — +25% опыта: window.xpGainMultiplier, его читает gainExperience в ядре.
//  • Перчатки, «Замах ангела» (angel-swing) — итоговая скорость атаки ×1,2: обёртка combatStats (поле speed).
//  • Сапоги, «Разбег Серафима» (seraph-dash) — после победы над боссом этапа пропускаются 2 этапа (не в подземельях);
//    за каждого пропущенного врага (с боссами) — та же награда, что за убийство, как у skipStages в ядре.
//  • Кираса, «Мощь серафима» (seraph-might) — в начале боя с врагом случайный боевой навык с панели бьёт вдвое сильнее
//    до смерти врага: обёртка window.skillPower, навык подсвечивается на панели.
//  • Пояс, «Божественное хранилище» (divine-vault) — зелье маны с шансом 25% не тратится: window.potionSaved в drinkManaPotion.
//  • Поножи, «Проворство небес» (heaven-agility) — после убийства обычного врага 2 следующих обычных пропускаются (боссы — нет).
// Сапоги и поножи работают через window.onEnemyKilled(boss) — ядро зовёт его после награды и смены этапа в обычном режиме.
// Сапоги: за каждого врага пропущенных этапов — опыт, золото (с множителем goldGain), души, зелье маны за босса каждого
// 5-го этапа; сундук за этап (chestStock.onStageCleared) — за каждый пропущенный. Враги, пропущенные поножами, наград не дают.
// Наплечники («Пламя рассвета») живут в light-cut.js: у них общий дебаф с Мечом рассвета.
(()=>{
const has=id=>Object.values(wornSet()).some(item=>item?.uniqueEffect===id);
const say=text=>{const m=$('message');if(m)m.textContent+=' '+text;};

// ── Венец: опыт ──
const XP_FACTOR=1.25,previousXp=window.xpGainMultiplier;
window.xpGainMultiplier=()=>(previousXp?.()??1)*(has('angel-wisdom')?XP_FACTOR:1);

// ── Перчатки: скорость атаки ×1,2 от итоговой (скорость — удары в секунду, поле speed — процент к базовой) ──
const SWING_FACTOR=1.2,baseStats=combatStats;
combatStats=function(){
 const stats=baseStats.apply(this,arguments);
 if(!stats||!has('angel-swing'))return stats;
 return {...stats,speed:Number(((100+stats.speed)*SWING_FACTOR-100).toFixed(2))};
};

// ── Сапоги и поножи: пропуск этапов и врагов ──
const DASH_STAGES=2,AGILITY_SKIP=2,previousKilled=window.onEnemyKilled;
window.onEnemyKilled=function(boss){
 previousKilled?.(boss);
 if(window.dungeonApi?.active?.())return;
 if(boss){
  if(!has('seraph-dash'))return;
  // Ядро уже перевело на следующий этап; ещё два считаются пройденными. Награда за каждого врага этих этапов
  // (обычные — zoneKills 0…stageMonsters()−1, босс — stageMonsters()) — как за убийство, как у skipStages в ядре.
  let gold=Big.of(0),soulGain=0,potions=0,enemies=0;
  for(let i=0;i<DASH_STAGES;i++){
   const last=stageMonsters(zone);
   for(let k=0;k<=last;k++){
    const isBoss=k===last;
    gainExperience(enemyExperience(zone,k));gold=gold.add(enemyGold(zone,k));
    soulGain+=isBoss?(zone%5===0?5:2):1;if(isBoss&&zone%5===0)potions++;kills++;enemies++;
   }
   zone++;window.chestStock?.onStageCleared?.(zone-1);
  }
  zoneKills=0;bossDeadline=0;
  souls+=soulGain;if(potions)addManaPotions('small',potions);gold=goldGain(gold);addGold(gold);dropSouls(soulGain);
  say('Разбег Серафима: пропущено этапов — '+DASH_STAGES+' (врагов — '+enemies+'), +'+formatAmount(gold)+' золота, душ +'+soulGain
   +(potions?', зелий маны +'+potions:'')+'. Впереди этап '+zone+'.');
 }else if(has('heaven-agility')&&zoneKills<stageMonsters()){
  const before=zoneKills;zoneKills=Math.min(stageMonsters(),zoneKills+AGILITY_SKIP);
  const skipped=zoneKills-before;if(!skipped)return;
  if(isTimedBoss())bossDeadline=Date.now()+bossTimeLimit()+500;
  say('Проворство небес: пропущено врагов — '+skipped+'.');
 }
};

// ── Кираса: случайный боевой навык с панели ×2 на время боя с врагом ──
// Индексы навыков (порядок SKILLS в skill-dock.js). Баффы без урона (Неистовая ярость, Метка охотника, Искусный вор,
// Магическое усиление) не выбираются.
const BUTTONS=['rapidSkill','powerSkill','aimSkill','cutSkill','spinSkill','phantomSkill','powerShotSkill','rageSkill','sniperSkill','arrowRainSkill','hunterMarkSkill','thiefSkill','fireballSkill','thornspikeSkill','stormSkill','arcaneSkill','iceBlockSkill','magicBoostSkill'];
const NO_DAMAGE=new Set([7,10,11,17]),MIGHT_FACTOR=2;
let might={serial:-1,skill:null};
const mightOn=()=>has('seraph-might')&&might.serial===enemySerial&&might.skill!==null;
const baseSkillPower=window.skillPower;
window.skillPower=i=>(baseSkillPower?.(i)??1)*(mightOn()&&i===might.skill?MIGHT_FACTOR:1);
function markMight(){
 const target=mightOn()?$(BUTTONS[might.skill]):null;
 document.querySelectorAll('.seraph-might').forEach(b=>{if(b!==target)b.classList.remove('seraph-might');});
 target?.classList.add('seraph-might');
}
setInterval(()=>{
 if(has('seraph-might')&&might.serial!==enemySerial&&!locked&&hp>0){
  const list=(window.skillDockIndexes?.()||[]).filter(i=>!NO_DAMAGE.has(i));
  might={serial:enemySerial,skill:list.length?list[Math.floor(Math.random()*list.length)]:null};
 }
 markMight();
},250);

// ── Пояс: зелье маны с шансом не тратится ──
const VAULT_CHANCE=.25,previousSaved=window.potionSaved;
window.potionSaved=function(type){
 if(previousSaved?.(type))return true;
 if(!has('divine-vault')||Math.random()>=VAULT_CHANCE)return false;
 setTimeout(()=>{$('message').textContent='Божественное хранилище: зелье маны не потрачено.';},0);
 return true;
};

// ── Описания эффектов (подсказка предмета и «Характеристики») ──
const icon=inner=>`<svg viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="seraph-glow"><stop offset=".2" stop-color="#fffbe8"/><stop offset=".6" stop-color="#ffe375" stop-opacity=".5"/><stop offset="1" stop-color="#ffe375" stop-opacity="0"/></radialGradient></defs><circle cx="20" cy="20" r="19.5" fill="url(#seraph-glow)"/><g fill="none" stroke="#fff6d0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
const VIEWS={
 'angel-wisdom':{name:'Мудрость ангела',icon:'<ellipse cx="20" cy="11" rx="9" ry="3.2" stroke="#ffc94a"/><path d="M12 31V18l8 3 8-3v13l-8 3z"/><path d="M20 21v13"/>',
  text:()=>'Получаемый опыт <span class="unique-effect-damage">+25%</span>.'},
 'angel-swing':{name:'Замах ангела',icon:'<path d="M9 30 C12 17 21 10 32 9"/><path d="M8 23 C11 15 17 11 24 10" stroke="#ffc94a"/><path d="M28 6l4 3-3 4"/>',
  text:()=>'Итоговая скорость атаки <span class="unique-effect-damage">×1,2</span>.'},
 'seraph-dash':{name:'Разбег Серафима',icon:'<path d="M8 28h7M6 22h9M9 16h6" stroke="#ffc94a"/><path d="M18 30l7-10-7-10M25 30l7-10-7-10"/>',
  text:()=>'После победы над боссом этапа <b>2 следующих этапа</b> пропускаются. За каждого пропущенного врага, включая боссов, — та же награда, что за убийство: опыт, золото, души, зелья маны и сундуки за этапы. Не действует в подземельях.'},
 'seraph-might':{name:'Мощь серафима',icon:'<path d="M20 7l3.5 8.5 9 .7-6.9 5.9 2.2 8.9L20 26.2 12.2 31l2.2-8.9-6.9-5.9 9-.7z" stroke="#ffc94a"/>',
  text:()=>'В начале боя с каждым врагом случайный боевой навык с панели наносит <span class="unique-effect-damage">+100%</span> урона до смерти врага. Он подсвечивается на панели.'},
 'divine-vault':{name:'Божественное хранилище',icon:'<path d="M15 8h10M17 8v5l-5 7v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V20l-5-7V8"/><path d="M13 24h14" stroke="#ffc94a"/>',
  text:()=>'Зелья маны с шансом <span class="unique-effect-damage">25%</span> не тратятся при использовании.'},
 'heaven-agility':{name:'Проворство небес',icon:'<path d="M10 30c4-1 7-4 9-8M15 30c4-1 7-4 9-8M20 30c4-1 7-4 9-8" stroke="#ffc94a"/><path d="M26 10c3 0 5 2 5 5"/><circle cx="24" cy="15" r="2.5"/>',
  text:()=>'После убийства обычного врага <b>2 следующих обычных врага</b> этапа пропускаются (боссы — нет). Наград за пропущенных врагов нет.'},
};
const previousView=window.uniqueEffectView;
window.uniqueEffectView=function(item){
 const view=VIEWS[item?.uniqueEffect];if(!view)return previousView?.(item)??null;
 const box=document.createElement('div');box.className='unique-effect seraph-effect';
 box.innerHTML=`<span class="unique-effect-icon">${icon(view.icon)}</span><div><b class="unique-effect-name">${view.name}</b><p>${view.text(item)}</p></div>`;
 return box;
};
const style=document.createElement('style');
style.textContent=`.unique-effect.seraph-effect{background:linear-gradient(135deg,#3a3010aa,#0c0f14);border-color:#ffe37566}
.seraph-effect .unique-effect-icon{filter:drop-shadow(0 0 6px #ffe37599)}
.seraph-effect .unique-effect-name{color:#fff0b0}
.skill-slot.seraph-might{outline:3px solid #ffe375;outline-offset:2px;filter:drop-shadow(0 0 6px #ffe375);animation:seraph-might 1.6s ease-in-out infinite}
@keyframes seraph-might{50%{outline-color:#fff8dc;filter:drop-shadow(0 0 12px #ffe375)}}`;
document.head.append(style);

window.dawnSeraphApi={has,might:()=>({...might,on:mightOn()})};
})();
