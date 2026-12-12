// Левое меню «Кристальные ленты» (вариант 6 из variants/left-menu-tabs-variants.html).
// Кнопки разделов (.feature-button) остаются теми же элементами — с прежними id, обработчиками и бейджем талантов, — модуль только
// переставляет их в .feature-toolbar по группам (квесты · герой · ремесло · торговля, между группами промежуток, без подписей) и
// оформляет: у края экрана виден самоцвет-шестигранник со значком, при наведении выезжает стеклянная лента с названием.
// «Характеристики» и «Коллекция» переезжают снизу в общий список; «Настройки» — в правый край верхней панели (.topbar).
// Кнопки, которые модули добавят позже, подхватываются (MutationObserver); неизвестные встают в конец.
(()=>{
const GROUPS=[['openQuests'],['openEquipment','openInventory','openTalents','openCharacterStats'],['openAnvil','openConverter','openUpgrade'],['openShop','openCollection']];
// Цвет вкладки: основной, тёмный, светлый.
const COLORS={openQuests:['#8fae2e','#3f5212','#c8e06a'],openEquipment:['#c2413a','#6e1c18','#ee7a6c'],openInventory:['#b9772c','#62390f','#e6ad62'],openTalents:['#2e9b5c','#145230','#6fd697'],openCharacterStats:['#2f7fc4','#143e66','#79b9f0'],
 openAnvil:['#d4641f','#6f2c08','#ff9e5a'],openConverter:['#1f9c99','#0c4f4d','#5fd8d3'],openUpgrade:['#8a4fd6','#42207a','#bd92ff'],
 openShop:['#c9a227','#6b520b','#f3d36a'],openCollection:['#c23d86','#64163f','#f07cbc']};
const FALLBACK=['#5f8f7a','#24423a','#9fd6bf'];
// Короткие подписи на ленте (полное название остаётся в aria-label).
const LABELS={openTalents:'Таланты',openConverter:'Конвертор',openCollection:'Коллекция'};

const style=document.createElement('style');
style.textContent=`
#arena .feature-toolbar.side-tabs{left:0;gap:6px;align-items:flex-start}
@media(max-width:540px){#arena .feature-toolbar.side-tabs{left:0}}
#arena .side-tabs .side-tab-gap{display:block;height:8px;flex:none}
#arena .side-tabs .feature-button.side-tab{position:relative!important;left:auto!important;right:auto!important;top:auto!important;bottom:auto!important;z-index:auto;display:flex;align-items:center;width:max-content;min-width:120px;height:40px;padding:0 54px 0 14px;margin:0;border:0;border-radius:0;background:none;box-shadow:none;color:#fff;
 transform:translateX(calc(-100% + 46px));transition:transform .3s cubic-bezier(.2,.8,.2,1),opacity .2s,filter .2s;cursor:pointer}
#arena .side-tabs .side-tab-bar{position:absolute;inset:4px 24px 4px 0;border-radius:0 7px 7px 0;opacity:0;transition:opacity .2s;pointer-events:none;
 background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--tab) 50%,transparent) 30%,color-mix(in srgb,var(--tab-light) 60%,transparent));
 border:1px solid color-mix(in srgb,var(--tab-light) 70%,transparent);border-left:0;box-shadow:0 0 0 2px #000,0 0 12px color-mix(in srgb,var(--tab) 55%,transparent),inset 0 0 10px #ffffff22;backdrop-filter:blur(3px)}
#arena .side-tabs .side-tab-bar::after{content:'';position:absolute;inset:0;background:linear-gradient(100deg,transparent 35%,#ffffff55 48%,transparent 60%);background-size:220% 100%;animation:side-tab-shine 3s linear infinite}
@keyframes side-tab-shine{from{background-position:120% 0}to{background-position:-120% 0}}
#arena .side-tabs .side-tab .feature-label{position:relative;left:auto;top:auto;transform:none;padding:0;border:0;border-radius:0;background:none;box-shadow:none;
 color:#fff;font-weight:800;font-size:13px;white-space:nowrap;text-shadow:0 0 6px var(--tab),0 1px 2px #000a;opacity:0;visibility:visible;transition:opacity .2s}
#arena .side-tabs .side-tab-gem{position:absolute;right:2px;top:50%;width:42px;height:46px;margin-top:-23px;display:grid;place-items:center;pointer-events:none;
 clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);background:#000;filter:drop-shadow(0 0 6px var(--tab));transition:filter .2s,transform .2s}
/* Чёрный контур: сам самоцвет — шестигранник поменьше поверх чёрного */
#arena .side-tabs .side-tab-gem::before{content:'';position:absolute;inset:2.5px;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);background:linear-gradient(160deg,color-mix(in srgb,var(--tab-light) 62%,#000),color-mix(in srgb,var(--tab) 72%,#000) 45%,color-mix(in srgb,var(--tab-dark) 78%,#000))}
#arena .side-tabs .side-tab-gem svg{position:relative;width:20px;height:20px;color:#fff;filter:drop-shadow(0 1px 1px #0009)}
#arena .side-tabs .side-tab:is(:hover,:focus-visible){transform:translateX(0);outline:none}
#arena .side-tabs .side-tab:is(:hover,:focus-visible) .side-tab-bar,#arena .side-tabs .side-tab:is(:hover,:focus-visible) .feature-label{opacity:1}
#arena .side-tabs .side-tab:is(:hover,:focus-visible) .side-tab-gem{filter:drop-shadow(0 0 10px var(--tab-light)) brightness(1.1)}
#arena .side-tabs .side-tab:active .side-tab-gem{transform:scale(.94)}
#arena .side-tabs .side-tab :is(.talent-points-badge,.quest-badge){top:-6px;right:-6px;z-index:2}
body.dg-fight-lock #arena .side-tabs .side-tab:not(.settings-button){transform:translateX(calc(-100% + 46px))}
body.dg-fight-lock #arena .side-tabs .side-tab .side-tab-bar{opacity:0}
/* Настройки — в правом краю верхней панели; координаты из collection.js (inline left/bottom) перекрыты */
.topbar>#openSettings.topbar-settings{position:absolute!important;left:auto!important;bottom:auto!important;right:24px;top:50%;transform:translateY(-50%);margin:0;z-index:6}
.topbar>#openSettings.topbar-settings .feature-label{left:auto;right:calc(100% + 10px);transform:translate(6px,-50%)}
.topbar>#openSettings.topbar-settings:is(:hover,:focus-visible) .feature-label{transform:translate(0,-50%)}
@media(max-width:760px){.topbar>#openSettings.topbar-settings{top:16px;right:16px;transform:none}}`;
document.head.append(style);

function decorate(button){
 if(button.classList.contains('side-tab'))return;
 const [c,d,l]=COLORS[button.id]||FALLBACK;
 button.classList.add('side-tab');button.style.setProperty('--tab',c);button.style.setProperty('--tab-dark',d);button.style.setProperty('--tab-light',l);
 const icon=button.querySelector(':scope>svg'),gem=document.createElement('span');gem.className='side-tab-gem';gem.setAttribute('aria-hidden','true');if(icon)gem.append(icon);
 const bar=document.createElement('span');bar.className='side-tab-bar';bar.setAttribute('aria-hidden','true');
 const label=button.querySelector('.feature-label');if(label&&LABELS[button.id])label.textContent=LABELS[button.id];
 button.prepend(bar);(label||bar).after(gem);
}
// Порядок: группы с промежутками, затем прочие кнопки тулбара. Меняет DOM, только если порядок отличается.
function arrange(){
 const toolbar=document.querySelector('#arena .feature-toolbar');if(!toolbar)return;
 toolbar.classList.add('side-tabs');
 const want=[];
 GROUPS.forEach((ids,g)=>{const buttons=ids.map(id=>document.getElementById(id)).filter(Boolean);if(!buttons.length)return;if(want.length)want.push('gap');want.push(...buttons);});
 const known=new Set(want);
 toolbar.querySelectorAll(':scope>.feature-button').forEach(b=>{if(!known.has(b)&&!b.classList.contains('settings-button'))want.push(b);});
 want.forEach(x=>{if(x!=='gap')decorate(x);});
 const current=[...toolbar.children].map(el=>el.classList.contains('side-tab-gap')?'gap':el);
 if(current.length===want.length&&current.every((x,i)=>x===want[i]))return;
 toolbar.querySelectorAll(':scope>.side-tab-gap').forEach(el=>el.remove());
 want.forEach(x=>{if(x==='gap'){const gap=document.createElement('i');gap.className='side-tab-gap';gap.setAttribute('aria-hidden','true');toolbar.append(gap);}else toolbar.append(x);});
}
// Кнопка настроек — в верхнюю панель.
function moveSettings(){const settings=$('openSettings'),bar=document.querySelector('.topbar');if(settings&&bar&&settings.parentElement!==bar){settings.classList.add('topbar-settings');bar.append(settings);}}
moveSettings();
arrange();
// Арена меняется часто (цифры урона, эффекты) — пересчёт не чаще раза за кадр.
let queued=false;const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;arrange();});};
const arena=$('arena');
if(arena)new MutationObserver(schedule).observe(arena,{childList:true});
const toolbar=document.querySelector('#arena .feature-toolbar');
if(toolbar)new MutationObserver(schedule).observe(toolbar,{childList:true});
})();
