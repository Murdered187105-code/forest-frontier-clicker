// Админ-панель: боковое окно с вкладками, которое не закрывает игру. Открывается кнопкой «⌘ Админ» и клавишей F1.
// Прежнее окно #adminPanel остаётся в разметке скрытым: модули по-прежнему дописывают в него свои кнопки, а эта панель
// либо нажимает их (открытие навыков, редакторы, ключи подземелья), либо делает то же самое напрямую.
// Вкладки: Ресурсы, Предметы, Навыки, Бой, Подземелье, Сохранения, Редакторы, Журнал.
// Журнал и отмена: перед каждым действием панели снимается копия всего прогресса (ключи forest-frontier-* из localStorage);
// «Отменить последнее» возвращает копию и перезагружает страницу. Копия подставляется в самом начале index.html
// (ключ ff-admin-restore в sessionStorage) — раньше, чем игра читает сохранение.
// Сохранения: ячейки лежат в forest-frontier-admin-saves-v1 (в копии и отмену не входят), файлы — того же вида, что saves/*.json.
(()=>{
if(typeof ADMIN_PANEL!=='undefined'&&!ADMIN_PANEL||window.IS_PUBLIC_SITE)return;
const PREFIX='forest-frontier-',SLOTS_KEY='forest-frontier-admin-saves-v1',RESTORE_KEY='ff-admin-restore',LOG_KEY='ff-admin-log',UNDO_KEY='ff-admin-undo',VIEW_KEY='ff-admin-view';
const MAX_SLOTS=6,MAX_UNDO=5,MAX_LOG=60,MAX_RESULTS=30;
const UNLOCK_IDS=['adminUnlockRapid','adminUnlockPower','adminUnlockAim','adminUnlockCut','adminUnlockSpin','adminUnlockPhantom','adminUnlockPowerShot','adminUnlockRage','adminUnlockSniper','adminUnlockArrowRain','adminUnlockHunterMark','adminUnlockThief','adminUnlockFireball','adminUnlockThornspike','adminUnlockStorm','adminUnlockArcane','adminUnlockIceBlock','adminUnlockMagicBoost'];
const TABS=[['res','Ресурсы'],['items','Предметы'],['skills','Навыки'],['battle','Бой'],['dungeon','Подземелье'],['saves','Сохранения'],['editors','Редакторы'],['log','Журнал']];
const RARITIES=['Common','Uncommon','Rare','Epic','Legendary','Divine'];
// У предмета слот «ring» или «weapon», а в игре подписаны ячейки ring1/ring2 и weapon1/weapon2.
const slotLabel=slot=>slotNames[slot]||{ring:'Кольцо',weapon:'Оружие'}[slot]||slot;
const el=(tag,props={},...kids)=>{const node=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='class')node.className=v;else if(k==='text')node.textContent=v;else if(k.startsWith('on'))node.addEventListener(k.slice(2),v);else if(v!==false&&v!=null)node.setAttribute(k,v===true?'':v);}node.append(...kids.filter(k=>k!=null));return node;};
const num=x=>Number(x).toLocaleString('ru-RU');
const read=(store,key,fallback)=>{try{const v=JSON.parse(store.getItem(key));return v??fallback;}catch{return fallback;}};
const write=(store,key,value)=>{try{store.setItem(key,JSON.stringify(value));return true;}catch{return false;}};

const style=document.createElement('style');
style.textContent=`
#adminDrawer{position:fixed;top:0;bottom:0;right:0;width:min(430px,100vw);z-index:45;display:flex;flex-direction:column;background:#0b1a1ff7;border-left:1px solid #7fe6c255;box-shadow:-12px 0 40px #000a;color:#e4f1ea;font:500 13px/1.35 Manrope,system-ui,sans-serif}
#adminDrawer[hidden]{display:none}
#adminDrawer.adm-left{right:auto;left:0;border-left:0;border-right:1px solid #7fe6c255;box-shadow:12px 0 40px #000a}
.adm-head{display:flex;align-items:center;gap:8px;padding:12px 14px 8px}
.adm-head h2{margin:0;font-size:17px;color:#8ff0c8;flex:1}
.adm-head small{color:#7fa79a;font-size:11px}
#adminDrawer button{font:700 12px Manrope,system-ui,sans-serif;color:#dff3ea;background:#143038;border:1px solid #3f6f69;border-radius:9px;padding:6px 9px;cursor:pointer}
#adminDrawer button:hover:not(:disabled){background:#1c444d;border-color:#7fe6c2}
#adminDrawer button:disabled{opacity:.45;cursor:default}
#adminDrawer button.adm-main{background:#1d5a45;border-color:#7fe6c2;color:#fff}
#adminDrawer button.adm-on{background:#7a5a12;border-color:#ffd56a;color:#fff}
#adminDrawer button.adm-danger{border-color:#c06a7a;color:#ffc4cf}
#adminDrawer input,#adminDrawer select{font:600 12px Manrope,system-ui,sans-serif;color:#e4f1ea;background:#07151a;border:1px solid #33555a;border-radius:8px;padding:6px 8px;min-width:0}
#adminDrawer input[type=checkbox]{accent-color:#7fe6c2}
.adm-tabs{display:flex;flex-wrap:wrap;gap:4px;padding:0 14px 10px;border-bottom:1px solid #7fe6c222}
#adminDrawer .adm-tabs button{padding:5px 8px;border-radius:999px;background:#0f262c}
#adminDrawer .adm-tabs button[aria-selected=true]{background:#1d5a45;border-color:#7fe6c2;color:#fff}
.adm-body{flex:1;overflow:auto;padding:12px 14px;display:flex;flex-direction:column;gap:10px}
.adm-card{border:1px solid #7fe6c222;border-radius:12px;background:#0f2228;padding:10px;display:flex;flex-direction:column;gap:7px}
.adm-card h3{margin:0;font-size:12px;letter-spacing:.5px;text-transform:uppercase;color:#8fb8aa}
.adm-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.adm-row>b{flex:1 1 90px;min-width:90px}
.adm-row>input[type=number],.adm-row>input[type=text]{flex:1 1 70px;width:70px}
.adm-note{color:#8fb8aa;font-size:12px}
.adm-list{display:flex;flex-direction:column;gap:5px}
.adm-item{display:flex;align-items:center;gap:8px;padding:4px 6px;border-radius:9px;background:#0b1b20;border:1px solid #ffffff10}
.adm-item img{width:30px;height:30px;object-fit:contain;flex:none}
.adm-item span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}
.adm-item small{color:#8fb8aa;font-weight:500}
.adm-ok{color:#7fe6a0}.adm-no{color:#8a9a96}
.adm-foot{border-top:1px solid #7fe6c222;padding:9px 14px;display:flex;gap:8px;align-items:center}
.adm-foot p{margin:0;flex:1;min-width:0;font-size:12px;color:#bfe0d2}.adm-foot p.adm-error{color:#ff9db0}
.adm-log{display:flex;flex-direction:column;gap:4px}
.adm-log div{display:flex;gap:8px;font-size:12px;padding:4px 6px;border-radius:8px;background:#0b1b20}
.adm-log time{color:#7fa79a;flex:none;font-variant-numeric:tabular-nums}
.adm-log .adm-error{color:#ff9db0}
`;
document.head.append(style);

// reload вынесен в api, чтобы проверка могла подменить перезагрузку страницы.
const api=window.adminPanelApi={reload:()=>location.reload()};
// ── Журнал, копии прогресса и отмена ──
let log=read(sessionStorage,LOG_KEY,[]),undo=read(sessionStorage,UNDO_KEY,[]);
const flush=()=>{try{saveProgress();persistLoot();}catch{}};
// Весь прогресс игры: ключи forest-frontier-* (без ячеек админ-панели).
function snapshot(){
 flush();const data={};
 for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key&&key.startsWith(PREFIX)&&key!==SLOTS_KEY)data[key]=localStorage.getItem(key);}
 return data;
}
// Копия подставляется при загрузке страницы (в начале index.html), поэтому сохранение при уходе со страницы её не затрёт.
function restore(data,note){
 if(!data||typeof data!=='object')return;
 const clean={};for(const [k,v] of Object.entries(data))if(k.startsWith(PREFIX)&&k!==SLOTS_KEY)clean[k]=typeof v==='string'?v:JSON.stringify(v);
 if(!Object.keys(clean).length){say('В этом сохранении нет данных игры.',true);return;}
 try{sessionStorage.setItem(RESTORE_KEY,JSON.stringify(clean));}catch{say('Сохранение слишком большое для загрузки.',true);return;}
 addLog(note);write(sessionStorage,VIEW_KEY,{open:true,tab,left:drawer.classList.contains('adm-left')});
 api.reload();
}
function addLog(text,error=false){log.unshift({t:Date.now(),text,error});log=log.slice(0,MAX_LOG);write(sessionStorage,LOG_KEY,log);}
function pushUndo(label){
 undo.unshift({label,data:snapshot()});undo=undo.slice(0,MAX_UNDO);
 while(undo.length&&!write(sessionStorage,UNDO_KEY,undo))undo.pop();// не влезло — выбрасываем самые старые копии
}
// Любое действие панели: сначала копия для отмены, потом само действие.
function act(label,fn){pushUndo(label);try{fn();}catch(error){say('Не получилось: '+error.message,true);console.error(error);}refresh();}
function undoLast(){
 const last=undo.shift();if(!last)return;write(sessionStorage,UNDO_KEY,undo);
 restore(last.data,'Отменено: '+last.label);
}
// Сообщения прежней панели (adminMessage зовут и ядро, и модули) попадают в строку состояния и в журнал.
const baseMessage=adminMessage;
adminMessage=function(text,error=false){baseMessage(text,error);if(text)say(text,error);};
function say(text,error=false){status.textContent=text;status.classList.toggle('adm-error',error);addLog(text,error);if(tab==='log')draw();}

// ── Каркас ──
const view=read(sessionStorage,VIEW_KEY,{});
let tab=TABS.some(([id])=>id===view.tab)?view.tab:'res';
const drawer=el('aside',{id:'adminDrawer',hidden:true,'aria-label':'Админ-панель'});
const tabsBox=el('div',{class:'adm-tabs',role:'tablist'}),body=el('div',{class:'adm-body'}),status=el('p',{text:'Изменения сохраняются автоматически.'}),undoButton=el('button',{type:'button',text:'↶ Отменить',onclick:undoLast});
drawer.append(
 el('div',{class:'adm-head'},el('h2',{text:'Админ-панель'}),el('small',{text:'F1'}),
  el('button',{type:'button',text:'⇄',title:'Перенести панель на другую сторону',onclick:()=>{drawer.classList.toggle('adm-left');saveView();}}),
  el('button',{type:'button',text:'×',title:'Закрыть (F1)',onclick:()=>toggle(false)})),
 tabsBox,body,el('div',{class:'adm-foot'},status,undoButton));
if(view.left)drawer.classList.add('adm-left');
document.body.append(drawer);
for(const [id,name] of TABS)tabsBox.append(el('button',{type:'button',role:'tab','data-tab':id,text:name,onclick:()=>{tab=id;saveView();draw();}}));
// Клавиши, набранные в панели, не должны включать навыки и редакторы игры.
drawer.addEventListener('keydown',event=>{if(event.key!=='F1')event.stopPropagation();});
const saveView=()=>write(sessionStorage,VIEW_KEY,{open:!drawer.hidden,tab,left:drawer.classList.contains('adm-left')});
function toggle(open=drawer.hidden){drawer.hidden=!open;saveView();if(open)draw();}
$('openAdmin').removeEventListener('click',openAdminPanel);
$('openAdmin').addEventListener('click',()=>toggle());
addEventListener('keydown',event=>{if(event.key==='F1'){event.preventDefault();toggle();}});

const card=(title,...kids)=>el('div',{class:'adm-card'},title?el('h3',{text:title}):null,...kids);
const row=(...kids)=>el('div',{class:'adm-row'},...kids);
const btn=(text,onclick,cls='')=>el('button',{type:'button',text,class:cls,onclick});
const note=text=>el('div',{class:'adm-note',text});
// Нажать кнопку прежней панели: по id или по куску подписи.
const oldPanel=$('adminPanel');
const oldButton=key=>document.getElementById(key)||[...oldPanel.querySelectorAll('button')].find(b=>b.textContent.includes(key));
const press=(key,times=1)=>{const b=oldButton(key);if(!b)throw new Error('нет кнопки «'+key+'»');for(let i=0;i<times;i++)b.click();};

// ── Вкладки ──
function resources(){
 const line=(name,now,presets,add)=>{const input=el('input',{type:'number',placeholder:'своё число',step:'any'});
  return row(el('b',{},name,el('small',{class:'adm-note',text:'  '+now})),...presets.map(([label,value])=>btn(label,()=>act(name+' '+label,()=>add(value)))),input,
   btn('Добавить',()=>{const value=Number(input.value);if(!Number.isFinite(value)||!value){say('Введи число.',true);return;}act(name+' +'+num(value),()=>add(value));},'adm-main'));};
 const gold=line('Золото',formatAmount(gold_()),[['+1 тыс.',1e3],['+1 млн',1e6],['+1 млрд',1e9]],value=>{addGold(value);adminCommit('Добавлено золота: '+formatAmount(value));});
 gold.insertBefore(btn('×1000',()=>act('Золото ×1000',()=>{const g=Big.from(gold_());addGold(g.cmp(0)>0?g.mul(999):1000);adminCommit('Золото умножено на 1000.');})),gold.querySelector('input'));
 const whole=(name,now,add)=>line(name,now,[['+10',10],['+100',100],['+1000',1000]],value=>add(Math.round(value)));
 const levels=n=>{let need=-playerXp;for(let l=playerLevel;l<playerLevel+n;l++)need+=xpRequired(l);gainExperience(need/.2+1);adminCommit('Уровней героя добавлено: '+n);};
 return [card('Валюты',gold,
   whole('Души',num(souls),v=>{souls+=v;adminCommit('Добавлено душ: '+num(v));}),
   whole('Алмазы',num(diamonds),v=>{addDiamonds(v);adminCommit('Добавлено алмазов: '+num(v));})),
  card('Развитие',
   whole('Очки талантов',num(talentPoints),v=>{talentPoints+=v;adminCommit('Добавлено очков талантов: '+num(v));}),
   whole('Очки героя',num(heroPoints),v=>{heroPoints+=v;window.heroTree?.refresh?.();adminCommit('Добавлено очков прокачки героя: '+num(v));}),
   row(el('b',{},'Уровень героя',el('small',{class:'adm-note',text:'  '+playerLevel})),btn('+1 уровень',()=>act('Уровень героя +1',()=>levels(1))),btn('+10 уровней',()=>act('Уровень героя +10',()=>levels(10))))),
  card('Прочее',row(btn('Восстановить ману',()=>act('Мана восстановлена',()=>press('adminRestoreMana'))),btn('Добавить карточку в сундук',()=>act('Карточка в сундук',()=>press('adminReadyChest')))))];
}
const gold_=()=>gold;
// Предметы: поиск и отбор вместо списка на сотни строк.
const itemFilter={text:'',rarity:'',slot:'',set:'',level:'',count:1,dungeon:false,stars:3,primordial:false};
function giveItems(templates){
 const count=Math.max(1,Math.min(50,Math.round(itemFilter.count)||1)),level=Math.max(1,Math.round(Number(itemFilter.level))||currentItemLevel()),total=templates.length*count;
 if(inventoryItems.length+total>INVENTORY_LIMIT){say('Недостаточно места. Свободных ячеек: '+(INVENTORY_LIMIT-inventoryItems.length)+'.',true);return;}
 const made=[];
 for(const template of templates)for(let i=0;i<count;i++){const item={...template,level};if(item.rarity==='Divine')item.primordial=itemFilter.primordial;inventoryItems.push(item);made.push(item);}
 adminCommit('Выдано предметов: '+total+' (уровень '+level+')'+(templates.length===1?': '+templates[0].name:''));
 // предмет для подземелий: ранг задан, бонусы звёзд выпадают как при обычной конвертации
 if(itemFilter.dungeon){for(const item of made){item.dungeonType=true;item.stars=itemFilter.stars;delete item.starBonus;window.starBonuses?.of(item);}persistLoot();renderEquipment();}
}
function items(){
 const f=itemFilter,list=el('div',{class:'adm-list'}),sets=window.ITEM_SETS||[],slots=[...new Set(itemPool.map(i=>i.slot))];
 const setOf=id=>sets.find(s=>s.items?.includes(id));
 const select=(key,first,options)=>{const s=el('select',{onchange:()=>{f[key]=s.value;fill();}},el('option',{value:'',text:first}),...options.map(([value,text])=>el('option',{value,text})));s.value=f[key];return s;};
 const found=()=>{const text=f.text.trim().toLowerCase();return itemPool.filter(i=>(!text||i.name.toLowerCase().includes(text))&&(!f.rarity||i.rarity===f.rarity)&&(!f.slot||i.slot===f.slot)&&(!f.set||setOf(i.id)?.id===f.set));};
 const setButton=btn('',()=>{const all=found();act('Выдан комплект',()=>giveItems(all));},'adm-main');
 function fill(){
  const all=found();list.replaceChildren();
  for(const item of all.slice(0,MAX_RESULTS))list.append(el('div',{class:'adm-item'},el('img',{src:item.image,alt:'',loading:'lazy'}),el('span',{style:'color:'+(rarityFlashColors[item.rarity]||'#fff')},item.name,el('small',{text:' · '+rarityLabel(item.rarity)+' · '+slotLabel(item.slot)})),btn('Выдать',()=>act('Выдан предмет: '+item.name,()=>giveItems([item])))));
  if(!all.length)list.append(note('Ничего не найдено.'));
  if(all.length>MAX_RESULTS)list.append(note('Показано '+MAX_RESULTS+' из '+all.length+'. Уточни поиск.'));
  setButton.hidden=!f.set;setButton.textContent='Выдать комплект целиком ('+all.length+')';
 }
 const search=el('input',{type:'text',placeholder:'название предмета',value:f.text,oninput:()=>{f.text=search.value;fill();}});
 const field=(key,props)=>{const input=el('input',{...props,value:f[key],oninput:()=>{f[key]=input.value;}});return input;};
 const check=(key,text)=>{const input=el('input',{type:'checkbox',onchange:()=>{f[key]=input.checked;}});input.checked=f[key];return el('label',{class:'adm-row'},input,text);};
 const stars=el('select',{onchange:()=>{f.stars=Number(stars.value);}},...[1,2,3,4,5].map(n=>el('option',{value:n,text:'★'.repeat(n)})));stars.value=f.stars;
 fill();
 return [card('Поиск',row(search),row(select('rarity','любая редкость',RARITIES.filter(r=>itemPool.some(i=>i.rarity===r)).map(r=>[r,rarityLabel(r)])),select('slot','любой слот',slots.map(s=>[s,slotLabel(s)]))),row(select('set','любой комплект',sets.map(s=>[s.id,s.name+' · '+rarityLabel(s.rarity)])),setButton)),
  card('Как выдавать',row('Уровень',field('level',{type:'number',min:1,placeholder:'авто: '+currentItemLevel()}),'Кол-во',field('count',{type:'number',min:1,max:50})),row(check('dungeon','для подземелий'),stars,check('primordial','первозданный (для божественных)')),note('Инвентарь: '+inventoryItems.length+' / '+INVENTORY_LIMIT)),
  card('Предметы',list)];
}
// Переключатели на время сеанса: мана не кончается, навыки не уходят на перезарядку, таймер босса стоит.
const hold={mana:false,cooldowns:false,boss:false};
let bossLeft=0;
setInterval(()=>{
 if(hold.mana&&mana<maxMana()){mana=maxMana();manaUpdatedAt=Date.now();renderMana();}
 if(hold.cooldowns){cooldownUntil=0;rapidReadyAt=0;aimReadyAt=0;powerReadyAt=0;window.manaBurnFx?.resetCooldowns?.();
  for(const key of ['rageApi','phantomApi','cutApi','sniperApi','hunterMarkApi','thiefApi','stormCloudApi']){const t=window[key]?.timers;if(!t)continue;const s=t.get(),now=Date.now();if(s.readyAt>now&&!(s.activeUntil>now))t.set({activeUntil:s.activeUntil,readyAt:0});}}
 if(hold.boss&&!window.dungeonApi?.active?.()&&isTimedBoss()&&bossDeadline){if(!bossLeft)bossLeft=Math.max(1000,bossDeadline-Date.now());bossDeadline=Date.now()+bossLeft;}else bossLeft=0;
},250);
const holdButton=(key,text)=>btn(text+(hold[key]?': вкл':': выкл'),()=>{hold[key]=!hold[key];say(text+(hold[key]?' — включено.':' — выключено.'));refresh();},hold[key]?'adm-on':'');
function skills(){
 const open=skillsOpen(),list=el('div',{class:'adm-list'});
 SKILL_TITLES.forEach((name,i)=>list.append(el('div',{class:'adm-item'},el('span',{class:open[i]?'adm-ok':'adm-no',text:(open[i]?'✔ ':'✖ ')+name}),open[i]?el('small',{text:'открыт'}):btn('Открыть',()=>act('Открыт навык: '+name,()=>press(UNLOCK_IDS[i]))))));
 const closed=open.map((o,i)=>o?-1:i).filter(i=>i>=0);
 return [card('Быстро',row(btn('Открыть все навыки ('+closed.length+')',()=>act('Открыты все навыки',()=>closed.forEach(i=>press(UNLOCK_IDS[i]))),'adm-main'),btn('Восстановить ману',()=>act('Мана восстановлена',()=>press('adminRestoreMana'))),btn('Сбросить перезарядки',()=>act('Перезарядки сброшены',()=>press('adminResetCooldowns')))),
   row(holdButton('mana','Бесконечная мана'),holdButton('cooldowns','Без перезарядок')),note('Переключатели действуют до перезагрузки страницы.')),
  card('Навыки',list)];
}
function goZone(target){target=Math.max(1,Math.round(target));clearBattle();zone=target;zoneKills=0;bossDeadline=0;setForestEnemy();lastEnemyStamp='';adminCommit('Переход в этап '+zone+'.');checkBossTimer();}
function battle(){
 const input=el('input',{type:'number',min:1,value:zone}),inDungeon=!!window.dungeonApi?.active?.();
 const kill=()=>{if(locked||hp<=0)throw new Error('врага сейчас нет');const through=hitThroughWindows;hitThroughWindows=true;try{for(let i=0,serial=enemySerial;i<6&&enemySerial===serial&&hp>0;i++)attack(true,null,true,false,hp*10**hpExp*1.05+1,true);}finally{hitThroughWindows=through;}adminMessage('Враг убит.');};
 const toBoss=()=>{if(inDungeon)throw new Error('в подземелье босс уже перед тобой');clearBattle();zoneKills=stageMonsters();bossDeadline=0;setForestEnemy();bossDeadline=Date.now()+bossTimeLimit();lastEnemyStamp='';adminCommit('Перед тобой босс этапа '+zone+'.');};
 return [card('Враг',row(btn('Убить врага',()=>act('Враг убит',kill),'adm-main'),btn('К боссу этапа',()=>act('Переход к боссу этапа',toBoss)),holdButton('boss','Таймер босса стоит')),note(inDungeon?'Сейчас ты в подземелье: переход по этапам и остановка таймера относятся к лесу.':'Остановка таймера действует на боссов этапов, пока включена.')),
  card('Этап · сейчас '+zone,row(...[-10,-1,1,10].map(d=>btn((d>0?'+':'−')+Math.abs(d),()=>act('Этап '+(d>0?'+':'−')+Math.abs(d),()=>goZone(zone+d)))),input,btn('Перейти',()=>act('Переход в этап '+input.value,()=>goZone(Number(input.value)||1)),'adm-main'))),
  card('Навыки',row(btn('Восстановить ману',()=>act('Мана восстановлена',()=>press('adminRestoreMana'))),btn('Сбросить перезарядки',()=>act('Перезарядки сброшены',()=>press('adminResetCooldowns')))),row(holdButton('mana','Бесконечная мана'),holdButton('cooldowns','Без перезарядок')))];
}
function dungeon(){
 const api=window.dungeonApi,state=api?.state?.()||{},floor=el('input',{type:'number',min:1,value:(state.cleared||0)+1});
 const give=(key,label)=>row(el('b',{text:label}),btn('+1',()=>act(label+' +1',()=>press(key))),btn('+10',()=>act(label+' +10',()=>press(key,10))));
 return [card('Ключи и души',give('ключ в неизведанное','Ключ в неизведанное'),give('ключ подземелья','Ключ подземелья'),give('душа босса','Душа босса'),note('Сейчас: ключей в неизведанное '+(state.keys??0)+', ключей подземелья '+(state.replayKeys??0)+', душ боссов '+(state.redSouls??0)+'.')),
  card('Этаж · пройдено '+(state.cleared||0),row(floor,btn('Перейти на этаж',()=>act('Этаж подземелья '+floor.value,()=>{api.adminFloor(Number(floor.value)||1);adminMessage('Этаж подземелья: '+(Math.max(1,Math.round(Number(floor.value)||1)))+'.');}),'adm-main')),note('Переход выводит из подземелья и строит карту этажа заново.')),
  card('Бой с боссом',row(btn('Вернуть попытки',()=>act('Попытки возвращены',()=>{adminMessage(api.adminAttempts()?'Попытки боя возвращены.':'Сейчас нет начатого боя в подземелье.');}))),note(state.run?'Использовано попыток: '+(state.run.used||0)+'.':'Бой с боссом не начат.'))];
}
// Сохранения: ячейки в браузере, файлы и папка saves/ рядом с игрой (видна только при запуске через dev-server.py).
const readSlots=()=>read(localStorage,SLOTS_KEY,[]);
const describe=()=>'ур. '+playerLevel+', этап '+zone;
const unwrap=data=>data?.storage||data?.localStorage||data;
function download(name,data){const a=el('a',{href:URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'})),download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}
let folder=null;// файлы из saves/: null — ещё не спрашивали, [] — папки нет
function saves(){
 const slots=readSlots(),name=el('input',{type:'text',placeholder:'название (необязательно)',maxlength:40}),list=el('div',{class:'adm-list'}),files=el('div',{class:'adm-list'});
 const store=next=>{if(!write(localStorage,SLOTS_KEY,next)){say('В браузере не хватило места под ячейку. Удали лишние или сохрани в файл.',true);return false;}return true;};
 const stamp=t=>new Date(t).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 slots.forEach((slot,i)=>list.append(el('div',{class:'adm-item'},el('span',{},slot.name,el('small',{text:' · '+slot.info+' · '+stamp(slot.time)})),
  btn('Загрузить',()=>{pushUndo('Загрузка ячейки «'+slot.name+'»');restore(slot.data,'Загружена ячейка «'+slot.name+'»');},'adm-main'),
  btn('Файл',()=>download(slot.name.replace(/[^\wа-яё -]/gi,'_')+'.json',slot.data)),
  btn('×',()=>{const next=readSlots();next.splice(i,1);if(store(next)){say('Ячейка «'+slot.name+'» удалена.');draw();}},'adm-danger'))));
 if(!slots.length)list.append(note('Ячеек пока нет.'));
 const add=()=>{if(slots.length>=MAX_SLOTS){say('Ячеек не больше '+MAX_SLOTS+': удали лишнюю.',true);return;}const title=name.value.trim()||'Сохранение '+(slots.length+1);if(store([...slots,{name:title,info:describe(),time:Date.now(),data:snapshot()}])){say('Сохранено в ячейку «'+title+'» ('+describe()+').');draw();}};
 const fromFile=el('input',{type:'file',accept:'.json,application/json',hidden:true,onchange:async()=>{const file=fromFile.files[0];if(!file)return;try{const data=unwrap(JSON.parse(await file.text()));pushUndo('Загрузка файла '+file.name);restore(data,'Загружен файл '+file.name);}catch{say('Файл не похож на сохранение игры.',true);}}});
 if(folder===null){folder=[];fetch('saves/',{cache:'no-store'}).then(r=>r.ok?r.text():'').then(text=>{folder=[...text.matchAll(/href="([^"?]+\.json)"/g)].map(m=>decodeURIComponent(m[1]));if(tab==='saves')draw();}).catch(()=>{});}
 for(const file of folder)files.append(el('div',{class:'adm-item'},el('span',{text:file}),btn('Загрузить',async()=>{try{const data=unwrap(await (await fetch('saves/'+encodeURIComponent(file),{cache:'no-store'})).json());pushUndo('Загрузка saves/'+file);restore(data,'Загружено saves/'+file);}catch{say('Не удалось прочитать saves/'+file+'.',true);}},'adm-main')));
 return [card('Сейчас · '+describe(),row(name,btn('Сохранить в ячейку',add,'adm-main')),row(btn('Скачать файлом',()=>{download('forest-frontier-save.json',snapshot());say('Сохранение скачано файлом.');}),btn('Загрузить из файла',()=>fromFile.click()),fromFile),note('Загрузка заменяет весь прогресс и перезагружает страницу. Её можно отменить кнопкой «↶ Отменить».')),
  card('Ячейки ('+slots.length+' из '+MAX_SLOTS+')',list),
  folder.length?card('Папка saves',files):null];
}
function editors(){
 const names=['Редактор интерфейса','Редактор магазина','Редактор древа героя','Редактор удара'];
 return [card('Редакторы',...names.map(name=>{const b=oldButton(name);return row(btn(b?b.textContent.trim():name,()=>{toggle(false);b?.click();}));}),note('Редакторы открываются и клавишами F2–F5. Панель на это время закрывается.'))];
}
function journal(){
 const list=el('div',{class:'adm-log'});
 for(const entry of log)list.append(el('div',{class:entry.error?'adm-error':''},el('time',{text:new Date(entry.t).toLocaleTimeString('ru-RU')}),el('span',{text:entry.text})));
 if(!log.length)list.append(note('Пока пусто.'));
 return [card('Отмена',row(btn('↶ Отменить последнее действие',undoLast,'adm-main'),btn('Очистить журнал',()=>{log=[];write(sessionStorage,LOG_KEY,log);draw();})),note(undo.length?'Будет отменено: «'+undo[0].label+'». Страница перезагрузится. В запасе отмен: '+undo.length+'.':'Отменять пока нечего.')),card('Журнал',list)];
}
const PAGES={res:resources,items,skills,battle,dungeon,saves,editors,log:journal};
function draw(){
 if(drawer.hidden)return;
 tabsBox.querySelectorAll('button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===tab)));
 const keep=body.scrollTop;let parts;try{parts=PAGES[tab]();}catch(error){parts=[note('Вкладка не открылась: '+error.message)];console.error(error);}
 body.replaceChildren(...parts.filter(Boolean));body.scrollTop=keep;
 undoButton.disabled=!undo.length;undoButton.title=undo.length?'Отменить: '+undo[0].label:'Отменять нечего';
}
// После действия вкладка перерисовывается, кроме поиска предметов: там сбились бы ввод и прокрутка.
function refresh(){undoButton.disabled=!undo.length;undoButton.title=undo.length?'Отменить: '+undo[0].label:'Отменять нечего';if(tab!=='items')draw();}
// Числа на открытой вкладке (золото, этап, навыки) обновляются сами, пока в полях панели никто не печатает.
setInterval(()=>{const a=document.activeElement,typing=a&&drawer.contains(a)&&/^(INPUT|SELECT)$/.test(a.tagName);if(!drawer.hidden&&['res','skills','battle','dungeon'].includes(tab)&&!typing)draw();},1500);
if(view.open)toggle(true);
if(log[0]&&view.open)status.textContent=log[0].text;
Object.assign(api,{toggle,open:()=>toggle(true),snapshot,restore,undo:undoLast,tab:id=>{tab=id;draw();}});
})();
