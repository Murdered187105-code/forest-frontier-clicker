// Навык «Круг арканы» (магия, переключаемый). Пока включён, сжигает 5 маны в секунду. За врагом стоит большой магический
// круг с четырьмя гнёздами под огоньки стихий: огонь, лёд, тьма, свет.
// Ручной режим: раз в 2 с на 2 с загорается случайный незакреплённый огонёк; клик по его четверти круга закрепляет его,
// и сразу загорается следующий. Автоматический режим: огоньки закрепляются сами, но появляются вдвое реже (раз в 4 с).
// Когда закреплены все четыре, круг схлопывается во врага и бьёт на 1000% урона атаки × skillPower(15), затем собирается заново.
// Вид — вариант 1 «Классический аркан» (variants/arcane-circle-variants.html): круг рисуется кодом, подложка, пламя и
// искры — текстуры Kenney из fx-textures.js.
(()=>{
const KEY='forest-frontier-arcane-circle-v1',NAME='Круг арканы',INDEX=15,SLOT=16;
const MANA_PER_SECOND=5,MIN_MANA=1,PERIOD=2,AUTO_SLOWER=2,IGNITE=.4,COLLAPSE=.85,MULT=10;
// Стихии по порядку гнёзд: сверху огонь, справа лёд, снизу тьма, слева свет.
const EL=[{name:'огонь',color:'#ff7a2a',light:'#ffd08a',rgb:'255,122,42'},{name:'лёд',color:'#6fd0ff',light:'#e0f6ff',rgb:'111,208,255'},{name:'тьма',color:'#a35cff',light:'#e0c8ff',rgb:'163,92,255'},{name:'свет',color:'#ffe680',light:'#fffbe0',rgb:'255,230,128'}];
const R=128,SOCK_R=R-17,GOLD='#ffd98a';// круг нарисован для радиуса 128 и масштабируется под врага
const BASE_R=210,REF_SIZE=230,SIZE_SHARE=.3,MIN_R=185,MAX_R=270;// радиус круга на арене (в её пикселях), см. readEnemy
const ICON=`<svg class="arcane-icon" viewBox="0 0 48 48" aria-hidden="true"><defs><radialGradient id="arcaneBg" cx=".5" cy=".4" r=".72"><stop offset="0" stop-color="#2c1f52"/><stop offset="1" stop-color="#0b0718"/></radialGradient></defs><circle cx="24" cy="24" r="23" fill="url(#arcaneBg)"/><circle cx="24" cy="24" r="17" fill="none" stroke="#ffd98a" stroke-width="1.6"/><circle cx="24" cy="24" r="13.5" fill="none" stroke="#ffd98a" stroke-width=".8"/><path d="M24 11.5 36.5 24 24 36.5 11.5 24z" fill="none" stroke="#b79bff" stroke-width="1.3"/><rect x="15.2" y="15.2" width="17.6" height="17.6" fill="none" stroke="#b79bff" stroke-width="1.3"/><circle cx="24" cy="7" r="3.2" fill="#ff7a2a"/><circle cx="41" cy="24" r="3.2" fill="#6fd0ff"/><circle cx="24" cy="41" r="3.2" fill="#a35cff"/><circle cx="7" cy="24" r="3.2" fill="#ffe680"/></svg>`;

let unlocked=false,auto=false;
// В сохранении нет режима — значит ручной (режим по умолчанию).
try{const saved=JSON.parse(localStorage.getItem(KEY));unlocked=saved?.unlocked===true;auto=saved?.auto===true;}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({unlocked,auto}));}catch{}};
const power=()=>MULT*(window.skillPower?.(INDEX)??1),num=x=>String(Math.round(x*100)/100).replace('.',',');

const style=document.createElement('style');
style.textContent=`
#arcaneSkill{cursor:pointer}
#arcaneSkill:disabled{cursor:default}
.arcane-icon{display:block;width:100%;height:100%}
#arcaneSkill .arcane-icon{position:absolute;inset:3px;width:calc(100% - 6px);height:calc(100% - 6px);pointer-events:none}
#arcaneSkill:not(.skill-unlocked) .arcane-icon{opacity:.4;filter:grayscale(.6)}
#arcaneSkill.mana-insufficient .arcane-icon{filter:saturate(.4) brightness(.7)}
#arcaneCircleBack,#arcaneCircleFront{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}
#arcaneCircleFront{z-index:4}
.talent-skill-icon .arcane-icon,.detail-root .arcane-icon{width:100%;height:100%;pointer-events:none}
#talentTreeContent .detail-root>.arcane-icon{flex:none;margin:0}
`;
document.head.append(style);

// ── Кнопка навыка (запас и слоты панели ведёт skill-dock.js) ──
const button=document.createElement('button');button.type='button';button.className='skill-slot';button.id='arcaneSkill';
button.innerHTML=`${ICON}<span class="skill-placeholder skill-empty-mark" aria-hidden="true">+</span><span class="skill-number">${SLOT}</span><span class="skill-mana-cost"></span>`;
document.querySelector('.skill-bar').append(button);
const burn=manaBurnFx(button,MANA_PER_SECOND),costLabel=button.querySelector('.skill-mana-cost');

// ── Два полотна в арене: круг — под врагом, искры и вспышка — над ним ──
// Нижнее полотно стоит в разметке перед #monster и без z-index, поэтому враг рисуется поверх круга, а надписи и панели
// (z-index 2 и больше) — поверх обоих. Координаты — пиксели арены без её масштаба (CSS zoom).
const arena=$('arena');
const back=document.createElement('canvas');back.id='arcaneCircleBack';back.setAttribute('aria-hidden','true');arena.insertBefore(back,$('monster'));
const front=document.createElement('canvas');front.id='arcaneCircleFront';front.setAttribute('aria-hidden','true');arena.append(front);
const bg=back.getContext('2d'),fg=front.getContext('2d');
const TAU=Math.PI*2,rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k,easeOut=k=>1-(1-k)**3,easeIn=k=>k*k*k,pick=a=>a[Math.floor(Math.random()*a.length)];
const SP=['spark_01','spark_04','spark_05'];
window.fxTextures?.preload('magic_03','flame_02','flame_05','light_01',...SP);
const tex=(g,n,x,y,s,o)=>window.fxTextures?.draw(g,n,x,y,s,o);
const quietFx=()=>!settings.animations||matchMedia('(prefers-reduced-motion: reduce)').matches;
const modalOpen=()=>!!document.querySelector('dialog[open]');
// Автоматический режим не останавливается из-за открытых окон; ручной (нужно кликать) ждёт, пока окно закроют.
const paused=()=>arena.classList.contains('dungeon-calm')||modalOpen()&&!auto;
const enemySprite=()=>document.querySelector('#monster > svg:not(.slash-effect)')||$('monster');
const zoomOf=()=>arena.currentCSSZoom||1;
// Круг стоит вокруг врага: центр — центр врага. Радиус почти постоянный: BASE_R для врага размером REF_SIZE, а разница
// в размере врага сказывается лишь на SIZE_SHARE (30%); пределы — MIN_R…MAX_R и не больше 42% высоты арены.
function readEnemy(){
 const zoom=zoomOf(),box=arena.getBoundingClientRect(),r=enemySprite().getBoundingClientRect();
 return {cx:(r.left+r.width/2-box.left)/zoom,cy:(r.top+r.height/2-box.top)/zoom,r:Math.min(clamp(BASE_R+(Math.max(r.width,r.height)/zoom-REF_SIZE)*SIZE_SHARE,MIN_R,MAX_R),box.height/zoom*.42)};
}
function fit(canvas,g,sharp){
 const zoom=zoomOf(),box=arena.getBoundingClientRect(),w=box.width/zoom,h=box.height/zoom,dpr=(sharp?Math.min(1.5,devicePixelRatio||1):1)*zoom,pw=Math.round(w*dpr),ph=Math.round(h*dpr);
 if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
 g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
}

// sock: 0 — гнездо пусто, 1 — огонёк горит и ждёт клика, 2 — закреплён. geo — где сейчас стоит круг (плавно едет за врагом).
// col — схлопывание {t}; grow — круг собирается заново (0…1); shown — круг проявился (0…1).
let on=false,running=false,last=0,time=0,tick=0,litT=0,col=null,grow=1,shown=0,flash=0,geo=null,tickTimer=0,saveTimer=0,manaUiTimer=0;
const sock=[0,0,0,0],parts=[],rings=[];
const angle=i=>(i*90-90)*Math.PI/180;

function glow(g,x,y,r,rgb,a){if(r<=0||a<=0)return;const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,`rgba(${rgb},${Math.min(1,a)})`);gr.addColorStop(1,`rgba(${rgb},0)`);g.save();g.globalCompositeOperation='lighter';g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();g.restore();}
// Светящаяся линия: широкий ореол, цветная линия и тонкая белая сердцевина. path(g) строит контур.
function lum(g,path,color,w,a=1){if(a<=0)return;g.save();g.globalCompositeOperation='lighter';g.lineCap='round';g.lineJoin='round';const base=g.globalAlpha;
 g.strokeStyle=color;g.globalAlpha=base*.2*a;g.lineWidth=w*3.6;g.beginPath();path(g);g.stroke();
 g.globalAlpha=base*.9*a;g.lineWidth=w;g.beginPath();path(g);g.stroke();
 g.strokeStyle='#ffffff';g.globalAlpha=base*.7*a;g.lineWidth=Math.max(.5,w*.3);g.beginPath();path(g);g.stroke();g.restore();}
const rot=(g,a,fn)=>{g.save();g.rotate(a);fn();g.restore();};
const ringPath=r=>g=>{g.moveTo(r,0);g.arc(0,0,r,0,TAU);};
const polyPath=(n,r,a0=0)=>g=>{for(let i=0;i<=n;i++){const a=a0+i/n*TAU;i?g.lineTo(Math.cos(a)*r,Math.sin(a)*r):g.moveTo(Math.cos(a)*r,Math.sin(a)*r);}};
const tickPath=(n,r0,r1)=>g=>{for(let i=0;i<n;i++){const a=i/n*TAU,c=Math.cos(a),s=Math.sin(a);g.moveTo(c*r0,s*r0);g.lineTo(c*r1,s*r1);}};
// Руны: десять знаков из отрезков, расставленных по окружности «ногами» к центру.
const GLYPHS=[[[[0,-1],[0,1]],[[0,-.2],[.7,-.9]],[[0,.1],[.7,.8]]],[[[-.6,-1],[-.6,1]],[[-.6,-1],[.6,0],[-.6,1]]],[[[-.6,1],[0,-1],[.6,1]],[[-.35,.2],[.35,.2]]],[[[0,-1],[0,1]],[[-.6,-.4],[0,.2],[.6,-.4]]],[[[-.6,-1],[.6,-1],[-.6,1],[.6,1]]],[[[0,-1],[.6,0],[0,1],[-.6,0],[0,-1]]],[[[-.6,-1],[-.6,1]],[[.6,-1],[.6,1]],[[-.6,-.3],[.6,.3]]],[[[0,-1],[0,1]],[[-.6,-.5],[.6,-.5]],[[-.4,.4],[.4,.4]]],[[[-.6,1],[-.6,-1],[.5,-.3],[-.6,.3]]],[[[-.5,-1],[.5,1]],[[.5,-1],[-.5,1]],[[0,-1],[0,1]]]];
const runePath=(n,r,size,seed)=>g=>{for(let i=0;i<n;i++){const a=i/n*TAU,c=Math.cos(a),s=Math.sin(a);for(const line of GLYPHS[(i*7+seed)%GLYPHS.length])line.forEach(([x,y],j)=>{const px=c*(r-y*size)-s*x*size,py=s*(r-y*size)+c*x*size;j?g.lineTo(px,py):g.moveTo(px,py);});}};
// Знаки стихий в гнёздах: огонь — треугольник, лёд — снежинка, тьма — полумесяц, свет — солнце.
const sigilPath=(i,x,y,s)=>g=>{
 if(i===0){g.moveTo(x,y-s);g.lineTo(x+s*.9,y+s*.75);g.lineTo(x-s*.9,y+s*.75);g.closePath();}
 else if(i===1){for(let k=0;k<3;k++){const a=k*Math.PI/3+Math.PI/6;g.moveTo(x-Math.cos(a)*s,y-Math.sin(a)*s);g.lineTo(x+Math.cos(a)*s,y+Math.sin(a)*s);}}
 else if(i===2){g.moveTo(x+s*.5,y-s*.85);g.arc(x,y,s,-1.05,1.05,true);g.arc(x+s*.55,y,s*.9,2.05,-2.05,false);}
 else{g.moveTo(x+s*.42,y);g.arc(x,y,s*.42,0,TAU);for(let k=0;k<8;k++){const a=k*TAU/8;g.moveTo(x+Math.cos(a)*s*.66,y+Math.sin(a)*s*.66);g.lineTo(x+Math.cos(a)*s,y+Math.sin(a)*s);}}
};
function flame(g,x,y,s,el){
 glow(g,x,y,s*2.3,el.rgb,.55);
 tex(g,'flame_02',x,y-s*.25,s*2.5,{color:el.color,alpha:.85,rotation:Math.sin(time*5+x)*.3,additive:true});
 tex(g,'flame_05',x,y-s*.3,s*1.8,{color:el.light,alpha:.8,rotation:-Math.sin(time*6+y)*.35,additive:true});
 g.save();g.globalCompositeOperation='lighter';g.fillStyle='#ffffff';g.beginPath();g.arc(x,y,s*.3,0,TAU);g.fill();g.restore();
}
// Круг «Классический аркан» в своих единицах (радиус R), центр в начале координат.
function drawCircle(g){
 const t=quietFx()?0:time,ct=col?col.t:0;
 tex(g,'magic_03',0,0,R*2.02,{color:'#8a6cff',alpha:.32,rotation:t*.15,additive:true});
 lum(g,ringPath(R),GOLD,1.8);lum(g,ringPath(R-7),GOLD,1);lum(g,ringPath(R-27),GOLD,1);
 rot(g,t*.25,()=>lum(g,runePath(24,R-17,5.5,3),'#b79bff',1.2));
 rot(g,-t*.2,()=>{lum(g,polyPath(4,R-30),'#a98bff',1.3);lum(g,polyPath(4,R-30,Math.PI/4),'#a98bff',1.3);});
 lum(g,ringPath(R*.5),GOLD,1);rot(g,t*.4,()=>lum(g,tickPath(16,R*.5,R*.5+6),GOLD,1));
 for(let i=0;i<4;i++){
  const an=angle(i),x=Math.cos(an)*SOCK_R,y=Math.sin(an)*SOCK_R,st=sock[i],el=EL[i],pulse=.5+.5*Math.sin(time*10);
  // загоревшаяся четверть круга подсвечена клином — видно, куда кликать
  if(st===1){const gr=g.createRadialGradient(0,0,R*.2,0,0,R);gr.addColorStop(0,`rgba(${el.rgb},0)`);gr.addColorStop(1,`rgba(${el.rgb},${.12+.14*pulse})`);g.save();g.globalCompositeOperation='lighter';g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.arc(0,0,R,an-Math.PI/4,an+Math.PI/4);g.closePath();g.fill();g.restore();
   lum(g,gg=>{gg.moveTo(Math.cos(an-Math.PI/4)*R,Math.sin(an-Math.PI/4)*R);gg.arc(0,0,R,an-Math.PI/4,an+Math.PI/4);},el.color,2.4,.5+.5*pulse);}
  g.save();g.fillStyle='rgba(14,10,26,.9)';g.beginPath();g.arc(x,y,13,0,TAU);g.fill();g.restore();lum(g,gg=>{gg.moveTo(x+13,y);gg.arc(x,y,13,0,TAU);},GOLD,1.3);
  lum(g,sigilPath(i,x,y,6),el.color,1.3,st?1:.5);
  if(st===1){flame(g,x,y,13+3*pulse,el);
   // кольцо вокруг огонька — сколько он ещё горит (в автоматическом режиме он закрепляется сам)
   if(!auto)lum(g,gg=>{gg.moveTo(x,y-19);gg.arc(x,y,19,-Math.PI/2,-Math.PI/2+TAU*clamp(1-litT/PERIOD));},el.light,2);}
  else if(st===2)flame(g,x,y,19+(col?8*Math.sin(ct*20)**2:0),el);
 }
}
function sparks(x,y,n,color,scale){for(let i=0;i<n&&parts.length<300;i++){const a=rnd(0,TAU),v=rnd(40,200)*scale;parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,grav:120*scale,life:rnd(.35,.7),age:0,size:rnd(8,15)*scale,tex:pick(SP),color,rot:rnd(0,TAU),vr:rnd(-3,3)});}}

// ── Правила ──
// Гаснет незакреплённый огонёк и загорается случайный из пустых гнёзд.
function lightNext(){
 for(let i=0;i<4;i++)if(sock[i]===1)sock[i]=0;
 const free=[0,1,2,3].filter(i=>sock[i]===0);if(!free.length)return;
 sock[pick(free)]=1;litT=0;window.skillSfx?.play('arcaneLight');
}
// Огонёк закреплён. В ручном режиме сразу загорается следующий; четвёртый запускает схлопывание.
function setSocket(i){
 sock[i]=2;window.skillSfx?.play('arcaneSet');
 if(!quietFx()&&geo){const s=geo.r/R,an=angle(i),x=geo.cx+Math.cos(an)*SOCK_R*s,y=geo.cy+Math.sin(an)*SOCK_R*s;sparks(x,y,12,EL[i].color,s);rings.push({x,y,r0:8*s,r1:44*s,life:.4,age:0,color:EL[i].color,width:3*s});}
 if(sock.every(v=>v===2)){col={t:0};return;}
 if(!auto){lightNext();tick=PERIOD;}
}
// Схлопывание дошло до врага: 1000% урона атаки × сила навыка. Бьёт и при открытых окнах.
function strike(){
 const k=power();window.skillSfx?.play('arcaneBoom');
 if(!quietFx()&&geo){const s=geo.r/R;flash=1;
  EL.forEach((el,i)=>{sparks(geo.cx,geo.cy,12,el.color,s*1.4);rings.push({x:geo.cx,y:geo.cy,r0:14*s,r1:(70+i*28)*s,life:.5+i*.07,age:0,color:el.color,width:4*s});});
  const m=$('monster');m.style.setProperty('--power-shake-scale',1.4);m.classList.remove('hit','power-shaken');void m.offsetWidth;m.classList.add('power-shaken');setTimeout(()=>m.classList.remove('power-shaken'),350);}
 const long=longDamageFloat,through=hitThroughWindows;longDamageFloat=hitThroughWindows=true;try{if(!window.iceBlockApi?.absorb(k))attack(true,k);}finally{longDamageFloat=long;hitThroughWindows=through;}// во льду урон копится («Ледяная глыба»)
}
function rules(dt){
 if(!on||paused())return;
 if(col){col.t+=dt;if(col.t<COLLAPSE)return;
  // Круг схлопнулся. Если врага сейчас нет (убит, следующий ещё не вышел) — удар ждёт его до двух секунд.
  if(!locked&&hp>0)strike();else if(col.t<COLLAPSE+2)return;
  col=null;sock.fill(0);grow=0;tick=PERIOD*.5;return;}
 const lit=sock.indexOf(1);
 if(lit>=0){litT+=dt;if(auto&&litT>=IGNITE){setSocket(lit);if(col)return;}}
 if((tick-=dt)<=0){tick=PERIOD*(auto?AUTO_SLOWER:1);lightNext();}
}
function setOn(value,noCooldown=false){
 if(on===value)return;on=value;burn.setOn(on,noCooldown);button.setAttribute('aria-pressed',on);
 sock.fill(0);col=null;litT=0;
 if(on){tick=.7;tickTimer=0;grow=1;geo=readEnemy();window.skillSfx?.play('arcaneOn');start();}else saveProgress();
 updateUI();
}
function toggle(){
 if(on){setOn(false);return;}
 renderMana();checkBossTimer();
 if(!unlocked||modalOpen()||!burn.ready())return;
 if(mana<MIN_MANA){showManaWarning(button);return;}
 setOn(true);
 $('message').textContent=NAME+(auto?': огоньки закрепляются сами.':': кликай по той части круга, где загорелся огонёк.')+' Четыре огонька — удар на '+Math.round(power()*100)+'% урона.';
}
function updateUI(){
 button.classList.toggle('skill-unlocked',unlocked);
 button.classList.toggle('mana-insufficient',unlocked&&!on&&mana<MIN_MANA);
 button.disabled=!unlocked;
 costLabel.textContent=num(MANA_PER_SECOND)+'/с';costLabel.setAttribute('aria-label','Стоимость: '+num(MANA_PER_SECOND)+' маны в секунду');
 button.title=unlocked?NAME+' · '+(auto?'автоматический: огонёк раз в '+num(PERIOD*AUTO_SLOWER)+' с':'ручной: огонёк раз в '+num(PERIOD)+' с, клик по его части круга')+' · удар на '+Math.round(power()*100)+'% урона · '+num(MANA_PER_SECOND)+' маны в секунду · '+(on?'выключить':'включить'):'';
 button.setAttribute('aria-label',NAME+(on?' — включён, закреплено огоньков: '+sock.filter(v=>v===2).length:''));
 setSkillHidden(button,!unlocked,SLOT);
 section.classList.toggle('skill-open',unlocked);
 updateTreePoints();
}

// ── Кадр ──
// Мана считается по реальному времени, как у «Вихря» и «Града стрел».
function burnMana(dt){
 if(!on)return;
 // Навык вынесли из слота: кнопки выключения больше нет, поэтому он выключается сам.
 if(!button.closest('.skill-bar')){setOn(false);return;}
 if(paused())return;
 tickTimer+=dt;saveTimer+=dt;manaUiTimer+=dt;
 regenerateMana();mana=Math.max(0,Number((mana-MANA_PER_SECOND*dt).toFixed(6)));
 if(manaUiTimer>=.1){manaUiTimer=0;renderMana();}
 if(tickTimer>=1){tickTimer-=1;burn.tick(MANA_PER_SECOND);}
 if(saveTimer>=3){saveTimer=0;saveProgress();}
 if(mana<=0){renderMana();setOn(false);showManaWarning(button);}
}
function frame(now){
 // После скрытой вкладки время не навёрстывается (потолок 1 с).
 const dt=clamp((now-last)/1000,0,1);last=now;time+=dt;
 burnMana(dt);rules(dt);
 shown=clamp(shown+(on?dt/.6:-dt/.5));grow=clamp(grow+dt/.6);flash=Math.max(0,flash-dt*2.6);
 for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.age+=dt;if(p.age>=p.life){parts.splice(i,1);continue;}p.vy+=p.grav*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;}
 for(let i=rings.length-1;i>=0;i--){rings[i].age+=dt;if(rings[i].age>=rings[i].life)rings.splice(i,1);}
 // круг плавно переезжает к новому врагу и подстраивается под его размер
 if(on&&!col){const e=readEnemy(),f=Math.min(1,dt*6);if(!geo)geo=e;else{geo.cx+=(e.cx-geo.cx)*f;geo.cy+=(e.cy-geo.cy)*f;geo.r+=(e.r-geo.r)*f;}}
 fit(back,bg,true);fit(front,fg,false);
 const hidden=arena.classList.contains('dungeon-calm'),alpha=easeOut(shown)*easeOut(grow),ct=col?col.t:0;
 const k=col?(ct<.35?1+.06*Math.sin(ct/.35*Math.PI):1-easeIn(clamp((ct-.35)/.5))):.75+.25*easeOut(grow);
 if(!hidden&&geo&&alpha>0&&k>0){
  const s=geo.r/R*k;
  glow(bg,geo.cx,geo.cy,geo.r*1.5*k,'255,217,138',.1*alpha+(col?.25:0));
  bg.save();bg.translate(geo.cx,geo.cy);bg.scale(s,s);if(col&&ct>.35)bg.rotate(easeIn(clamp((ct-.35)/.5))*5);bg.globalAlpha=alpha;drawCircle(bg);bg.restore();
 }
 if(!hidden){
  for(const p of parts){const q=p.age/p.life,al=q<.12?q/.12:1-(q-.12)/.88;tex(fg,p.tex,p.x,p.y,p.size,{color:p.color,alpha:al,rotation:p.rot,additive:true});}
  fg.save();fg.globalCompositeOperation='lighter';
  for(const r of rings){const q=r.age/r.life;fg.globalAlpha=1-q;fg.strokeStyle=r.color;fg.lineWidth=r.width*(1-q)+.5;fg.beginPath();fg.arc(r.x,r.y,Math.max(1,lerp(r.r0,r.r1,easeOut(q))),0,TAU);fg.stroke();}
  fg.restore();
  if(flash>0&&geo)glow(fg,geo.cx,geo.cy,geo.r*1.9,'255,240,220',.6*flash);
 }
 if(on||shown>0||parts.length||rings.length||flash>0)requestAnimationFrame(frame);else{running=false;fit(back,bg,true);fit(front,fg,false);}
}
function start(){if(running)return;running=true;last=performance.now();requestAnimationFrame(frame);}
// Свёрнутое приложение: кадров нет, поэтому автоматический режим идёт от фоновых тиков — тот же расчёт без рисования.
window.hiddenTick?.(()=>{
 if(!on||!auto)return;
 const now=performance.now(),dt=clamp((now-last)/1000,0,5);last=now;
 burnMana(dt);const steps=Math.max(1,Math.ceil(dt/.1));for(let i=0;i<steps;i++)rules(dt/steps);
});

// Ручной режим: клик по четверти круга, где горит огонёк, закрепляет его. Клик при этом делает и своё обычное дело (удар по врагу).
arena.addEventListener('pointerdown',event=>{
 if(!on||auto||col||!geo||event.button!==0||paused()||event.target.closest('button,a,input,select,dialog'))return;
 const lit=sock.indexOf(1);if(lit<0)return;
 const zoom=zoomOf(),box=arena.getBoundingClientRect(),dx=(event.clientX-box.left)/zoom-geo.cx,dy=(event.clientY-box.top)/zoom-geo.cy;
 if(Math.hypot(dx,dy)>geo.r*1.14)return;
 let diff=Math.abs(Math.atan2(dy,dx)-angle(lit))%TAU;if(diff>Math.PI)diff=TAU-diff;
 if(diff<=Math.PI/4)setSocket(lit);
},true);
button.addEventListener('click',toggle);
setInterval(updateUI,200);

// ── Окно талантов: ветка в «Магии» ──
const section=document.createElement('section');section.className='talent-section skill-'+SLOT+' openable-tree';section.tabIndex=0;section.setAttribute('role','button');section.setAttribute('aria-haspopup','dialog');section.setAttribute('aria-label','Открыть древо: '+NAME);
section.innerHTML=`<div class="talent-section-heading"><span class="talent-skill-icon" id="arcaneTreeIcon">${ICON}</span><div><h3>${NAME}</h3><span>Древо талантов</span></div><small id="arcaneTreePoints"></small></div><div class="talent-preview" aria-hidden="true"><span class="talent-node root-node">${SLOT}</span></div><p>Четыре огонька · удар ${MULT*100}% · переключаемый</p>`;
const magic=TALENT_CATEGORIES.find(c=>c.id==='magic');magic.skills.push(INDEX);magic.box.querySelector('.talent-category-row').append(section);talentTreeNames[INDEX]=NAME;
section.onclick=event=>{if(!event.target.closest('button'))openTalentTree(INDEX);};
section.onkeydown=event=>{if(event.target===section&&(event.key==='Enter'||event.code==='Space')){event.preventDefault();event.stopPropagation();openTalentTree(INDEX);}};

function showInfo(anchor){
 hideItemTooltip(true);(anchor.closest('dialog[open]')||document.body).append(itemTooltip);itemTooltip.replaceChildren();itemTooltip.className='item-tooltip skill-info-tooltip';
 const title=document.createElement('h3');title.textContent=NAME;
 const text=document.createElement('p');text.textContent='Переключаемый навык: за врагом появляется магический круг с четырьмя гнёздами — огонь, лёд, тьма и свет. В ручном режиме раз в '+num(PERIOD)+' с на '+num(PERIOD)+' с загорается случайный огонёк: кликни по его части круга, и он закрепится, а следующий загорится сразу. В автоматическом огоньки закрепляются сами, но появляются раз в '+num(PERIOD*AUTO_SLOWER)+' с. Четыре закреплённых огонька схлопывают круг во врага. Режим переключается в этом окне, под значком навыка. Когда мана кончается, навык выключается.';
 const state=document.createElement('p');state.className='skill-info-state';state.textContent=unlocked?'Навык открыт · '+(window.skillDockHint?.('arcaneCircle')||'перетащи на панель'):skillUnlockHint(INDEX);
 itemTooltip.append(title,tooltipRow('🔮','Режим',auto?'автоматический · огонёк раз в '+num(PERIOD*AUTO_SLOWER)+' с':'ручной · огонёк раз в '+num(PERIOD)+' с'),tooltipRow('💧','Мана',num(MANA_PER_SECOND)+' в секунду'),tooltipRow('💥','Удар круга',Math.round(power()*100)+'% урона атаки'),tooltipRow('⏱','Перезарядка','5 с после выключения'),text,state);
 itemTooltip.hidden=false;if(itemTooltip.showPopover&&!itemTooltip.matches(':popover-open'))itemTooltip.showPopover();placeItemTooltip(anchor);
}
skillUnlockers[INDEX]=()=>unlock();
function unlock(){
 if(unlocked||!spendSkillUnlock(INDEX))return;
 unlocked=true;save();saveProgress();render();updateUI();updateTalentCategories();window.skillDockRefresh?.();
}
const originalOpenTree=openTalentTree;
openTalentTree=function(index){
 originalOpenTree(index);
 $('talentTreeDialog').querySelector('.arcane-mode')?.remove();
 if(index!==INDEX)return;
 const old=$('talentTreeContent').querySelector('.detail-root'),root=document.createElement('button');
 root.type='button';root.className='detail-root talent-node';root.innerHTML=ICON;root.classList.toggle('talent-learned',unlocked);root.setAttribute('aria-label',NAME);
 const info=()=>showInfo(root);
 root.addEventListener('mouseenter',info);root.addEventListener('mouseleave',hideItemTooltip);root.addEventListener('focus',info);root.addEventListener('blur',hideItemTooltip);
 root.addEventListener('click',()=>{unlock();root.classList.toggle('talent-learned',unlocked);info();renderMode();});
 old?.replaceWith(root);
 renderMode();
};
// Переключатель режима в окне древа (оформление — общие стили .spin-mode из sword-spin.js).
function setMode(value){
 if(auto===value)return;auto=value;save();
 // огонёк, ждавший клика, гаснет; закреплённые остаются
 for(let i=0;i<4;i++)if(sock[i]===1)sock[i]=0;tick=.6;
 updateUI();const box=$('talentTreeDialog').querySelector('.arcane-mode');if(box)fillMode(box);
}
function fillMode(box){
 box.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.mode==='auto')===auto)));
 box.querySelector('small').textContent=auto?'Огоньки закрепляются сами, но появляются раз в '+num(PERIOD*AUTO_SLOWER)+' секунды.':'Огонёк загорается раз в '+num(PERIOD)+' секунды: кликни по его части круга, и следующий загорится сразу.';
}
function renderMode(){
 let box=$('talentTreeDialog').querySelector('.arcane-mode');
 if(!unlocked){box?.remove();return;}
 if(!box){
  box=document.createElement('div');box.className='spin-mode arcane-mode';box.setAttribute('role','group');box.setAttribute('aria-label','Режим навыка '+NAME);
  box.innerHTML='<span class="spin-mode-label">Режим круга</span><div class="spin-mode-buttons"><button type="button" data-mode="manual">Ручной</button><button type="button" data-mode="auto">Автоматический</button></div><small></small>';
  box.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode==='auto')));
  $('talentTreeContent').before(box);
 }
 fillMode(box);
}

// Сброс боя (этап, вход и выход из подземелья, отступление) выключает навык, как «Вихрь» и «Град стрел».
const originalClearBattle=clearBattle;
clearBattle=function(){originalClearBattle.apply(this,arguments);setOn(false,true);parts.length=rings.length=0;flash=0;};
// Админ-панель.
($('adminUnlockStorm')||$('adminUnlockFireball')||$('adminUnlockAim')).insertAdjacentHTML('afterend','<button id="adminUnlockArcane" type="button">Открыть '+NAME+'</button>');
$('adminUnlockArcane').addEventListener('click',()=>{unlocked=true;save();updateUI();updateTalentCategories();window.skillDockRefresh?.();adminCommit(NAME+' открыт.');});
// Сброс прогресса закрывает навык, «Вернуть прогресс» в течение минуты возвращает его.
let backup=null;
$('confirmReset').addEventListener('click',()=>{backup={until:Date.now()+60000,unlocked};setOn(false,true);unlocked=false;save();updateUI();});
$('undoReset').addEventListener('click',()=>{if(backup&&Date.now()<backup.until){unlocked=backup.unlocked;save();updateUI();}backup=null;});

window.arcaneCircleApi={unlocked:()=>unlocked,active:()=>on,toggle,auto:()=>auto,setAuto:setMode,
 state:()=>({sock:[...sock],lit:sock.indexOf(1),litT,collapsing:!!col,geo:geo&&{...geo}})};
updateUI();
})();
