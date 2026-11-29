// «Улучшение»: предмет кладётся в центр звёздного циферблата, игрок выбирает редкость выше.
// Зона успеха раскрывается от нижней точки циферблата, её ширина равна шансу. Острие стартует сверху,
// делает несколько оборотов и останавливается в случайном месте: попало в зону — предмет заменяется
// случайным предметом выбранной редкости, нет — предмет уничтожается.
// Шанс — произведение шансов каждой ступени, и каждая следующая ступень труднее предыдущей,
// поэтому «легендарный → божественный» всегда тяжелее, чем «обычный → необычный».
// В центр можно сложить до STACK_MAX предметов одной редкости: второй увеличивает шанс на 80% от текущего,
// третий — на 53%, каждый следующий — в 1,5 раза меньше. При успехе вся стопка превращается в один предмет, при неудаче сгорает.
// Исход записывается в сохранение сразу при запуске, анимация лишь показывает его.
(()=>{
const RANKS=['Common','Uncommon','Rare','Epic','Legendary','Divine'];
// Выбрать целью можно редкость не выше TOP_TARGET; предметы этой редкости в колесо не кладутся.
const TOP_TARGET='Divine';
// Сияющий сектор: в BONUS_ROLL прокрутов (если шанс не меньше BONUS_MIN и есть предметы редкостью выше цели)
// нижние BONUS_WIDTH циферблата светятся. Острие остановилось в нём — награда на редкость выше цели.
const BONUS_ROLL=.1,BONUS_MIN=.05,BONUS_WIDTH=.05;
// Шанс подняться с этой редкости на следующую.
const STEP_CHANCE={Common:.30,Uncommon:.22,Rare:.15,Epic:.10,Legendary:.06};
const SPIN_MS=4200,SPIN_MS_REDUCED=400,TURNS=5,STACK_MAX=10;
// Скорость прокрута: только длительность анимации, исход решается до неё.
const SPEED_KEY='forest-frontier-upgrade-speed-v1',SPEEDS={slow:{label:'Медленно',ms:7000},medium:{label:'Средне',ms:SPIN_MS},fast:{label:'Быстро',ms:2000}};
let spinSpeed='medium';try{const saved=localStorage.getItem(SPEED_KEY);if(SPEEDS[saved])spinSpeed=saved;}catch{}
const rank=rarity=>RANKS.indexOf(rarity);
const color=rarity=>rarityFlashColors[rarity]||'#cfe0ff';
const reducedMotion=()=>!settings.animations||matchMedia('(prefers-reduced-motion: reduce)').matches;
// Прибавка k-го добавленного предмета: 80%, 53%, 36%, 24%… — каждая следующая в 1,5 раза меньше.
const STACK_FIRST=.8,STACK_DECAY=2/3;
const stackStep=k=>STACK_FIRST*STACK_DECAY**(k-1);
function stackBonus(count){let m=1;for(let k=1;k<count;k++)m*=1+stackStep(k);return m;}
// Шанс никогда не превышает MAX_CHANCE, сколько бы предметов ни лежало в центре.
const MAX_CHANCE=.75;
// Тип награды: без выбора — любой предмет; выбранный тип снижает шанс на KIND_PENALTY от того, что был бы без выбора.
const KINDS={armor:'Экипировка',weapon:'Оружие',accessory:'Аксессуары'},KIND_PENALTY=.25,KIND_KEY='forest-frontier-upgrade-kind-v1';
const kindOf=item=>item.slot==='weapon'?'weapon':item.slot==='ring'||item.slot==='accessory'?'accessory':'armor';
let kind=null;try{const saved=localStorage.getItem(KIND_KEY);if(KINDS[saved])kind=saved;}catch{}
function chance(from,to,count=1,k=kind){let p=1;for(let r=rank(from);r<rank(to);r++)p*=STEP_CHANCE[RANKS[r]]||0;return Math.min(MAX_CHANCE,p*stackBonus(count))*(k?1-KIND_PENALTY:1);}
const pct=x=>{const v=x*100;return (v>=1?Math.round(v):Number(v.toFixed(v>=.1?1:v>=.01?2:3))).toLocaleString('ru-RU')+'%';};
const isEquipped=item=>allWornItems().includes(item);
const usable=item=>inventoryItems.includes(item)&&!isEquipped(item)&&rank(item.rarity)>=0&&rank(item.rarity)<rank(TOP_TARGET);
const poolFor=(rarity,k=kind)=>lootPool().filter(item=>item.rarity===rarity&&(!k||kindOf(item)===k));
const hasPool=(rarity,k=kind)=>poolFor(rarity,k).length>0;

const style=document.createElement('style');
style.textContent=`
#openUpgrade svg{width:24px;height:24px}
html body #upgradeDialog{width:min(620px,calc(100% - 24px));max-height:92dvh;overflow:auto;padding:22px;color:#e6f2ff!important;
 background:radial-gradient(1px 1px at 12% 18%,#fff9,transparent),radial-gradient(1px 1px at 72% 14%,#fff8,transparent),radial-gradient(1.5px 1.5px at 38% 42%,#fffa,transparent),radial-gradient(1px 1px at 85% 60%,#fff7,transparent),radial-gradient(1px 1px at 22% 78%,#fff8,transparent),radial-gradient(ellipse at 50% 0,#1d3358,#0a1222 70%)!important;
 border:1px solid #7fa6e088!important;box-shadow:inset 0 0 0 5px #0a1222,inset 0 0 0 6px #9cc8ff33,0 24px 70px #000d!important}
html body #upgradeDialog:before{display:none}
html body #upgradeDialog .equipment-heading{border-bottom:1px solid #7fa6e044}
html body #upgradeDialog h2{color:#e6f2ff;text-shadow:0 0 16px #9cc8ff66}
html body #upgradeDialog .talents-eyebrow{color:#7fa6e0}
html body #upgradeDialog .equipment-heading>button{color:#cfe0ff!important;background:#0e1830!important;border-color:#7fa6e055!important;box-shadow:none}
.upg-intro{margin:12px 0 8px;font-size:13px;line-height:1.5;text-align:center;color:#9cb4d8}
.upg-wheel{position:relative;width:min(450px,100%);aspect-ratio:1;margin:0 auto}
.upg-wheel svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.upg-tip{transform-box:view-box;transform-origin:150px 150px}
.upg-slot{position:absolute;left:50%;top:50%;width:28%;aspect-ratio:1;translate:-50% -50%;display:grid;place-items:center;border-radius:50%;z-index:2;
 background:radial-gradient(circle,#2a2412,#0d1322);box-shadow:0 0 0 2px #f3d98c,0 0 0 5px #6e4b14,0 0 0 6px #f9e7a8,0 0 0 10px #0a1326,0 0 16px #e9c97755;color:#d9c9a0;font-size:11px;text-align:center}
.upg-slot.filled{cursor:pointer;box-shadow:0 0 0 2px var(--rc),0 0 0 5px #6e4b14,0 0 0 6px #f9e7a8,0 0 0 10px #0a1326,0 0 16px color-mix(in srgb,var(--rc) 45%,transparent)}
.upg-ring{transform-box:view-box;transform-origin:150px 150px;animation:upg-ring 140s linear infinite}
.upg-ring-back{animation-duration:100s;animation-direction:reverse}
@keyframes upg-ring{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.upg-ring{animation:none}}
.upg-slot img{width:76%;height:76%;object-fit:contain;filter:drop-shadow(0 0 6px var(--rc))}
.upg-slot small{padding:0 8px}
.upg-slot img{grid-area:1/1;position:relative}
.upg-slot img.upg-under{width:60%;height:60%;opacity:.55;transform:rotate(calc(var(--i)*-14deg)) translate(calc(var(--i)*-7px),-3px);filter:brightness(.7)}
.upg-count{position:absolute;right:-6px;bottom:-4px;min-width:26px;padding:2px 6px;border-radius:999px;font-size:12px;font-weight:700;color:#0a1222;background:var(--rc);box-shadow:0 0 0 2px #0a1222,0 0 8px var(--rc)}
.upg-stack-info{margin:10px 0 0;font-size:12px;text-align:center;color:#9cb4d8}
.upg-rays{transform-box:view-box;transform-origin:150px 150px}
.upg-flash{position:absolute;inset:0;border-radius:50%;pointer-events:none;z-index:3;opacity:0;background:radial-gradient(circle,#fff,#fff8 40%,transparent 70%)}
.upg-burst{position:absolute;left:50%;top:50%;width:30%;aspect-ratio:1;translate:-50% -50%;border-radius:50%;pointer-events:none;z-index:3}
.upg-targets{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:12px 0 8px;min-height:30px}
html body #upgradeDialog .upg-target{border-radius:999px;padding:5px 11px;font:inherit;font-size:12px;cursor:pointer;background:#0008!important;color:var(--rc)!important;border:1px solid color-mix(in srgb,var(--rc) 50%,transparent)!important;box-shadow:none!important}
html body #upgradeDialog .upg-target b{margin-left:5px;color:#fff}
html body #upgradeDialog .upg-target[aria-pressed=true]{background:color-mix(in srgb,var(--rc) 25%,#000a)!important;border-color:var(--rc)!important;box-shadow:0 0 10px color-mix(in srgb,var(--rc) 40%,transparent)!important}
html body #upgradeDialog .upg-target:disabled{opacity:.4;cursor:default}
.upg-hint{font-size:12px;color:#9cb4d8}
.upg-kinds{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px;margin:12px 0 0;font-size:12px;color:#9cb4d8}
html body #upgradeDialog .upg-kind{width:auto;min-width:0;border-radius:999px;padding:5px 11px;font:inherit;font-size:12px;cursor:pointer;background:#0008!important;color:#cfe0ff!important;border:1px solid #7fa6e055!important;box-shadow:none}
html body #upgradeDialog .upg-kind small{margin-left:5px;font-size:11px;color:#ff9a8a}
html body #upgradeDialog .upg-kind[aria-pressed=true]{background:#22407a!important;border-color:#9cc8ff!important;color:#fff!important}
html body #upgradeDialog .upg-kind:disabled{opacity:.4;cursor:default}
.upg-actions{display:flex;flex-direction:column;align-items:center;gap:6px}
.upg-speed{display:flex;align-items:center;gap:6px;font-size:12px;color:#9cb4d8}
html body #upgradeDialog .upg-speed button{width:auto;min-width:0;border-radius:999px;padding:4px 11px;font:inherit;font-size:12px;cursor:pointer;background:#0008!important;color:#cfe0ff!important;border:1px solid #7fa6e055!important;box-shadow:none!important}
html body #upgradeDialog .upg-speed button[aria-pressed="true"]{background:#22407a!important;border-color:#9cc8ff!important;color:#fff!important}
html body #upgradeDialog .upg-go{min-width:200px;border-radius:10px;padding:10px 18px;font:inherit;font-weight:700;cursor:pointer;border:0!important;color:#fff!important;background:linear-gradient(#4d7dc8,#22407a)!important;box-shadow:0 0 14px #9cc8ff55!important}
html body #upgradeDialog .upg-go:disabled{opacity:.45;cursor:default}
.upg-result{min-height:20px;font-size:13px;text-align:center;color:#cfe0ff}
.upg-grid-title{margin:14px 0 6px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#7fa6e0}
.upg-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(68px,1fr));gap:6px}
.upg-item{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px;border-radius:10px;cursor:pointer;background:#0e1830;border:1px solid color-mix(in srgb,var(--rc) 55%,transparent);font-size:9.5px;text-align:center;color:#cfe0ff}
.upg-item img{width:40px;height:40px;object-fit:contain}
.upg-item strong{font-weight:600;line-height:1.15;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.upg-item.selected{outline:2px solid var(--rc);outline-offset:1px;background:color-mix(in srgb,var(--rc) 18%,#0e1830)}
.upg-item.locked{opacity:.35;cursor:default}
.upg-empty{grid-column:1/-1;margin:6px 0;font-size:12px;color:#9cb4d8;text-align:center}
`;
document.head.append(style);

// Кнопка в левом меню — сразу под «Магазином».
const openButton=document.createElement('button');
openButton.className='feature-button';openButton.id='openUpgrade';openButton.type='button';
openButton.setAttribute('aria-label','Улучшение');openButton.setAttribute('aria-haspopup','dialog');
openButton.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/><path d="M12 6.5l2 4.5h-4z" fill="currentColor"/><circle cx="12" cy="13.5" r="2"/></svg><span class="feature-label">Улучшение</span>';
$('openShop').after(openButton);

const dialog=document.createElement('dialog');
dialog.id='upgradeDialog';dialog.setAttribute('aria-labelledby','upgradeTitle');
dialog.innerHTML=`<div class="equipment-heading"><div><div class="talents-eyebrow">ЗВЁЗДНЫЙ ЦИФЕРБЛАТ</div><h2 id="upgradeTitle">Улучшение</h2></div><button id="closeUpgrade" type="button" aria-label="Закрыть улучшение">×</button></div>
<p class="upg-intro">Положи предмет в центр и выбери редкость. Попадёт острие в светлую зону — получишь случайный предмет этой редкости. Можно выбрать и тип награды, но тогда шанс на 25% ниже. Промахнётся — предмет уничтожится.</p>
<div class="upg-wheel"><svg viewBox="0 0 300 300" aria-hidden="true"><defs><radialGradient id="upgBrass" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fff0b8"/><stop offset=".45" stop-color="#d1a445"/><stop offset="1" stop-color="#6e4b14"/></radialGradient><linearGradient id="upgBrassL" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f9e7a8"/><stop offset=".35" stop-color="#b98a2f"/><stop offset=".6" stop-color="#f3d98c"/><stop offset="1" stop-color="#7a5518"/></linearGradient><clipPath id="upgRete"><circle cx="150" cy="150" r="102"/></clipPath></defs><g class="upg-face"></g><g class="upg-zone"></g><g class="upg-tip"><g style="filter:drop-shadow(0 0 4px #e9c977aa)"><path d="M150 36L157.5 57L152 53.5L152 97L148 97L148 53.5L142.5 57Z" fill="url(#upgBrass)" stroke="#4a3208" stroke-width=".8"/><circle cx="150" cy="75" r="5.5" fill="#0a1326" stroke="url(#upgBrassL)" stroke-width="2.2"/></g></g></svg><div class="upg-slot" id="upgradeSlot" role="button" tabindex="0"></div></div>
<p class="upg-stack-info" id="upgradeStackInfo"></p>
<div class="upg-kinds" id="upgradeKinds" role="group" aria-label="Тип награды"></div>
<div class="upg-targets" id="upgradeTargets"></div>
<div class="upg-actions"><div class="upg-speed" id="upgradeSpeed" role="group" aria-label="Скорость прокрута">Скорость:</div><button class="upg-go" id="upgradeGo" type="button">Крутить колесо</button><div class="upg-result" id="upgradeResult" role="status"></div></div>
<div class="upg-grid-title">Предметы инвентаря</div>
<div class="upg-grid" id="upgradeGrid"></div>`;
document.body.append(dialog);
{const box=dialog.querySelector('#upgradeSpeed');
 for(const [id,speed] of Object.entries(SPEEDS)){const b=document.createElement('button');b.type='button';b.dataset.speed=id;b.textContent=speed.label;b.setAttribute('aria-pressed',String(id===spinSpeed));
  b.addEventListener('click',()=>{spinSpeed=id;try{localStorage.setItem(SPEED_KEY,id);}catch{}box.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.speed===id)));});box.append(b);}}

const NS='http://www.w3.org/2000/svg';
// Углы: 0 — верх, по часовой стрелке; 180 — нижняя точка циферблата.
const pt=(r,a)=>[150+r*Math.sin(a*Math.PI/180),150-r*Math.cos(a*Math.PI/180)];
const arc=(r,a0,a1)=>{const [x0,y0]=pt(r,a0),[x1,y1]=pt(r,a1);return `M${x0} ${y0}A${r} ${r} 0 ${a1-a0>180?1:0} 1 ${x1} ${y1}`;};
const el=(tag,attrs,parent)=>{const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);parent.append(e);return e;};
const face=dialog.querySelector('.upg-face'),zoneG=dialog.querySelector('.upg-zone'),tip=dialog.querySelector('.upg-tip');
// Слой сияющего сектора — над зоной успеха, под острием.
const bonusG=document.createElementNS('http://www.w3.org/2000/svg','g');bonusG.setAttribute('class','upg-bonus');zoneG.after(bonusG);
// Вид «Астролябия»: латунный обод, сетка кругов в центре, неподвижные деления и медленно вращающееся кольцо звёзд.
const sector=(r0,r1,a0,a1)=>{const [x0,y0]=pt(r1,a0),[x1,y1]=pt(r1,a1),[x2,y2]=pt(r0,a1),[x3,y3]=pt(r0,a0),big=a1-a0>180?1:0;return `M${x0} ${y0}A${r1} ${r1} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${big} 0 ${x3} ${y3}Z`;};
const radial=(r0,r1,a,attrs,parent)=>{const [x1,y1]=pt(r0,a),[x2,y2]=pt(r1,a);return el('line',{x1,y1,x2,y2,...attrs},parent);};
el('circle',{cx:150,cy:150,r:140,fill:'#0a1326'},face);
{const rete=el('g',{'clip-path':'url(#upgRete)',fill:'none',stroke:'#e9c97738','stroke-width':1},face);
 for(const [cx,cy,r] of [[150,116,74],[150,184,54],[126,150,62],[176,150,62]])el('circle',{cx,cy,r},rete);
 el('path',{d:'M48 150H252M150 48V252',stroke:'#e9c97726'},rete);
 el('circle',{cx:150,cy:150,r:139,fill:'none',stroke:'url(#upgBrassL)','stroke-width':6},face);
 el('circle',{cx:150,cy:150,r:133.5,fill:'none',stroke:'#f1d58a55','stroke-width':.8},face);
 const ticks=el('g',{},face);// деления неподвижны, вращается только кольцо звёзд
 for(let i=0;i<72;i++)radial(i%6?123:118,130,i*5,{stroke:i%6?'#e9c97788':'#fff0b8','stroke-width':i%6?.9:1.7},ticks);
 el('circle',{cx:150,cy:150,r:115,fill:'none',stroke:'#c9a35a66','stroke-width':.8},face);
 const stars=el('g',{class:'upg-ring upg-ring-back'},face);
 el('circle',{cx:150,cy:150,r:108,fill:'none',stroke:'#c9a35a99','stroke-width':1,'stroke-dasharray':'1.5 7.9'},stars);
 for(let i=0;i<12;i++){const [x,y]=pt(108,i*30),s=i%3?2.6:4.6;el('path',{d:`M${x} ${y-s}L${x+s*.3} ${y-s*.3}L${x+s} ${y}L${x+s*.3} ${y+s*.3}L${x} ${y+s}L${x-s*.3} ${y+s*.3}L${x-s} ${y}L${x-s*.3} ${y-s*.3}Z`,fill:i%3?'#e9c977':'#fff0b8'},stars);}}

const stackInfo=$('upgradeStackInfo'),slot=$('upgradeSlot'),targetsEl=$('upgradeTargets'),goButton=$('upgradeGo'),resultEl=$('upgradeResult'),grid=$('upgradeGrid'),wheel=dialog.querySelector('.upg-wheel');
// stack — предметы в центре (одной редкости), current — первый из них; target — выбранная редкость;
// spinning — идёт показ уже записанного исхода.
let stack=[],current=null,target=null,spinning=false,shownWidth=0,zoneRaf=0,timers=[],anims=[];

function drawZone(width){
 zoneG.replaceChildren();if(!current||!target||width<=0)return;
 const c=color(target),a0=180-width/2,a1=180+width/2;
 el('path',{d:sector(117,135,a0,a1),fill:c,opacity:.92,style:`filter:drop-shadow(0 0 7px ${c})`},zoneG);
 el('path',{d:arc(117,a0,a1),fill:'none',stroke:'#fff','stroke-width':1.2},zoneG);
 // Латунные засечки по краям зоны: с ними видна и очень узкая зона.
 for(const a of[a0,a1])radial(112,139,a,{stroke:'#fff0b8','stroke-width':1.8,'stroke-linecap':'round'},zoneG);
 const label=el('text',{x:150,y:228,'text-anchor':'middle','font-size':13,'font-weight':800,fill:c,style:'paint-order:stroke;stroke:#0a1326cc;stroke-width:3px'},zoneG);label.textContent=pct(chance(current.rarity,target,stack.length));
}
// Зона раскрывается от нижней точки в обе стороны.
function growZone(){
 cancelAnimationFrame(zoneRaf);
 const to=current&&target?chance(current.rarity,target,stack.length)*360:0,from=0,t0=performance.now();
 if(reducedMotion()){shownWidth=to;drawZone(to);return;}
 const step=now=>{const f=Math.min(1,(now-t0)/450);shownWidth=from+(to-from)*(1-Math.pow(1-f,3));drawZone(shownWidth);if(f<1)zoneRaf=requestAnimationFrame(step);};
 zoneRaf=requestAnimationFrame(step);
}
function defaultTarget(item){for(let r=rank(item.rarity)+1;r<=rank(TOP_TARGET);r++)if(hasPool(RANKS[r]))return RANKS[r];return null;}

function renderSlot(){
 slot.classList.toggle('filled',!!current);slot.replaceChildren();
 if(!current){const t=document.createElement('small');t.textContent='Выбери предмет из инвентаря';slot.append(t);slot.removeAttribute('aria-label');return;}
 slot.style.setProperty('--rc',color(current.rarity));
 // Сложенные предметы лежат веером за первым, сверху — счётчик.
 stack.slice(1,4).reverse().forEach((item,i,list)=>{const g=document.createElement('img');g.src=item.image;g.alt='';g.className='upg-under';g.style.setProperty('--i',list.length-i);slot.append(g);});
 const img=document.createElement('img');img.src=current.image;img.alt='';slot.append(img);
 if(stack.length>1){const n=document.createElement('span');n.className='upg-count';n.textContent='×'+stack.length;slot.append(n);}
 slot.setAttribute('aria-label',(stack.length>1?`${stack.length} предмета, `:'')+current.name+' · '+rarityLabel(current.rarity)+' — убрать последний');
}
function renderStackInfo(){
 if(!current){stackInfo.textContent=`Можно сложить до ${STACK_MAX} предметов одной редкости: каждый следующий повышает шанс.`;return;}
 const fmt=x=>x.toLocaleString('ru-RU',{maximumFractionDigits:2});
 const capped=target&&chance(current.rarity,target,stack.length,null)>=MAX_CHANCE;
 const next=capped?` Шанс уже максимальный — ${pct(chance(current.rarity,target,stack.length))}.`:stack.length<STACK_MAX?` Следующий предмет той же редкости: шанс +${fmt(100*stackStep(stack.length))}% от текущего.`:' Больше предметов не поместится.';
 stackInfo.textContent=(stack.length>1?`Предметов в центре: ${stack.length}, шанс ×${fmt(stackBonus(stack.length))}.`:'Предметов в центре: 1.')+next;
}
// Тип недоступен, если среди редкостей выше предмета в центре нет ни одного предмета этого типа.
function renderKinds(){
 const box=$('upgradeKinds');box.replaceChildren('Тип награды:');
 const above=current?RANKS.slice(rank(current.rarity)+1,rank(TOP_TARGET)+1):RANKS.slice(0,rank(TOP_TARGET)+1);
 for(const k of [null,...Object.keys(KINDS)]){
  const b=document.createElement('button');b.type='button';b.className='upg-kind';
  b.textContent=k?KINDS[k]:'Любой';if(k){const s=document.createElement('small');s.textContent='−'+Math.round(KIND_PENALTY*100)+'%';b.append(s);b.title='Награда только этого типа, шанс на '+Math.round(KIND_PENALTY*100)+'% ниже';}
  b.setAttribute('aria-pressed',String(k===kind));b.disabled=spinning||(!!k&&!above.some(r=>hasPool(r,k)));
  b.addEventListener('click',()=>{if(spinning||k===kind)return;kind=k;try{k?localStorage.setItem(KIND_KEY,k):localStorage.removeItem(KIND_KEY);}catch{}
   if(current&&(!target||!hasPool(target)))target=defaultTarget(current);renderTargets();renderStackInfo();renderGo();growZone();});
  box.append(b);
 }
}
function renderTargets(){
 renderKinds();targetsEl.replaceChildren();
 if(!current){const t=document.createElement('span');t.className='upg-hint';t.textContent='Сначала положи предмет в центр';targetsEl.append(t);return;}
 for(let r=rank(current.rarity)+1;r<=rank(TOP_TARGET);r++){
  const rarity=RANKS[r],b=document.createElement('button');
  b.type='button';b.className='upg-target';b.style.setProperty('--rc',color(rarity));
  b.innerHTML=`${rarityLabel(rarity)}<b>${pct(chance(current.rarity,rarity,stack.length))}</b>`;
  b.setAttribute('aria-pressed',String(rarity===target));b.disabled=spinning||!hasPool(rarity);
  b.addEventListener('click',()=>{if(spinning)return;target=rarity;renderTargets();renderStackInfo();renderGo();growZone();});
  targetsEl.append(b);
 }
}
function renderGo(){goButton.disabled=spinning||!current||!target||!usable(current);goButton.textContent=spinning?'Крутится…':'Крутить колесо';}
// Награда уже сохранена, но в списке появляется только после остановки колеса.
let hiddenReward=null;
function renderGrid(){
 grid.replaceChildren();
 // Предметы высшей редкости (божественные, в том числе первозданные) улучшать некуда — в списке их нет.
 const items=inventoryItems.filter(item=>item!==hiddenReward&&!isEquipped(item)&&rank(item.rarity)>=0&&rank(item.rarity)<rank(TOP_TARGET)).map((item,index)=>({item,index})).sort((a,b)=>rank(b.item.rarity)-rank(a.item.rarity)||a.index-b.index);
 if(!items.length){const p=document.createElement('p');p.className='upg-empty';p.textContent='Нет предметов для улучшения. Надетые и божественные предметы не улучшаются.';grid.append(p);return;}
 for(const {item} of items){
  const chosen=stack.includes(item),ok=canPick(item);
  const cell=document.createElement('div');
  cell.className='upg-item'+(chosen?' selected':'')+(ok?'':' locked');cell.style.setProperty('--rc',color(item.rarity));
  cell.setAttribute('role','button');cell.tabIndex=ok?0:-1;cell.setAttribute('aria-pressed',String(chosen));
  cell.setAttribute('aria-label',item.name+' · '+rarityLabel(item.rarity)+(item.rarity==='Divine'?' — выше божественного улучшать некуда':''));
  const img=document.createElement('img');img.src=item.image;img.alt='';
  const name=document.createElement('strong');name.textContent=item.name;
  cell.append(img,name);addLevelPlate(cell,item);attachItemTooltip(cell,item);
  const pick=()=>{if(!canPick(item))return;hideItemTooltip(true);toggle(item);};
  cell.addEventListener('click',pick);
  cell.addEventListener('keydown',e=>{if(e.key==='Enter'||e.code==='Space'){e.preventDefault();pick();}});
  grid.append(cell);
 }
}
// Взять можно предмет из стопки (чтобы убрать) или ещё один той же редкости, пока стопка не полна.
function canPick(item){
 if(spinning||!usable(item))return false;
 if(stack.includes(item))return true;
 return !stack.length||(stack[0].rarity===item.rarity&&stack.length<STACK_MAX);
}
function setStack(list){
 const lead=current;stack=list;current=stack[0]||null;
 // Редкость цели сбрасывается, только когда меняется редкость центра.
 if(!current)target=null;else if(!lead||lead.rarity!==current.rarity||!target)target=defaultTarget(current);
}
function render(){if(!spinning)setStack(stack.filter(usable));renderSlot();renderStackInfo();renderTargets();renderGo();renderGrid();}
function toggle(item){setStack(stack.includes(item)?stack.filter(x=>x!==item):[...stack,item]);resultEl.textContent='';render();growZone();}
const unplace=()=>{if(!spinning&&stack.length)toggle(stack[stack.length-1]);};
slot.addEventListener('click',unplace);
slot.addEventListener('keydown',e=>{if(e.key==='Enter'||e.code==='Space'){e.preventDefault();unplace();}});

function burst(c,fail){
 const b=document.createElement('div');b.className='upg-burst';b.style.boxShadow=`0 0 0 3px ${c},0 0 40px ${c}`;wheel.append(b);
 const a=b.animate([{scale:.6,opacity:1},{scale:fail?1.4:3,opacity:0}],{duration:fail?500:800,easing:'ease-out'});a.onfinish=()=>b.remove();
}
// Сияющий сектор, вид «Сверхновая»: циферблат вокруг сектора темнеет, дуга цвета повышенной редкости бьётся, как сердце.
let bonusDim=null;
function showBonus(rarity){
 bonusG.replaceChildren();const c=color(rarity),w=BONUS_WIDTH*180,a0=180-w,a1=180+w,quick=reducedMotion();
 // Затемнение — круг циферблата без клина от центра к сектору.
 const [x0,y0]=pt(146,a0),[x1,y1]=pt(146,a1);
 bonusDim=el('path',{d:`M150 4A146 146 0 1 1 149.99 4ZM150 150L${x0} ${y0}A146 146 0 0 1 ${x1} ${y1}Z`,'fill-rule':'evenodd',fill:'#000',opacity:quick?.55:0},bonusG);
 const glow=el('path',{d:arc(126,a0,a1),fill:'none',stroke:c,'stroke-width':20,style:`filter:drop-shadow(0 0 12px ${c}) drop-shadow(0 0 22px ${c})`},bonusG);
 el('path',{d:arc(126,a0,a1),fill:'none',stroke:'#fff','stroke-width':2.5},bonusG);
 if(quick)return;
 anims.push(bonusDim.animate([{opacity:0},{opacity:.55}],{duration:500,fill:'forwards'}));
 anims.push(glow.animate([{opacity:.5,offset:0},{opacity:1,offset:.12},{opacity:.6,offset:.3},{opacity:1,offset:.42},{opacity:.5,offset:1}],{duration:900,iterations:Infinity}));
}
// Попадание: белая вспышка на всё колесо, ударная волна и 12 вращающихся лучей.
function bonusHit(rarity){
 const c=color(rarity),quick=reducedMotion();
 if(bonusDim){if(quick)bonusDim.remove();else bonusDim.animate([{opacity:.55},{opacity:0}],{duration:300,fill:'forwards'});}
 burst(c);if(quick)return;
 const f=document.createElement('div');f.className='upg-flash';wheel.append(f);
 f.animate([{opacity:0},{opacity:1,offset:.12},{opacity:0}],{duration:650,easing:'ease-out'}).onfinish=()=>f.remove();
 timers.push(setTimeout(()=>burst('#fff'),100));
 const id='upgRays'+Date.now(),rays=el('g',{class:'upg-rays'},bonusG),defs=el('defs',{},rays);
 const gr=el('radialGradient',{id,cx:150,cy:150,r:230,gradientUnits:'userSpaceOnUse'},defs);
 el('stop',{offset:0,'stop-color':'#fff'},gr);el('stop',{offset:.3,'stop-color':c},gr);el('stop',{offset:1,'stop-color':c,'stop-opacity':0},gr);
 for(let i=0;i<12;i++)el('path',{d:'M146 150L150 -80L154 150Z',fill:`url(#${id})`,opacity:i%2?.55:.9,transform:`rotate(${i*30} 150 150)`},rays);
 rays.style.mixBlendMode='screen';
 const a=rays.animate([{transform:'rotate(0deg) scale(.3)',opacity:1},{transform:'rotate(40deg) scale(1)',opacity:.85,offset:.3},{transform:'rotate(70deg) scale(1.05)',opacity:0}],{duration:1300,easing:'ease-out',fill:'forwards'});
 anims.push(a);a.onfinish=()=>rays.remove();
}
function spin(){
 if(spinning||!current||!target||!usable(current))return;
 const sources=stack.filter(usable);if(!sources.length)return;
 const source=sources[0],goal=target,p=chance(source.rarity,goal,sources.length),land=Math.random()*360,win=Math.abs(land-180)<=p*180;
 // Сияющий сектор целиком лежит внутри зоны успеха (шанс ≥ BONUS_MIN = BONUS_WIDTH).
 const up=RANKS[rank(goal)+1],bonus=!!up&&p>=BONUS_MIN&&hasPool(up)&&Math.random()<BONUS_ROLL,lucky=win&&bonus&&Math.abs(land-180)<=BONUS_WIDTH*180;
 const pool=poolFor(lucky?up:goal);if(!pool.length)return;
 // Исход и сохранение — сразу, до анимации: закрытие окна или перезагрузка его не меняют.
 let reward=null;
 for(const item of sources)inventoryItems.splice(inventoryItems.indexOf(item),1);
 if(win){const tpl={...pool[Math.floor(Math.random()*pool.length)]};reward=window.rollItemStats?window.rollItemStats(tpl):tpl;inventoryItems.push(reward);hiddenReward=reward;}
 persistLoot();
 spinning=true;hideItemTooltip(true);resultEl.textContent='Крутится…';render();
 if(bonus)showBonus(up);
 const quick=reducedMotion(),to=360*TURNS+land;
 const a=tip.animate([{transform:'rotate(0deg)'},{transform:`rotate(${to}deg)`}],{duration:quick?SPIN_MS_REDUCED:SPEEDS[spinSpeed].ms,easing:'cubic-bezier(.08,.7,.12,1)',fill:'forwards'});anims.push(a);
 a.onfinish=()=>{
  tip.style.transform=`rotate(${land}deg)`;a.cancel();hiddenReward=null;
  if(win){
   if(lucky)bonusHit(up);else burst(color(goal));stack=[reward];current=reward;target=defaultTarget(reward);
   resultEl.innerHTML=lucky?'Сияющий сектор! Редкость выше — получен <b></b>':'Успех! Получен <b></b>';const b=resultEl.querySelector('b');b.textContent=reward.name;b.style.color=color(reward.rarity);
   renderSlot();renderGrid();slot.querySelector('img')?.animate([{scale:.5},{scale:1.15},{scale:1}],{duration:500,easing:'ease-out'});
  }else{
   burst('#ff4a4a',true);resultEl.textContent=sources.length>1?`Неудача — уничтожено предметов: ${sources.length}.`:`Неудача — предмет уничтожен: ${source.name}.`;
   slot.querySelectorAll('img').forEach(img=>img.animate([{transform:'none',filter:'none'},{transform:'translateX(-4px) rotate(-6deg)',offset:.15},{transform:'translateX(4px) rotate(6deg)',offset:.3},{transform:'translateY(30px) rotate(20deg) scale(.6)',opacity:0,filter:'grayscale(1)'}],{duration:900,easing:'ease-in',fill:'forwards'}));
   stack=[];current=null;target=null;
  }
  // Острие доезжает вперёд до верха: следующее вращение снова начнётся сверху.
  timers.push(setTimeout(()=>{
   const back=tip.animate([{transform:`rotate(${land}deg)`},{transform:'rotate(360deg)'}],{duration:quick?150:700,easing:'ease-in-out'});anims.push(back);
   back.onfinish=()=>{tip.style.transform='rotate(0deg)';bonusG.replaceChildren();spinning=false;render();growZone();};
  },quick?150:lucky?1100:win?600:850));
 };
}
goButton.addEventListener('click',spin);

// Закрытие окна только сбрасывает показ: исход уже записан.
function reset(){
 timers.forEach(clearTimeout);timers=[];anims.forEach(a=>a.cancel());anims=[];cancelAnimationFrame(zoneRaf);
 spinning=false;hiddenReward=null;stack=[];current=null;target=null;tip.style.transform='rotate(0deg)';resultEl.textContent='';zoneG.replaceChildren();bonusG.replaceChildren();
 wheel.querySelectorAll('.upg-burst,.upg-flash').forEach(b=>b.remove());bonusDim=null;
}
$('closeUpgrade').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{hideItemTooltip(true);reset();});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
openButton.addEventListener('click',()=>{reset();render();dialog.showModal();});
window.upgradeWheel={chance,stackBonus,STEP_CHANCE,STACK_MAX,KINDS,KIND_PENALTY,kindOf,kind:()=>kind,BONUS_ROLL,BONUS_MIN,BONUS_WIDTH,TOP_TARGET};
})();
