// Окно «Сундуки»: открывается кнопкой внизу справа, как магазин или инвентарь. Здесь сундуки только открывают и смотрят запас;
// покупают их в магазине, во вкладке «Сундуки».
//  • Сундук по времени — прежний сундук: копит карточку раз в минуту (chestCards в ядре, до CHEST_MAX_CARDS).
//  • Сундук с добычей — покупается за золото (50, +5 за каждую покупку), выпадает то же, что из сундука по времени.
//  • Сундук с камнями — покупается за 50 душ, выпадает случайный самоцвет (gems.grantChestGems); открывается карточками или лентой, как остальные.
//  • Эпический сундук — награда квестов (chestStock.add('epic', n)): как сундук с добычей, но только эпические предметы и выше,
//    шансы — те же веса LOOT_RARITY_WEIGHTS для редкостей выше редкой (EPIC_RARITIES): эпический 80%, легендарный 18%, божественный 2%.
(()=>{
const KEY='forest-frontier-chests-v1';
// stage — последний этап (кратный STAGE_STEP), за который уже выдан сундук с добычей: после отступления повторное прохождение не даёт сундук снова.
const STAGE_STEP=10;
const passedMark=()=>Math.floor(Math.max(0,zone-1)/STAGE_STEP)*STAGE_STEP;
let stock={loot:0,gem:0,epic:0,stage:passedMark()};
try{const s=JSON.parse(localStorage.getItem(KEY));if(s)stock={loot:Math.max(0,Math.floor(s.loot)||0),gem:Math.max(0,Math.floor(s.gem)||0),epic:Math.max(0,Math.floor(s.epic)||0),stage:Number.isFinite(s.stage)?s.stage:passedMark()};}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(stock));}catch{}};

// Картинки сундуков — assets/chests/*.webp; обёртка svg с прежним viewBox сохраняет размеры, заданные стилями для значков.
const CHEST_IMG=file=>`<svg viewBox="0 0 64 56" aria-hidden="true"><image href="assets/chests/${file}.webp" width="64" height="56" preserveAspectRatio="xMidYMid meet"/></svg>`;
SHOP_ICONS.chest=CHEST_IMG('time');
SHOP_ICONS.chestLoot=CHEST_IMG('loot');
SHOP_ICONS.chestGems=CHEST_IMG('gems');
SHOP_ICONS.chestEpic=CHEST_IMG('epic');

// Товары магазина: покупка кладёт сундук в запас окна «Сундуки».
SHOP_EFFECTS.lootChest={label:'Сундук с добычей',currency:'diamonds',hint:()=>'Выпадает то же, что из сундука по времени',owned:()=>stock.loot,apply:()=>{stock.loot++;save();updateChest();return true;}};
SHOP_EFFECTS.gemChest={label:'Сундук с камнями',currency:'souls',hint:()=>'Случайный самоцвет',owned:()=>stock.gem,apply:()=>{stock.gem++;save();updateChest();return true;}};

document.head.insertAdjacentHTML('beforeend',`<style>
#chestsDialog{width:min(820px,94vw)}
.chests-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:12px}
@media(max-width:760px){.chests-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
.chests-grid .shop-slot .shop-slot-icon svg{width:64px;height:56px}
.chests-grid .shop-slot small{min-height:30px}
.chest-open-count{font-size:.85em;opacity:.8;font-weight:800}
.chest-time-line{font-size:11.5px;font-weight:800;color:#edc77b;font-variant-numeric:tabular-nums}
/* Самоцвет из сундука с камнями на карточке награды и в ленте. */
.gem-reward-stack{display:flex;flex-wrap:wrap;align-content:center;justify-content:center;align-items:center;gap:2px}
html body .reward-card .gem-reward-stack{--gs:92px;width:125px;height:135px;border-radius:9px;background:radial-gradient(circle at 50% 45%,#3a2f4e,#120e1a 75%);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--reward-color) 45%,transparent)}
.gem-reward-text{font-size:11px;color:#cfc6b0}
.chest-reel-card .gem-reward-stack{--gs:calc(var(--cw,96px)*.66);width:calc(var(--cw,96px)*.8)}
html body :is(.reward-card,.chest-reel-card) .gem-reward-stack img{width:var(--gs);height:var(--gs);object-fit:contain;background:none;border-radius:0;filter:drop-shadow(0 2px 4px #000c)}
@media(max-width:560px){.chests-grid{grid-template-columns:1fr}}
.chest-fly{object-fit:contain;filter:drop-shadow(0 0 8px #ffc94acc)}
.chest-pop{color:#ffe7a8;text-shadow:0 0 10px #ffb400,0 2px 3px #000}
.chest-pulse svg{animation:soul-pulse .45s ease-out}
.chest-options{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 24px;margin-top:12px}
.chest-mode{display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;color:#b9ad8a}
html body #chestsDialog #chestsCount button{min-width:34px;padding:6px 0}
html body #chestsDialog .chest-mode button{min-width:0}
#chestReelDialog{width:min(720px,94vw);max-height:96dvh;overflow:auto}
#chestReelRows{display:grid;gap:8px;margin-top:14px}
.reel-row{position:relative}
.reel-fx-back,.reel-fx-front{position:absolute;left:0;width:100%;pointer-events:none}
.reel-fx-back{top:0;height:100%}
.reel-fx-front{top:calc(var(--pad,54px)*-1);height:calc(100% + var(--pad,54px)*2);z-index:5}
.reel-box{position:relative;height:var(--box,152px);border-radius:12px;border:1px solid #c9a35a77;background:linear-gradient(#0a120e,#122019 50%,#0a120e);overflow:hidden;box-shadow:inset 0 0 24px #000a}
.reel-box::before,.reel-box::after{content:'';position:absolute;top:0;bottom:0;width:16%;z-index:2;pointer-events:none}
.reel-box::before{left:0;background:linear-gradient(90deg,#0b1410,transparent)}
.reel-box::after{right:0;background:linear-gradient(270deg,#0b1410,transparent)}
.reel-strip{position:absolute;left:50%;top:50%;display:flex;gap:8px;margin:calc(var(--ch,112px)/-2) 0 0 calc(var(--cw,96px)/-2);will-change:transform}
.chest-reel-card{position:relative;flex:none;width:var(--cw,96px);height:var(--ch,112px);border-radius:10px;display:grid;place-items:center;border:1px solid color-mix(in srgb,var(--rc) 60%,transparent);
 background:radial-gradient(ellipse at 50% 112%,color-mix(in srgb,var(--rc) 42%,transparent),transparent 66%),linear-gradient(#18221c,#0c130f)}
.chest-reel-card img{width:calc(var(--cw,96px)*.7);height:calc(var(--cw,96px)*.7);object-fit:contain;filter:drop-shadow(0 2px 4px #000a)}
.chest-reel-card i{position:absolute;left:0;right:0;bottom:0;height:5px;background:var(--rc);border-radius:0 0 9px 9px;box-shadow:0 0 8px var(--rc)}
.reel-box.done .chest-reel-card:not(.win){filter:brightness(.32) grayscale(.5);transition:filter .35s}
.chest-reel-card{transition:scale .5s cubic-bezier(.3,1.4,.5,1)}
.chest-reel-card.win{scale:1.16;z-index:1;animation:reel-win 1.1s ease-in-out infinite}
@keyframes reel-win{0%,100%{box-shadow:0 0 0 2px var(--rc),0 0 16px var(--rc)}50%{box-shadow:0 0 0 2px #fff,0 0 30px 5px var(--rc)}}
.reel-mark{position:absolute;left:50%;top:0;bottom:0;width:2px;margin-left:-1px;z-index:3;pointer-events:none;background:#ffd98a;box-shadow:0 0 10px #ffd98a}
.reel-mark::before,.reel-mark::after{content:'';position:absolute;left:50%;translate:-50%;border:8px solid transparent}
.reel-mark::before{top:0;border-top-color:#ffd98a}.reel-mark::after{bottom:0;border-bottom-color:#ffd98a}
.reel-result{min-height:40px;margin:12px 0 0;text-align:center;font-size:13.5px;color:#e9dcb8}
.reel-result span{display:inline-block;margin:0 8px}
.reel-result small{display:block;margin-top:2px;font-size:12px;color:#9ff28f}
.reel-result.reel-error{color:#ff9ab0}
.reel-actions{display:flex;justify-content:center;flex-wrap:wrap;gap:10px;margin-top:10px}
html body #chestReelDialog .reel-btn{width:auto;min-width:160px;border-radius:10px;padding:9px 18px;font:inherit;font-weight:700;cursor:pointer;border:0!important;color:#14100a!important;background:linear-gradient(#f3d98c,#b98a2f)!important;box-shadow:0 0 12px #edc77b44!important}
html body #chestReelDialog .reel-btn:disabled{opacity:.45;cursor:default}
html body #chestReelDialog .reel-btn-quiet{color:#e9dcb8!important;background:#0008!important;border:1px solid #c9a35a66!important;box-shadow:none!important}
@media (prefers-reduced-motion:reduce){.chest-reel-card.win{animation:none;box-shadow:0 0 0 2px var(--rc),0 0 16px var(--rc)}}
</style>`);
document.body.insertAdjacentHTML('beforeend',`<dialog id="chestsDialog" aria-labelledby="chestsTitle"><div class="equipment-heading"><div><div class="talents-eyebrow">ЗАПАС СУНДУКОВ</div><h2 id="chestsTitle">Сундуки</h2></div><button id="closeChests" aria-label="Закрыть сундуки">×</button></div><div class="chest-options"><div class="chest-mode" id="chestsMode" role="group" aria-label="Режим открытия">Открытие:<button type="button" data-mode="cards">Карточки</button><button type="button" data-mode="reel">Лента</button></div><div class="chest-mode" id="chestsCount" role="group" aria-label="Сколько сундуков открывать за раз">За раз:</div></div><div class="chests-grid" id="chestsGrid"></div><p class="shop-status" id="chestsStatus" role="status"></p></dialog>
<dialog id="chestReelDialog" aria-labelledby="chestReelTitle"><div class="equipment-heading"><div><div class="talents-eyebrow">ОТКРЫТИЕ ЛЕНТОЙ</div><h2 id="chestReelTitle">Сундук</h2></div><button id="closeChestReel" aria-label="Закрыть">×</button></div><div id="chestReelRows"></div><p class="reel-result" id="chestReelResult" role="status"></p><div class="reel-actions"><button class="reel-btn" id="chestReelAgain" type="button">Открыть ещё</button><button class="reel-btn reel-btn-quiet" id="chestReelClose" type="button">Закрыть</button></div></dialog>`);
const dialog=document.getElementById('chestsDialog'),grid=document.getElementById('chestsGrid'),status=document.getElementById('chestsStatus');
document.getElementById('closeChests').addEventListener('click',()=>dialog.close());

// Режим открытия: «Карточки» (карточки наград раскрываются по нажатию) или «Лента» (предметы проносятся мимо отметки, по ленте на сундук).
// Сколько сундуков открывать одной кнопкой (от 1 до MULTI_OPEN) — openCount, выбирается кнопками «За раз» и действует в обоих режимах.
const MULTI_OPEN=5,COUNT_KEY='forest-frontier-chest-count-v1';
let openCount=MULTI_OPEN;try{const n=Number(localStorage.getItem(COUNT_KEY));if(Number.isInteger(n)&&n>=1&&n<=MULTI_OPEN)openCount=n;}catch{}
const countBox=document.getElementById('chestsCount');
for(let n=1;n<=MULTI_OPEN;n++){const b=document.createElement('button');b.type='button';b.dataset.count=n;b.textContent=n;countBox.append(b);}
const showCount=()=>countBox.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.count)===openCount)));
countBox.addEventListener('click',e=>{const b=e.target.closest('button[data-count]');if(!b)return;openCount=Number(b.dataset.count);try{localStorage.setItem(COUNT_KEY,String(openCount));}catch{}showCount();render();});
showCount();
const MODE_KEY='forest-frontier-chest-mode-v1';
let mode='cards';try{if(localStorage.getItem(MODE_KEY)==='reel')mode='reel';}catch{}
const modeBox=document.getElementById('chestsMode');
const showMode=()=>modeBox.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
modeBox.addEventListener('click',e=>{const b=e.target.closest('button[data-mode]');if(!b)return;mode=b.dataset.mode;try{localStorage.setItem(MODE_KEY,mode);}catch{}showMode();render();});
showMode();

const timeLeft=()=>{const left=Math.max(0,Math.ceil((chestReadyAt-Date.now())/1000));return String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');};
const timeLine=()=>chestCards>=CHEST_MAX_CARDS?'Сундук полон':'Следующая карточка через '+timeLeft();
let timeRefs=null;
function card(icon,name,desc,count,action,extra,multi){
 const slot=document.createElement('div');slot.className='shop-slot';
 const ic=shopIcon(icon,'shop-slot-icon');const badge=document.createElement('b');badge.className='shop-owned'+(count>0?'':' shop-owned-none');badge.textContent=count;badge.title='В наличии: '+count;ic.append(badge);
 const n=document.createElement('strong');n.textContent=name;const d=document.createElement('small');d.textContent=desc;
 slot.append(ic,n,d);if(extra)slot.append(extra);
 // Одна кнопка: открывает сразу до openCount штук (сколько есть), рядом с надписью — «×N».
 const many=multi?Math.min(openCount,count):1;
 const b=document.createElement('button');b.type='button';b.className='shop-buy';b.disabled=count<1;
 if(count<1)b.textContent='Нет в наличии';else{b.textContent='Открыть';if(many>1){const x=document.createElement('span');x.className='chest-open-count';x.textContent='×'+many;b.append(' ',x);}}
 b.addEventListener('click',()=>action(many));slot.append(b);
 grid.append(slot);return {badge,button:b};
}
function render(){
 grid.replaceChildren();
 const line=document.createElement('span');line.className='chest-time-line';line.textContent=timeLine();
 const t=card('chest','Сундук по времени','Карточка с предметом раз в минуту, до '+CHEST_MAX_CARDS+' штук',chestCards,n=>done(openTime(n)),line,true);
 timeRefs={...t,line,count:chestCards};
 card('chestLoot','Сундук с добычей','Выпадает то же, что из сундука по времени. Купить — в магазине',stock.loot,n=>done(openLoot(n)),null,true);
 card('chestGems','Сундук с камнями','Случайный самоцвет для инкрустации. Купить — в магазине',stock.gem,n=>done(openGem(n)),null,true);
 card('chestEpic','Эпический сундук','Только эпические, легендарные и божественные предметы. Награда за квесты',stock.epic,n=>done(openEpic(n)),null,true);
}
function done(result,text=''){status.classList.toggle('shop-status-error',typeof result==='string');if(typeof result==='string')status.textContent=result;else if(text)status.innerHTML=text;else status.textContent='';render();updateChest();}
// Открывает до n сундуков за раз; если инвентарь заполнится по пути, открываются только поместившиеся.
function takeRewards(n,left,spend,roll=rollChestReward){
 const items=[];let error='';
 for(let i=0;i<n&&left()>0;i++){const item=roll();if(typeof item==='string'){error=item;break;}spend();items.push(item);}
 return {items,error};
}
// Обе функции возвращают true или текст ошибки. Награда записывается сразу; показ (карточки или лента) — уже после сохранения.
function openTime(n){
 updateChest();if(chestCards<1)return 'Карточек пока нет.';
 const {items,error}=takeRewards(n,()=>chestCards,()=>{if(chestCards>=CHEST_MAX_CARDS)chestReadyAt=Date.now()+CHEST_INTERVAL;chestCards--;});
 if(!items.length)return error;
 persistLoot();updateChest();if(mode==='reel')showReel(items,'time');else showChestReward(items);return true;
}
function openLoot(n=1){
 if(stock.loot<1)return 'Сундуков с добычей нет.';
 const {items,error}=takeRewards(n,()=>stock.loot,()=>stock.loot--);
 if(!items.length)return error;
 save();persistLoot();if(mode==='reel')showReel(items,'loot');else showChestReward(items);return true;
}
// Эпический сундук: редкость по весам LOOT_RARITY_WEIGHTS, но только из EPIC_RARITIES (что есть в пуле предметов).
const EPIC_RARITIES=['Epic','Legendary','Divine'];
function rollEpicItem(){
 const pool=lootPool(),present=EPIC_RARITIES.filter(r=>pool.some(item=>item.rarity===r));if(!present.length)return null;
 let roll=Math.random()*present.reduce((sum,r)=>sum+LOOT_RARITY_WEIGHTS[r],0),rarity=present[present.length-1];
 for(const r of present){if((roll-=LOOT_RARITY_WEIGHTS[r])<0){rarity=r;break;}}
 const options=pool.filter(item=>item.rarity===rarity);return {...options[Math.floor(Math.random()*options.length)]};
}
function rollEpicReward(){
 if(!lootPool().some(item=>EPIC_RARITIES.includes(item.rarity)))return 'В эпическом сундуке пока нет предметов.';
 if(inventoryItems.length>=INVENTORY_LIMIT)return 'Инвентарь заполнен. Сундук подождёт.';
 const item=rollEpicItem();inventoryItems.push(item);return item;
}
function openEpic(n=1){
 if(stock.epic<1)return 'Эпических сундуков нет.';
 const {items,error}=takeRewards(n,()=>stock.epic,()=>stock.epic--,rollEpicReward);
 if(!items.length)return error;
 save();persistLoot();if(mode==='reel')showReel(items,'epic');else showChestReward(items);return true;
}
// Открытие лентой: на каждый сундук своя лента из REEL_N карточек, выпавший предмет стоит на месте REEL_WIN, остальные — случайная добыча
// с теми же шансами. Ленты стартуют вместе и останавливаются по очереди сверху вниз. Каждая едет одним плавным движением, останавливается
// со случайным сдвигом внутри карточки и затем мягко центрируется на выпавшем предмете.
const REEL_N=46,REEL_WIN=39,REEL_START=3;
// Размеры по числу лент, чтобы пять лент помещались в окно: [ширина карточки, высота карточки, высота окна ленты].
const REEL_SIZES=[[96,112,152],[96,112,152],[80,94,126],[68,80,106],[68,80,106]];
const reelMs=(count,i)=>(count>1?5200:6600)+i*600;
const reelDialog=document.getElementById('chestReelDialog'),reelRows=document.getElementById('chestReelRows'),reelResult=document.getElementById('chestReelResult'),reelAgain=document.getElementById('chestReelAgain');
let reelRun=0,reelAnims=[],reelRaf=0,reelKind='time';
const reelLeft=()=>reelKind==='time'?chestCards:reelKind==='gem'?stock.gem:reelKind==='epic'?stock.epic:stock.loot;
const REEL_TITLES={time:'Сундук по времени',loot:'Сундук с добычей',gem:'Сундук с камнями',epic:'Эпический сундук'};
function reelCard(item){
 const el=document.createElement('div');el.className='chest-reel-card';el.style.setProperty('--rc',itemColor(item));
 if(item.rewardView){el.append(...item.rewardView('reel'),document.createElement('i'));return el;}
 const img=document.createElement('img');img.src=item.image;img.alt='';el.append(img,document.createElement('i'));return el;
}
function stopReel(){reelRun++;reelAnims.forEach(a=>a.cancel());reelAnims=[];cancelAnimationFrame(reelRaf);dropFx.stop();}

// ── Эффект выпадения: лента остановилась на предмете ──
// Две части: «ударная волна» (соседние карточки подпрыгивают и разлетаются, по ленте бегут дуги, пыль) и стихия редкости —
// пыль (обычный), листья (необычный), лёд (редкий), тайная магия (эпический), огонь (легендарный), небесный свет (божественный).
// Рисуется на двух полотнах: одно внутри окна ленты под карточками, другое поверх и выше/ниже окна. Координаты — от центра
// выпавшей карточки в единицах карточки 96×112 (масштаб u), всё считается от времени t после остановки, частицы не хранятся.
const dropFx=(()=>{
 const LEVELS=['Common','Uncommon','Rare','Epic','Legendary','Divine'],HW=56,HH=65,TAU=Math.PI*2,LIFE=2.4,PAD=54;
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=t=>1-Math.pow(1-clamp(t),3);
 const R=(i,k=0)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x);};
 const fly=(v,age,drag=3)=>v*(1-Math.exp(-drag*age))/drag;
 const PUFF=i=>'whitePuff0'+i%8,FLAME=i=>'flame_0'+(1+i%4);
 window.fxTextures?.ready.then(()=>fxTextures.preload('star_06','circle_05',...Array.from({length:8},(_,i)=>PUFF(i)),...Array.from({length:4},(_,i)=>FLAME(i))));
 function glow(g,x,y,r,color,a){if(a<=0||r<=0)return;g.save();g.globalCompositeOperation='lighter';g.globalAlpha=Math.min(1,a);const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,color);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);g.restore();}
 function ring(g,x,y,r,w,color,a,sides=0,rot=0){if(a<=0||r<=0||w<=0)return;g.save();g.globalCompositeOperation='lighter';g.globalAlpha=Math.min(1,a);g.strokeStyle=color;g.lineWidth=w;g.beginPath();
  if(sides){for(let i=0;i<=sides;i++){const an=rot+i/sides*TAU;g[i?'lineTo':'moveTo'](x+Math.cos(an)*r,y+Math.sin(an)*r);}}else g.arc(x,y,r,0,TAU);g.stroke();g.restore();}
 const tex=(g,name,x,y,size,o)=>{if(size>0&&(o.alpha??1)>0)fxTextures.draw(g,name,x,y,size,o);};
 function sparks(g,t,{x,y,n,speed,life,color,size=2,gravity=0,dir=null,spread=TAU,seed=1,delay=.04}){
  g.save();g.globalCompositeOperation='lighter';g.lineCap='round';
  for(let i=0;i<n;i++){const age=t-R(i,seed)*delay,l=life*(.6+R(i,seed+3)*.6);if(age<0||age>l)continue;const k=age/l,a=dir===null?R(i,seed+1)*TAU:dir+(R(i,seed+1)-.5)*spread,d=fly(speed*(.35+R(i,seed+2)*.9),age,2.6),px=x+Math.cos(a)*d,py=y+Math.sin(a)*d+gravity*age*age,len=10*(1-k)+2;
   g.globalAlpha=1-k;g.strokeStyle=i%4?color:'#ffffff';g.lineWidth=size*(1-k*.5);g.beginPath();g.moveTo(px,py);g.lineTo(px-Math.cos(a)*len,py-Math.sin(a)*len-gravity*age*.02);g.stroke();}
  g.restore();
 }
 function rays(g,x,y,n,len,color,a,rot=0,w=.06){if(a<=0)return;g.save();g.globalCompositeOperation='lighter';g.translate(x,y);g.rotate(rot);g.globalAlpha=Math.min(1,a);
  for(let i=0;i<n;i++){const an=i/n*TAU,l=len*(.6+R(i,5)*.5),gr=g.createLinearGradient(0,0,Math.cos(an)*l,Math.sin(an)*l);gr.addColorStop(0,color);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(an-w)*l,Math.sin(an-w)*l);g.lineTo(Math.cos(an+w)*l,Math.sin(an+w)*l);g.fill();}g.restore();}
 // Ломаная молния; форма меняется 20 раз в секунду.
 function bolt(g,x0,y0,x1,y1,color,a,seed,now){if(a<=0)return;const n=7,tick=Math.floor(now*20);g.save();g.globalCompositeOperation='lighter';g.globalAlpha=a;g.strokeStyle=color;g.lineWidth=2;g.lineJoin='round';g.beginPath();g.moveTo(x0,y0);
  for(let i=1;i<n;i++){const k=i/n,j=(R(i+tick*7,seed)-.5)*26;g.lineTo(x0+(x1-x0)*k+(y1-y0)/60*j,y0+(y1-y0)*k+j);}g.lineTo(x1,y1);g.stroke();g.strokeStyle='#fff';g.lineWidth=.8;g.stroke();g.restore();}
 // Толчок соседней карточки: d — на сколько мест она от выпавшей (со знаком).
 function bump(t,L,d){const u=t-Math.abs(d)*.06,b=u>0&&u<.5?Math.sin(u/.5*Math.PI)*(1-u/.5*.3):0,s=Math.sign(d),f=1/Math.abs(d);return {x:s*(3+7*L)*b*f*1.6,y:-(1.5+3.2*L)*b*f,r:s*(1+2.6*L)*b*f};}
 // b — полотно под карточками, f — поверх; c — цвет редкости, pale — светлый оттенок для звёзд и пыли.
 function draw(b,f,t,L,c,pale,now){
  // Ударная волна: вспышка, дуги вдоль ленты, пыль из-под карточки, у легендарных и выше — сноп искр.
  glow(b,0,0,70+20*L,c,(.55+.1*L)*(1-clamp(t/.35)));
  if(L>=2)for(let w=0;w<(L>=3?2:1);w++)for(const s of [1,-1]){const q=clamp((t-w*.12)/.55);if(q<=0||q>=1)continue;
   f.save();f.globalCompositeOperation='lighter';f.globalAlpha=(1-q)*.9;f.strokeStyle=w?'#ffffff':c;f.lineWidth=(3+L*.6)*(1-q)+.6;f.beginPath();f.ellipse(s*(HW+ease(q)*(170+20*L)),0,10+18*q,HH+10*q,0,s>0?-TAU*.21:TAU*.29,s>0?TAU*.21:TAU*.71);f.stroke();f.restore();}
  if(L>=1)for(let i=0;i<4+4*L;i++){const age=t-R(i,1)*.12,l=.8;if(age<0||age>l)continue;const q=age/l,s=i%2?1:-1;tex(f,PUFF(i),s*(HW+fly(150+50*L,age)*(.4+R(i,2)*.6)),HH+4-10*age,14+30*q,{color:L===5?pale:'#c9c2b0',alpha:.4*(1-q),rotation:R(i,3)*TAU});}
  if(L>=4)sparks(f,t,{x:0,y:HH,n:16+16*(L-3),speed:260,life:.6,color:c,dir:-Math.PI/2,spread:2.6,gravity:260,seed:5});
  // Стихия редкости.
  if(L===0)for(let i=0;i<12;i++){const age=t-R(i,41)*.1,l=.9;if(age<0||age>l)continue;const q=age/l,s=i%2?1:-1;tex(f,PUFF(i),s*fly(170,age)*(.3+R(i,42)*.7),HH-6-14*age,18+34*q,{color:'#b9bfc2',alpha:.42*(1-q),rotation:R(i,43)*TAU});}
  if(L===1){for(let i=0;i<22;i++){const age=t-R(i,1)*.25,l=1.1;if(age<0||age>l)continue;const q=age/l,a=R(i,2)*TAU+age*(3.2-q*1.5),r=30+ease(q)*(70+R(i,3)*70);
    f.save();f.translate(Math.cos(a)*r,Math.sin(a)*r*.8-10*q);f.rotate(a+age*5);f.globalAlpha=Math.sin(q*Math.PI);f.fillStyle=i%3?'#76d76b':'#c6f08a';f.beginPath();f.ellipse(0,0,6.5,2.8,0,0,TAU);f.fill();f.restore();}
   ring(b,0,0,60+ease(t/.6)*50,2,c,1-clamp(t/.6));}
  if(L===2){f.save();f.globalCompositeOperation='lighter';for(let i=0;i<14;i++){const age=t-R(i,1)*.08,l=.75;if(age<0||age>l)continue;const q=age/l,a=i/14*TAU+R(i,2)*.3,d=HW*.7+fly(260*(.5+R(i,3)*.6),age,3.2),len=16+14*R(i,4);
     f.save();f.translate(Math.cos(a)*d,Math.sin(a)*d*.85);f.rotate(a);f.globalAlpha=1-q;f.fillStyle=i%2?'#dff1ff':'#8fc7ff';f.beginPath();f.moveTo(len,0);f.lineTo(0,4);f.lineTo(-len*.4,0);f.lineTo(0,-4);f.closePath();f.fill();f.restore();}f.restore();
   ring(b,0,0,54+ease(t/.6)*70,3*(1-clamp(t/.6))+.6,'#bfe3ff',1-clamp(t/.6),6,Math.PI/6);
   for(let i=0;i<20;i++){const age=t-.1-R(i,11)*.5,l=1;if(age<0||age>l)continue;const q=age/l;tex(f,'circle_05',(R(i,12)-.5)*300+Math.sin(age*3+i)*8,-90+age*(70+50*R(i,13)),3+3*R(i,14),{color:'#eaf6ff',alpha:Math.sin(q*Math.PI)*.9,additive:true});}}
  if(L===3){const k=clamp(t/1.3),a=Math.sin(clamp(t/.15)*Math.PI/2)*(1-k);
   for(const [r,s] of [[80,1],[94,-1]]){b.save();b.setLineDash(s>0?[10,7]:[3,9]);b.lineDashOffset=-s*t*40;ring(b,0,0,r,2,c,a);b.restore();}
   b.save();b.globalCompositeOperation='lighter';b.rotate(t*1.4);b.globalAlpha=a;b.strokeStyle=c;b.lineWidth=2;for(let i=0;i<3;i++){b.rotate(TAU/3);b.strokeRect(-70,-70,140,140);}b.restore();
   for(let i=0;i<4;i++){const an=i/4*TAU+t*1.1;if(Math.sin(now*9+i*2)>-.2)bolt(f,Math.cos(an)*HW*.9,Math.sin(an)*HH*.9,Math.cos(an)*120,Math.sin(an)*96,c,a*.9,i,now);}}
  if(L===4){const k=clamp(t/1.2);for(let i=0;i<16;i++){const q=((t+R(i,1)*.5)%.5)/.5,x=(R(i,2)-.5)*2*(HW+8),h=(50+50*R(i,3))*(1-k*.6),src=fxTextures.tint(FLAME(i),i%2?'#ff7a1a':'#ffc24a',128);if(!src)continue;
     f.save();f.globalCompositeOperation='lighter';f.globalAlpha=Math.sin(q*Math.PI)*(1-k)*.9;f.drawImage(src,x-18,HH-h*(.5+q*.6),36,h);f.restore();}
   sparks(f,t,{x:0,y:HH-10,n:36,speed:150,life:1.1,color:'#ffb060',gravity:-110,dir:-Math.PI/2,spread:1.9,seed:7,delay:.5});glow(b,0,HH,110,'#ff7a1a',.6*(1-k));}
  if(L===5){const k=clamp(t/1.4),a=Math.sin(clamp(t/.15)*Math.PI/2)*(1-k);rays(b,0,0,16,230,c,a*.75,t*.6);ring(b,0,-HH*.2,84,5,pale,a);ring(b,0,-HH*.2,92,1.5,c,a);
   for(let i=0;i<24;i++){const age=t-R(i,11)*.8,l=.9;if(age<0||age>l)continue;const q=age/l;tex(f,'star_06',(R(i,12)-.5)*420-age*40,-140+age*(210+80*R(i,13)),9+10*R(i,14),{color:i%3?pale:'#ffffff',alpha:Math.sin(q*Math.PI),additive:true,rotation:age*5});}}
 }
 const runs=new Set();let raf=0;
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 function fit(canvas,w,h){const dpr=Math.min(1.5,devicePixelRatio||1),pw=Math.round(w*dpr),ph=Math.round(h*dpr);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}const g=canvas.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);return g;}
 function end(e){e.back.remove();e.front.remove();for(const el of e.near)el[1].style.transform='';runs.delete(e);}
 function frame(now){
  for(const e of [...runs]){
   const t=(now-e.start)/1000,row=e.row.rowEl;
   if(t>LIFE||!row.isConnected){end(e);continue;}
   // Центр эффекта — центр выпавшей карточки: пока лента доезжает до отметки, эффект едет вместе с ней.
   const rr=row.getBoundingClientRect(),wr=e.row.win.getBoundingClientRect(),w=row.clientWidth,h=row.clientHeight,pad=PAD*e.u;if(!w||!rr.width)continue;
   const cx=(wr.left+wr.width/2-rr.left)*w/rr.width,b=fit(e.back,w,h),f=fit(e.front,w,h+pad*2);
   b.translate(cx,h/2);b.scale(e.u,e.u);f.translate(cx,h/2+pad);f.scale(e.u,e.u);
   draw(b,f,t,e.L,e.color,e.pale,now/1000);
   for(const [d,el] of e.near){const m=bump(t,e.L,d);el.style.transform=t<.7?`translate(${(m.x*e.u).toFixed(1)}px,${(m.y*e.u).toFixed(1)}px) rotate(${m.r.toFixed(2)}deg)`:'';}
  }
  raf=runs.size?requestAnimationFrame(frame):0;
 }
 return {
  // row — лента из showReel (rowEl, boxEl, cards, win, item), cw — ширина карточки в этой раскладке.
  start(row,cw){
   if(!settings.animations||reduced.matches||!window.fxTextures)return;
   const back=document.createElement('canvas'),front=document.createElement('canvas'),u=cw/96;back.className='reel-fx-back';front.className='reel-fx-front';front.style.setProperty('--pad',PAD*u+'px');
   row.boxEl.prepend(back);row.rowEl.append(front);
   const near=[-3,-2,-1,1,2,3].map(d=>[d,row.cards[REEL_WIN+d]]).filter(n=>n[1]),primordial=!!row.item.primordial;
   runs.add({row,back,front,near,u,start:performance.now(),L:Math.max(0,LEVELS.indexOf(row.item.rarity)),color:itemColor(row.item),pale:primordial?'#ffffff':'#fff3c0'});
   if(!raf)raf=requestAnimationFrame(frame);
  },
  stop(){for(const e of [...runs])end(e);cancelAnimationFrame(raf);raf=0;}
 };
})();
function showReel(items,kind){
 stopReel();const run=reelRun;reelKind=kind;hideItemTooltip(true);
 const count=items.length,[cw,ch,box]=REEL_SIZES[Math.min(count,REEL_SIZES.length)-1],step=cw+8,x=p=>`translate3d(${(-p*step).toFixed(2)}px,0,0)`;
 document.getElementById('chestReelTitle').textContent=REEL_TITLES[kind]+(count>1?' ×'+count:'');
 reelDialog.style.setProperty('--cw',cw+'px');reelDialog.style.setProperty('--ch',ch+'px');reelDialog.style.setProperty('--box',box+'px');
 const rows=items.map((item,i)=>{
  const boxEl=document.createElement('div'),strip=document.createElement('div'),mark=document.createElement('div');
  boxEl.className='reel-box';strip.className='reel-strip';mark.className='reel-mark';
  const cards=Array.from({length:REEL_N},(_,k)=>reelCard(k===REEL_WIN?item:kind==='gem'?gemReward(rollGem()):(kind==='epic'?rollEpicItem():rollLootItem())||item));
  strip.append(...cards);strip.style.transform=x(REEL_START);boxEl.append(strip,mark);
  // rowEl — обёртка ленты: в ней лежит полотно эффекта выпадения, которое выходит за окно ленты вверх и вниз.
  const rowEl=document.createElement('div');rowEl.className='reel-row';rowEl.append(boxEl);
  return {item,rowEl,boxEl,strip,mark,cards,win:cards[REEL_WIN],to:REEL_WIN+(Math.random()-.5)*.6,ms:reelMs(count,i),last:REEL_START};
 });
 reelRows.replaceChildren(...rows.map(r=>r.rowEl));
 reelResult.classList.remove('reel-error');reelResult.textContent='';reelAgain.disabled=true;reelAgain.textContent='Открыть ещё';
 if(!reelDialog.open)reelDialog.showModal();
 // Итог под лентами — когда остановились все.
 const summary=()=>{
  reelResult.replaceChildren();
  for(const {item} of rows){
   const line=document.createElement('span'),b=document.createElement('b');b.style.color=itemColor(item);
   if(count===1){b.textContent=item.rewardView?item.rewardLabel:itemRarityLabel(item);line.append(b,' · '+item.name+(Number.isInteger(item.level)?' · уровень '+item.level:''));}
   else{b.textContent='● ';line.append(b,item.name);}
   reelResult.append(line);
  }
  const note=document.createElement('small');note.textContent=kind==='gem'?GEM_NOTE(count>1):count>1?'Предметов добавлено в инвентарь: '+count:'Предмет добавлен в инвентарь';reelResult.append(note);
  const left=reelLeft(),next=Math.min(openCount,left);
  reelAgain.disabled=left<1;reelAgain.textContent=left<1?'Сундуков больше нет':'Открыть ещё'+(next>1?' ×'+next:'')+' (осталось '+left+')';
 };
 let moving=count;
 const finish=r=>{r.boxEl.classList.add('done');r.win.classList.add('win');if(!r.item.rewardView)attachItemTooltip(r.win,r.item);dropFx.start(r,cw);if(!--moving)summary();};
 if(!settings.animations||matchMedia('(prefers-reduced-motion:reduce)').matches){for(const r of rows){r.strip.style.transform=x(REEL_WIN);finish(r);}return;}
 const start=()=>{
  if(run!==reelRun)return;
  for(const r of rows){
   const a=r.strip.animate([{transform:x(REEL_START)},{transform:x(r.to)}],{duration:r.ms,easing:'cubic-bezier(.25,1,.5,1)',fill:'forwards'});reelAnims.push(a);
   a.onfinish=()=>{
    if(run!==reelRun)return;r.strip.style.transform=x(r.to);a.cancel();finish(r);
    // После остановки лента мягко доезжает так, чтобы выпавший предмет встал ровно под отметку (карточка в это время увеличивается).
    // Движение с плавным разгоном и после короткой паузы — поэтому оно не выглядит рывком.
    const c=r.strip.animate([{transform:x(r.to)},{transform:x(REEL_WIN)}],{duration:520,delay:140,easing:'cubic-bezier(.45,0,.2,1)',fill:'forwards'});reelAnims.push(c);
    c.onfinish=()=>{if(run!==reelRun)return;r.strip.style.transform=x(REEL_WIN);c.cancel();};
   };
  }
  // Щелчок отметки, когда под ней сменилась карточка. Положение считается по той же кривой замедления.
  const t0=performance.now();
  const tick=now=>{
   if(run!==reelRun)return;let busy=false;
   for(const r of rows){
    const t=Math.min(1,(now-t0)/r.ms),at=Math.round(REEL_START+(r.to-REEL_START)*(1-Math.pow(1-t,4)));if(t<1)busy=true;
    if(at!==r.last){r.last=at;r.mark.animate([{filter:'brightness(2.4)'},{filter:'brightness(1)'}],{duration:110});}
   }
   if(busy)reelRaf=requestAnimationFrame(tick);
  };
  reelRaf=requestAnimationFrame(tick);
 };
 // Ждём первые картинки каждой ленты (не дольше 0,4 с), чтобы ленты не стартовали пустыми.
 Promise.race([Promise.all(rows.flatMap(r=>r.cards.slice(0,9)).map(c=>c.querySelector('img').decode().catch(()=>{}))),new Promise(r=>setTimeout(r,400))]).then(start);
}
reelAgain.addEventListener('click',()=>{
 const result=reelKind==='time'?openTime(openCount):reelKind==='gem'?openGem(openCount):reelKind==='epic'?openEpic(openCount):openLoot(openCount);done(result);
 if(typeof result==='string'){reelResult.classList.add('reel-error');reelResult.textContent=result;}
});
for(const id of ['closeChestReel','chestReelClose'])document.getElementById(id).addEventListener('click',()=>reelDialog.close());
// Закрытие только прекращает показ: предметы уже в инвентаре.
reelDialog.addEventListener('close',()=>{stopReel();reelRows.replaceChildren();hideItemTooltip(true);});
// Сундук с камнями открывается так же, как сундуки с добычей: карточками или лентой, до openCount штук за раз.
// Награда сундука — карточка с одним случайным самоцветом (gems.grantChestGems(1)). Редкость карточки только для вида —
// по цвету камня (рамка, рубашка и эффект раскрытия), шансы у всех камней равные.
const GEM_RARITY={ruby:'Legendary',topaz:'Legendary',amethyst:'Epic',sapphire:'Rare',emerald:'Uncommon'},GEM_NOTE=many=>many?'Самоцветы добавлены в запас Ювелира':'Самоцвет добавлен в запас Ювелира';
function gemReward(id){
 const g=window.gems.GEMS[id],image='assets/gems/'+id+'.webp';
 const stack=()=>{const box=document.createElement('div');box.className='gem-reward-stack';const img=document.createElement('img');img.src=image;img.alt='';box.append(img);return box;};
 return {gem:id,name:g.name,image,rarity:GEM_RARITY[id]||'Rare',rewardLabel:'Самоцвет',rewardNote:GEM_NOTE,
  rewardView(kind){
   if(kind==='reel')return [stack()];
   const label=document.createElement('span');label.className='reward-rarity';label.textContent='Самоцвет';
   const title=document.createElement('strong');title.textContent=g.name;title.style.color=g.color;
   const text=document.createElement('small');text.className='gem-reward-text';text.textContent=window.gems.gemText?.(id)||'';
   return [label,stack(),title,text];
  }};
}
// Случайный камень для ленты (ничего не выдаёт) — с теми же шансами, что и у сундука.
const rollGem=()=>{const ids=Object.keys(window.gems.GEMS);return ids[Math.floor(Math.random()*ids.length)];};
function openGem(n=1){
 if(!window.gems)return 'Ювелир ещё не загрузился.';
 if(stock.gem<1)return 'Сундуков с камнями нет.';
 const rewards=[];
 for(let i=0;i<n&&stock.gem>0;i++){const won=window.gems.grantChestGems(1)[0];if(!won)break;stock.gem--;rewards.push(gemReward(won[0]));}
 save();if(!rewards.length)return 'Не удалось открыть сундук.';
 if(mode==='reel')showReel(rewards,'gem');else showChestReward(rewards);return true;
}
// Каждые 250 мс из updateChest: в открытом окне обновляет только таймер и карточки сундука по времени, не пересобирая кнопки.
function refresh(){
 if(!dialog.open||!timeRefs)return;
 timeRefs.line.textContent=timeLine();
 if(timeRefs.count!==chestCards)render();
}
// Награда за каждые STAGE_STEP пройденных этапов: сундук с добычей вылетает из босса и летит к кнопке «Сундуки» — так же, как души к кошельку.
function onStageCleared(stage){
 if(stage%STAGE_STEP||stage<=stock.stage)return;
 stock.stage=stage;stock.loot++;save();updateChest();
 dropChest();
 // Ядро пишет «Победа!…» сразу после этого вызова, поэтому приписка — на следующем такте.
 setTimeout(()=>{$('message').textContent+=' Этап '+stage+' пройден — сундук с добычей!';},0);
}
function dropChest(){
 const target=document.querySelector('#lootChest svg');if(!settings.animations||!target)return;
 const arena=$('arena'),zoom=arena.currentCSSZoom||1,box=arena.getBoundingClientRect(),monster=$('monster').getBoundingClientRect(),icon=target.getBoundingClientRect();
 const sx=(monster.left+monster.width/2-box.left)/zoom,sy=(monster.top+monster.height/2-box.top)/zoom,tx=(icon.left+icon.width/2-box.left)/zoom,ty=(icon.top+icon.height/2-box.top)/zoom;
 const pop=document.createElement('span');pop.className='soul-pop chest-pop';pop.textContent='+1';pop.style.left=sx+'px';pop.style.top=sy-80+'px';arena.append(pop);setTimeout(()=>pop.remove(),1100);
 const chest=document.createElement('img');chest.src='assets/chests/loot.webp';chest.alt='';chest.className='soul-fly chest-fly';arena.append(chest);
 const land=()=>{chest.remove();const btn=$('lootChest');btn.classList.remove('chest-pulse');void btn.offsetWidth;btn.classList.add('chest-pulse');};
 const oy=-60-Math.random()*20;
 chest.animate([{translate:`${sx-24}px ${sy-24}px`,scale:.3,opacity:0},{translate:`${sx-24}px ${sy-24+oy}px`,scale:1.25,opacity:1,offset:.35},{translate:`${sx-24}px ${sy-34+oy}px`,scale:1.1,opacity:1,offset:.5},{translate:`${tx-24}px ${ty-24}px`,scale:.65,opacity:1}],
  {duration:1100,delay:200,easing:'cubic-bezier(.5,0,.3,1)',fill:'both'}).finished.then(land,land);
}
document.getElementById('confirmReset')?.addEventListener('click',()=>{stock={loot:0,gem:0,epic:0,stage:0};save();updateChest();});
// add(kind, n) — положить сундуки в запас (kind: 'loot', 'gem' или 'epic'); так квесты выдают награды.
function add(kind,n=1){if(!['loot','gem','epic'].includes(kind))return false;n=Math.max(0,Math.floor(n)||0);if(!n)return false;stock[kind]+=n;save();updateChest();if(dialog.open)render();return true;}
window.chestStock={total:()=>stock.loot+stock.gem+stock.epic,add,stock:()=>({...stock}),refresh,onStageCleared,open:()=>{status.textContent='';render();if(!dialog.open)dialog.showModal();}};
updateChest();
})();
