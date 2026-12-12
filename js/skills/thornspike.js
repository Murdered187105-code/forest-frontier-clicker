// Навык «Острошип» (магия). За 40 маны навык действует 40 секунд (по часам, смерть врага его не прерывает) и сразу
// накладывает на врага стак дебафа «Шипы». Пока он действует, каждые 3 базовых удара из-за краёв арены вылетают две
// призрачные лозы, на секунду окутывают врага и пропадают, оставляя ещё стак (стаки без предела, значок со счётчиком ведёт
// debuffs.js). У «Шипов» срока нет: они держатся до смерти врага, даже когда навык закончился, повторное применение добавляет
// стак к прежним. Каждый стак умножает урон базового удара (клик, пробел, автоатака)
// на 1,2 — как клики у «Огненного шара»: удар × 1,2^стаки; прибавка идёт отдельным ударом и умножается на skillPower(13). Вид — вариант 5 «Лоза духов»
// (variants/thornspike-variants.html) без лозы по краям экрана; искры — текстуры Kenney из fx-textures.js.
(()=>{
const KEY='forest-frontier-thornspike-v1',NAME='Острошип',INDEX=13,SLOT=14;
const MANA_COST=40,DURATION=40000,EVERY=3,STEP=1.2,IN_MS=500,HOLD_MS=1000,OUT_MS=400,MAX_DRAWN=5;
// Вид лозы: толщина, шаг и длина шипов — для врага шириной 150 px, под размер врага всё умножается на масштаб.
const ST={w:4.5,color:'#5fe6ff',light:'#e6fcff',thorn:'#e6fcff',thornLen:10,thornStep:16,glow:'90,220,255',pop:'#aef2ff'};
const ICON=`<img class="thornspike-icon" src="assets/thornspike-icon.webp" alt="" aria-hidden="true" draggable="false">`;

let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{};}catch{}
let unlocked=saved.unlocked===true,activeUntil=Number(saved.activeUntil)||0;
const active=()=>activeUntil>Date.now();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({unlocked,activeUntil}));}catch{}};
// Прибавка к урону удара при нынешних стаках: 1,2^стаки − 1 (1 стак — +20%, 2 — +44%, 5 — +149%), умноженная на силу навыка.
const T=key=>window.skillTalents?.rank(key)||0;// таланты навыка — skill-talents.js
const manaCost=()=>MANA_COST-T('thorn_mana')*2,manaText=()=>String(manaCost()),duration=()=>DURATION+T('thorn_long')*2000,every=()=>T('thorn_growth')?2:EVERY;
const gain=(n=stacks)=>(STEP**n-1)*(1+T('thorn_power')*.1)*(window.skillPower?.(INDEX)??1),pct=x=>Math.round(x*100),comma=x=>String(x).replace('.',',');

const style=document.createElement('style');
style.textContent=`
.thornspike-icon{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover}
#thornspikeSkill .thornspike-icon{position:absolute;inset:3px;width:calc(100% - 6px);height:calc(100% - 6px);pointer-events:none}
#thornspikeSkill:not(.skill-unlocked) .thornspike-icon{opacity:.4;filter:grayscale(.6)}
#thornspikeSkill.mana-insufficient:not(.thornspike-on) .thornspike-icon{filter:saturate(.4) brightness(.7)}
#thornspikeSkill.thornspike-on .thornspike-icon{opacity:.45}
#thornspikeSkill .thornspike-count{position:absolute;inset:0;display:grid;place-items:center;font-size:17px;font-weight:800;color:#e6fcff;pointer-events:none;text-shadow:0 1px 5px #000,0 0 6px #0a6a8a;z-index:3}
#thornspikeSkill.thornspike-on::before{content:'';position:absolute;inset:-2px;border-radius:50%;background:conic-gradient(from 0deg,#5fe6ff 0deg var(--cooldown-angle),#5fe6ff22 var(--cooldown-angle) 360deg);mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));pointer-events:none;z-index:2}
#thornspikeSkill .skill-number,#thornspikeSkill .skill-mana-cost{z-index:4}
#thornspikeSkill.thornspike-on{box-shadow:0 0 14px #2ad0ff99,inset 0 0 10px #5fe6ff}
.skill-bar .skill-slot.thornspike-on{filter:none}
.float.thorn-float{color:#aef2ff!important;text-shadow:0 1px 3px #000,0 0 8px #2ad0ff!important}
.talent-skill-icon .thornspike-icon,.detail-root .thornspike-icon{width:100%;height:100%;pointer-events:none}
#talentTreeContent .detail-root>.thornspike-icon{flex:none;margin:0}
`;
document.head.append(style);

// ── Кнопка навыка (запас и слоты панели ведёт skill-dock.js) ──
const button=document.createElement('button');button.type='button';button.className='skill-slot';button.id='thornspikeSkill';
button.innerHTML=`${ICON}<span class="skill-placeholder thornspike-count"></span><span class="skill-placeholder skill-empty-mark" aria-hidden="true">+</span><span class="skill-number">${SLOT}</span><span class="skill-mana-cost" aria-label="Стоимость: ${MANA_COST} маны">${MANA_COST}</span>`;
document.querySelector('.skill-bar').append(button);
const arena=$('arena');

// ── Полотно поверх экрана ──
const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
canvas.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:8;width:100%;height:100%';document.body.append(canvas);
const ctx=canvas.getContext('2d');let cw=0,ch=0;
const fit=()=>{const w=innerWidth,h=innerHeight;if(w!==cw||h!==ch){cw=w;ch=h;canvas.width=w;canvas.height=h;}ctx.setTransform(1,0,0,1,0,0);};
const TAU=Math.PI*2,rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),easeOut=k=>1-(1-k)**3,pick=a=>a[Math.floor(Math.random()*a.length)];
const SP=['spark_01','spark_04'],preload=()=>window.fxTextures?.preload(...SP);
// Враг на экране: центр, радиус витков, верх и низ, масштаб лозы (k) и прямоугольник арены.
function target(){
 const el=document.querySelector('#monster > svg:not(.slash-effect)')||$('monster'),r=el.getBoundingClientRect(),a=arena.getBoundingClientRect();
 return {x:r.left+r.width/2,y:r.top+r.height/2,rx:r.width*.53,top:r.top+r.height*.02,base:r.top+r.height*.96,bottom:r.bottom,h:r.height,k:clamp(r.width/150,.8,2)*.85,a};
}
// Лоза — ломаная с длиной вдоль пути (s): растёт от начала до доли b, шипы появляются вслед за растущим концом.
function buildPath(fn,n){const pts=[];let len=0;for(let i=0;i<=n;i++){const p=fn(i/n);if(p.front===undefined)p.front=true;if(i)len+=Math.hypot(p.x-pts[i-1].x,p.y-pts[i-1].y);p.s=len;pts.push(p);}pts.len=len;return pts;}
function pointAt(pts,s,hint){let i=hint.i;while(i<pts.length-1&&pts[i].s<s)i++;hint.i=i;const p=pts[i],q=pts[Math.max(0,i-1)],d=Math.hypot(p.x-q.x,p.y-q.y)||1,f=p.s>q.s?(s-q.s)/(p.s-q.s):0;return {x:q.x+(p.x-q.x)*f,y:q.y+(p.y-q.y)*f,tx:(p.x-q.x)/d,ty:(p.y-q.y)/d,front:p.front};}
// layer: true — витки перед врагом, false — за ним (их рисуем бледнее: полотно лежит поверх врага).
function drawVine(pts,b,k,layer,alpha){
 const s1=b*pts.len;if(s1<2||alpha<=0)return;const w=ST.w*k;
 ctx.save();ctx.globalAlpha=alpha;ctx.lineCap='round';ctx.lineJoin='round';ctx.globalCompositeOperation='lighter';
 for(const [color,mul] of [[`rgba(${ST.glow},.17)`,3.2],[ST.color,1],[ST.light,.32]]){
  ctx.strokeStyle=color;
  for(let i=1;i<pts.length;i++){const p=pts[i],q=pts[i-1];if(q.s>s1||p.front!==layer)continue;ctx.lineWidth=w*(.3+.7*clamp((s1-p.s)/(50*k)))*mul;ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.lineTo(p.x,p.y);ctx.stroke();}
 }
 const step=ST.thornStep*k,hint={i:1};ctx.fillStyle=ST.thorn;
 for(let n=0;n*step+step/2<s1-4;n++){const s=n*step+step/2,P=pointAt(pts,s,hint);if(P.front!==layer)continue;
  const side=n%2?1:-1,l=ST.thornLen*k*clamp((s1-s)/(28*k)),nx=-P.ty*side,ny=P.tx*side,bw=3.2*k;
  ctx.beginPath();ctx.moveTo(P.x-P.tx*bw,P.y-P.ty*bw);ctx.lineTo(P.x+nx*l+P.tx*l*.25,P.y+ny*l+P.ty*l*.25);ctx.lineTo(P.x+P.tx*bw,P.y+P.ty*bw);ctx.closePath();ctx.fill();}
 ctx.restore();
}
// Путь одной лозы: подлёт из-за края арены по дуге, затем витки вокруг врага снизу вверх.
function helix(tg,O,ph,dir,time,turns=2.1){
 const r=tg.rx*(1-.05*(.5+.5*Math.sin(time*5))),Sx=tg.x+Math.cos(ph)*r,Sy=tg.base,Cx=(O[0]+Sx)/2+(O[0]>tg.x?40:-40)*tg.k,Cy=Math.min(O[1],Sy)-50*tg.k,a=.36;
 return u=>{if(u<a){const q=u/a,v=1-q;return {x:v*v*O[0]+2*v*q*Cx+q*q*Sx,y:v*v*O[1]+2*v*q*Cy+q*q*Sy};}
  const q=(u-a)/(1-a),ang=ph+dir*q*turns*TAU;return {x:tg.x+Math.cos(ang)*r,y:tg.base-q*(tg.base-tg.top),front:Math.sin(ang)*dir>=0};};
}
function vinePaths(tg,v,time){
 const j=((v.id*37)%10)/10-.5,y=tg.y+tg.h*.1;
 return [buildPath(helix(tg,[tg.a.left-30,y],Math.PI+j*.6,-1,time),80),buildPath(helix(tg,[tg.a.right+30,y],j*.6,1,time),80)];
}

// serial и castMax — враг, к которому относятся стаки и счёт ударов. vines: {id, t0, done, gone, silent, first}; first — лоза от применения, её стак уже начислен.
let carry=0,serial=-1,castMax=0,clicks=0,stacks=0,vineId=0,raf=0,last=0,time=0,spike=0,drawnKey='',drawnDots=false;
const dots=()=>active()&&hp>0&&!locked,keyOf=tg=>Math.round(tg.x)+'|'+Math.round(tg.bottom)+'|'+clicks+'|'+dots();
const vines=[],parts=[],pops=[];
function sparks(x,y,n,spread){
 if(!settings.animations)return;
 for(let i=0;i<n&&parts.length<260;i++){const a=rnd(0,TAU),sp=rnd(30,130)*spread;parts.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-20*spread,grav:60,life:rnd(.5,.9),age:0,size:rnd(9,16)*spread,tex:pick(SP),rot:rnd(0,TAU),vr:rnd(-3,3)});}
}
function label(text,x,y,size,alpha){ctx.save();ctx.globalAlpha=alpha;ctx.font='800 '+size+'px Manrope,system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='rgba(6,8,6,.85)';ctx.strokeText(text,x,y);ctx.fillStyle=ST.pop;ctx.fillText(text,x,y);ctx.restore();}
function frame(now){
 raf=0;const dt=Math.min(.05,(now-last)/1000);last=now;time+=dt;advance(now);fit();ctx.clearRect(0,0,cw,ch);
 const tg=target(),a=tg.a,k=tg.k;drawnKey=keyOf(tg);drawnDots=dots();
 for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.age+=dt;if(p.age>=p.life){parts.splice(i,1);continue;}p.vy+=p.grav*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;}
 for(let i=pops.length-1;i>=0;i--){pops[i].age+=dt;if(pops[i].age>=pops[i].life)pops.splice(i,1);}
 spike=Math.max(0,spike-dt*3.2);
 if(!settings.animations){parts.length=pops.length=0;spike=0;}
 else{
  ctx.save();ctx.beginPath();ctx.rect(a.left,a.top,a.width,a.height);ctx.clip();
  const drawn=vines.filter(v=>!v.silent).map(v=>({t:now-v.t0,paths:vinePaths(tg,v,time)}));
  for(const layer of [false,true])for(const v of drawn){const out=clamp((v.t-IN_MS-HOLD_MS)/OUT_MS),b=easeOut(clamp(v.t/IN_MS));
   for(const pts of v.paths)drawVine(pts,b,k*(1-.4*out),layer,(1-out)*(layer?1:.35));}
  // шипы бьют при базовом ударе: короткие иглы вокруг врага
  if(spike>0){const n=Math.min(14,4+stacks),q=1-spike;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=spike;ctx.fillStyle=ST.pop;
   for(let i=0;i<n;i++){const ang=i/n*TAU+stacks,r0=tg.rx*.9+q*14*k,r1=r0+(16+Math.min(14,stacks*2))*k,c=Math.cos(ang),s=Math.sin(ang),b=4*k;ctx.beginPath();ctx.moveTo(tg.x+c*r0-s*b,tg.y+s*r0*.85+c*b);ctx.lineTo(tg.x+c*r1,tg.y+s*r1*.85);ctx.lineTo(tg.x+c*r0+s*b,tg.y+s*r0*.85-c*b);ctx.closePath();ctx.fill();}ctx.restore();}
  for(const p of parts){const q=p.age/p.life,al=q<.15?q/.15:1-(q-.15)/.85;window.fxTextures?.draw(ctx,p.tex,p.x,p.y,p.size,{color:ST.pop,alpha:al,rotation:p.rot,additive:true});}
  // точки под врагом: сколько базовых ударов сделано до следующей лозы
  if(drawnDots)for(let i=0;i<every();i++){ctx.fillStyle=i<clicks%every()?ST.color:'rgba(255,255,255,.2)';ctx.beginPath();ctx.arc(tg.x+(i-(every()-1)/2)*13*k,tg.bottom+14*k,3.4*k,0,TAU);ctx.fill();}
  for(const p of pops){const q=p.age/p.life;label(p.text,tg.x,tg.bottom+34*k-22*k*easeOut(q),Math.round(15*k),q<.65?1:1-(q-.65)/.35);}
  ctx.restore();
 }
 if(vines.length||parts.length||pops.length||spike>0)raf=requestAnimationFrame(frame);
}
const start=()=>{if(!raf){last=performance.now();raf=requestAnimationFrame(frame);}};

// Ход лоз по времени. Зовётся и из кадра, и по таймеру: в скрытой вкладке кадры не идут, а стаки всё равно должны начисляться.
function advance(now){
 sync();
 for(let i=vines.length-1;i>=0;i--){const v=vines[i],t=now-v.t0;
  if(!v.done&&t>=IN_MS){v.done=true;grip(v);}
  if(!v.gone&&t>=IN_MS+HOLD_MS){v.gone=true;if(!v.silent){const tg=target();sparks(tg.x,tg.y,8,tg.k);}}
  if(t>=IN_MS+HOLD_MS+OUT_MS)vines.splice(i,1);}
}
// Стак «Шипов» на враге.
function addStack(n=1){stacks+=n;window.debuffs?.set('thorns',stacks);if(settings.animations)pops.push({text:'Шипы ×'+stacks,age:0,life:1});}
// Лоза затянулась: враг получает стак (у лозы от применения он уже начислен).
function grip(v){
 if(!v.first){addStack(window.skillTalents?.roll('thorn_double',.04)?2:1);if(T('thorn_flow'))window.skillTalents.mana(T('thorn_flow')*.1);}
 window.skillSfx?.play('thornVine');
 if(settings.animations&&!v.silent){const tg=target();sparks(tg.x,tg.y,10,tg.k);
  $('monster').animate([{filter:'brightness(1.25) drop-shadow(0 0 14px #5fe6ff)'},{filter:'brightness(1) drop-shadow(0 0 0 #5fe6ff00)'}],{duration:260,easing:'ease-out'});}
 update();
}
// Враг сменился или умер: стаки и счёт ударов пропадают вместе с ним, сам навык действует дальше.
function sync(){
 if(hp>0&&enemySerial===serial&&maxHp===castMax){if(carry>0&&!locked)giveCarry();return;}
 // «Цепкие лозы»: враг погиб — часть стаков перейдёт на следующего.
 if(stacks>0&&enemySerial!==serial&&active())carry=Math.floor(stacks*T('thorn_carry')*.1+1e-9);
 if(hp>0){serial=enemySerial;castMax=maxHp;}
 dropStacks();if(hp>0&&carry>0&&!locked)giveCarry();
}
function giveCarry(){const n=active()?carry:0;carry=0;if(n>0){addStack(n);start();update();}}
function dropStacks(){
 if(!stacks&&!clicks&&!vines.some(v=>!v.done))return;
 if(stacks)window.debuffs?.set('thorns',0);stacks=0;clicks=0;
 // лозы, которые ещё висят, сразу начинают таять и стаков уже не дают
 const now=performance.now();for(const v of vines){v.done=true;v.t0=Math.min(v.t0,now-IN_MS-HOLD_MS);}
 update();start();
}
const addVine=first=>vines.push({id:vineId++,t0:performance.now(),done:false,gone:false,first,silent:!settings.animations||vines.filter(v=>!v.silent).length>=MAX_DRAWN});
function use(){
 renderMana();checkBossTimer();
 if(!unlocked||active()||locked||hp<=0||document.querySelector('dialog[open]'))return;
 if(mana<manaCost()){showManaWarning(button);return;}
 spendSkillMana(manaCost());renderMana();window.skillSfx?.play('thornCast');
 sync();activeUntil=Date.now()+duration();clicks=0;save();saveProgress();
 addStack();addVine(true);
 $('message').textContent=NAME+'! Стак «Шипы» и ещё один каждые '+every()+' базовых удара, '+duration()/1000+' с: каждый стак умножает урон удара на '+comma(STEP)+', пока враг жив.';
 start();update();
}
// Базовый удар (не навык и не копия): пока навык действует, каждый EVERY-й выпускает лозу. При стаках «Шипов» сразу за ударом
// идёт дополнительный — прибавка к его урону; он есть и после того, как навык закончился.
function countHit(){
 clicks++;
 if(clicks%every()===0)addVine(false);
 start();update();
}
const originalAttack=attack;
attack=function(skillStrike=false,damageScale=null,quiet=false,auto=false,fixedDamage=null){
 const basic=!skillStrike&&damageScale==null&&fixedDamage===null,before=enemySerial,shown=lastFloat();
 const result=originalAttack.apply(this,arguments);
 if(basic&&(active()||stacks>0)&&lastStrikeDamage>0&&enemySerial===before&&hp>0&&!locked){
  const own=lastFloat();sync();if(stacks>0)thornHit(lastStrikeDamage,own!==shown?own:null);
  if(active()&&enemySerial===before&&hp>0&&!locked)countHit();
 }
 return result;
};
// Последнее всплывающее число урона на арене (его создаёт attack в ядре).
const lastFloat=()=>{const all=arena.querySelectorAll('.float');return all[all.length-1]||null;};
// hitFloat — число урона самого удара: число шипов встаёт справа от него, чтобы они не накладывались.
function thornHit(base,hitFloat){
 const extra=Number((base*gain()*(window.skillDamageBoost?.()??1)*(window.skillTalents?.hit('thorn_crit','thorn_boss')??1)).toFixed(2));if(!(extra>0))return;// × «Магическое усиление»
 // «Ледяная глыба»: враг во льду — урон шипов не наносится, а копится.
 if(window.iceBlockApi?.absorbFixed(extra)){if(settings.animations){spike=1;start();}return;}
 const msg=$('message'),text=msg.textContent,lastDamage=lastStrikeDamage,through=hitThroughWindows,before=enemySerial,shown=lastFloat();
 hitThroughWindows=true;
 try{originalAttack.call(window,true,null,true,false,extra,true);}finally{hitThroughWindows=through;lastStrikeDamage=lastDamage;}
 if(enemySerial===before)msg.textContent=text;
 const own=lastFloat(),pop=own!==shown?own:null;
 if(pop){
  pop.classList.remove('phantom-float');pop.classList.add('thorn-float');
  // Число удара стоит по центру со случайным сдвигом (margin-left); число шипов — вплотную справа от него.
  const side=hitFloat?.isConnected?(parseFloat(hitFloat.style.marginLeft)||0)+hitFloat.offsetWidth/2:60;
  pop.style.marginLeft=side+pop.offsetWidth/2+14+'px';
 }
 if(settings.animations){spike=1;start();}
}
const originalClear=clearBattle;clearBattle=function(){originalClear();carry=0;dropStacks();vines.length=parts.length=pops.length=0;spike=0;start();};

function update(){
 const on=active(),left=on?activeUntil-Date.now():0;
 button.classList.toggle('skill-unlocked',unlocked);button.classList.toggle('thornspike-on',on);
 button.classList.toggle('mana-insufficient',unlocked&&!on&&mana<manaCost());
 button.style.setProperty('--cooldown-angle',left/duration()*360+'deg');
 button.querySelector('.thornspike-count').textContent=on?Math.ceil(left/1000)+'с':'';
 {const l=button.querySelector('.skill-mana-cost'),v=manaText();if(l&&l.textContent!==v){l.textContent=v;l.setAttribute('aria-label','Стоимость: '+v+' маны');}}
 button.disabled=!unlocked||on;
 button.title=unlocked?NAME+' · сразу стак «Шипы» и ещё один каждые '+every()+' базовых удара, '+duration()/1000+' с · урон удара ×'+comma(STEP)+' за стак, пока враг жив · '+manaText()+' маны'+(on?' · ещё '+Math.ceil(left/1000)+' с':'')+(stacks?' · стаков: '+stacks+' (+'+pct(gain())+'% урона удара)':''):'';
 button.setAttribute('aria-label',NAME+(on?' — действует':'')+(stacks?', стаков: '+stacks:''));
 setSkillHidden(button,!unlocked,SLOT);
 section.classList.toggle('skill-open',unlocked);
 updateTreePoints();
}
setInterval(()=>{
 advance(performance.now());update();
 // враг сдвинулся или изменился размер окна — точки под ним перерисовываются
 if(!raf&&(drawnDots||dots())&&keyOf(target())!==drawnKey)start();
},100);
button.addEventListener('click',use);

// ── Окно талантов: ветка в «Магии» ──
const section=document.createElement('section');section.className='talent-section skill-'+SLOT+' openable-tree';section.tabIndex=0;section.setAttribute('role','button');section.setAttribute('aria-haspopup','dialog');section.setAttribute('aria-label','Открыть древо: '+NAME);
section.innerHTML=`<div class="talent-section-heading"><span class="talent-skill-icon" id="thornspikeTreeIcon">${ICON}</span><div><h3>${NAME}</h3><span>Древо талантов</span></div><small id="thornspikeTreePoints"></small></div><div class="talent-preview" aria-hidden="true"><span class="talent-node root-node">${SLOT}</span></div><p>Шипы: урон удара ×${comma(STEP)} за стак</p>`;
const magic=TALENT_CATEGORIES.find(c=>c.id==='magic');magic.skills.push(INDEX);magic.box.querySelector('.talent-category-row').append(section);talentTreeNames[INDEX]=NAME;
section.onclick=event=>{if(!event.target.closest('button'))openTalentTree(INDEX);};
section.onkeydown=event=>{if(event.target===section&&(event.key==='Enter'||event.code==='Space')){event.preventDefault();event.stopPropagation();openTalentTree(INDEX);}};

function showInfo(anchor){
 hideItemTooltip(true);(anchor.closest('dialog[open]')||document.body).append(itemTooltip);itemTooltip.replaceChildren();itemTooltip.className='item-tooltip skill-info-tooltip';
 const title=document.createElement('h3');title.textContent=NAME;
 const text=document.createElement('p');text.textContent='Сразу накладывает на врага стак дебафа «Шипы». Пока навык действует, каждые '+every()+' базовых удара вылетает шипованная лоза, на секунду окутывает врага и оставляет ещё один стак — стаки копятся без предела. У «Шипов» нет срока: они держатся, пока враг жив, даже когда навык закончился. Каждый стак умножает урон базового удара на '+comma(STEP)+': 1 стак — +'+pct(gain(1))+'%, 2 — +'+pct(gain(2))+'%, 5 — +'+pct(gain(5))+'%.';
 const state=document.createElement('p');state.className='skill-info-state';state.textContent=unlocked?'Навык открыт · '+(window.skillDockHint?.('thornspike')||'перетащи на панель'):skillUnlockHint(INDEX);
 itemTooltip.append(title,tooltipRow('💧','Мана',manaText()),tooltipRow('🌿','Стак','сразу и каждые '+every()+' базовых удара'),tooltipRow('🗡','Шипы','урон удара ×'+comma(STEP)+' за стак'),tooltipRow('⏱','Действует',duration()/1000+' с'),text,state);
 itemTooltip.hidden=false;if(itemTooltip.showPopover&&!itemTooltip.matches(':popover-open'))itemTooltip.showPopover();placeItemTooltip(anchor);
}
skillUnlockers[INDEX]=()=>unlock();
function unlock(){
 if(unlocked||!spendSkillUnlock(INDEX))return;
 unlocked=true;save();saveProgress();render();update();updateTalentCategories();window.skillDockRefresh?.();preload();
}
const originalOpenTree=openTalentTree;
openTalentTree=function(index){
 originalOpenTree(index);
 if(index!==INDEX)return;
 const old=$('talentTreeContent').querySelector('.detail-root'),root=document.createElement('button');
 root.type='button';root.className='detail-root talent-node';root.innerHTML=ICON;root.classList.toggle('talent-learned',unlocked);root.setAttribute('aria-label',NAME);
 const info=()=>showInfo(root);
 root.addEventListener('mouseenter',info);root.addEventListener('mouseleave',hideItemTooltip);root.addEventListener('focus',info);root.addEventListener('blur',hideItemTooltip);
 root.addEventListener('click',()=>{unlock();root.classList.toggle('talent-learned',unlocked);info();});
 old?.replaceWith(root);
};

// Админ-панель.
($('adminUnlockFireball')||$('adminUnlockThief')||$('adminUnlockAim')).insertAdjacentHTML('afterend','<button id="adminUnlockThornspike" type="button">Открыть '+NAME+'</button>');
$('adminUnlockThornspike').addEventListener('click',()=>{unlocked=true;save();update();updateTalentCategories();window.skillDockRefresh?.();preload();adminCommit(NAME+' открыт.');});
// Сброс прогресса закрывает навык, «Вернуть прогресс» в течение минуты возвращает его.
let backup=null;
$('confirmReset').addEventListener('click',()=>{backup={until:Date.now()+60000,unlocked};unlocked=false;activeUntil=0;carry=0;dropStacks();save();update();});
$('undoReset').addEventListener('click',()=>{if(backup&&Date.now()<backup.until){unlocked=backup.unlocked;save();update();}backup=null;});

window.thornspikeApi={unlocked:()=>unlocked,use,active,stacks:()=>stacks,clicks:()=>clicks,vines:()=>vines.length,
 timers:{get:()=>({activeUntil,readyAt:0}),set:s=>{activeUntil=s.activeUntil;save();update();}}};
if(unlocked)preload();
update();
})();
