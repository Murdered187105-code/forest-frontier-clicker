// Перерождение: чекпоинты на этапах 1, 20, 40, 60… и новая валюта — руны.
// Чекпоинт запоминает золото и прокачку за золото (heroUpgrades) в момент, когда герой впервые за забег дошёл до его этапа.
// Перерождение возвращает на этап действующего чекпоинта, золото и прокачку за золото — к запомненным; всё остальное
// (предметы, уровень героя, таланты, души, алмазы, подземелья) не меняется. Доступно с 20-го этапа.
// Действующий чекпоинт отстаёт от текущего этапа на 20–39 этапов: на этапах 20–39 это этап 1, на 40–59 — 20, на 60–79 — 40…
// Назад он не сдвигается (state.floor — самый поздний достигнутый): переродившись на 20-й этап, нельзя потом вернуться на 1-й —
// следующее перерождение снова на 20-й и только с 40-го этапа. Вернуться больше чем на один чекпоинт нельзя.
// За перерождение даются руны — по формуле, похожей на золото за врага, но с гораздо более слабым ростом (RUNE_*).
(()=>{
const KEY='forest-frontier-rebirth-v1',STEP=20;
// Руны за перерождение на этапе z: RUNE_BASE × RUNE_GROWTH_EARLY^(z−1) до RUNE_EARLY_STAGES, дальше ×RUNE_GROWTH_LATE за этап.
// Для сравнения золото за врага растёт ×1,135 за этап (×1,056 после 140-го).
const RUNE_BASE=10,RUNE_GROWTH_EARLY=1.04,RUNE_GROWTH_LATE=1.02,RUNE_EARLY_STAGES=140;
const state={runes:Big.of(0),rebirths:0,lastZone:null,floor:1,checkpoints:{}};
const isCheckpoint=z=>z===1||z%STEP===0;
const checkpointFor=z=>z<STEP?null:Math.max(1,Math.floor(z/STEP)*STEP-STEP);
// Чекпоинт, на который вернёт перерождение сейчас, и этап, с которого оно доступно (на 20 этапов дальше; для 1-го — 20-й).
const activeCheckpoint=z=>Math.max(state.floor,checkpointFor(z)??1);
const rebirthFrom=cp=>cp===1?STEP:cp+STEP;
const canRebirth=z=>z>=rebirthFrom(activeCheckpoint(z));
function runesFor(z){
 const n=Math.max(0,z-1),log=Math.log10(RUNE_BASE)+Math.min(n,RUNE_EARLY_STAGES)*Math.log10(RUNE_GROWTH_EARLY)+Math.max(0,n-RUNE_EARLY_STAGES)*Math.log10(RUNE_GROWTH_LATE);
 return log<15?Big.from(Math.floor(10**log)):Big.of(10**(log-Math.floor(log)),Math.floor(log));
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}}
function load(raw){
 state.runes=Big.from(raw?.runes??0);if(state.runes.m<0)state.runes=Big.of(0);
 state.rebirths=Number.isSafeInteger(raw?.rebirths)&&raw.rebirths>0?raw.rebirths:0;
 state.lastZone=Number.isSafeInteger(raw?.lastZone)&&raw.lastZone>0?raw.lastZone:null;
 state.floor=Number.isSafeInteger(raw?.floor)&&raw.floor>0?raw.floor:(state.lastZone&&checkpointFor(state.lastZone))||1;
 state.checkpoints={};
 for(const [k,v] of Object.entries(raw?.checkpoints||{}))if(Number(k)>0&&v&&typeof v==='object')state.checkpoints[k]={gold:v.gold??0,upgrades:v.upgrades||null};
}
try{load(JSON.parse(localStorage.getItem(KEY)));}catch{}
// Новый игрок на 1-м этапе сразу получает чекпоинт этапа 1.
if(state.lastZone===null){state.lastZone=zone;if(zone===1)record(1);save();}

function record(z){state.checkpoints[z]={gold:Big.from(gold).toJSON(),upgrades:window.heroUpgrades?.snapshot()||null};}
// Запись чекпоинта. Если её нет (этап пройден до появления перерождения) — берётся ближайшая более ранняя,
// а без неё — начало игры: 0 золота и 1-е уровни прокачки.
function snapshotFor(cp){
 for(let z=cp;z>=1;z=z===STEP?1:z-STEP){const s=state.checkpoints[z];if(s)return {...s,from:z};if(z===1)break;}
 return {gold:0,upgrades:null,from:null};
}
const fmt=x=>formatAmount(Big.from(x));
const inDungeonNow=()=>!!window.dungeonApi?.active?.();

// Следит за этапом: при подъёме через этап-чекпоинт записывает его (в том числе если этапы были пропущены разом).
function watch(){
 if(inDungeonNow())return;
 currentItemLevel();// запоминает дальний этап для уровня предметов до того, как перерождение вернёт назад
 const z=zone,last=state.lastZone??z;
 if(z>last){let changed=false;for(let c=last+1;c<=z;c++)if(isCheckpoint(c)){record(c);changed=true;}if(changed)save();}
 if(z!==state.lastZone){state.lastZone=z;save();}
 const cp=checkpointFor(z);if(cp&&cp>state.floor){state.floor=cp;save();}
 updateButton();
}

// Кнопка у профиля и плашка рун под душами.
const RUNE_ICON='<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="runeStone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a8fb0"/><stop offset="1" stop-color="#3d4060"/></linearGradient></defs><path d="M24 3 40 11 43 30 31 45H17L5 30 8 11Z" fill="url(#runeStone)" stroke="#c9c3ff" stroke-width="2"/><path d="M24 12v24M24 18l8-5M24 25l-8 5M24 31l8 4" fill="none" stroke="#e5d9ff" stroke-width="3" stroke-linecap="round"/></svg>';
const style=document.createElement('style');
style.textContent=`
.rebirth-button{margin-top:6px;display:inline-flex;align-items:center;gap:6px;padding:4px 11px 4px 8px;border-radius:14px;border:1px solid #b9a1ff88;background:linear-gradient(135deg,#2a1f4aee,#140f26ee);color:#e9e0ff;font:inherit;font-size:12px;font-weight:800;cursor:pointer;box-shadow:0 0 10px #8f6bff33;transition:box-shadow .15s,filter .15s}
.rebirth-button svg{width:16px;height:16px}
.rebirth-button:hover{box-shadow:0 0 14px #a888ff88}
.rebirth-button.locked{filter:grayscale(.8) brightness(.7);box-shadow:none}
.rebirth-button.ready{animation:rebirth-ready 2.4s ease-in-out infinite}
@keyframes rebirth-ready{50%{box-shadow:0 0 16px #b48cffcc}}
#arena .rune-wallet{border-color:#b9a1ff66;box-shadow:0 0 14px #8f6bff22;transition:opacity .4s,visibility .4s}
/* Плашка рун видна только RUNE_WALLET_MS после получения рун */
#arena .rune-wallet.rune-wallet-hidden{opacity:0;visibility:hidden;pointer-events:none}
#arena .rune-wallet .rune-wallet-icon,#arena .rune-wallet .rune-wallet-icon svg{width:34px;height:34px;display:grid;place-items:center}
.rune-wallet .soul-wallet-label{color:#cdbcff}
.rune-wallet b{color:#f0e9ff;text-shadow:0 0 10px #a888ff99}
html.hud-mobile #arena .rune-wallet .rune-wallet-icon,html.hud-mobile #arena .rune-wallet .rune-wallet-icon svg{width:28px;height:28px}
/* Окно перерождения — «Ритуал рун» (вариант 5 из variants/rebirth-dialog-variants.html) */
html body dialog#rebirthDialog{width:min(400px,calc(100vw - 24px));padding:0!important;border-radius:20px!important;overflow:hidden;background:#0f0b1a!important;border:1px solid #6d55c077!important;box-shadow:0 18px 50px #000b!important;color:#eef3ea!important;text-align:center;font-family:Manrope,"Segoe UI",sans-serif}
html body dialog#rebirthDialog:before{content:none!important}
.rebirth-dialog::backdrop{background:#05030acc;backdrop-filter:blur(2px)}
.rebirth-dialog[open]{animation:rb-in .28s ease-out}
@keyframes rb-in{from{opacity:0;transform:translateY(10px) scale(.97)}}
.rb-top{position:relative;height:170px;background:radial-gradient(circle at 50% 60%,#5a3fb5,#24184a 45%,#0f0b1a 75%);overflow:hidden}
.rb-rays{position:absolute;left:50%;top:60%;width:420px;height:420px;margin:-210px 0 0 -210px;border-radius:50%;background:repeating-conic-gradient(from 0deg,#c8b3ff22 0 6deg,transparent 6deg 18deg);animation:rb-spin 22s linear infinite;-webkit-mask:radial-gradient(circle,#000 20%,transparent 62%);mask:radial-gradient(circle,#000 20%,transparent 62%)}
@keyframes rb-spin{to{transform:rotate(360deg)}}
.rb-big{position:absolute;left:50%;top:58%;width:84px;height:84px;margin:-42px 0 0 -42px;filter:drop-shadow(0 0 20px #c6a8ff);animation:rb-float 3s ease-in-out infinite}
.rb-big svg{width:100%;height:100%;display:block}
@keyframes rb-float{50%{transform:translateY(-4px)}}
.rb-spark{position:absolute;width:4px;height:4px;border-radius:50%;background:#e8dcff;box-shadow:0 0 8px #c6a8ff;opacity:0;animation:rb-up 3s linear infinite}
@keyframes rb-up{0%{transform:translateY(40px);opacity:0}20%{opacity:1}100%{transform:translateY(-90px);opacity:0}}
.rb-gain{position:absolute;left:0;right:0;bottom:10px;font-size:30px;font-weight:800;color:#fff;text-shadow:0 0 14px #b48cff}
.rb-gain small{font-size:13px;color:#d2c3ff;font-weight:800;margin-left:6px;letter-spacing:.5px}
.rebirth-dialog h3{color:#efe6ff!important;margin:14px 0 2px;font-family:'Russo One',Georgia,serif;font-weight:400;font-size:21px;color:#efe6ff}
.rb-path{display:flex;justify-content:center;align-items:baseline;gap:10px;margin:8px 0 12px;font-size:13px;color:#b9aadf;font-weight:700}
.rb-path b{font-family:'Russo One',Georgia,serif;font-weight:400;font-size:26px}
.rb-path .rb-now{color:#ffd36b}.rb-path .rb-to{color:#d7c6ff}
.rb-path i{font-style:normal;color:#8f7bd0;font-size:20px}
.rb-note{font-size:12.5px;color:#d9cff3;line-height:1.5}
.rb-note b{color:#ffd36b}
.rb-keep{padding-top:6px;font-size:11.5px;color:#a99ecf;line-height:1.5}
.rb-next{padding-top:6px;font-size:11px;color:#8d82b6;line-height:1.45}
/* Кнопка «?» в правом верхнем углу и подсказка с подробностями (золото, прокачка, что останется, следующий чекпоинт) */
html body dialog#rebirthDialog .rb-help{position:absolute;top:10px;right:10px;z-index:3;width:30px;height:30px;padding:0;border-radius:50%!important;display:grid;place-items:center;font:800 15px/1 Manrope,"Segoe UI",sans-serif;color:#efe6ff;background:#ffffff14!important;border:1px solid #d6c6ff66!important;box-shadow:none;cursor:pointer}
html body dialog#rebirthDialog .rb-help:hover,html body dialog#rebirthDialog .rb-help[aria-expanded=true]{background:#a07bff55!important;border-color:#d6c6ff!important}
.rb-info{position:absolute;top:48px;right:10px;left:10px;z-index:3;padding:12px 14px;border-radius:12px;text-align:left;background:#191230f5;border:1px solid #b9a1ff66;box-shadow:0 12px 30px #000c;animation:rb-pop .16s ease-out}
.rb-info[hidden]{display:none}
@keyframes rb-pop{from{opacity:0;transform:translateY(-4px)}}
.rb-btns{display:flex;gap:10px;margin:14px 22px 18px}
html body dialog#rebirthDialog .rb-btns button{flex:1;padding:11px;border-radius:12px;border:1px solid #ffffff22!important;background:#ffffff0a!important;color:#d9d2ee;font:inherit;font-weight:800;cursor:pointer;box-shadow:none}
html body dialog#rebirthDialog .rb-btns button:hover{background:#ffffff16!important}
html body dialog#rebirthDialog .rb-btns .rb-ok{background:linear-gradient(135deg,#a07bff,#6a43e6)!important;border-color:#d6c6ff!important;color:#fff;box-shadow:0 6px 20px #7b55ff66}
html body dialog#rebirthDialog .rb-btns .rb-ok:hover{filter:brightness(1.1)}
html body dialog#rebirthDialog .rb-btns button:focus-visible{outline:2px solid #d6c6ff;outline-offset:3px}`;
document.head.append(style);
const button=document.createElement('button');button.type='button';button.className='rebirth-button';button.id='rebirthButton';
button.innerHTML=RUNE_ICON+'<span>Перерождение</span>';
document.querySelector('.hero-panel .hero-info')?.append(button);
const wallet=document.createElement('div');wallet.className='soul-wallet rune-wallet rune-wallet-hidden';wallet.id='runeWallet';wallet.setAttribute('aria-label','Руны');
wallet.innerHTML='<span class="rune-wallet-icon" aria-hidden="true">'+RUNE_ICON+'</span><div><span class="soul-wallet-label">РУНЫ</span><b id="runes">0</b></div>';
($('soulWallet')||$('diamondWallet'))?.after(wallet);

// Плашка рун показывается на RUNE_WALLET_MS после получения рун, потом прячется.
const RUNE_WALLET_MS=10000;let walletTimer=0;
function flashRuneWallet(){wallet.classList.remove('rune-wallet-hidden');clearTimeout(walletTimer);walletTimer=setTimeout(()=>wallet.classList.add('rune-wallet-hidden'),RUNE_WALLET_MS);}

function updateButton(){
 const cp=activeCheckpoint(zone),open=canRebirth(zone),ready=open&&!inDungeonNow();
 button.classList.toggle('locked',!ready);button.classList.toggle('ready',ready);
 button.title=!open?'Перерождение откроется на '+rebirthFrom(cp)+'-м этапе (вернёт на '+cp+'-й)':inDungeonNow()?'В подземелье перерождение недоступно':'Вернуться на этап '+cp+' и получить '+fmt(runesFor(zone))+' рун';
 const text=formatAmount(state.runes);if($('runes').textContent!==text)$('runes').textContent=text;
}

// Окно подтверждения: «Ритуал рун». Возвращает Promise<boolean>; Esc и «Отмена» — false.
const dialog=document.createElement('dialog');dialog.className='rebirth-dialog';dialog.id='rebirthDialog';document.body.append(dialog);
function askRebirth({now,to,gain,gold:goldText,from,attack,next}){
 const sparks=Array.from({length:16},()=>`<i class="rb-spark" style="left:${(18+Math.random()*64).toFixed(1)}%;top:${(55+Math.random()*30).toFixed(1)}%;animation-delay:${(Math.random()*3).toFixed(2)}s;animation-duration:${(2.4+Math.random()*1.6).toFixed(2)}s"></i>`).join('');
 dialog.innerHTML=`<div class="rb-top"><div class="rb-rays"></div><span class="rb-big">${RUNE_ICON}</span>${sparks}<div class="rb-gain">+${gain}<small>РУН</small></div></div>
<button type="button" class="rb-help" aria-label="Подробнее о перерождении" aria-expanded="false" title="Подробнее">?</button>
<div class="rb-info" hidden><div class="rb-note">Золото станет <b>${goldText}</b>, прокачка за золото — как на ${from?from+'-м этапе':'старте'} (атака — ${attack}-й ур.).</div>
<div class="rb-keep">Предметы, уровень героя, таланты, души и алмазы останутся.</div>
<div class="rb-next">Следующий чекпоинт — ${next}-й этап: он станет действующим с ${next+STEP}-го.</div></div>
<h3>Перерождение</h3>
<div class="rb-path"><span>этап</span><b class="rb-now" title="Сейчас">${now}</b><i>⟶</i><b class="rb-to" title="После перерождения">${to}</b></div>
<div class="rb-btns"><button type="button" class="rb-cancel">Отмена</button><button type="button" class="rb-ok">Переродиться</button></div>`;
 return new Promise(resolve=>{
  let done=false;const finish=v=>{if(done)return;done=true;if(dialog.open)dialog.close();resolve(v);};
  const help=dialog.querySelector('.rb-help'),info=dialog.querySelector('.rb-info');
  const showInfo=on=>{info.hidden=!on;help.setAttribute('aria-expanded',String(on));};
  help.addEventListener('click',e=>{e.stopPropagation();showInfo(info.hidden);});
  dialog.onclick=e=>{if(!info.hidden&&!info.contains(e.target)&&e.target!==help)showInfo(false);};
  dialog.querySelector('.rb-ok').addEventListener('click',()=>finish(true));
  dialog.querySelector('.rb-cancel').addEventListener('click',()=>finish(false));
  dialog.addEventListener('close',()=>finish(false),{once:true});
  dialog.showModal();dialog.querySelector('.rb-ok').focus();
 });
}

async function rebirth(){
 const z=zone,cp=activeCheckpoint(z);
 if(!canRebirth(z)){$('message').textContent='Перерождение откроется на '+rebirthFrom(cp)+'-м этапе (сейчас — '+z+'-й): оно вернёт на '+cp+'-й.';return;}
 if(inDungeonNow()){$('message').textContent='В подземелье перерождение недоступно.';return;}
 const snap=snapshotFor(cp),gain=runesFor(z),attack=snap.upgrades?.attack||1;
 const next=cp===1?STEP:cp+STEP;
 const ok=await askRebirth({now:z,to:cp,gain:fmt(gain),gold:fmt(snap.gold),from:snap.from,attack,next});
 if(!ok||zone!==z||activeCheckpoint(zone)!==cp||inDungeonNow())return;
 currentItemLevel();clearBattle();zone=cp;zoneKills=0;bossDeadline=0;setForestEnemy();lastEnemyStamp='';
 gold=Big.from(snap.gold);
 window.heroUpgrades?.reset();if(snap.upgrades)window.heroUpgrades?.restore(snap.upgrades);
 state.runes=state.runes.add(gain);state.rebirths++;state.lastZone=cp;state.floor=Math.max(state.floor,cp);save();
 render();checkBossTimer?.();updateAttackButton?.();renderDamagePlaque?.();saveProgress();updateButton();flashRuneWallet();
 $('message').textContent='Перерождение! Ты на '+cp+'-м этапе. +'+fmt(gain)+' рун.';
}
button.addEventListener('click',rebirth);
setInterval(watch,500);
requestAnimationFrame(()=>{placeWallets?.();updateButton();});

window.rebirthApi={
 state,checkpointFor,activeCheckpoint,canRebirth,runesFor,snapshotFor,rebirth,
 runes:()=>state.runes,
 addRunes(n){state.runes=state.runes.add(n);if(state.runes.m<0)state.runes=Big.of(0);save();updateButton();if(Big.from(n).m>0)flashRuneWallet();},
 // Для «Начать заново» в настройках и отмены сброса.
 snapshot:()=>JSON.parse(JSON.stringify(state)),
 reset(){state.runes=Big.of(0);state.rebirths=0;state.lastZone=1;state.floor=1;state.checkpoints={1:{gold:0,upgrades:null}};save();updateButton();},
 restore(saved){if(!saved)return;load(saved);save();updateButton();},
};
})();
