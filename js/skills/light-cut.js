// «Пламя рассвета» — особый эффект «Меча рассвета» (dawn-blades-1, uniqueEffect 'light-cut') и «Наплечников рассветного серафима»
// (dawn-seraph-shoulders, uniqueEffect 'dawn-flame'); оба задаются в tools/make_set_items.py, дебаф у них общий.
// Наплечники: каждые FLAME_MS = 2 с боя с врагом (не в паузе между врагами и не при открытом окне) — стак силой по их уровню,
// без вспышки, только искры. Дальше — про меч.
// Пока меч надет в действующий набор, «Вихрь» выглядит как Меч рассвета с бело-золотым шлейфом. Каждый удар Вихря по врагу
// заряжает меч (до 5, сияние растёт — вид из варианта 1 variants/light-cut-variants.html). Пятый удар оставляет на враге стак
// дебафа «Пламя рассвета» (значок — тип lightcut в debuffs.js) без срока, до смерти врага: каждый стак +5% входящего урона.
// Урон усиливает ядро: attack() умножает каждый удар на window.incomingDamageFactor() (кроме копий «Фантомного клинка» и тиков
// кровотечения — они повторяют уже усиленный урон). На враге тлеют угли, по одному на стак (вариант 3), срабатывание — вспышка
// света и искры (вариант 1 без разреза). Сила стака растёт с уровнем меча, как у других особых эффектов: 5% и +0,5% за каждый
// уровень выше первого (в подземелье меч считается 1-го уровня). Стак запоминает силу, с которой наложен; бонус стаков складывается.
(()=>{
const EFFECT='light-cut',FLAME='dawn-flame',FLAME_MS=2000,HITS=5,BASE=5,PER_LEVEL=.5,MAX_EMBERS=5,TAU=Math.PI*2;
const active=()=>['weapon1','weapon2'].some(slot=>wornSet()[slot]?.uniqueEffect===EFFECT);
const swordItem=()=>['weapon1','weapon2'].map(s=>wornSet()[s]).filter(i=>i?.uniqueEffect===EFFECT).sort((a,b)=>(b.level||1)-(a.level||1))[0]||null;
const flameItem=()=>Object.values(wornSet()).find(i=>i?.uniqueEffect===FLAME)||null;
// Сила одного стака в процентах.
const perStack=item=>Number((BASE+PER_LEVEL*Math.max(0,wornItemLevel(item)-1)).toFixed(2));
const pct=v=>Number(v.toFixed(1)).toLocaleString('ru-RU');
const quiet=()=>!settings.animations||matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd=(a,b)=>a+Math.random()*(b-a);

// ── Стаки дебафа: принадлежат врагу (enemySerial), с новым врагом пропадают ──
let charge=0,stacks=0,total=0,serial=-1,marks=[];// total — сумма процентов всех стаков на враге
const current=()=>serial===enemySerial?stacks:0;
const bonus=()=>serial===enemySerial?total:0;
const previousFactor=window.incomingDamageFactor;
window.incomingDamageFactor=function(){
 const base=previousFactor?.()??1;
 if(bleedFloat||window.phantomEchoStrike||window.rawStrike)return base;
 return base*(1+bonus()/100);
};
function showDebuff(){
 const d=window.debuffs;if(!d)return;
 d.types.lightcut??={icon:'assets/debuffs/light-cut.svg',title:'Пламя рассвета',counter:true};
 d.set('lightcut',current());
 const slot=d.state.lightcut?.slot;if(slot)slot.title='Пламя рассвета: урон по врагу +'+pct(bonus())+'%';
}
const previousClear=clearBattle;
clearBattle=function(...args){stacks=0;total=0;marks=[];serial=-1;return previousClear.apply(this,args);};

// ── Вид Вихря: модель Меча рассвета ──
// Иконка меча лежит по диагонали: точка хвата и остриё в долях картинки.
const art=new Image();art.src='assets/items/dawn-blades-1.webp';
const GRIP={x:.2,y:.68},TIP={x:.96,y:.19},AXIS=Math.atan2(TIP.y-GRIP.y,TIP.x-GRIP.x),GRIP_TIP=Math.hypot(TIP.x-GRIP.x,TIP.y-GRIP.y);
let ghostArt=null;
function ghost(){
 if(ghostArt||!art.complete||!art.naturalWidth)return ghostArt;
 const c=document.createElement('canvas');c.width=art.naturalWidth;c.height=art.naturalHeight;const g=c.getContext('2d');
 g.drawImage(art,0,0);g.globalCompositeOperation='source-atop';g.fillStyle='rgba(150,100,255,.72)';g.fillRect(0,0,c.width,c.height);
 return ghostArt=c;
}
window.fxTextures?.ready?.then?.(()=>fxTextures.preload('light_01','light_03','spark_05'));
const tex=(g,name,x,y,size,o)=>{if(size>0&&(o.alpha??1)>0)window.fxTextures?.draw(g,name,x,y,size,o);};
function glow(g,x,y,r,color,a){if(a<=0||r<=0)return;g.save();g.globalCompositeOperation='lighter';g.globalAlpha=Math.min(1,a);const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,color);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);g.restore();}
const mix=(a,b,k)=>a.map((v,i)=>Math.round(v+(b[i]-v)*k)).join(',');
// x,y — рукоять, length — от рукояти до острия. Сияние растёт с зарядом: блики вдоль лезвия, тень и яркость меча, ореол.
function draw(g,x,y,angle,length,{alpha=1,scale=1,grabbed=false,ghost:echo=false}={}){
 const img=echo?ghost():art;if(!img||!art.complete||!art.naturalWidth)return;
 const k=echo?0:charge/HITS,u=length/170,S=length/GRIP_TIP,c=Math.cos(angle),s=Math.sin(angle);
 g.save();g.translate(x,y);g.scale(scale,scale);g.globalAlpha=alpha;
 if(k>0&&!quiet())for(let i=0;i<5;i++){const r=length*(.35+.14*i);tex(g,'light_01',c*r,s*r,(26+34*k)*(1-i*.06)*u,{color:'#ffe9a0',alpha:(.12+.55*k)*alpha,additive:true});}
 g.save();g.rotate(angle-AXIS);
 g.shadowColor=echo?'#a878ff':'#ffe38a';g.shadowBlur=(echo?20:grabbed?24:12)+charge*7;if(charge&&!echo)g.filter=`brightness(${1+charge*.09})`;
 g.drawImage(img,-GRIP.x*S,-GRIP.y*S,S,S);g.restore();
 if(k>0&&!quiet())glow(g,c*length*.65,s*length*.65,length*(.35+.25*k),'rgba(255,240,200,1)',.12*charge*alpha);
 g.restore();
}

// ── Холст поверх врага: тлеющие угли (по одному на стак, не больше MAX_EMBERS) и вспышка срабатывания ──
let canvas=null,raf=0,bursts=[],sparks=[],lastFrame=0;
function ensureCanvas(){
 const monster=$('monster');if(!monster)return null;
 if(!canvas){canvas=document.createElement('canvas');canvas.className='light-cut-canvas';canvas.setAttribute('aria-hidden','true');}
 if(canvas.parentNode!==monster)monster.append(canvas);
 return canvas;
}
function frame(now){
 raf=0;const dt=Math.min(.05,(now-(lastFrame||now))/1000);lastFrame=now;
 const n=current(),busy=bursts.length||sparks.length;
 if(!canvas||(!n&&!busy)||quiet()){if(canvas)canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);lastFrame=0;return;}
 if(!ensureCanvas())return;
 const box=canvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),w=Math.round(box.width*dpr),h=Math.round(box.height*dpr);
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 const g=canvas.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,box.width,box.height);
 // Холст в 1,8 раза больше врага и стоит по его центру.
 const cx=box.width/2,cy=box.height/2,mw=box.width/1.8,mh=box.height/1.8,u=mw/130,rx=mw*.43,ry=mh*.45,t=now/1000;
 for(const m of marks.slice(-MAX_EMBERS)){
  if(!n)break;
  const x=cx+m.dx*rx,y=cy+m.dy*ry,f=.6+.4*Math.sin(t*7+m.seed*3);
  glow(g,x,y,(12+4*f)*u,'rgba(255,190,110,1)',.6*f);glow(g,x,y,4*u,'rgba(255,255,240,1)',.9*f);
  if(Math.random()<dt*2.4)sparks.push({x,y,vx:rnd(-6,6)*u,vy:-30*u,life:.8,max:.8,size:6*u});
 }
 bursts=bursts.filter(b=>(b.age+=dt)<.55);
 for(const b of bursts){const k=b.age/.55;tex(g,'light_03',cx,cy,180*(.6+k*.6)*u,{color:'#fff0c0',alpha:.9*(1-k),additive:true});}
 sparks=sparks.filter(p=>(p.life-=dt)>0);
 for(const p of sparks){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96;const q=p.life/p.max;tex(g,'spark_05',p.x,p.y,p.size*(.4+.6*q),{color:p.color||'#ffd08a',alpha:Math.min(1,q*1.4),additive:true});}
 raf=requestAnimationFrame(frame);
}
const run=()=>{if(!raf&&!quiet()&&ensureCanvas())raf=requestAnimationFrame(frame);};
// Срабатывание: вспышка света во враге, сноп искр и короткая подсветка самого врага; soft (наплечники) — только искры.
function proc(soft=false){
 if(quiet()||!ensureCanvas())return;
 const box=canvas.getBoundingClientRect(),cx=box.width/2,cy=box.height/2,u=box.width/1.8/130;
 if(soft){for(let i=0;i<12;i++){const a=rnd(0,TAU),v=220*rnd(.3,1)*u;sparks.push({x:cx,y:cy,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:rnd(.3,.5),max:.5,size:rnd(6,10)*u});}run();return;}
 bursts.push({age:0});
 for(let i=0;i<24;i++){const a=rnd(0,TAU),v=360*rnd(.3,1)*u;sparks.push({x:cx,y:cy,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:rnd(.35,.65),max:.65,size:rnd(8,14)*u,color:'#fff0c8'});}
 $('monster').animate([{filter:'brightness(1.8) drop-shadow(0 0 18px #ffe38a)'},{filter:'brightness(1) drop-shadow(0 0 0 #ffe38a00)'}],{duration:450,easing:'ease-out'});
 run();
}
function onHit(x,y,killed){
 charge++;
 if(killed){charge=0;return;}
 if(charge<HITS)return;
 charge=0;addStack(perStack(swordItem()));
}
// Стак дебафа силой strength (%) на текущего врага.
function addStack(strength,soft=false){
 if(serial!==enemySerial){serial=enemySerial;stacks=0;total=0;marks=[];}
 stacks++;total+=strength;marks.push({dx:rnd(-.55,.55),dy:rnd(-.5,.5),seed:Math.random()*9});if(marks.length>MAX_EMBERS)marks.shift();
 showDebuff();proc(soft);
}
// Наплечники: время боя с текущим врагом копится по часам; каждые FLAME_MS — стак.
let flameSerial=-1,flameTime=0,flameLast=0;
setInterval(()=>{
 const now=performance.now(),dt=flameLast?Math.min(500,now-flameLast):0;flameLast=now;
 const item=flameItem();if(!item)return;
 if(flameSerial!==enemySerial){flameSerial=enemySerial;flameTime=0;}
 const fighting=!locked&&hp>0&&!document.hidden&&!document.querySelector('dialog[open]')&&!$('arena')?.classList.contains('dungeon-calm');
 if(!fighting)return;
 flameTime+=dt;
 while(flameTime>=FLAME_MS){flameTime-=FLAME_MS;addStack(perStack(item),true);}
},100);

const SKIN={draw,onHit,trail:()=>mix([255,214,140],[255,248,226],charge/HITS),trailBoost:()=>1+charge/HITS};
window.swordSpinSkin=()=>active()?SKIN:null;

// ── Описание эффекта (подсказка предмета и «Характеристики») ──
const ICON='<svg viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="light-cut-glow"><stop offset=".2" stop-color="#fff6dc"/><stop offset=".6" stop-color="#ffb24a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb24a" stop-opacity="0"/></radialGradient></defs><circle cx="20" cy="20" r="19.5" fill="url(#light-cut-glow)"/><path d="M9 31 L31 9" stroke="#fffbe8" stroke-width="3" stroke-linecap="round"/><path d="M20 12c.7 2.6 4 4 4 8a4 4 0 0 1-8 0c0-2 1.3-3.3 2-4 0 1.3.7 2 1.3 2-.6-2.6 0-4.6.7-6z" fill="#ffb24a" stroke="#fff6dc" stroke-width=".8"/></svg>';
const previousView=window.uniqueEffectView;
window.uniqueEffectView=function(item){
 if(item?.uniqueEffect!==EFFECT&&item?.uniqueEffect!==FLAME)return previousView?.(item)??null;
 const box=document.createElement('div');box.className='unique-effect light-cut-effect';
 const when=item.uniqueEffect===FLAME?'Каждые 2 секунды боя':'Каждый 5-й удар «Вихря»';
 box.innerHTML=`<span class="unique-effect-icon">${ICON}</span><div><b class="unique-effect-name">Пламя рассвета</b><p>${when} накладывает на врага суммирующийся эффект: урон по нему <span class="unique-effect-damage">+${pct(perStack(item))}%</span>.</p></div>`;
 return box;
};
const style=document.createElement('style');
style.textContent=`.unique-effect.light-cut-effect{background:linear-gradient(135deg,#3a2510aa,#0c0f14);border-color:#ffb24a66}
.light-cut-effect .unique-effect-icon{filter:drop-shadow(0 0 6px #ffb24a99)}
.light-cut-effect .unique-effect-name{color:#ffe0b0}
.monster .light-cut-canvas{position:absolute;left:-40%;top:-40%;width:180%;height:180%;z-index:3;pointer-events:none}
.debuff-slot[data-id="lightcut"] img{filter:drop-shadow(0 0 6px #ffb24a99) drop-shadow(0 1px 2px #000)}`;
document.head.append(style);

window.lightCutApi={active,flame:()=>!!flameItem(),addStack,stacks:current,charge:()=>charge,bonus,perStack:()=>perStack(swordItem()),factor:()=>1+bonus()/100};
})();
