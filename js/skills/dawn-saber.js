// «Скорость света» — особый эффект «Сабли рассвета» (dawn-blades-2, uniqueEffect 'light-speed', задаётся в tools/make_set_items.py).
// Пока сабля надета в действующий набор (основной или подземелья): «Скоростная атака» бьёт вдвое чаще (пауза между ударами
// вдвое короче), ударов в серии вдвое больше, перезарядка вдвое короче. От уровня предмета не зависит.
// Модуль подменяет rapidStrikeCount, rapidInterval и rapidCooldown ядра (rapidDuration и серия зовут их по имени),
// а описание эффекта добавляет в цепочку window.uniqueEffectView (подсказка предмета и «Характеристики»).
(()=>{
const EFFECT='light-speed',FACTOR=2;
const active=()=>['weapon1','weapon2'].some(slot=>wornSet()[slot]?.uniqueEffect===EFFECT);

const baseCount=rapidStrikeCount,baseInterval=rapidInterval,baseCooldown=rapidCooldown;
rapidStrikeCount=function(){return baseCount()*(active()?FACTOR:1);};
rapidInterval=function(){return baseInterval()/(active()?FACTOR:1);};
rapidCooldown=function(){return baseCooldown()/(active()?FACTOR:1);};

// ── Описание эффекта ──
const ICON='<svg viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="light-speed-glow"><stop offset=".25" stop-color="#ffffff"/><stop offset=".6" stop-color="#ffe375" stop-opacity=".6"/><stop offset="1" stop-color="#ffe375" stop-opacity="0"/></radialGradient></defs><circle cx="20" cy="20" r="19.5" fill="url(#light-speed-glow)"/><path d="M8 25h13M5 20h17M9 15h11" stroke="#fff6d0" stroke-width="2" stroke-linecap="round"/><path d="M22 9l9 11-9 11 3-11z" fill="#fffbe8" stroke="#ffc94a" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const previousView=window.uniqueEffectView;
window.uniqueEffectView=function(item){
 if(item?.uniqueEffect!==EFFECT)return previousView?.(item)??null;
 const box=document.createElement('div');box.className='unique-effect light-speed-effect';
 box.innerHTML=`<span class="unique-effect-icon">${ICON}</span><div><b class="unique-effect-name">Скорость света</b><p>«Скоростная атака» бьёт <b>вдвое чаще</b>, ударов в серии <b>вдвое больше</b>, перезарядка <b>вдвое короче</b>. Не зависит от уровня предмета.</p></div>`;
 return box;
};
const style=document.createElement('style');
style.textContent=`.unique-effect.light-speed-effect{background:linear-gradient(135deg,#3a3010aa,#0c0f14);border-color:#ffe37566}
.light-speed-effect .unique-effect-icon{filter:drop-shadow(0 0 6px #ffe37599)}
.light-speed-effect .unique-effect-name{color:#fff0b0}`;
document.head.append(style);

// ── Вид удара серии с саблей: «Световые росчерки» (вариант 1 из variants/light-speed-variants.html) ──
// Каждый удар — прямой росчерк белого света через врага под случайным углом (чётные слева, нечётные справа),
// за ним золотой шлейф, в точке удара блик light_01 из fx-textures. Все росчерки рисуются на одном холсте поверх врага.
const STREAK_LIFE=320;
let canvas=null,streaks=[],frame=0,streakSeq=0;
window.fxTextures?.preload?.('light_01');
function ensureCanvas(){
 const monster=$('monster');if(!monster)return null;
 if(!canvas){canvas=document.createElement('canvas');canvas.className='light-speed-canvas';canvas.setAttribute('aria-hidden','true');}
 if(canvas.parentNode!==monster)monster.append(canvas);
 return canvas;
}
function drawStreaks(now){
 frame=0;if(!canvas)return;
 const box=canvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),w=Math.round(box.width*dpr),h=Math.round(box.height*dpr);
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,box.width,box.height);
 streaks=streaks.filter(s=>(now-s.start)<STREAK_LIFE);
 for(const s of streaks){
  const k=Math.max(0,(now-s.start)/STREAK_LIFE),head=Math.min(1,k*3);
  const cx=box.width*s.x,cy=box.height*s.y,L=box.width*s.len,dx=Math.cos(s.angle)*L,dy=Math.sin(s.angle)*L;
  const x0=cx-dx/2,y0=cy-dy/2,x1=x0+dx*head,y1=y0+dy*head;
  c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
  const g=c.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,'rgba(255,200,80,0)');g.addColorStop(.7,`rgba(${s.critical?'255,180,90':'255,215,120'},${.8*(1-k)})`);g.addColorStop(1,`rgba(255,255,255,${1-k})`);
  c.strokeStyle=g;c.lineWidth=(s.critical?9:7)*(1-k);c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();
  c.strokeStyle=`rgba(255,255,255,${1-k})`;c.lineWidth=1.6;c.beginPath();c.moveTo(x0+dx*.3*head,y0+dy*.3*head);c.lineTo(x1,y1);c.stroke();c.restore();
  window.fxTextures?.draw(c,'light_01',cx,cy,box.width*(s.critical?.36:.28)*(1-k*.4),{color:s.critical?'#ffd08a':'#ffe9a0',alpha:.8*(1-k),additive:true});
 }
 if(streaks.length)frame=requestAnimationFrame(drawStreaks);else c.clearRect(0,0,box.width,box.height);
}
const baseRibbon=showRapidRibbon;
showRapidRibbon=function(swing,critical){
 if(!active()||!ensureCanvas())return baseRibbon(swing,critical);
 const rnd=(a,b)=>a+Math.random()*(b-a),odd=streakSeq++%2;
 streaks.push({start:performance.now(),angle:rnd(-.9,.9)+(odd?Math.PI:0),len:rnd(.55,.72),x:.5+rnd(-.1,.1),y:.5+rnd(-.1,.1),critical});
 if(!frame)frame=requestAnimationFrame(drawStreaks);
};
const streakStyle=document.createElement('style');
streakStyle.textContent=`.monster .light-speed-canvas{position:absolute;left:-40%;top:-40%;width:180%;height:180%;z-index:4;pointer-events:none;filter:drop-shadow(0 0 4px #fff2ae99)}`;
document.head.append(streakStyle);

window.lightSpeedApi={active,factor:FACTOR};
})();
