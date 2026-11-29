// Вид первозданных предметов («Звёздная бездна» с серебряной рамкой): чёрная карточка с мерцающими звёздами,
// дышащее белое свечение, бегущая серебряная рамка, чёрно-белое сияние за картинкой и дымка «Дымящаяся кромка»:
// мелкие частицы дыма рождаются прямо на кромке карточки, тянутся чуть внутрь и вверх и тают за полсекунды.
// Дымка рисуется на canvas внутри карточки, поэтому соседние ячейки не перекрывает. Картинка предмета не меняется.
// Ядро ставит класс .primordial на карточку инвентаря, ячейку экипировки и подсказку; модуль сам добавляет
// и убирает слои звёзд, свечения и дымки. Рамка и сияние — от divine-fx.js, здесь только перекрашиваются.
// Дым — текстуры Kenney smoke_01…05 из fx-textures.js.
(()=>{
 const HOSTS='.item-card.primordial,.equipment-slot.primordial';
 // Дымка: rate — частиц в секунду на карточку 96×128 (больше карточка — больше частиц), band — расстояние от кромки (px),
 // vy — подъём (px/с), inward — снос к центру (px/с), life — жизнь (с), size — размер (px), grow — рост к концу жизни.
 const SMOKE={tex:['smoke_01','smoke_02','smoke_03','smoke_04','smoke_05'],colors:['#ffffff','#c8c8c8'],
  rate:80,band:[0,2],vy:[6,10],inward:[3,7],life:[.55,.95],size:[4,7],grow:1.5,alpha:.32,wobble:1};
 const css=document.createElement('style');
 css.textContent=`
:is(#primordial-fx,html) .primordial.primordial.primordial{--rc:#f2f2f2!important;position:relative;isolation:isolate;
 border-color:#ffffffcc!important;background:#020203!important;box-shadow:none!important}
.pf-stars{position:absolute;inset:0;z-index:-2;border-radius:inherit;pointer-events:none;overflow:hidden;background:#020203}
.pf-stars::before{content:'';position:absolute;inset:0;
 background:radial-gradient(1px 1px at 12% 18%,#fff,#0000),radial-gradient(1px 1px at 78% 12%,#fff,#0000),radial-gradient(1.5px 1.5px at 30% 72%,#fff,#0000),
 radial-gradient(1px 1px at 88% 64%,#fff,#0000),radial-gradient(1px 1px at 55% 40%,#ddd,#0000),radial-gradient(1.5px 1.5px at 18% 48%,#fff,#0000),
 radial-gradient(1px 1px at 66% 86%,#fff,#0000),radial-gradient(1px 1px at 42% 10%,#ccc,#0000),radial-gradient(1px 1px at 92% 34%,#fff,#0000),
 radial-gradient(ellipse at 50% 38%,#ffffff1c,#0000 60%);animation:pf-twinkle 2.6s ease-in-out infinite}
.pf-glow{position:absolute;inset:0;z-index:4;border-radius:inherit;pointer-events:none;animation:pf-breathe 3s ease-in-out infinite}
.pf-smoke{position:absolute;inset:0;width:100%;height:100%;z-index:-1;border-radius:inherit;pointer-events:none}
:is(#primordial-fx,html) .primordial.primordial .item-rarity{color:#f4f4f4!important;letter-spacing:.06em}
:is(#primordial-fx,html) .primordial.primordial .item-level-plate{background:linear-gradient(#fafafa,#a8a8a8)!important;color:#111!important;border-color:#fff!important;text-shadow:none!important}
:is(#primordial-fx,html) .primordial.primordial .divine-frame{background:conic-gradient(from var(--divine-ang),#fff,#9a9a9a,#fff,#2a2a2a,#fff 50%,#5a5a5a 60%,#fff)!important}
:is(#primordial-fx,html) .primordial.primordial .divine-aura{filter:grayscale(1) brightness(1.4);opacity:.7}
:is(#primordial-fx,html) .primordial.primordial img.divine-img{filter:drop-shadow(0 0 8px #ffffffbb)!important}
@keyframes pf-twinkle{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes pf-breathe{0%,100%{box-shadow:inset 0 0 14px #ffffff33,0 0 8px #ffffff33}50%{box-shadow:inset 0 0 22px #ffffff66,0 0 18px #ffffff77}}
@media (prefers-reduced-motion:reduce){.pf-stars::before,.pf-glow{animation:none!important}.pf-smoke{display:none}}`;
 document.head.append(css);
 const still=matchMedia('(prefers-reduced-motion:reduce)');
 window.fxTextures?.preload(...SMOKE.tex);

 const rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
 const hosts=new Map();// карточка → {canvas, ctx, parts, debt, w, h}
 function decorate(host){
  if(hosts.has(host)&&host.querySelector(':scope>.pf-stars'))return;
  const stars=document.createElement('span');stars.className='pf-stars';
  const canvas=document.createElement('canvas');canvas.className='pf-smoke';
  const glow=document.createElement('span');glow.className='pf-glow';
  host.prepend(stars,canvas);host.append(glow);
  hosts.set(host,{canvas,ctx:canvas.getContext('2d'),parts:[],debt:Math.random(),w:0,h:0});
  if(!running){running=true;last=performance.now();requestAnimationFrame(frame);}
 }
 function undecorate(host){host.querySelectorAll(':scope>:is(.pf-stars,.pf-glow,.pf-smoke)').forEach(n=>n.remove());hosts.delete(host);}
 function sweep(){for(const host of hosts.keys())if(!host.isConnected||!host.matches(HOSTS))undecorate(host);}

 // Частица рождается в случайной точке периметра (у кромки) и движется вверх и немного к центру карточки.
 function spawn(e){
  const {w,h}=e;let r=Math.random()*2*(w+h),x,y;const d=rnd(...SMOKE.band);
  if(r<w){x=r;y=d;}else if((r-=w)<w){x=r;y=h-d;}else if((r-=w)<h){x=d;y=r;}else{x=w-d;y=r-h;}
  const cx=w/2-x,cy=h/2-y,len=Math.hypot(cx,cy)||1,inward=rnd(...SMOKE.inward);
  e.parts.push({x,y,vx:cx/len*inward,vy:-rnd(...SMOKE.vy)+cy/len*inward*.5,life:rnd(...SMOKE.life),age:0,size:rnd(...SMOKE.size),
   tex:pick(SMOKE.tex),color:pick(SMOKE.colors),rot:Math.random()*6.28,vr:rnd(-1,1),ph:Math.random()*6.28});
 }
 // Один цикл на все карточки; скрытые (закрытое окно) не рисуются, без первозданных цикл останавливается.
 let running=false,last=0;
 function frame(now){
  if(!hosts.size){running=false;return;}
  const dt=Math.min(.05,(now-last)/1000);last=now;const dpr=Math.min(2,devicePixelRatio||1);
  for(const [host,e] of hosts){
   const w=host.clientWidth,h=host.clientHeight;
   if(!w||!h||still.matches){if(e.parts.length){e.parts=[];e.ctx.clearRect(0,0,e.canvas.width,e.canvas.height);}continue;}
   if(e.w!==w||e.h!==h){e.w=w;e.h=h;e.canvas.width=Math.round(w*dpr);e.canvas.height=Math.round(h*dpr);}
   e.debt+=SMOKE.rate*dt*(w+h)/224;while(e.debt>=1){spawn(e);e.debt--;}
   const g=e.ctx;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
   e.parts=e.parts.filter(p=>(p.age+=dt)<p.life);
   for(const p of e.parts){
    const t=p.age/p.life;p.x+=p.vx*dt+Math.sin(p.ph+p.age*4)*SMOKE.wobble*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;
    const a=SMOKE.alpha*Math.min(1,t/.15)*(1-t)**1.2,src=window.fxTextures?.tint(p.tex,p.color,64);if(!src||a<=0)continue;
    const s=p.size*(1+(SMOKE.grow-1)*t);g.globalAlpha=a;g.save();g.translate(p.x,p.y);g.rotate(p.rot);g.drawImage(src,-s/2,-s/2,s,s);g.restore();
   }
  }
  requestAnimationFrame(frame);
 }
 function scan(node){if(node.matches?.(HOSTS))decorate(node);node.querySelectorAll?.(HOSTS).forEach(decorate);}
 let queued=false;
 new MutationObserver(records=>{
  for(const r of records){if(r.type==='attributes'){if(r.target.matches(HOSTS))decorate(r.target);}else r.addedNodes.forEach(n=>n.nodeType===1&&scan(n));}
  if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;sweep();});}
 }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
 scan(document.body);
})();
