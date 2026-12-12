// «Конвертор экипировки»: кнопка в левом меню и окно, где предмет из инвентаря превращается в предмет для подземелий.
// После конвертации item.dungeonType = true (надеть можно только в набор подземелий — это решает equipItem в ядре)
// и item.stars = ранг 1–5. Ранг выпадает случайно по STAR_WEIGHTS; результат открывает анимация «Зажигание звёзд» (playReveal). Эффектов рангов пока нет: звёзды только показываются
// (addDungeonStars в ядре — на карточках и в слотах). Обратной конвертации нет.
// Бонусы звёзд (действуют только в подземелье, с разных предметов складываются) — раздел «Бонусы звёзд» ниже, API window.starBonuses.
// В окне три режима (вкладки): «Конвертация», «Пересборка» (заново бросить звёзды и бонусы или отдельные бонусы) и «Заточка»
// (поднять один бонус с шансом на успех). Пересборка и заточка стоят алмазов — раздел «Пересборка и заточка».
(()=>{
const STAR_WEIGHTS=[50,25,15,7,3];// шансы рангов 1…5, в сумме 100
const style=document.createElement('style');
style.textContent=`
#openConverter svg{width:24px;height:24px}
#converterDialog{width:min(880px,calc(100% - 28px));max-height:calc(100% - 28px)}
/* Раскладка «Два окна»: слева список предметов, справа постоянная панель конвертации. Панель .conv-stage — она же сцена анимации. */
.conv-cols{display:grid;grid-template-columns:minmax(0,1fr) 312px;gap:16px;align-items:start}
.conv-stage{position:relative;display:flex;flex-direction:column;gap:12px;padding:14px;border-radius:14px;background:#061214;border:1px solid #a77bff44}
.conv-pair{display:flex;align-items:center;justify-content:center;gap:10px}
.conv-slot{position:relative;display:grid;place-items:center;flex:none;width:104px;height:140px;border-radius:12px;border:1px dashed #7fe6c244;color:#6f9488;font-size:12px;text-align:center;line-height:1.35;padding:6px}
.conv-slot.result{border-color:#a77bff66;background:radial-gradient(ellipse at 50% 100%,#3a236e55,#0000 70%)}
.conv-slot:has(>.inventory-cell){padding:0;border-color:transparent}
.conv-slot>.inventory-cell{width:100%;height:100%;margin:0;border-radius:12px}
.conv-slot .conv-unknown{font-size:22px;letter-spacing:2px;color:#a77bff;text-shadow:0 0 8px #a77bff}
.conv-slot small{display:block;margin-top:6px;font-size:11px;color:#8fb8aa}
.conv-arrow{font-size:22px;color:#a77bff;text-shadow:0 0 10px #a77bff88}
.conv-cap{margin:0 0 6px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#6f9488}
/* Шансы рангов полосками; после конвертации на их месте — выпавшие бонусы со шкалами (#convBonus) */
.conv-bars div{display:grid;grid-template-columns:74px 1fr 36px;gap:8px;align-items:center;margin:5px 0;font-size:12px}
.conv-bars .stars{display:flex;gap:1px;font-size:11px}
.conv-bars .stars svg{display:block;width:1em;height:1em;fill:var(--c);filter:drop-shadow(0 0 3px var(--c))}
.conv-bars u{display:block;height:8px;border-radius:4px;background:var(--c);box-shadow:0 0 6px var(--c)}
.conv-bars b{text-align:right;color:var(--c)}
#convBonus .star-bonuses{margin:0;padding:0;border:0}
#convBonus .star-bonuses-title{display:none}
#convBonus .conv-cap{color:var(--rk,#b9a2ff)}
#convertItem{width:100%}
.conv-hint{margin:0;font-size:11.5px;line-height:1.4;color:#8fb8aa}
#convStatus{margin:0;font-size:13px;line-height:1.4;color:#ffd970}
#convStatus:empty{display:none}
/* Режимы окна: вкладки над столбцами; в «Пересборке» и «Заточке» панель показывает один предмет и список его бонусов для выбора */
.conv-modes{display:flex;gap:4px;padding:4px;margin:0 0 14px;border-radius:22px;background:#061214;border:1px solid #7fe6c222}
html body #converterDialog .conv-mode{flex:1;min-height:34px;padding:6px 14px;border:0!important;border-radius:999px!important;background:none!important;box-shadow:none!important;color:#8fb8aa!important;font-weight:700;font-size:13px;transition:background .2s,color .2s}
html body #converterDialog .conv-mode:hover{color:#e4f6ee!important;background:#0e2a2a!important}
html body #converterDialog .conv-mode.active{color:#062018!important;background:linear-gradient(135deg,#d4ff7a,#5fe6b6)!important;box-shadow:0 0 8px #9ff28f44!important}
.conv-stage:not([data-mode=convert]) #convSource,.conv-stage:not([data-mode=convert]) .conv-arrow{display:none}
.conv-balance{display:flex;justify-content:space-between;align-items:center;font-size:12.5px;color:#a9d4ff}
.conv-balance b{font-size:15px;color:#dcefff;text-shadow:0 0 8px #4f9dff88}
.conv-part{display:flex;gap:9px;align-items:flex-start;margin:0 0 4px;padding:6px 8px;border-radius:10px;border:1px solid transparent;cursor:pointer}
.conv-part:hover{background:#ffffff08}
.conv-part.selected{border-color:color-mix(in srgb,var(--rk,#b9a2ff) 60%,transparent);background:color-mix(in srgb,var(--rk,#b9a2ff) 10%,#081316)}
.conv-part.locked{cursor:default;opacity:.55}
.conv-part input{flex:none;margin:3px 0 0;accent-color:#a77bff}
.conv-part .star-bonus{flex:1;min-width:0;margin:0}
.conv-part em{display:block;margin:3px 0 0 30px;font-style:normal;font-size:11px;color:#ffd970}
.conv-price{margin:0;padding:8px 10px;border-radius:10px;background:#0a1a24;border:1px solid #6fb8ff44;font-size:12.5px;line-height:1.45;color:#cfe3d6}
.conv-price b{color:#dcefff}
.conv-stage.converting #convParts,.conv-stage.converting #convPrice{visibility:hidden}
.conv-worn{position:absolute;left:4px;bottom:4px;padding:0 5px;border-radius:999px;background:#a77bff;color:#140b22;font-size:9px;font-weight:800}
.conv-title{margin:0 0 8px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#6f9488}
.conv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:8px;max-height:min(62vh,560px);overflow:auto;padding:2px 4px 4px 2px}
.conv-empty{grid-column:1/-1;margin:14px 0;color:#8fb8aa;font-size:13px}
#converterDialog .inventory-cell.item-card{height:140px;min-height:140px;padding:8px 6px;justify-content:flex-start;gap:5px;border:1px solid color-mix(in srgb,var(--rc) 80%,transparent);border-radius:10px;background:radial-gradient(ellipse at 50% 30%,color-mix(in srgb,var(--rc) 18%,#0a1a1e),#061214);box-shadow:inset 0 0 12px #0008;transition:transform .12s,box-shadow .12s}
#converterDialog .inventory-cell.item-card img{width:54px;height:54px;object-fit:contain;flex:none}
#converterDialog .inventory-cell.item-card strong{font-size:11px;line-height:1.15;text-align:center;color:#e4f6ee}
#converterDialog .inventory-cell.item-card .item-rarity{font-size:8px;line-height:1.2;flex-shrink:0}
#converterDialog .conv-grid .inventory-cell.item-card:not(.done):hover{transform:translateY(-2px);box-shadow:inset 0 0 12px #0008,0 0 12px color-mix(in srgb,var(--rc) 55%,transparent)}
#converterDialog .inventory-cell.item-card.selected{outline:2px solid #a77bff;outline-offset:1px;box-shadow:inset 0 0 12px #0008,0 0 16px #a77bffaa!important}
#converterDialog .inventory-cell.item-card.done{cursor:default;filter:saturate(.8) brightness(.85)}
/* Анимация конвертации: слои эффектов поверх сцены (back — под слотами, front — над ними), гнёзда звёзд, искры, вспышка, кольцо, лучи */
.conv-fx{position:absolute;inset:0;overflow:hidden;border-radius:14px;pointer-events:none}
.conv-fx.back{z-index:0}.conv-fx.front{z-index:5}
.conv-fx>*{position:absolute}
.conv-stage>:not(.conv-fx){position:relative;z-index:1}
.conv-sockets{display:flex;gap:6px;font-size:22px;transform:translate(-50%,-50%)}
.conv-sockets i{display:block;width:1em;height:1em}
.conv-sockets svg{display:block;width:100%;height:100%;fill:#0a1518;stroke:#ffffff66;stroke-width:1.6;transition:fill .2s}
.conv-sockets i.lit svg{fill:var(--c,#fff);stroke:none;filter:drop-shadow(0 0 6px var(--c,#fff))}
.conv-pt{border-radius:50%}
.conv-flash{inset:0;opacity:0}
.conv-ring{width:70px;height:70px;margin:-35px 0 0 -35px;border-radius:50%;border:3px solid;opacity:0}
.conv-rays{width:420px;height:420px;margin:-210px 0 0 -210px;border-radius:50%;opacity:0;-webkit-mask-image:radial-gradient(circle,#000 18%,#0000 68%);mask-image:radial-gradient(circle,#000 18%,#0000 68%)}
.conv-stage.converting #convOddsBox{opacity:.45;transition:opacity .2s}
@media(max-width:760px){.conv-cols{grid-template-columns:1fr}.conv-stage{order:-1}}
/* Бонусы звёзд в подсказке предмета — «Шкала броска»: под каждым бонусом полоска, где выпавшее значение стоит между
   наименьшим и наибольшим возможным для этого числа звёзд */
.star-bonuses{margin:8px 0 2px;padding-top:8px;border-top:1px solid #7fe6c222}
.star-bonuses-title{margin-bottom:5px;font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--rk,#b9a2ff)}
.star-bonus{margin:7px 0}
.star-bonus-top{display:flex;gap:8px;align-items:baseline;font-size:12.5px;line-height:1.35;color:#cfe3d6}
.star-bonus-top i{flex:none;width:22px;font-style:normal;font-size:10.5px;font-weight:800;color:var(--rk,#b9a2ff);white-space:nowrap}
.star-bonus-top span{flex:1}
.star-bonus-top b{color:#fff;white-space:nowrap}
.star-bonus-bar{position:relative;height:7px;margin:4px 0 0 30px;border-radius:3px;background:#ffffff1c}
/* Три отметки (четверть, половина, три четверти) разрезают шкалу на отрезки; стрелка под пройденной отметкой горит цветом ранга */
.star-bonus-mark{position:absolute;top:-1px;bottom:-1px;width:4px;margin-left:-2px;background:#0a1a1e}
.star-bonus-mark::after{content:"";position:absolute;left:50%;top:calc(100% + 3px);margin-left:-5px;border:5px solid #0000;border-top:0;border-bottom:6px solid #4d5d58}
.star-bonus-mark.on::after{border-bottom-color:var(--rk,#b9a2ff);filter:drop-shadow(0 0 3px var(--rk,#b9a2ff))}
.star-bonus-bar u{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:linear-gradient(90deg,color-mix(in srgb,var(--rk,#b9a2ff) 45%,#0000),var(--rk,#b9a2ff));box-shadow:0 0 6px color-mix(in srgb,var(--rk,#b9a2ff) 60%,transparent)}
.star-bonus-lim{display:flex;justify-content:space-between;margin:11px 0 0 30px;font-size:9.5px;color:#6f9488}
`;
document.head.append(style);

// Кнопка в левом меню — под «Кузницей».
const openButton=document.createElement('button');
openButton.className='feature-button';openButton.id='openConverter';openButton.type='button';
openButton.setAttribute('aria-label','Конвертор экипировки');openButton.setAttribute('aria-haspopup','dialog');
openButton.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11a8 8 0 0 1 14-4.4M20 13a8 8 0 0 1-14 4.4"/><path d="M18.5 2.5v4.3h-4.3M5.5 21.500v-4.300h4.300"/><path d="m12 8.600 1 2.100 2.300.300-1.700 1.600.4 2.300-2-1.100-2 1.100.4-2.300L8.700 11l2.300-.3Z"/></svg><span class="feature-label">Конвертор экипировки</span>';
($('openAnvil')||$('openTalents')).after(openButton);

const dialog=document.createElement('dialog');
dialog.id='converterDialog';dialog.setAttribute('aria-labelledby','converterTitle');
dialog.innerHTML=`<div class="equipment-heading"><div><div class="talents-eyebrow">ПОДЗЕМЕЛЬЯ</div><h2 id="converterTitle">Конвертор экипировки</h2></div><button id="closeConverter" type="button" aria-label="Закрыть конвертор">×</button></div>
<div class="conv-modes" role="tablist" aria-label="Режим конвертора"><button type="button" class="conv-mode" data-mode="convert" role="tab">Конвертация</button><button type="button" class="conv-mode" data-mode="reroll" role="tab">Пересборка</button><button type="button" class="conv-mode" data-mode="sharpen" role="tab">Заточка</button></div>
<div class="conv-cols">
 <div class="conv-left"><h3 class="conv-title" id="convListTitle">Предметы в инвентаре</h3><div class="conv-grid" id="convGrid"></div></div>
 <div class="conv-stage"><div class="conv-fx back"></div>
  <div class="conv-pair"><div class="conv-slot" id="convSource"></div><div class="conv-arrow" aria-hidden="true">➜</div><div class="conv-slot result" id="convResult"></div></div>
  <div id="convOddsBox"><p class="conv-cap">Шансы рангов</p><div class="conv-bars" id="convOdds"></div></div>
  <div id="convBonus" hidden></div>
  <div class="conv-balance" id="convBalanceBox" hidden><span>Алмазы</span><b id="convBalance">0</b></div>
  <div id="convParts" hidden></div>
  <p class="conv-price" id="convPrice" hidden></p>
  <button id="convertItem" type="button" disabled>Конвертировать</button>
  <p class="conv-hint" id="convHint"></p>
  <p id="convStatus" role="status"></p>
 <div class="conv-fx front"></div></div>
</div>`;
document.body.append(dialog);
// Шансы рангов: звёзды цвета ранга, полоска по доле шанса и процент.
$('convOdds').innerHTML=STAR_WEIGHTS.map((w,i)=>`<div style="--c:${DUNGEON_RANK_COLORS[i]}"><span class="stars">${DUNGEON_STAR_SVG.repeat(i+1)}</span><u style="width:${Math.min(100,w*2)}%"></u><b>${w}%</b></div>`).join('');

// mode — открытая вкладка: 'convert', 'reroll' или 'sharpen'. busy — идёт анимация; runId обрывает её при закрытии окна.
// selParts — бонусы, отмеченные для пересборки (пусто — полная пересборка); sharpKey — бонус, выбранный для заточки.
let mode='convert',picked=null,lastResult=null,busy=false,runId=0,sharpKey=null;
const selParts=new Set();
const HINTS={convert:'Предмет можно будет надеть только в набор «Подземелья». Вернуть обратно нельзя.',
 reroll:'Без выбора заново выпадают число звёзд и все бонусы. Если отметить бонусы, пересобираются только они, а звёзды остаются; каждый отмеченный бонус удваивает цену.',
 sharpen:'Заточка поднимает выбранный бонус на 5% от его наибольшего значения, но не выше максимума. Чем ближе к максимуму, тем ниже шанс. При неудаче алмазы не возвращаются.'};
const BUTTONS={convert:'Конвертировать',reroll:'Пересобрать',sharpen:'Заточить'},LACK=' — <span style="color:#ff8f8f">не хватает алмазов</span>';
function rollStars(){let roll=Math.random()*STAR_WEIGHTS.reduce((a,b)=>a+b,0);for(let i=0;i<STAR_WEIGHTS.length;i++){roll-=STAR_WEIGHTS[i];if(roll<0)return i+1;}return 1;}
// Карточка как в инвентаре, но без меню действий: клик задаёт вызывающий.
function card(item){
 const cell=document.createElement('div');cell.className='inventory-cell item-card rarity-'+item.rarity.toLowerCase();cell.classList.toggle('primordial',!!item.primordial);cell.style.setProperty('--rc',itemColor(item));
 const label=document.createElement('span');label.className='item-rarity';label.textContent=itemRarityLabel(item);
 const image=document.createElement('img');image.src=item.image;image.alt='';image.loading='lazy';
 const name=document.createElement('strong');name.textContent=item.name;
 cell.append(label,image,name);addLevelPlate(cell,item);attachItemTooltip(cell,item);
 return cell;
}
function placeholder(html){const box=document.createElement('div');box.innerHTML=html;return box;}
// Под слотами в режиме конвертации: пока предмет не конвертирован — шансы рангов; после — выпавшие бонусы со шкалами.
function renderInfo(animate=false){
 const show=mode==='convert'&&!!lastResult&&!picked&&!busy,box=$('convBonus');
 $('convOddsBox').hidden=show||mode!=='convert';box.hidden=!show;box.replaceChildren();
 if(!show)return;
 const cap=document.createElement('p');cap.className='conv-cap';cap.textContent='Выпавшие бонусы';box.style.setProperty('--rk',dungeonRankColor(dungeonStars(lastResult)));
 box.append(cap,bonusView(lastResult)||'');
 if(animate&&settings.animations)box.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:320,easing:'ease-out'});
}
// Предметы для пересборки и заточки: предметы для подземелий из инвентаря и надетые в набор подземелий.
const workItems=()=>[...inventoryItems.filter(isDungeonItem),...Object.values(dungeonEquipped).filter(isDungeonItem)];
const wornInDungeon=item=>Object.values(dungeonEquipped).includes(item);
// Список бонусов выбранного предмета: в пересборке — галочки (можно несколько), в заточке — выбор одного.
function renderParts(){
 const box=$('convParts'),price=$('convPrice'),show=mode!=='convert'&&!!picked;
 box.hidden=!show;price.hidden=!show;box.replaceChildren();
 if(!show)return;
 const stars=dungeonStars(picked);box.style.setProperty('--rk',dungeonRankColor(stars));
 for(const line of bonusLines(picked)){
  const info=mode==='sharpen'?sharpenInfo(picked,line.key):null,locked=mode==='sharpen'&&(!info||info.max),chosen=mode==='reroll'?selParts.has(line.key):sharpKey===line.key;
  const row=document.createElement('label');row.className='conv-part'+(chosen?' selected':'')+(locked?' locked':'');row.dataset.key=line.key;
  const input=document.createElement('input');input.type=mode==='reroll'?'checkbox':'radio';input.name='convPart';input.checked=chosen;input.disabled=locked||busy;
  input.addEventListener('change',()=>{if(busy)return;if(mode==='reroll'){if(input.checked)selParts.add(line.key);else selParts.delete(line.key);}else sharpKey=line.key;$('convStatus').textContent='';renderStage();});
  const body=bonusRow(line);
  if(mode==='sharpen'){const note=document.createElement('em');note.textContent=!info?'Не затачивается':info.max?'Уже максимум':'Шанс успеха '+num(info.chance)+'%';body.append(note);}
  row.append(input,body);box.append(row);
 }
 // Цена и то, что произойдёт.
 if(mode==='reroll'){const keys=PART_KEYS.filter(key=>selParts.has(key)),cost=rerollPrice(picked,keys);
  price.innerHTML=(!keys.length?(cost==null?'У предмета 5 звёзд полной пересборки нет: отметь бонусы, которые нужно пересобрать.':'Полная пересборка — звёзды и все бонусы: <b>'+cost+' 💎</b>'):'Отмечено бонусов: '+keys.length+', звёзды не меняются: <b>'+cost+' 💎</b>')+(cost!=null&&diamonds<cost?LACK:'');}
 else{const info=sharpKey&&sharpenInfo(picked,sharpKey),line=sharpKey&&bonusLines(picked).find(l=>l.key===sharpKey);
  price.innerHTML=!info||!line?'Выбери бонус для заточки. Цена попытки: <b>'+SHARPEN_COST+' 💎</b>':info.max?'Этот бонус уже на максимуме.':line.text+': '+line.format(info.value)+' → <b>'+line.format(info.next)+'</b> · шанс '+num(info.chance)+'% · <b>'+SHARPEN_COST+' 💎</b>'+(diamonds<SHARPEN_COST?LACK:'');}
}
// Можно ли нажать кнопку в нынешнем режиме.
function canAct(){
 if(busy||!picked)return false;
 if(mode==='convert')return true;
 if(mode==='reroll'){const cost=rerollPrice(picked,PART_KEYS.filter(key=>selParts.has(key)));return cost!=null&&diamonds>=cost;}
 const info=sharpKey&&sharpenInfo(picked,sharpKey);return !!info&&!info.max&&diamonds>=SHARPEN_COST;
}
function renderStage(){
 const source=$('convSource'),result=$('convResult'),panel=dialog.querySelector('.conv-stage');
 panel.dataset.mode=mode;
 dialog.querySelectorAll('.conv-mode').forEach(tab=>{const on=tab.dataset.mode===mode;tab.classList.toggle('active',on);tab.setAttribute('aria-selected',String(on));});
 $('convBalanceBox').hidden=mode==='convert';$('convBalance').textContent=formatAmount(diamonds)+' 💎';$('convHint').textContent=HINTS[mode];$('convertItem').textContent=BUTTONS[mode];
 if(mode==='convert'){
  if(picked&&!inventoryItems.includes(picked))picked=null;
  source.replaceChildren(picked?card(picked):placeholder('Выбери предмет<small>в списке</small>'));
  if(lastResult&&!picked)result.replaceChildren(card(lastResult));
  else result.replaceChildren(placeholder('<span class="conv-unknown">★ ?</span><small>ранг выпадет при конвертации</small>'));
 }else{
  if(picked&&!workItems().includes(picked))picked=null;
  // Выбранные бонусы, которых у предмета нет, сбрасываются.
  const keys=picked?bonusLines(picked).map(line=>line.key):[];for(const key of [...selParts])if(!keys.includes(key))selParts.delete(key);if(sharpKey&&!keys.includes(sharpKey))sharpKey=null;
  result.replaceChildren(picked?card(picked):placeholder('Выбери предмет<small>в списке</small>'));
 }
 renderParts();$('convertItem').disabled=!canAct();renderInfo();
}
function renderGrid(){
 const grid=$('convGrid'),converting=mode==='convert';grid.replaceChildren();
 $('convListTitle').textContent=converting?'Предметы в инвентаре':'Предметы для подземелий';
 // Конвертация: сначала то, что можно конвертировать, потом уже готовые предметы (их ранги видны по звёздам). Остальные режимы: только предметы для подземелий.
 const order=item=>(isDungeonItem(item)?1:0),items=converting?sortItemsForView(inventoryItems.filter(Boolean)).map((item,i)=>[item,i]).sort(([a,i],[b,j])=>order(a)-order(b)||i-j).map(([item])=>item):sortItemsForView(workItems());
 if(!items.length){const empty=document.createElement('p');empty.className='conv-empty';empty.textContent=converting?'В инвентаре нет предметов. Надетые предметы сначала нужно снять.':'Предметов для подземелий пока нет. Сначала конвертируй предмет на вкладке «Конвертация».';grid.append(empty);return;}
 for(const item of items){
  const cell=card(item),done=converting&&isDungeonItem(item);
  cell.classList.toggle('done',done);cell.classList.toggle('selected',item===picked);
  if(!converting&&wornInDungeon(item)){const worn=document.createElement('span');worn.className='conv-worn';worn.textContent='надет';cell.append(worn);}
  if(!done){
   cell.tabIndex=0;cell.setAttribute('role','button');cell.setAttribute('aria-pressed',String(item===picked));
   const pick=()=>{if(busy)return;picked=picked===item?null:item;lastResult=null;selParts.clear();sharpKey=null;$('convStatus').textContent='';hideItemTooltip(true);renderStage();renderGrid();};
   cell.addEventListener('click',pick);cell.addEventListener('keydown',e=>{if(e.key==='Enter'||e.code==='Space'){e.preventDefault();pick();}});
  }
  grid.append(cell);
 }
}
function render(){renderStage();renderGrid();}
dialog.querySelector('.conv-modes').addEventListener('click',event=>{const tab=event.target.closest('.conv-mode');if(!tab||busy||tab.dataset.mode===mode)return;mode=tab.dataset.mode;picked=null;lastResult=null;selParts.clear();sharpKey=null;$('convStatus').textContent='';hideItemTooltip(true);render();});
// ── Бонусы звёзд ──
// Предмет с N звёздами получает бонусы всех звёзд от 1-й до N-й; значения выпадают при конвертации и хранятся в item.starBonus.
//  1★ урон предмета +10–20% (при 5★ — +20–50%) или эффективность самоцветов в этом предмете +5–25% (при 5★ — +25–100%),
//     если у предмета есть гнёзда; 2★ одна случайная вторичная характеристика предмета +5–25% (при 5★ — +25–100%);
//  3★ эффективность одного случайного навыка +25–50% (при 5★ — +50–100%); 4★ эффективность навыков одного типа +10–25% (при 5★ — +20–50%);
//  5★ один уникальный эффект из UNIQUES. Диапазон растёт равномерно от своей первой звезды до 5★.
// Всё действует только в подземелье (предмет для подземелий надет только там); бонусы с разных предметов складываются.
const SKILL_NAMES=['Скоростная атака','Мощный удар','Меткий выстрел','Точный разрез','Вихрь','Фантомный клинок','Теневой обстрел','Неистовая ярость','Снайперский выстрел','Град стрел','Метка охотника','Искусный вор','Огненный шар','Острошип','Грозовое облако','Круг арканы','Ледяная глыба','Магическое усиление'];// порядок — индекс навыка (skillPower)
const SKILL_TYPES=['melee','melee','ranged','melee','melee','melee','ranged','melee','ranged','ranged','ranged','ranged','magic','magic','magic','magic','magic','magic'];// тип навыка — как категория в древе талантов
// Навыки, которые выпадают 3-й звездой. «Искусного вора» (11) среди них нет: он увеличивает золото, а в подземелье его не дают.
const STAR_SKILLS=SKILL_NAMES.map((_,i)=>i).filter(i=>i!==11);
const TYPE_NAMES={melee:'ближнего боя',ranged:'дальнего боя',magic:'магии'};
const DAMAGE_KEYS=['damage','damageBonus','damagePercent'],OTHER_KEYS=['critChance','critDamage','attackSpeed','maxMana','manaRegen','goldBonus'];
const STAR_RANGES={damage:{from:1,low:[10,20],high:[20,50]},gems:{from:1,low:[5,25],high:[25,100]},stats:{from:1,low:[5,25],high:[25,100]},skill:{from:3,low:[25,50],high:[50,100]},type:{from:4,low:[10,25],high:[20,50]}};
// Диапазоны раньше были другими. BONUS_VERSION помечает бонусы с нынешними; значения прежних версий
// переносятся один раз (migrateBonus): та же доля шкалы, но в новых границах.
const BONUS_VERSION=3,OLD_RANGES={
 1:{damage:{from:1,low:[5,25],high:[25,100]},skill:{from:3,low:[50,250],high:[100,500]},type:{from:4,low:[50,250],high:[100,500]}},// без метки версии
 2:{damage:{from:1,low:[5,25],high:[25,100]},skill:{from:3,low:[25,100],high:[50,200]},type:{from:4,low:[25,100],high:[50,200]}}};
const UNIQUES={armor:{range:[5,25],digits:0},hpCut:{range:[.1,.5],digits:2},freeMana:{range:[2.5,5],digits:1},sockets:{range:[1,2],digits:0}};
const rangeAt=(r,stars)=>{const t=Math.max(0,Math.min(1,(stars-r.from)/(DUNGEON_STAR_MAX-r.from)));return [r.low[0]+(r.high[0]-r.low[0])*t,r.low[1]+(r.high[1]-r.low[1])*t];};
function starRange(kind,stars){return rangeAt(STAR_RANGES[kind],stars);}
const rollIn=([lo,hi],digits=0)=>Number((lo+Math.random()*(hi-lo)).toFixed(digits)),pickOne=list=>list[Math.floor(Math.random()*list.length)];
const PART_KEYS=['damage','stats','skill','type','unique'];// бонусы по порядку звёзд: i-й появляется с (i+1)-й звезды
const whole=([lo,hi])=>[Math.round(lo),Math.round(hi)];// значения 1–4-й звёзд выпадают целыми — и границы у них целые
const hasPart=(bonus,key)=>key==='damage'||bonus[key]!=null;
const partValue=(bonus,key)=>key==='damage'||key==='stats'?bonus[key]:key==='unique'?bonus.unique.value:bonus[key].pct;
function setPartValue(bonus,key,value){if(key==='damage'||key==='stats')bonus[key]=value;else if(key==='unique')bonus.unique.value=value;else bonus[key].pct=value;}
// 1-я звезда — урон предмета или (damageKind:'gems') эффективность самоцветов в нём; значение в обоих случаях лежит в bonus.damage.
const rangeKind=(bonus,key)=>key==='damage'&&bonus.damageKind==='gems'?'gems':key;
// Границы значения бонуса у этого предмета: по числу звёзд, у уникального эффекта — свои.
function partRange(bonus,key){return key==='unique'?UNIQUES[bonus.unique.id].range:whole(starRange(rangeKind(bonus,key),bonus.stars));}
// Характеристики, из которых выбирает 2-я звезда: вторичные, что есть на предмете (золото за убийство в подземелье не действует и не выпадает);
// если вторичных нет — урон предмета.
const onItem=(item,keys)=>keys.filter(key=>item[key]>0);
function starStatKeys(item){const other=onItem(item,OTHER_KEYS.filter(key=>key!=='goldBonus'));if(other.length)return other;const damage=onItem(item,DAMAGE_KEYS);return damage.length?damage:['damagePercent'];}
// Гнёзда предмета, только что созданного и ещё не прошедшего persistLoot, выпадают здесь.
function hasSockets(item){if(!Array.isArray(item.sockets)&&window.gems?.rollSockets)item.sockets=window.gems.rollSockets(item);return !!item.sockets?.length;}
// Гнёзда от уникального эффекта снимаются с конца; камни из них возвращаются в запас.
function dropExtraSockets(item){
 const extra=Number.isInteger(item.extraSockets)?item.extraSockets:0;if(extra<=0)return;
 const sockets=Array.isArray(item.sockets)?item.sockets:[];for(const gem of sockets.splice(Math.max(0,sockets.length-extra)))if(gem)window.gems?.addStock?.(gem);
 delete item.extraSockets;
}
// Бросок одного бонуса: значение и то, к чему он относится (урон или самоцветы, характеристика, навык, тип, эффект).
function rollPart(item,bonus,key){
 const stars=bonus.stars;
 if(key==='damage'){
  if(hasSockets(item)&&(!onItem(item,DAMAGE_KEYS).length||Math.random()<.5))bonus.damageKind='gems';else delete bonus.damageKind;
  bonus.damage=rollIn(whole(starRange(rangeKind(bonus,key),stars)));
 }
 else if(key==='stats'){bonus.statKey=pickOne(starStatKeys(item));bonus.stats=rollIn(whole(starRange('stats',stars)));}
 else if(key==='skill')bonus.skill={index:pickOne(STAR_SKILLS),pct:rollIn(whole(starRange('skill',stars)))};
 else if(key==='type')bonus.type={kind:pickOne(Object.keys(TYPE_NAMES)),pct:rollIn(whole(starRange('type',stars)))};
 else if(key==='unique'){
  dropExtraSockets(item);
  const id=pickOne(Object.keys(UNIQUES)),u=UNIQUES[id];bonus.unique={id,value:id==='sockets'?u.range[0]+Math.floor(Math.random()*(u.range[1]-u.range[0]+1)):rollIn(u.range,u.digits)};
  // Дополнительные гнёзда появляются на предмете сразу; лимит типа для них поднимает gems.js (item.extraSockets).
  if(id==='sockets'){item.extraSockets=bonus.unique.value;item.sockets=[...(Array.isArray(item.sockets)?item.sockets:[]),...Array(bonus.unique.value).fill(null)];}
 }
}
function rollStarBonus(item){
 dropExtraSockets(item);
 const stars=dungeonStars(item),bonus={stars,v:BONUS_VERSION};item.starBonus=bonus;
 PART_KEYS.forEach((key,i)=>{if(stars>=i+1)rollPart(item,bonus,key);});
 return bonus;
}
// Бонусы предмета; у конвертированного раньше предмета без бонусов они выпадают при первом обращении.
function bonusOf(item){
 if(!isDungeonItem(item))return null;const b=item.starBonus;
 if(!(b&&typeof b==='object'&&b.stars===dungeonStars(item)&&Number.isFinite(b.damage)))return rollStarBonus(item);
 if(b.v!==BONUS_VERSION)migrateBonus(b,item);
 // Предмет мог измениться (кузница, колесо): если характеристики больше нет, бонус переходит на первую подходящую.
 if(b.stats!=null&&!(item[b.statKey]>0))b.statKey=starStatKeys(item)[0];
 return b;
}
function migrateBonus(b,item){
 const old=OLD_RANGES[b.v]||OLD_RANGES[1];
 for(const key of ['damage','skill','type']){
  if(!hasPart(b,key))continue;const was=partValue(b,key);if(!Number.isFinite(was))continue;
  const [oldLo,oldHi]=whole(rangeAt(old[key],b.stars)),[lo,hi]=whole(starRange(key,b.stars)),share=Math.max(0,Math.min(1,(was-oldLo)/(oldHi-oldLo))),value=lo+share*(hi-lo);
  setPartValue(b,key,Number.isInteger(was)?Math.round(value):Number(value.toFixed(2)));// заточенные значения остаются дробными
 }
 // 2-я звезда раньше усиливала все вторичные характеристики: теперь одну случайную из них, значение прежнее.
 if(b.stats!=null&&!b.statKey)b.statKey=pickOne(starStatKeys(item));
 b.v=BONUS_VERSION;
}
// 1-я и 2-я звёзды: увеличенная копия характеристик предмета (flat — характеристики 1-го уровня).
function boost(flat,item){
 const b=bonusOf(item);if(!b)return flat;const result={...flat};
 // 1-я звезда (если не самоцветы) и 2-я могут попасть в одну характеристику — проценты складываются.
 const pct={};if(b.damageKind!=='gems')for(const key of DAMAGE_KEYS)pct[key]=b.damage;if(b.stats!=null)pct[b.statKey]=(pct[b.statKey]||0)+b.stats;
 for(const [key,p] of Object.entries(pct))if(Number.isFinite(result[key]))result[key]=Number((result[key]*(1+p/100)).toFixed(2));
 return result;
}
// Множитель самоцветов в предмете: 1-я звезда «Эффективность самоцветов» (зовёт gems.js).
function gemFactor(item){const b=item&&bonusOf(item);return b?.damageKind==='gems'?1+b.damage/100:1;}
// Суммы по надетым предметам. Вне подземелья надет основной набор, в нём предметов для подземелий нет — суммы равны нулю.
const wornBonuses=()=>wornItems().map(bonusOf).filter(Boolean),uniqueSum=id=>wornBonuses().reduce((sum,b)=>sum+(b.unique?.id===id?b.unique.value:0),0);
function skillFactor(i){let pct=0;for(const b of wornBonuses()){if(b.skill?.index===i)pct+=b.skill.pct;if(b.type&&SKILL_TYPES[i]===b.type.kind)pct+=b.type.pct;}return 1+pct/100;}
const num=value=>Number(value).toLocaleString('ru-RU',{maximumFractionDigits:3});
// Строки бонусов: ключ, номер звезды, текст, значение, границы диапазона и доля значения в нём (share 0…1); format — число в виде строки бонуса.
function bonusLines(item){
 const b=bonusOf(item);if(!b)return [];
 const line=(key,star,text,sign='+',suffix='%')=>{const value=partValue(b,key),[lo,hi]=partRange(b,key),format=v=>sign+num(v)+suffix;return {key,star,text,raw:value,lo,hi,format,value:format(value),low:format(lo),high:format(hi),share:hi>lo?Math.max(0,Math.min(1,(value-lo)/(hi-lo))):1};};
 const lines=[line('damage',1,b.damageKind==='gems'?'Эффективность самоцветов':'Урон предмета')];
 if(b.stats!=null)lines.push(line('stats',2,'Характеристика «'+(ITEM_STAT_SPECS.find(s=>s[0]===b.statKey)?.[1]||b.statKey)+'»'));
 if(b.skill)lines.push(line('skill',3,'Навык «'+SKILL_NAMES[b.skill.index]+'»'));
 if(b.type)lines.push(line('type',4,'Навыки '+TYPE_NAMES[b.type.kind]));
 if(b.unique){const id=b.unique.id;lines.push({unique:true,...(id==='armor'?line('unique',5,'Урон по броне'):id==='hpCut'?line('unique',5,'Базовый удар снимает от текущего здоровья врага',''):id==='freeMana'?line('unique',5,'Шанс не потратить ману на навык',''):line('unique',5,'Гнёзда для самоцветов','+',''))});}
 return lines;
}
// Одна строка бонуса со шкалой — для подсказки и для панели конвертора. На шкале три отметки SCALE_MARKS со стрелками под ними.
const SCALE_MARKS=[.25,.5,.75];
function bonusRow(line){
 const row=document.createElement('div');row.className='star-bonus';
 const top=document.createElement('div');top.className='star-bonus-top';const mark=document.createElement('i');mark.textContent=line.star+'★';const text=document.createElement('span');text.textContent=line.text;const value=document.createElement('b');value.textContent=line.value;top.append(mark,text,value);
 const bar=document.createElement('div');bar.className='star-bonus-bar';const fill=document.createElement('u');fill.style.width=Math.max(4,Math.round(line.share*100))+'%';bar.append(fill);
 for(const at of SCALE_MARKS){const mark=document.createElement('span');mark.className='star-bonus-mark'+(line.share>=at?' on':'');mark.style.left=at*100+'%';bar.append(mark);}
 const limits=document.createElement('div');limits.className='star-bonus-lim';const low=document.createElement('span');low.textContent=line.low;const high=document.createElement('span');high.textContent=line.high;limits.append(low,high);
 row.append(top,bar,limits);return row;
}
function bonusView(item){
 const lines=bonusLines(item);if(!lines.length)return null;
 const box=document.createElement('div');box.className='star-bonuses';box.style.setProperty('--rk',dungeonRankColor(dungeonStars(item)));
 const title=document.createElement('div');title.className='star-bonuses-title';title.textContent='Бонусы звёзд · только в подземелье';box.append(title);
 for(const line of lines)box.append(bonusRow(line));
 return box;
}

// ── Пересборка и заточка (за алмазы) ──
// Пересборка без выбора: заново выпадают число звёзд и все бонусы; цена REROLL_COST по нынешнему числу звёзд, для 5★ её нет.
// Пересборка с выбором: заново выпадают только отмеченные бонусы, звёзды остаются; цена REROLL_COST × 2 за каждый отмеченный бонус.
// Заточка: выбранный бонус +SHARPEN_STEP от его максимума (не выше максимума) за SHARPEN_COST; шанс успеха падает к максимуму:
// 100% на минимуме, 25% в середине шкалы, 1% — когда после заточки бонус станет максимальным. Гнёзда не затачиваются.
const REROLL_COST=[0,1,3,10,25,50],SHARPEN_COST=25,SHARPEN_STEP=.05;
function rerollPrice(item,keys=[]){const stars=dungeonStars(item);if(!keys.length)return stars>=DUNGEON_STAR_MAX?null:REROLL_COST[stars];return REROLL_COST[stars]*2**keys.length;}
// Сама пересборка, без оплаты: её списывает кнопка.
function reroll(item,keys=[]){
 if(!isDungeonItem(item))return false;
 if(!keys.length){if(dungeonStars(item)>=DUNGEON_STAR_MAX)return false;item.stars=rollStars();rollStarBonus(item);}
 else{const bonus=bonusOf(item);for(const key of keys)if(hasPart(bonus,key))rollPart(item,bonus,key);}
 persistLoot();return true;
}
// Что даст заточка бонуса: нынешнее и новое значение и шанс успеха; null — бонус не затачивается.
function sharpenInfo(item,key){
 const bonus=bonusOf(item);if(!bonus||!hasPart(bonus,key)||key==='unique'&&bonus.unique.id==='sockets')return null;
 const [lo,hi]=partRange(bonus,key),value=partValue(bonus,key),step=hi*SHARPEN_STEP,next=Number(Math.min(hi,value+step).toFixed(3));
 if(value>=hi)return {value,next:value,chance:0,max:true};
 let chance=1;// после заточки будет максимум
 if(next<hi){const share=(value-lo)/(hi-lo),last=(hi-step-lo)/(hi-lo);// last — доля, с которой следующий шаг уже упирается в максимум
  chance=share<=0?100:share<=.5?100*.25**(share/.5):25*(1/25)**((share-.5)/Math.max(1e-6,last-.5));}
 return {value,next,chance:Math.max(1,Math.min(100,Number(chance.toFixed(1)))),max:false};
}
// Попытка заточки, без оплаты. Возвращает итог с полем success.
function sharpen(item,key){
 const info=sharpenInfo(item,key);if(!info||info.max)return null;
 const success=Math.random()*100<info.chance;if(success){setPartValue(bonusOf(item),key,info.next);persistLoot();}
 return {...info,success};
}
window.starBonuses={of:bonusOf,boost,gems:gemFactor,lines:bonusLines,view:bonusView,reroll,rerollPrice,sharpen,sharpenInfo,REROLL_COST,SHARPEN_COST,skill:skillFactor,armor:()=>uniqueSum('armor'),hpCut:()=>uniqueSum('hpCut'),freeCast:()=>{const chance=uniqueSum('freeMana');return chance>0&&Math.random()*100<chance;},SKILL_NAMES,SKILL_TYPES,STAR_SKILLS,STAR_RANGES,UNIQUES};
// Предметы, конвертированные до появления бонусов, получают их один раз при загрузке; бонусы прежних диапазонов тогда же пересчитываются.
{let changed=false;for(const item of [...inventoryItems,...allWornItems()])if(isDungeonItem(item)&&(!item.starBonus||item.starBonus.v!==BONUS_VERSION)){bonusOf(item);changed=true;}if(changed)persistLoot();}

// Сама конвертация: без окна и подтверждения — их добавляет кнопка.
function convert(item){
 if(!item||isDungeonItem(item)||!inventoryItems.includes(item))return 0;
 item.dungeonType=true;item.stars=rollStars();rollStarBonus(item);persistLoot();
 return item.stars;
}
$('convertItem').addEventListener('click',async()=>{
 if(busy)return;
 if(mode==='reroll')return rerollClick();
 if(mode==='sharpen')return sharpenClick();
 const item=picked;if(!item)return;
 const ok=await gameConfirm({title:'Конвертировать предмет?',text:confirmItemName(item)+' станет предметом для подземелий: надеть его можно будет только в наборе «Подземелья».',warn:'Вернуть предмет обратно нельзя.',item,ok:'Конвертировать'});
 if(!ok)return;
 const stars=convert(item);if(!stars)return;
 $('convStatus').textContent='';
 // Список не перерисовывается до конца анимации: иначе звёзды на карточке выдали бы ранг раньше времени.
 if(settings.animations)await playReveal(item,stars);
 if(!dialog.open)return;
 picked=null;lastResult=item;renderGrid();if(!settings.animations)renderStage();else{$('convSource').replaceChildren(placeholder('Выбери предмет<small>в списке</small>'));$('convertItem').disabled=true;renderInfo(true);}
 $('convStatus').textContent='«'+item.name+'» — теперь предмет для подземелий. Ранг: '+'★'.repeat(stars)+'.';
 if($('inventoryDialog').open)openInventoryForSlot(inventorySlot);
});

// Короткая подсветка строки бонуса: зелёная при успехе, красная с дрожью при неудаче.
function flashPart(key,good){
 const row=$('convParts').querySelector('.conv-part[data-key="'+key+'"]');if(!row||!settings.animations)return;
 const color=good?'#6fdc6b':'#ff6b6b';row.animate([{background:color+'55',boxShadow:'0 0 14px '+color},{background:'transparent',boxShadow:'0 0 0 transparent'}],{duration:700,easing:'ease-out'});
 if(!good)row.animate([{transform:'translateX(0)'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'translateX(-3px)'},{transform:'translateX(0)'}],{duration:280});
}
async function rerollClick(){
 const item=picked;if(!item)return;
 const keys=PART_KEYS.filter(key=>selParts.has(key)),price=rerollPrice(item,keys);if(price==null||diamonds<price)return;
 if(!keys.length){const ok=await gameConfirm({title:'Пересобрать предмет?',text:'У '+confirmItemName(item)+' заново выпадут число звёзд и все бонусы.',warn:'Нынешние звёзды и бонусы будут потеряны.',item,price,ok:'Пересобрать'});if(!ok||diamonds<price)return;}
 addDiamonds(-price);if(!reroll(item,keys))return;
 $('convStatus').textContent='';
 if(!keys.length){
  // Как и при конвертации, список не перерисовывается до конца анимации, чтобы звёзды не выдали ранг.
  selParts.clear();if(settings.animations)await playReveal(item,dungeonStars(item));
  if(!dialog.open)return;
  render();$('convStatus').textContent='«'+item.name+'» пересобран. Ранг: '+'★'.repeat(dungeonStars(item))+'.';
 }else{
  render();keys.forEach(key=>flashPart(key,true));$('convStatus').textContent='Пересобрано бонусов: '+keys.length+'.';
 }
}
function sharpenClick(){
 const item=picked,key=sharpKey;if(!item||!key)return;
 const before=sharpenInfo(item,key);if(!before||before.max||diamonds<SHARPEN_COST)return;
 addDiamonds(-SHARPEN_COST);const result=sharpen(item,key);if(!result)return;
 const line=bonusLines(item).find(l=>l.key===key);
 render();flashPart(key,result.success);
 $('convStatus').textContent=result.success?'Успех: '+line.text+' — теперь '+line.value+'.':'Не удалось: '+line.text+' — без изменений.';
}

// ── Анимация «Зажигание звёзд» ──
// Поверх результата — пять пустых гнёзд. Звёзды пробуют загореться по одной, каждая следующая дольше; где очередная гаснет,
// там и ранг (ожидание 1,6–2,8 с, растёт с рангом). Финал — вспышка, кольцо и искры цвета ранга: с 3-го ранга толчок,
// с 4-го лучи, на 5-м вторая волна и встряска сцены. Сам предмет к этому моменту уже конвертирован и сохранён.
const stage=dialog.querySelector('.conv-stage'),fxBack=stage.querySelector('.conv-fx.back'),fxFront=stage.querySelector('.conv-fx.front');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms)),rnd=(a,b)=>a+Math.random()*(b-a);
// Конец анимации или её расчётное время — что наступит раньше: в скрытой вкладке анимации стоят, и ожидание не должно зависнуть.
const finished=animation=>Promise.race([animation.finished.catch(()=>{}),sleep((Number(animation.effect?.getComputedTiming().endTime)||0)+150)]);
const fxEl=(cls,layer,css)=>{const node=document.createElement('div');node.className=cls;if(css)node.style.cssText=css;layer.append(node);return node;};
// Центр элемента в координатах сцены (с поправкой на масштаб окна).
function posOf(node){const s=stage.getBoundingClientRect(),r=node.getBoundingClientRect(),k=stage.offsetWidth/s.width||1;return {x:(r.left-s.left+r.width/2)*k,y:(r.top-s.top+r.height/2)*k};}
function burst(color,n,dist,at,size=5,dur=750){
 for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,d=dist*rnd(.45,1.2),s=size*rnd(.6,1.3),p=fxEl('conv-pt',fxFront,`left:${at.x}px;top:${at.y}px;width:${s}px;height:${s}px;background:${color};box-shadow:0 0 6px ${color}`);
  finished(p.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:`translate(calc(-50% + ${Math.cos(a)*d}px),calc(-50% + ${Math.sin(a)*d}px)) scale(.2)`,opacity:0}],{duration:dur*rnd(.7,1.3),easing:'cubic-bezier(.1,.7,.3,1)'})).then(()=>p.remove());}
}
function flash(color,power,at){const f=fxEl('conv-flash',fxFront,`background:radial-gradient(circle at ${at.x}px ${at.y}px,${color},#0000 45%)`);finished(f.animate([{opacity:0},{opacity:power,offset:.2},{opacity:0}],{duration:520})).then(()=>f.remove());}
function ring(color,scale,at,dur=620){const r=fxEl('conv-ring',fxFront,`left:${at.x}px;top:${at.y}px;border-color:${color};box-shadow:0 0 12px ${color}`);finished(r.animate([{transform:'scale(.4)',opacity:1},{transform:`scale(${scale})`,opacity:0}],{duration:dur,easing:'cubic-bezier(.1,.6,.3,1)'})).then(()=>r.remove());}
function rays(color,at){const r=fxEl('conv-rays',fxBack,`left:${at.x}px;top:${at.y}px;background:repeating-conic-gradient(from 0deg,${color} 0 7deg,#0000 7deg 22deg)`);finished(r.animate([{opacity:0,transform:'rotate(0) scale(.6)'},{opacity:.75,transform:'rotate(40deg) scale(1)',offset:.25},{opacity:0,transform:'rotate(130deg) scale(1.1)'}],{duration:1700,easing:'ease-out'})).then(()=>r.remove());}
function shake(node,amp,dur){const frames=[];for(let i=0;i<=10;i++)frames.push({transform:i===10?'translate(0,0)':`translate(${rnd(-amp,amp).toFixed(1)}px,${rnd(-amp,amp).toFixed(1)}px)`});return finished(node.animate(frames,{duration:dur,composite:'add'}));}
function stopReveal(){runId++;busy=false;stage.classList.remove('converting');fxBack.replaceChildren();fxFront.replaceChildren();}
async function playReveal(item,rank){
 const id=++runId,alive=()=>id===runId&&dialog.open,color=DUNGEON_RANK_COLORS[rank-1],result=$('convResult');
 busy=true;$('convertItem').disabled=true;stage.classList.add('converting');renderInfo();fxBack.replaceChildren();fxFront.replaceChildren();hideItemTooltip(true);
 $('convSource').replaceChildren(placeholder('Идёт<small>конвертация…</small>'));
 // Пока идёт ожидание, в результате лежит карточка без звёзд.
 const plain=card({...item,dungeonType:false});result.replaceChildren(plain);
 try{
  await sleep(30);if(!alive())return;
  const at=posOf(result),row=fxEl('conv-sockets',fxFront,`left:${at.x}px;top:${at.y}px`),sockets=[];
  for(let i=0;i<DUNGEON_STAR_MAX;i++){const socket=document.createElement('i');socket.innerHTML=DUNGEON_STAR_SVG;row.append(socket);sockets.push(socket);}
  row.animate([{opacity:0},{opacity:1}],{duration:250});plain.animate([{filter:'brightness(1)'},{filter:'brightness(.4)'}],{duration:300,fill:'forwards'});
  await sleep(350);
  for(let i=0;i<sockets.length&&alive();i++){const socket=sockets[i];
   await finished(socket.animate([{transform:'scale(1)'},{transform:'scale(1.3)'},{transform:'scale(.9)'},{transform:'scale(1.25)'},{transform:'scale(1)'}],{duration:220+i*25}));
   if(!alive())return;
   if(i>=rank){socket.animate([{opacity:1},{opacity:.2}],{duration:250,fill:'forwards'});burst('#5b6672',4,14,posOf(socket),3,400);break;}
   socket.classList.add('lit');socket.animate([{transform:'scale(1.8)'},{transform:'scale(1)'}],{duration:220,easing:'ease-out'});burst('#fff',5,22,posOf(socket),3,450);
   await sleep(80);}
  if(!alive())return;
  await sleep(220);row.style.setProperty('--c',color);await sleep(260);
  await finished(row.animate([{opacity:1,transform:'translate(-50%,-50%) scale(1)'},{opacity:0,transform:'translate(-50%,-50%) scale(.3)'}],{duration:240,easing:'ease-in',fill:'forwards'}));
  if(!alive())return;row.remove();
  // Финал: настоящая карточка со звёздами и эффекты, сила которых зависит от ранга.
  const done=card(item);result.replaceChildren(done);
  flash(color,.3+rank*.11,at);ring(color,2+rank*.4,at);burst(color,5+rank*7,45+rank*20,at);
  if(rank>=3)shake(done,rank,260);
  if(rank>=4)rays(color,at);
  if(rank===5){setTimeout(()=>{if(!alive())return;ring('#fff',4.6,at,800);burst('#fff8dc',22,150,at,4,1100);},160);shake(stage,6,480);}
  done.querySelectorAll('.dungeon-stars svg').forEach((star,i)=>star.animate([{transform:'scale(0)'},{transform:'scale(1.7)',offset:.6},{transform:'scale(1)'}],{duration:280,delay:i*90,fill:'backwards'}));
  await sleep(200+rank*90);
 }finally{if(id===runId){busy=false;stage.classList.remove('converting');}}
}
// Число алмазов меняется не только здесь (админ-панель, будущие награды): открытая панель обновляет баланс, цену и кнопку.
const baseAddDiamonds=addDiamonds;
addDiamonds=function(...args){const result=baseAddDiamonds.apply(this,args);if(dialog.open&&!busy)renderStage();return result;};
window.addDiamonds=addDiamonds;
function open(){stopReveal();picked=null;lastResult=null;selParts.clear();sharpKey=null;$('convStatus').textContent='';render();if(!dialog.open)dialog.showModal();}
openButton.addEventListener('click',open);
$('closeConverter').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{stopReveal();hideItemTooltip(true);});
window.gearConverter={open,convert,STAR_WEIGHTS};
})();
