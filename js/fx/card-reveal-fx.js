// Эффект открытия карточки награды — свой для каждой редкости (выбраны на странице card-reveal-variants.html).
// Подменяет playCardWave из ядра: playCardFlip вызывает её в начале переворота. Рисуется на canvas под карточкой внутри окна.
(()=>{
const TAU=Math.PI*2,rnd=(a,b)=>a+Math.random()*(b-a),clamp=t=>Math.max(0,Math.min(1,t)),ease=t=>1-Math.pow(1-t,3);
const rgb=h=>{const n=parseInt(h.slice(1),16);return [n>>16,n>>8&255,n&255];};
const col=(h,a)=>{const [r,g,b]=rgb(h);return `rgba(${r},${g},${b},${a})`;};
const mix=(h,a,k)=>{const [r,g,b]=rgb(h);return `rgba(${Math.round(r+(255-r)*k)},${Math.round(g+(255-g)*k)},${Math.round(b+(255-b)*k)},${a})`;};
const parts=(n,f)=>Array.from({length:n},(_,i)=>f(i));
function each(ps,t,fn){for(const p of ps){const k=(t-(p.dl||0))/p.life;if(k>=0&&k<=1)fn(p,k);}}
function flash(x,c,cx,cy,r,a){if(a<=0)return;const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,mix(c,a,.7));g.addColorStop(.4,col(c,a*.5));g.addColorStop(1,col(c,0));x.fillStyle=g;x.fillRect(cx-r,cy-r,r*2,r*2);}
function ring(x,c,cx,cy,r,w,a,glow=18){if(a<=0)return;x.save();x.strokeStyle=col(c,a);x.lineWidth=w;x.shadowColor=c;x.shadowBlur=glow;x.beginPath();x.arc(cx,cy,r,0,TAU);x.stroke();x.restore();}
function leaf(x,s){x.beginPath();x.moveTo(-s,0);x.quadraticCurveTo(0,-s*.7,s,0);x.quadraticCurveTo(0,s*.7,-s,0);x.fill();}
const RUNES='ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
// Размеры эффектов заданы для карточки шириной 150 px и масштабируются под реальную.
const FX={
 // Обычный — тонкое кольцо и лёгкая вспышка
 ring:{dur:900,init:()=>({}),draw(x,t,s,c,cx,cy){const k=clamp(t/800);flash(x,c,cx,cy,150,.5*(1-clamp(t/350)));if(k<1)ring(x,c,cx,cy,60+ease(k)*130,4*(1-k)+1,1-k);}},
 // Необычный — взрыв листьев
 leaves:{dur:1700,init:()=>({p:parts(26,()=>({a:rnd(0,TAU),v:rnd(80,170),r:rnd(0,TAU),w:rnd(-.012,.012),life:rnd(1100,1600),s:rnd(6,11),sw:rnd(10,30)}))}),draw(x,t,s,c,cx,cy){flash(x,c,cx,cy,150,.45*(1-clamp(t/350)));each(s.p,t,(p,k)=>{const d=ease(Math.min(1,k*1.6))*p.v;x.save();x.translate(cx+Math.cos(p.a)*(50+d)+Math.sin(t*.006+p.r)*p.sw*k,cy+Math.sin(p.a)*(70+d)+k*k*90);x.rotate(p.r+t*p.w);x.globalAlpha=1-k*k;x.fillStyle=mix(c,1,.15);x.shadowColor=c;x.shadowBlur=6;leaf(x,p.s);x.restore();});}},
 // Редкий — морозный шестиугольник и снежинки
 frost:{dur:1400,init:()=>({p:parts(14,()=>({a:rnd(0,TAU),v:rnd(80,170),life:rnd(900,1300),s:rnd(5,9),r:rnd(0,1)}))}),draw(x,t,s,c,cx,cy){flash(x,c,cx,cy,160,.5*(1-clamp(t/400)));const k=clamp(t/900);if(k<1){const r=60+ease(k)*160;x.save();x.strokeStyle=col(c,1-k);x.lineWidth=4;x.shadowColor=c;x.shadowBlur=16;x.beginPath();for(let i=0;i<=6;i++){const a=i/6*TAU+Math.PI/6;x[i?'lineTo':'moveTo'](cx+Math.cos(a)*r,cy+Math.sin(a)*r);}x.stroke();x.restore();}each(s.p,t,(p,k)=>{const d=60+ease(k)*p.v;x.save();x.translate(cx+Math.cos(p.a)*d,cy+Math.sin(p.a)*d+k*20);x.rotate(p.r+k*2);x.strokeStyle=mix(c,1-k,.6);x.lineWidth=1.5;for(let i=0;i<3;i++){x.rotate(Math.PI/3);x.beginPath();x.moveTo(-p.s,0);x.lineTo(p.s,0);x.stroke();}x.restore();});}},
 // Эпический — круг рун
 runes:{dur:1600,init:()=>({g:parts(12,()=>RUNES[Math.floor(rnd(0,RUNES.length))])}),draw(x,t,s,c,cx,cy){const k=clamp(t/1300),r=110+ease(k)*70,a=1-clamp((t-900)/600);flash(x,c,cx,cy,170,.5*(1-clamp(t/450)));ring(x,c,cx,cy,r,2,a*.8,12);ring(x,c,cx,cy,r-26,1.5,a*.5,8);if(a<=0)return;x.save();x.font='bold 18px serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle=mix(c,a,.4);x.shadowColor=c;x.shadowBlur=12;s.g.forEach((ch,i)=>{const an=i/12*TAU+k*1.4;x.save();x.translate(cx+Math.cos(an)*(r-13),cy+Math.sin(an)*(r-13));x.rotate(an+Math.PI/2);x.fillText(ch,0,0);x.restore();});x.restore();}},
 // Легендарный — крылья феникса и ударная волна вместе
 phoenix:{dur:1700,init:()=>({}),draw(x,t,s,c,cx,cy){const k=clamp(t/800),fade=1-clamp((t-1000)/700);if(fade<=0)return;x.save();x.globalCompositeOperation='lighter';for(const side of [-1,1])for(let f=0;f<7;f++){x.save();x.translate(cx+side*20,cy-10);x.scale(side,1);x.rotate((-.25-f*.16)*ease(k));const l=120+f*14,g=x.createLinearGradient(0,0,l,0);g.addColorStop(0,`rgba(255,240,180,${.7*fade})`);g.addColorStop(.6,col(c,.55*fade));g.addColorStop(1,'rgba(200,40,0,0)');x.fillStyle=g;x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(l*.5,-26,l,Math.sin(t*.01+f)*6);x.quadraticCurveTo(l*.5,6,0,0);x.fill();x.restore();}x.restore();}},
 shock:{dur:1300,init:()=>({p:parts(40,i=>({a:i/40*TAU,v:rnd(170,240),life:rnd(700,1000)}))}),draw(x,t,s,c,cx,cy){const k=clamp(t/900);flash(x,'#fff1c0',cx,cy,240,.8*(1-clamp(t/350)));if(k<1){const r=50+ease(k)*230,g=x.createRadialGradient(cx,cy,r*.75,cx,cy,r);g.addColorStop(0,col(c,0));g.addColorStop(.8,col(c,.5*(1-k)));g.addColorStop(1,col(c,0));x.fillStyle=g;x.beginPath();x.arc(cx,cy,r,0,TAU);x.fill();ring(x,'#fff3d0',cx,cy,r,7*(1-k)+1,1-k,26);}each(s.p,t,(p,k)=>{const d=40+ease(k)*p.v;x.fillStyle=mix(c,1-k,.5);x.beginPath();x.arc(cx+Math.cos(p.a)*d,cy+Math.sin(p.a)*d,2.5*(1-k)+.5,0,TAU);x.fill();});}},
 // Божественный — сияние ангелов: лучи, три кольца, золотые искры
 angelic:{dur:2100,init:()=>({p:parts(50,()=>({a:rnd(0,TAU),v:rnd(120,230),life:rnd(1000,1600),dl:rnd(0,300)}))}),draw(x,t,s,c,cx,cy){const fade=1-clamp((t-1000)/1100);flash(x,'#fff8de',cx,cy,250,.8*(1-clamp(t/500)));x.save();x.translate(cx,cy);x.rotate(t*.0005);x.globalAlpha=Math.max(0,fade)*.8;for(let i=0;i<16;i++){x.rotate(TAU/16);const g=x.createLinearGradient(0,0,0,-280);g.addColorStop(0,col(c,.6));g.addColorStop(1,col(c,0));x.fillStyle=g;x.beginPath();x.moveTo(-9,0);x.lineTo(0,-280*ease(clamp(t/500)));x.lineTo(9,0);x.fill();}x.restore();for(let i=0;i<3;i++){const k=clamp((t-i*200)/1000);if(k>0&&k<1)ring(x,i===1?'#ffffff':c,cx,cy,50+ease(k)*200,5*(1-k)+1,1-k,24);}each(s.p,t,(p,k)=>{const d=60+ease(k)*p.v;x.fillStyle=mix(c,1-k,.6);x.shadowColor=c;x.shadowBlur=8;x.beginPath();x.arc(cx+Math.cos(p.a)*d,cy+Math.sin(p.a)*d,2.2,0,TAU);x.fill();});x.shadowBlur=0;}},
};
const BY_RARITY={Common:['ring'],Uncommon:['leaves'],Rare:['frost'],Epic:['runes'],Legendary:['phoenix','shock'],Divine:['angelic']};
const DELAY=300;// эффект вспыхивает к моменту, когда карточка встаёт ребром

playCardWave=function(card,rarity){
 const dialog=card.closest('dialog');if(!dialog)return;
 const list=(BY_RARITY[rarity]||BY_RARITY.Common).map(id=>({fx:FX[id],state:FX[id].init()}));
 const box=card.getBoundingClientRect(),own=dialog.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);
 const host=document.createElement('canvas');host.className='rc-wave-host';host.setAttribute('aria-hidden','true');
 const w=dialog.clientWidth,h=dialog.clientHeight;
 Object.assign(host.style,{left:dialog.scrollLeft+'px',top:dialog.scrollTop+'px',width:w+'px',height:h+'px'});
 host.width=Math.round(w*dpr);host.height=Math.round(h*dpr);dialog.append(host);
 // Карточка может быть уменьшена zoom/масштабом окна: берём её экранную ширину относительно макета 150 px.
 const zoom=own.width/(dialog.offsetWidth||own.width)||1,scale=box.width/zoom/150;
 const cx=(box.left+box.width/2-own.left)/zoom-dialog.clientLeft,cy=(box.top+box.height/2-own.top)/zoom-dialog.clientTop;
 const color=rarityFlashColors[rarity]||'#edc77b',dur=Math.max(...list.map(e=>e.fx.dur)),x=host.getContext('2d'),start=performance.now()+DELAY;
 const frame=now=>{
  if(!host.isConnected)return;
  const t=now-start;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,host.width,host.height);
  if(t>dur){host.remove();return;}
  if(t>=0){x.setTransform(dpr*scale,0,0,dpr*scale,0,0);for(const e of list){if(t>e.fx.dur)continue;x.save();e.fx.draw(x,t,e.state,color,cx/scale,cy/scale);x.restore();}}
  requestAnimationFrame(frame);
 };
 requestAnimationFrame(frame);
 setTimeout(()=>host.remove(),DELAY+dur+500);// запасной выход, если вкладка скрыта и кадры не идут
};
window.cardRevealFx={FX,BY_RARITY};
})();
