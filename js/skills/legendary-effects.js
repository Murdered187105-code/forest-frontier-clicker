// Особые эффекты легендарных комплектов (uniqueEffect задаётся словарём UNIQUE в tools/make_set_items.py).
// Каждый эффект работает, пока предмет надет в действующий набор (основной или подземелья), и не растёт с уровнем предмета.
// Пламенный владыка:
//  • Корона, «Опыт правителя» (ruler-xp) — +12,5% опыта (window.xpGainMultiplier).
//  • Перчатки, «Замах короля» (king-swing) — итоговая скорость атаки ×1,5 против обычных врагов (не боссы, не подземелья): обёртка combatStats.
//  • Сабатоны, «Поступь правителя» (ruler-stride) — после победы над боссом этапа с шансом 50% пропускается ещё этап (не в подземельях).
//  • Кираса, «Горнило короля» (king-forge) — каждые 2 с боя стак дебафа «Горящие угли».
//  • Наплечники, «Длань правителя» (ruler-hand) — базовый удар по обычному врагу с шансом 10% снимает ещё 10% его максимума здоровья
//    (удар без множителей: флаг window.rawStrike).
//  • Пояс, «Королевский запас» (royal-reserve) — за убитого врага с шансом 5% простое зелье маны (пропущенные враги не в счёт).
//  • Поножи, «Власть пламени» (flame-dominion) — в «Багровых барханах» и огненных залах подземелья каждый удар +50–100% урона.
// Сердце вулкана: меч «Горящие угли» (burning-embers) — стак углей за каждую базовую атаку; молот «Пылающая ярость» (blazing-rage) —
//  10 стаков при применении «Неистовой ярости» и ещё стак за каждый критический базовый удар, пока ярость действует.
// Драконья чешуя: шлем «Мудрость дракона» (dragon-wisdom) +12,5% опыта; когти «Когти дракона» (dragon-claws) — урон «Скоростной атаки»
//  +100–200%; сапоги «Твёрдая стойка» (firm-stance) — +5 с на бой с боссом и в подземелье; кираса «Острота крыльев» (wing-edge) — урон
//  «Точного разреза» +100–200%; наплечники «Мастерство драконида» (dragonkin-mastery) — +3–5 отметок разреза; пояс «Энергия дракона»
//  (dragon-energy) — каждое пересечение отметок разреза +1 маны; поножи «Скорость дракона» (dragon-speed) — убийство обычного врага
//  «Точным разрезом» пропускает 2 следующих обычных врага.
// Гнев грозы: меч «Предварительный разряд» (pre-discharge) — 4 разряда облака сразу при применении; топор «В одно место дважды»
//  (strike-twice) — ещё разряд на середине каждого отсчёта (window.stormHooks в storm-cloud.js).
// Солнечные реликвии: «Солнечный рикошет» (solar-ricochet), «Концентрация мощи» (power-focus), «Подпитка пламени» (flame-feed) —
//  через window.fireHooks в fireball.js.
// «Горящие угли» — дебаф без срока до смерти врага: каждый стак +5% урона навыков ближнего боя (Скоростная атака, Мощный удар,
//  Точный разрез, Вихрь, Фантомный клинок) — обёртка window.skillPower.
(()=>{
const has=id=>Object.values(wornSet()).some(item=>item?.uniqueEffect===id);
const count=id=>Object.values(wornSet()).filter(item=>item?.uniqueEffect===id).length;
const say=text=>{const m=$('message');if(m)m.textContent+=' '+text;};
const rnd=(a,b)=>a+Math.random()*(b-a);
const dungeon=()=>!!window.dungeonApi?.active?.();

// ── Опыт: корона и шлем, по +12,5% каждый ──
const XP_FACTOR=1.125,previousXp=window.xpGainMultiplier;
window.xpGainMultiplier=()=>(previousXp?.()??1)*XP_FACTOR**(count('ruler-xp')+count('dragon-wisdom'));

// ── Замах короля: скорость ×1,5 против обычных врагов вне подземелий ──
const SWING_FACTOR=1.5,baseStats=combatStats;
combatStats=function(){
 const stats=baseStats.apply(this,arguments);
 if(!stats||!has('king-swing')||dungeon()||isTimedBoss())return stats;
 return {...stats,speed:Number(((100+stats.speed)*SWING_FACTOR-100).toFixed(2))};
};

// ── Твёрдая стойка: +5 с на бой с боссом (подземелье читает window.bossTimeBonus) ──
const STANCE_MS=5000,baseBossTime=bossTimeLimit;
bossTimeLimit=function(){return baseBossTime.apply(this,arguments)+(has('firm-stance')?STANCE_MS:0);};
window.bossTimeBonus=()=>has('firm-stance')?STANCE_MS:0;

// ── «Горящие угли»: стаки на текущем враге ──
const EMBER_BONUS=.05,MELEE=new Set([0,1,3,4,5]);
let emberSerial=-1,embers=0,pendingEmbers=0;
const emberStacks=()=>emberSerial===enemySerial?embers:0;
function showEmbers(){
 const d=window.debuffs;if(!d)return;
 d.types.embers??={icon:'assets/debuffs/embers.svg',title:'Горящие угли',counter:true};
 d.set('embers',emberStacks());
 const slot=d.state.embers?.slot;if(slot)slot.title='Горящие угли: урон навыков ближнего боя +'+Math.round(emberStacks()*EMBER_BONUS*100)+'%';
}
function addEmbers(n){
 if(locked||hp<=0){pendingEmbers+=n;return;}
 if(emberSerial!==enemySerial){emberSerial=enemySerial;embers=0;}
 embers+=n;showEmbers();
}
const baseSkillPower=window.skillPower;
window.skillPower=i=>(baseSkillPower?.(i)??1)*(MELEE.has(i)?1+emberStacks()*EMBER_BONUS:1);
const previousClear=clearBattle;
clearBattle=function(...args){embers=0;emberSerial=-1;pendingEmbers=0;return previousClear.apply(this,args);};

// Горнило короля: время боя с текущим врагом копится по часам; каждые 2 с — стак (как наплечники серафима).
const FORGE_MS=2000;
let forgeSerial=-1,forgeTime=0,forgeLast=0,rageWas=!!window.rageApi?.active?.();
setInterval(()=>{
 const now=performance.now(),dt=forgeLast?Math.min(500,now-forgeLast):0;forgeLast=now;
 const fighting=!locked&&hp>0&&!document.hidden&&!document.querySelector('dialog[open]')&&!$('arena')?.classList.contains('dungeon-calm');
 // Отложенные стаки (ярость включена, пока врага не было) достаются следующему врагу.
 if(pendingEmbers&&!locked&&hp>0){const n=pendingEmbers;pendingEmbers=0;addEmbers(n);}
 // Пылающая ярость: «Неистовая ярость» только что включилась — 10 стаков.
 const rage=!!window.rageApi?.active?.();
 if(rage&&!rageWas&&has('blazing-rage'))addEmbers(10);
 rageWas=rage;
 if(!has('king-forge'))return;
 if(forgeSerial!==enemySerial){forgeSerial=enemySerial;forgeTime=0;}
 if(!fighting)return;
 forgeTime+=dt;
 while(forgeTime>=FORGE_MS){forgeTime-=FORGE_MS;addEmbers(1);}
},100);

// ── Обёртка attack: базовые удары (клик, пробел, автоатака) и вид удара для множителей ──
// kind — что бьёт сейчас: 'rapid' (удар серии «Скоростной атаки»), 'cut' («Точный разрез»), null — остальное.
let kind=null;
const HAND_CHANCE=.1,HAND_SHARE=.1;
const baseAttack=attack;
attack=function(skillStrike=false,damageScale=null,quiet=false,auto=false,fixedDamage=null,suppressHurt=false){
 const basic=!skillStrike&&damageScale==null&&fixedDamage==null,normal=!dungeon()&&!isTimedBoss(),serial=enemySerial,before=kind;
 kind=skillStrike&&rapidSlashing&&damageScale==null&&fixedDamage==null?'rapid':window.cutStriking?'cut':null;
 try{baseAttack.apply(this,arguments);}finally{kind=before;}
 if(!basic||!(lastStrikeDamage>0))return;
 const crit=lastStrikeCrit,alive=enemySerial===serial&&hp>0;
 if(alive&&has('burning-embers'))addEmbers(1);
 if(alive&&crit&&has('blazing-rage')&&window.rageApi?.active?.())addEmbers(1);
 // Длань правителя: ещё 10% максимума здоровья обычного врага, без множителей.
 if(alive&&normal&&has('ruler-hand')&&Math.random()<HAND_CHANCE)handStrike();
};
function handStrike(){
 const damage=Number((maxHp*10**hpExp*HAND_SHARE).toFixed(2)),through=hitThroughWindows;
 window.rawStrike=true;hitThroughWindows=true;
 try{baseAttack(true,null,true,false,damage,true);}finally{window.rawStrike=false;hitThroughWindows=through;}
 const pop=[...$('arena').querySelectorAll('.float')].pop();
 if(pop){pop.classList.add('ruler-hand-float');pop.textContent='Длань: '+pop.textContent;}
 if(settings.animations){const m=$('monster');m.classList.remove('ruler-hand-hit');void m.offsetWidth;m.classList.add('ruler-hand-hit');setTimeout(()=>m.classList.remove('ruler-hand-hit'),450);}
 say('Длань правителя: враг теряет 10% здоровья.');
}

// ── Множители удара: Власть пламени, Когти дракона ──
const previousFactor=window.incomingDamageFactor;
window.incomingDamageFactor=function(){
 const base=previousFactor?.()??1;
 if(bleedFloat||window.phantomEchoStrike||window.rawStrike)return base;
 let k=1;
 if(has('flame-dominion')&&(dungeon()?window.dungeonApi?.element?.()==='fire':Math.floor((zone-1)/100)===4))k*=rnd(1.5,2);
 if(kind==='rapid'&&has('dragon-claws'))k*=rnd(2,3);
 return base*k;
};

// ── Убийства: Поступь правителя, Скорость дракона, Королевский запас ──
const STRIDE_CHANCE=.5,SPEED_SKIP=2,RESERVE_CHANCE=.05,previousKilled=window.onEnemyKilled;
window.onEnemyKilled=function(boss){
 const byCut=!!window.cutStriking;
 previousKilled?.(boss);
 if(has('royal-reserve')&&Math.random()<RESERVE_CHANCE){addManaPotions('small',1);say('Королевский запас: +1 простое зелье маны.');}
 if(dungeon())return;
 if(boss){
  if(!has('ruler-stride')||Math.random()>=STRIDE_CHANCE)return;
  zone++;window.chestStock?.onStageCleared?.(zone-1);zoneKills=0;bossDeadline=0;
  say('Поступь правителя: пропущен этап, впереди этап '+zone+'.');
 }else if(byCut&&has('dragon-speed')&&zoneKills<stageMonsters()){
  const before=zoneKills;zoneKills=Math.min(stageMonsters(),zoneKills+SPEED_SKIP);
  const skipped=zoneKills-before;if(!skipped)return;
  if(isTimedBoss())bossDeadline=Date.now()+bossTimeLimit()+500;
  say('Скорость дракона: пропущено врагов — '+skipped+'.');
 }
};

// ── Хуки навыков ──
window.cutHooks={
 extraMarks:()=>has('dragonkin-mastery')?3+Math.floor(Math.random()*3):0,
 countCross:()=>has('dragon-energy'),
 cross:()=>{if(!has('dragon-energy'))return;mana=Math.min(maxMana(),mana+1);renderMana();},
 damage:()=>has('wing-edge')?rnd(2,3):1,
};
window.stormHooks={pre:()=>has('pre-discharge')?4:0,mid:()=>has('strike-twice')};
window.fireHooks={
 ricochet:()=>has('solar-ricochet'),
 extend:()=>has('power-focus')?{step:200,max:1000}:null,
 burn:()=>has('flame-feed')?{share:.005,per:.5}:null,
 burned:()=>{const bar=$('manaBar');if(!bar)return;bar.classList.remove('flame-feed-burn');void bar.offsetWidth;bar.classList.add('flame-feed-burn');},
};

// ── Описания эффектов (подсказка предмета и «Характеристики») ──
const SETS={
 flame:{glow:'#ff7a2a',line:'#ffe0b8',accent:'#ff5a14'},
 volcano:{glow:'#ff3a1a',line:'#ffd0a8',accent:'#ff8a2a'},
 dragon:{glow:'#3fd08a',line:'#d8ffe8',accent:'#8affc0'},
 storm:{glow:'#6a8aff',line:'#e0e8ff',accent:'#fff27a'},
 sun:{glow:'#ffc23a',line:'#fff6d0',accent:'#ff9a2a'},
};
const icon=(set,inner)=>{const c=SETS[set];return `<svg viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="legend-glow-${set}"><stop offset=".2" stop-color="${c.line}" stop-opacity=".5"/><stop offset=".6" stop-color="${c.glow}" stop-opacity=".45"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient></defs><circle cx="20" cy="20" r="19.5" fill="url(#legend-glow-${set})"/><g fill="none" stroke="${c.line}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="--accent:${c.accent}">${inner}</g></svg>`;};
const A='stroke="var(--accent)"',D=t=>`<span class="unique-effect-damage">${t}</span>`;
const CROWN='<path d="M9 28h22l2-14-7 5-6-9-6 9-7-5z"/><path d="M10 32h20" '+A+'/>';
const EMBERS='<path d="M8 30c0-3 3-5 6-5 1-2 3.5-3 6-3s5 1 6 3c3 0 6 2 6 5z" '+A+'/><path d="M20 6c1 4 5 5 5 9a5 5 0 0 1-10 0c0-2 1.5-3.5 2.5-4.5.2 1.6.8 2.5 1.7 2.5-.6-3 .2-5 .8-7z"/>';
const VIEWS={
 'ruler-xp':{set:'flame',name:'Опыт правителя',icon:CROWN,text:()=>'Получаемый опыт '+D('+12,5%')+'.'},
 'king-swing':{set:'flame',name:'Замах короля',icon:'<path d="M9 30 C12 17 21 10 32 9"/><path d="M8 23 C11 15 17 11 24 10" '+A+'/><path d="M28 6l4 3-3 4"/>',
  text:()=>'Итоговая скорость атаки '+D('×1,5')+' против обычных врагов. Не действует против боссов и в подземельях.'},
 'ruler-stride':{set:'flame',name:'Поступь правителя',icon:'<path d="M8 28h7M6 22h9" '+A+'/><path d="M18 30l7-10-7-10M25 30l7-10-7-10"/>',
  text:()=>'После победы над боссом этапа с шансом '+D('50%')+' пропускается ещё <b>1 этап</b>. Не действует в подземельях; наград за пропущенный этап нет.'},
 'king-forge':{set:'flame',name:'Горнило короля',icon:EMBERS,
  text:()=>'Каждые <b>2 с</b> боя накладывает на врага стак «Горящих углей». Каждый стак — '+D('+5%')+' урона навыков ближнего боя до смерти врага.'},
 'ruler-hand':{set:'flame',name:'Длань правителя',icon:'<path d="M13 31V17a2 2 0 0 1 4 0v-5a2 2 0 0 1 4 0v5-7a2 2 0 0 1 4 0v9-5a2 2 0 0 1 4 0v9c0 5-3 8-8 8h-1c-3 0-5-2-7-4l-3-4a2 2 0 0 1 3-2z"/><path d="M6 10l4 3M5 17h4" '+A+'/>',
  text:()=>'Базовый удар по обычному врагу с шансом '+D('10%')+' снимает ещё <b>10% его максимального здоровья</b>. Не действует против боссов и в подземельях.'},
 'royal-reserve':{set:'flame',name:'Королевский запас',icon:'<path d="M16 8h8M17 8v5l-5 7v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V20l-5-7V8"/><path d="M13 24h14" '+A+'/>',
  text:()=>'За каждого убитого врага с шансом '+D('5%')+' — простое зелье маны. Пропущенные враги не считаются.'},
 'flame-dominion':{set:'flame',name:'Власть пламени',icon:'<path d="M20 5c2 6 9 8 9 16a9 9 0 0 1-18 0c0-4 2.5-6.5 4-8 .3 2.5 1.5 4 3 4-1-5 .5-9 2-12z"/><path d="M20 22c.5 2 3 3 3 5.5a3 3 0 0 1-6 0c0-1.5 1-2.5 1.5-3" '+A+'/>',
  text:()=>'В «Багровых барханах» и огненных залах подземелья каждый удар наносит '+D('+50–100%')+' урона (случайно для каждого удара).'},
 'burning-embers':{set:'volcano',name:'Горящие угли',icon:EMBERS,
  text:()=>'Каждая базовая атака накладывает на врага стак «Горящих углей»: '+D('+5%')+' урона навыков ближнего боя за стак до смерти врага.'},
 'blazing-rage':{set:'volcano',name:'Пылающая ярость',icon:'<path d="M11 30l4-9-5-3 9-12-2 9 6 2-10 13z"/><path d="M26 12l5-3M27 19h6M26 26l5 3" '+A+'/>',
  text:()=>'Применение «Неистовой ярости» накладывает на врага <b>10 стаков</b> «Горящих углей». Пока ярость действует, каждый критический базовый удар добавляет ещё стак.'},
 'dragon-wisdom':{set:'dragon',name:'Мудрость дракона',icon:'<path d="M20 9c-6 0-11 4-11 10 0 5 3 8 6 9v4h10v-4c3-1 6-4 6-9 0-6-5-10-11-10z"/><path d="M15 18h2M23 18h2M17 24h6" '+A+'/>',
  text:()=>'Получаемый опыт '+D('+12,5%')+'.'},
 'dragon-claws':{set:'dragon',name:'Когти дракона',icon:'<path d="M11 8c2 8 2 16-1 24M19 7c2 8 2 17-1 25M27 8c2 8 2 16-1 24"/><path d="M8 32h24" '+A+'/>',
  text:()=>'Урон «Скоростной атаки» '+D('+100–200%')+' (случайно для каждого удара).'},
 'firm-stance':{set:'dragon',name:'Твёрдая стойка',icon:'<circle cx="20" cy="21" r="10"/><path d="M20 15v6l4 3M17 7h6" '+A+'/>',
  text:()=>'Бой с боссом длится на '+D('5 с')+' дольше — и в обычной игре, и в подземельях.'},
 'wing-edge':{set:'dragon',name:'Острота крыльев',icon:'<path d="M6 28c6-2 11-7 14-16 3 9 8 14 14 16-6 0-10-2-14-6-4 4-8 6-14 6z"/><path d="M9 10l22 20" '+A+'/>',
  text:()=>'Урон «Точного разреза» '+D('+100–200%')+' (случайно для каждого удара).'},
 'dragonkin-mastery':{set:'dragon',name:'Мастерство драконида',icon:'<path d="M8 12l24 16M8 20l24 0M8 28l24-16" '+A+'/><circle cx="20" cy="20" r="3"/>',
  text:()=>'«Точный разрез» ставит на '+D('3–5')+' отметок больше (случайно при каждом применении).'},
 'dragon-energy':{set:'dragon',name:'Энергия дракона',icon:'<path d="M9 12l22 16M9 28l22-16" '+A+'/><path d="M20 14l-3 7h5l-3 7"/>',
  text:()=>'Каждое пересечение отметок «Точного разреза» восполняет '+D('1 ману')+'.'},
 'dragon-speed':{set:'dragon',name:'Скорость дракона',icon:'<path d="M8 28h7M6 22h9M9 16h6" '+A+'/><path d="M18 30l14-20M24 30l8-11"/>',
  text:()=>'Убийство обычного врага «Точным разрезом» пропускает <b>2 следующих обычных врага</b> этапа (боссы — нет). Не действует в подземельях; наград за пропущенных врагов нет.'},
 'pre-discharge':{set:'storm',name:'Предварительный разряд',icon:'<path d="M11 18a6 6 0 0 1 6-7 8 8 0 0 1 15 3 5 5 0 0 1-1 10H13a5 5 0 0 1-2-6z"/><path d="M14 27l-2 5M20 27l-2 5M26 27l-2 5" '+A+'/>',
  text:()=>'«Грозовое облако» при применении сразу бьёт '+D('4 разряда')+' по 500% урона атаки с интервалом 0,5 с.'},
 'strike-twice':{set:'storm',name:'В одно место дважды',icon:'<path d="M15 6l-5 13h6l-4 13 12-17h-7l5-9z" '+A+'/><path d="M26 10l-2 7h4l-3 8"/>',
  text:()=>'«Грозовое облако» бьёт ещё разрядом на <b>середине</b> каждого отсчёта; середина отмечена на шкале облака.'},
 'solar-ricochet':{set:'sun',name:'Солнечный рикошет',icon:'<circle cx="12" cy="26" r="5" '+A+'/><path d="M16 22l12-12M28 10v6M28 10h-6"/><path d="M30 26a6 6 0 0 1-6 6"/>',
  text:()=>'«Огненный шар» после удара отскакивает от врага и через <b>1 с</b> бьёт ещё раз с тем же уроном.'},
 'power-focus':{set:'sun',name:'Концентрация мощи',icon:'<circle cx="20" cy="21" r="10"/><path d="M20 21V14" '+A+'/><path d="M17 7h6"/>',
  text:()=>'Каждое нажатие во время заряда «Огненного шара» продлевает заряд на '+D('0,2 с')+' (всего не больше чем на 1 с).'},
 'flame-feed':{set:'sun',name:'Подпитка пламени',icon:'<path d="M20 6c2 6 8 8 8 15a8 8 0 0 1-16 0c0-4 2-6 3.5-7.5.3 2.3 1.3 3.5 2.6 3.5-.8-4.5.4-8 1.9-11z"/><path d="M8 34h24" '+A+'/>',
  text:()=>'Каждое нажатие во время заряда «Огненного шара» сжигает <b>0,5% максимума маны</b>; каждая сожжённая единица маны — '+D('+50%')+' урона шара.'},
};
const previousView=window.uniqueEffectView;
window.uniqueEffectView=function(item){
 const view=VIEWS[item?.uniqueEffect];if(!view)return previousView?.(item)??null;
 const box=document.createElement('div');box.className='unique-effect legendary-effect legendary-'+view.set;
 box.innerHTML=`<span class="unique-effect-icon">${icon(view.set,view.icon)}</span><div><b class="unique-effect-name">${view.name}</b><p>${view.text(item)}</p></div>`;
 return box;
};
const style=document.createElement('style');
style.textContent=`.unique-effect.legendary-effect{background:linear-gradient(135deg,var(--legend-bg),#0c0f14);border-color:var(--legend-border)}
.legendary-effect .unique-effect-icon{filter:drop-shadow(0 0 6px var(--legend-border))}
.legendary-effect .unique-effect-name{color:var(--legend-name)}
.legendary-flame{--legend-bg:#3a1a08aa;--legend-border:#ff7a2a66;--legend-name:#ffd2a0}
.legendary-volcano{--legend-bg:#3a0e06aa;--legend-border:#ff3a1a66;--legend-name:#ffb090}
.legendary-dragon{--legend-bg:#0c2e1caa;--legend-border:#3fd08a66;--legend-name:#b8ffd8}
.legendary-storm{--legend-bg:#121c3aaa;--legend-border:#6a8aff66;--legend-name:#d0dcff}
.legendary-sun{--legend-bg:#3a2c08aa;--legend-border:#ffc23a66;--legend-name:#ffe8a0}
.debuff-slot[data-id="embers"] img{filter:drop-shadow(0 0 6px #ff7a1a99) drop-shadow(0 1px 2px #000)}
.float.ruler-hand-float{color:#ffcf5a!important;font-size:1.15em;text-shadow:0 1px 3px #000,0 0 8px #ff7a1a!important}
.monster.ruler-hand-hit{animation:ruler-hand-hit .45s ease-out}
@keyframes ruler-hand-hit{25%{filter:brightness(1.8) sepia(.6) saturate(3) hue-rotate(-15deg)}}
#manaBar.flame-feed-burn{animation:flame-feed-burn .45s ease-out}
@keyframes flame-feed-burn{30%{box-shadow:0 0 12px #ff7a1a,inset 0 0 6px #ff9a2a}}`;
document.head.append(style);

window.legendaryApi={has,embers:emberStacks,addEmbers};
})();
