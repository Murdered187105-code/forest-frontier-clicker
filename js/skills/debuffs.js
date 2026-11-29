// Дебафы на враге: ряд иконок под полоской здоровья слева (до кнопки «Прервать бой»).
// Сейчас один дебаф — «Кровотечение» от таланта Скоростной атаки. Новые дебафы добавляются в TYPES:
// стаки, иконка, тик урона. Иконка 36 px с зазором 5 px — в ряд помещается 5 дебафов.
(()=>{
 const style=document.createElement('style');
 style.textContent=`
 .debuff-row{position:absolute;display:flex;gap:5px;pointer-events:none;z-index:3}
 .debuff-slot{position:relative;width:36px;height:36px;flex:none}
 .debuff-slot img{position:absolute;inset:0;width:36px;height:36px;object-fit:contain;filter:drop-shadow(0 0 6px #ff2a2a88) drop-shadow(0 1px 2px #000)}
 .debuff-slot .debuff-mask{position:absolute;inset:0;-webkit-mask:center/contain no-repeat;mask:center/contain no-repeat}
 .debuff-slot .debuff-shade{position:absolute;left:0;right:0;top:0;height:0;background:rgba(0,0,0,.62)}
 .debuff-slot .debuff-num{position:absolute;left:50%;top:36px;translate:-50% 0;font:900 14px/1 Manrope,system-ui,sans-serif;color:#fff;-webkit-text-stroke:3px #000;paint-order:stroke fill;text-shadow:0 1px 2px #000;white-space:nowrap}
 .debuff-slot[data-id="thorns"] img,.debuff-slot[data-id="frozen"] img{filter:drop-shadow(0 0 6px #5fe6ff99) drop-shadow(0 1px 2px #000)}
 .debuff-slot.debuff-tick{animation:debuffTick .35s ease-out}
 @keyframes debuffTick{40%{transform:scale(1.16);filter:brightness(1.6)}}
 .float.bleed-float{color:#ff3b3b!important;text-shadow:0 1px 3px #000,0 0 6px #8a0010!important}`;
 document.head.append(style);

 const TICK=1000;
 const TYPES={
  bleed:{icon:'assets/debuffs/bleed.svg',title:'Кровотечение',duration:5000},
  // passive — метка без урона: один стак, повторное наложение обновляет время, число не показывается.
  mark:{icon:'assets/debuffs/hunter-mark.svg',title:'Метка охотника',duration:10000,passive:true},
 shatter:{icon:'assets/debuffs/shatter.svg',title:'Раскол',duration:5000,passive:true},
  // counter — дебаф без времени: число стаков задаёт сам навык через set(id, число), держится до смерти врага («Шипы» Острошипа).
  thorns:{icon:'assets/debuffs/thorns.svg',title:'Шипы',counter:true},
  // счётчик со временем: число — сколько ударов магией ещё выдержит лёд, затемнение — сколько он ещё продержится («Ледяная глыба»).
  frozen:{icon:'assets/debuffs/frozen.svg',title:'Ледяная глыба',counter:true},
 };
 const state={};// id → {stacks:[{until,dps}], nextTick, slot}
 let row=null;

 function ensureRow(){
  const frame=document.querySelector('.hp-metal-frame');if(!frame)return null;
  if(!row||!row.isConnected){row=document.createElement('div');row.className='debuff-row';row.setAttribute('aria-label','Дебафы на враге');frame.append(row);}
  return row;
 }
 // Левый край — как у полоски здоровья, верх — как у кнопки «Прервать бой». Смещения в CSS-пикселях, zoom арены не мешает.
 function place(){
  const frame=row?.parentElement,bar=document.getElementById('hpBar'),btn=document.getElementById('retreatBoss');if(!frame||!bar)return;
  let left=0;for(let el=bar;el&&el!==frame;el=el.offsetParent)left+=el.offsetLeft;
  row.style.left=left+'px';
  row.style.top=btn?getComputedStyle(btn).top:'82%';
 }
 function makeSlot(id){
  const t=TYPES[id],slot=document.createElement('div');slot.className='debuff-slot';slot.dataset.id=id;slot.title=t.title;
  slot.innerHTML=`<img src="${t.icon}" alt=""><div class="debuff-mask"><div class="debuff-shade"></div></div><span class="debuff-num"></span>`;
  const mask=slot.querySelector('.debuff-mask');mask.style.webkitMaskImage=mask.style.maskImage=`url(${t.icon})`;
  return slot;
 }
 function draw(now){
  for(const id in state){
   const s=state[id];
   if(!s.stacks.length){s.slot?.remove();delete state[id];continue;}
   if(!s.slot||!s.slot.isConnected){if(!ensureRow())continue;place();s.slot=makeSlot(id);row.append(s.slot);}
   const t=TYPES[id],newest=Math.max(...s.stacks.map(x=>x.until)),left=t.counter?(s.until?Math.max(0,(s.until-now)/s.length):1):Math.max(0,(newest-now)/(s.stacks[0].length||t.duration));
   s.slot.querySelector('.debuff-shade').style.height=(1-left)*100+'%';
   s.slot.querySelector('.debuff-num').textContent=t.passive?'':t.counter?s.count:s.stacks.length;
  }
 }
 // Урон тика идёт через attack: бьёт по броне, считает убийство и награду, но без анимации ранения и без взмаха.
 function dealTick(id,damage){
  const msg=document.getElementById('message'),text=msg?.textContent,last=lastStrikeDamage;
  bleedFloat=true;
  try{attack(true,null,true,false,Number(damage.toFixed(2)),true);}finally{bleedFloat=false;lastStrikeDamage=last;}
  if(msg&&text!==undefined)msg.textContent=text;
  const slot=state[id]?.slot;if(slot){slot.classList.remove('debuff-tick');void slot.offsetWidth;slot.classList.add('debuff-tick');}
 }
 let lastMax=null;
 function step(){
  const now=Date.now();
  if(lastMax!==null&&maxHp!==lastMax)clear();// сменился враг без убийства (локация, подземелье, отступление)
  lastMax=maxHp;
  for(const id in state){
   const s=state[id];
   if(s.nextTick&&now>=s.nextTick){
    const live=s.stacks.filter(x=>x.until>=s.nextTick);// стак, доживший до тика, бьёт
    const damage=live.reduce((a,x)=>a+x.dps,0);
    s.nextTick+=TICK;if(now>s.nextTick)s.nextTick=now+TICK;
    if(damage>0&&hp>0)dealTick(id,damage);
    if(!state[id])continue;// враг умер — дебафы сняты
   }
   s.stacks=s.stacks.filter(x=>x.until>now);
   if(!s.stacks.length)s.nextTick=0;
  }
  draw(now);
 }
 setInterval(step,100);

 function add(id,dps,duration){
  const t=TYPES[id];if(!t||!(dps>0)&&!t.passive)return;
  const now=Date.now(),s=state[id]||(state[id]={stacks:[],nextTick:0,slot:null});
  if(t.passive){const length=duration??t.duration;s.stacks=[{until:now+length,dps:0,length}];lastMax=maxHp;draw(now);return;}
  s.stacks.push({until:now+t.duration,dps});
  if(!s.nextTick)s.nextTick=now+TICK;
  lastMax=maxHp;draw(now);
 }
 // Счётчик: число стаков ведёт навык. set(id, 0) снимает дебаф. until и length (мс) — если у дебафа есть срок:
 // значок затемняется по мере того, как срок выходит.
 function set(id,count,until=0,length=0){
  const t=TYPES[id];if(!t?.counter)return;
  if(!(count>0)){if(state[id]){state[id].slot?.remove();delete state[id];}return;}
  const s=state[id]||(state[id]={stacks:[],nextTick:0,slot:null}),changed=s.count!==undefined&&count!==s.count;
  s.stacks=[{until:Infinity,dps:0}];s.count=count;s.until=until;s.length=length||1;lastMax=maxHp;draw(Date.now());
  if(changed&&s.slot){s.slot.classList.remove('debuff-tick');void s.slot.offsetWidth;s.slot.classList.add('debuff-tick');}
 }
 function clear(){for(const id in state){state[id].slot?.remove();delete state[id];}}

 const prevClear=clearBattle;
 clearBattle=function(...args){clear();return prevClear.apply(this,args);};
 addEventListener('resize',()=>{if(row)place();});

 window.debuffs={bleed:dps=>add('bleed',dps),add,set,clear,state,types:TYPES};
})();
