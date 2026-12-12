// Квесты: кнопка «Квесты» в левом меню и окно со списком заданий в трёх разделах — «Ежедневные», «Мир», «Подземелье».
// Пока есть один квест — бесконечный «Прогресс» (раздел «Мир»): награды за дальний достигнутый этап — 20-й, затем каждые 50.
//  • 20-й этап: 2 сундука с добычей, 10 алмазов, 2 очка талантов;
//  • кратный 50: 2 сундука с добычей, 10 алмазов;
//  • кратный 100: 5 сундуков, 25 алмазов, 1 очко талантов;
//  • кратный 500: 10 сундуков, 50 алмазов, 2 очка талантов, 1 эпический сундук;
//  • кратный 1000: 25 сундуков, 200 алмазов, 5 очков талантов, 2 эпических сундука.
// Этап считается самым дальним достигнутым (перерождение его не снижает). Награды забираются по одной, по порядку.
// Полоса прогресса — от предыдущей награды до следующей. Готовые награды — число на кнопке «Квесты» и сообщение.
// Новый квест — объект в QUESTS: {id, tab, title, image, desc(), progress() → {value, from, to}, ready(), reward(), claim()}.
(()=>{
const KEY='forest-frontier-quests-v1';
const state={best:1,progressClaimed:0,progressNotified:0};
function load(raw){
 const n=(v,d)=>Number.isSafeInteger(v)&&v>=0?v:d;
 state.best=Math.max(1,n(raw?.best,1));state.progressClaimed=n(raw?.progressClaimed,0);state.progressNotified=n(raw?.progressNotified,0);
}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}};
try{load(JSON.parse(localStorage.getItem(KEY)));}catch{}
// Дальний этап у старых сохранений: текущий, записанные чекпоинты перерождения и лучший уровень предметов (этап ÷ 10).
{
 const checkpoints=Object.keys(window.rebirthApi?.state?.checkpoints||{}).map(Number).filter(Number.isFinite);
 const fromItems=(Number(typeof bestItemLevelStored==='number'?bestItemLevelStored:1)-1)*10+1;
 const known=Math.max(zone||1,...checkpoints,fromItems);
 if(known>state.best){state.best=known;save();}
}
const inDungeonNow=()=>!!window.dungeonApi?.active?.();

// ——— «Прогресс» ———
const PROGRESS_FIRST=20,PROGRESS_STEP=50;
const nextMilestone=m=>m<PROGRESS_FIRST?PROGRESS_FIRST:(Math.floor(m/PROGRESS_STEP)+1)*PROGRESS_STEP;
function progressReward(m){
 if(m===PROGRESS_FIRST)return {loot:2,diamonds:10,talent:2,epic:0};
 if(m%1000===0)return {loot:25,diamonds:200,talent:5,epic:2};
 if(m%500===0)return {loot:10,diamonds:50,talent:2,epic:1};
 if(m%100===0)return {loot:5,diamonds:25,talent:1,epic:0};
 return {loot:2,diamonds:10,talent:0,epic:0};
}
// Сколько наград уже можно забрать (до 99 — для числа на кнопке).
function progressReadyCount(){let n=0;for(let m=nextMilestone(state.progressClaimed);m<=state.best&&n<99;m=nextMilestone(m))n++;return n;}
const PROGRESS_IMAGE=`<svg viewBox="0 0 80 80" aria-hidden="true"><defs>
<linearGradient id="qpSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1f4a"/><stop offset=".55" stop-color="#7a3f5c"/><stop offset="1" stop-color="#e89a5a"/></linearGradient>
<linearGradient id="qpPeak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b5a6e"/><stop offset="1" stop-color="#1f2a2a"/></linearGradient>
<linearGradient id="qpHill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f5a3a"/><stop offset="1" stop-color="#14261a"/></linearGradient></defs>
<rect width="80" height="80" rx="12" fill="url(#qpSky)"/>
<circle cx="62" cy="20" r="7" fill="#ffd98a" opacity=".85"/>
<path d="M0 54 22 26l10 12 12-22 20 30 16 8v26H0Z" fill="url(#qpPeak)"/>
<path d="M44 16l4 7-4-2-4 3Z" fill="#eef3ff" opacity=".85"/>
<path d="M0 62c14-8 26-6 40-2s28 2 40-6v26H0Z" fill="url(#qpHill)"/>
<path d="M14 80c4-8 14-10 18-16s-2-10 6-16 10-12 6-26" fill="none" stroke="#f3d79a" stroke-width="2.4" stroke-dasharray="3 3" stroke-linecap="round"/>
<g fill="#ffd36b" stroke="#6b4a12" stroke-width=".8"><path d="M44 22v-10"/><path d="M44 12h9l-2 3 2 3h-9Z"/></g>
<g><circle cx="32" cy="64" r="3" fill="#9ff0c2" stroke="#0c2016"/><circle cx="38" cy="48" r="3" fill="#9ff0c2" stroke="#0c2016"/><circle cx="20" cy="74" r="3" fill="#9ff0c2" stroke="#0c2016"/></g>
</svg>`;
const QUESTS=[{
 id:'progress',tab:'world',title:'Прогресс',tag:'Бесконечный',image:PROGRESS_IMAGE,
 target:()=>nextMilestone(state.progressClaimed),
 desc(){return 'Дойди до '+this.target()+'-го этапа';},
 progress(){const to=this.target(),from=Math.min(state.progressClaimed||1,to-1);return {value:Math.min(state.best,to),from,to};},
 ready(){return state.best>=this.target();},
 readyCount:progressReadyCount,
 reward(){return progressReward(this.target());},
 claim(){const m=this.target();if(state.best<m)return null;const r=progressReward(m);state.progressClaimed=m;save();return r;}
}];
const TABS=[['daily','Ежедневные'],['world','Мир'],['dungeon','Подземелье']];

// Выдача награды: сундуки — в запас окна «Сундуки», алмазы, очки талантов — в свободные очки древа.
function grant(r){
 if(r.loot)window.chestStock?.add('loot',r.loot);
 if(r.epic)window.chestStock?.add('epic',r.epic);
 if(r.talent){talentPoints+=r.talent;}
 if(r.diamonds)addDiamonds(r.diamonds);else{saveProgress();render();}
}
const TALENT_ICON='<img src="assets/talent-point.webp" alt="">';
const chestIcon=file=>`<img src="assets/chests/${file}.webp" alt="">`;
const diamondIcon=()=>document.querySelector('#diamondWallet svg')?.outerHTML||'💎';
function rewardChips(r){
 const chips=[];
 if(r.loot)chips.push([chestIcon('loot'),r.loot,'Сундук с добычей']);
 if(r.epic)chips.push([chestIcon('epic'),r.epic,'Эпический сундук']);
 if(r.diamonds)chips.push([diamondIcon(),r.diamonds,'Алмазы']);
 if(r.talent)chips.push([TALENT_ICON,r.talent,'Очки талантов']);
 return chips.map(([icon,n,title])=>`<span class="quest-chip" title="${title}">${icon}<b>×${n}</b></span>`).join('');
}
const rewardText=r=>[r.loot&&r.loot+' сунд. с добычей',r.epic&&r.epic+' эпич. сунд.',r.diamonds&&r.diamonds+' алмазов',r.talent&&r.talent+' очк. талантов'].filter(Boolean).join(', ');

// ——— Кнопка в левом меню ———
const QUEST_ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h11a2 2 0 0 1 2 2v13"/><path d="M6 3a2 2 0 0 0-2 2v1h4"/><path d="M8 5v14a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1h-9v1a2 2 0 0 1-4 0"/><path d="M11 9h5M11 13h5"/></svg>';
const button=document.createElement('button');button.className='feature-button';button.id='openQuests';button.type='button';button.setAttribute('aria-label','Квесты');button.setAttribute('aria-haspopup','dialog');
button.innerHTML=QUEST_ICON+'<span class="feature-label">Квесты</span><span class="quest-badge" id="questBadge" hidden></span>';
document.querySelector('#arena .feature-toolbar')?.prepend(button);

const style=document.createElement('style');
style.textContent=`
.quest-badge{position:absolute;top:-6px;right:-6px;z-index:2;min-width:20px;height:20px;padding:0 5px;border-radius:10px;display:grid;place-items:center;background:linear-gradient(#ffd36b,#e08a1a);color:#2a1600;font:800 11px/1 Manrope,"Segoe UI",sans-serif;border:1px solid #fff2c4;box-shadow:0 0 0 2px #0b1210,0 0 10px #ffc24a99;animation:quest-badge 1.6s ease-in-out infinite}
.quest-badge[hidden]{display:none}
@keyframes quest-badge{50%{transform:scale(1.12);box-shadow:0 0 0 2px #0b1210,0 0 16px #ffc24a}}
#questsDialog{width:min(640px,94vw)}
.quest-tabs{display:flex;gap:6px;margin:12px 0 10px;padding:4px;border-radius:12px;background:#0007;border:1px solid #ffffff14}
html body #questsDialog .quest-tabs button{flex:1;position:relative;min-width:0;padding:8px 6px;border-radius:9px;border:0;background:none;color:#b9c9bd;font:inherit;font-weight:800;font-size:13px;cursor:pointer;box-shadow:none}
html body #questsDialog .quest-tabs button[aria-selected=true]{background:linear-gradient(#2d4a36,#1d3124);color:#fff;box-shadow:inset 0 0 0 1px #7fe6c255}
.quest-tabs button i{font-style:normal;margin-left:6px;padding:1px 6px;border-radius:8px;background:#ffc24a;color:#2a1600;font-size:11px}
.quest-list{display:flex;flex-direction:column;gap:10px;max-height:min(60vh,520px);overflow:auto;padding-right:2px}
.quest-empty{padding:34px 12px;text-align:center;color:#93a897;font-size:13px;border:1px dashed #ffffff22;border-radius:12px}
.quest-card{display:grid;grid-template-columns:80px 1fr auto;gap:14px;align-items:center;padding:12px;border-radius:14px;background:linear-gradient(135deg,#14231b,#0e1712);border:1px solid #3d5a4488}
.quest-card.ready{border-color:#ffc24a99;box-shadow:0 0 14px #ffc24a33,inset 0 0 0 1px #ffc24a33}
.quest-img{width:80px;height:80px;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px #0009,inset 0 0 0 1px #ffffff22}
.quest-img svg{width:100%;height:100%;display:block}
.quest-body{min-width:0}
.quest-title{display:flex;align-items:center;gap:8px;font-weight:800;font-size:15px;color:#f1f6ee}
.quest-title small{font-size:10px;letter-spacing:1px;text-transform:uppercase;color:#9fd6b4;border:1px solid #9fd6b455;border-radius:6px;padding:1px 6px}
.quest-desc{margin:2px 0 8px;font-size:12.5px;color:#a9bfae}
.quest-bar{position:relative;height:16px;border-radius:8px;background:#06100b;border:1px solid #ffffff1c;overflow:hidden}
.quest-bar b{position:absolute;inset:0 auto 0 0;border-radius:8px;background:linear-gradient(90deg,#2e9b5c,#7fe6a0);box-shadow:0 0 10px #7fe6a066;transition:width .4s}
.quest-card.ready .quest-bar b{background:linear-gradient(90deg,#d88a1a,#ffd36b)}
.quest-bar span{position:absolute;inset:0;display:grid;place-items:center;font-size:11px;font-weight:800;color:#fff;text-shadow:0 1px 2px #000;font-variant-numeric:tabular-nums}
.quest-rewards{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.quest-chip{display:inline-flex;align-items:center;gap:4px;padding:2px 8px 2px 4px;border-radius:9px;background:#0009;border:1px solid #ffffff18;font-size:12px;color:#f3ead2}
.quest-chip img,.quest-chip svg{width:22px;height:22px;object-fit:contain}
html body #questsDialog .quest-claim{min-width:104px;padding:10px 14px;border-radius:11px;font:inherit;font-weight:800;cursor:pointer;border:0!important;color:#2a1600!important;background:linear-gradient(#ffe08a,#d9921f)!important;box-shadow:0 0 14px #ffc24a66!important}
html body #questsDialog .quest-claim:disabled{cursor:default;color:#9fb0a2!important;background:#ffffff0c!important;box-shadow:none!important;border:1px solid #ffffff1c!important}
.quest-status{min-height:20px;margin:10px 0 0;text-align:center;font-size:12.5px;color:#ffd98a}
@media(max-width:560px){.quest-card{grid-template-columns:64px 1fr}.quest-img{width:64px;height:64px}html body #questsDialog .quest-claim{grid-column:1/-1;width:100%}}`;
document.head.append(style);

const dialog=document.createElement('dialog');dialog.id='questsDialog';dialog.setAttribute('aria-labelledby','questsTitle');
dialog.innerHTML=`<div class="equipment-heading"><div><div class="talents-eyebrow">ЗАДАНИЯ</div><h2 id="questsTitle">Квесты</h2></div><button id="closeQuests" aria-label="Закрыть квесты">×</button></div>
<div class="quest-tabs" role="tablist">${TABS.map(([id,name])=>`<button type="button" role="tab" data-tab="${id}" aria-selected="false">${name}</button>`).join('')}</div>
<div class="quest-list" id="questList" role="tabpanel"></div><p class="quest-status" id="questStatus" role="status"></p>`;
document.body.append(dialog);
let tab='world';
const tabCount=id=>QUESTS.filter(q=>q.tab===id&&q.ready()).length;
function renderDialog(){
 dialog.querySelectorAll('.quest-tabs button').forEach(b=>{const n=tabCount(b.dataset.tab);b.setAttribute('aria-selected',String(b.dataset.tab===tab));b.querySelector('i')?.remove();if(n)b.insertAdjacentHTML('beforeend','<i>'+n+'</i>');});
 const list=dialog.querySelector('#questList'),quests=QUESTS.filter(q=>q.tab===tab);
 if(!quests.length){list.innerHTML='<div class="quest-empty">Здесь скоро появятся задания.</div>';return;}
 list.innerHTML=quests.map(q=>{
  const p=q.progress(),ready=q.ready(),share=Math.max(0,Math.min(1,(p.value-p.from)/Math.max(1,p.to-p.from))),more=q.readyCount?.()>1?' (готово наград: '+q.readyCount()+')':'';
  return `<div class="quest-card${ready?' ready':''}" data-quest="${q.id}"><div class="quest-img">${q.image}</div>
<div class="quest-body"><div class="quest-title">${q.title}${q.tag?'<small>'+q.tag+'</small>':''}</div><div class="quest-desc">${q.desc()}${more}</div>
<div class="quest-bar" role="progressbar" aria-valuemin="${p.from}" aria-valuemax="${p.to}" aria-valuenow="${p.value}"><b style="width:${(share*100).toFixed(1)}%"></b><span>${p.value} / ${p.to}</span></div>
<div class="quest-rewards">${rewardChips(q.reward())}</div></div>
<button type="button" class="quest-claim" ${ready?'':'disabled'}>${ready?'Забрать':'В пути'}</button></div>`;
 }).join('');
}
dialog.querySelector('.quest-tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(!b)return;tab=b.dataset.tab;dialog.querySelector('#questStatus').textContent='';renderDialog();});
dialog.querySelector('#questList').addEventListener('click',e=>{
 const b=e.target.closest('.quest-claim');if(!b||b.disabled)return;
 const q=QUESTS.find(x=>x.id===b.closest('.quest-card').dataset.quest),r=q?.claim();if(!r)return;
 grant(r);dialog.querySelector('#questStatus').textContent='«'+q.title+'»: получено — '+rewardText(r)+'.';
 renderDialog();updateBadge();
});
dialog.querySelector('#closeQuests').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
function openQuests(){
 if(!QUESTS.some(q=>q.tab===tab&&q.ready())){const withReady=TABS.find(([id])=>tabCount(id));if(withReady)tab=withReady[0];}
 dialog.querySelector('#questStatus').textContent='';renderDialog();if(!dialog.open)dialog.showModal();
}
button.addEventListener('click',openQuests);

function updateBadge(){
 const n=QUESTS.reduce((s,q)=>s+(q.readyCount?q.readyCount():q.ready()?1:0),0),badge=$('questBadge');
 badge.hidden=n<=0;badge.textContent=n>99?'99+':String(n);button.setAttribute('aria-label',n?'Квесты — готово наград: '+n:'Квесты');
}
// Раз в полсекунды: дальний этап (вне подземелья), уведомление о выполненном квесте, число на кнопке, открытое окно.
function watch(){
 if(!inDungeonNow()&&zone>state.best){state.best=zone;save();}
 const target=nextMilestone(state.progressClaimed);
 if(state.best>=target&&state.progressNotified<target){state.progressNotified=target;save();
  setTimeout(()=>{$('message').textContent='Квест «Прогресс» выполнен: '+target+'-й этап! Забери награду в «Квестах».';},0);}
 updateBadge();
 if(dialog.open){const before=dialog.querySelector('.quest-bar span')?.textContent;const p=QUESTS[0].progress();if(before!==p.value+' / '+p.to||dialog.querySelector('.quest-card.ready')===null&&QUESTS[0].ready())renderDialog();}
}
setInterval(watch,500);updateBadge();

window.questsApi={
 state,QUESTS,nextMilestone,progressReward,open:openQuests,
 snapshot:()=>({...state}),
 reset(){state.best=1;state.progressClaimed=0;state.progressNotified=0;save();updateBadge();},
 restore(saved){if(!saved)return;load(saved);save();updateBadge();},
};
})();
