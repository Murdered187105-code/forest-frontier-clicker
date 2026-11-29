// Звуки навыков. Всё синтезируется на Web Audio — без файлов и загрузок.
// Громкость и выключатель общие с «Теневым обстрелом»: звук идёт в шину window.sfxBus() из power-shot-audio.js
// (настройки «Звуковые эффекты» и «Громкость эффектов»). Навыки зовут window.skillSfx?.play('имя').
// Каждый звук собран из двух кирпичиков: tone — тон с изменением высоты, hiss — шум через фильтр.
(()=>{
const noiseCache=new WeakMap();
function noiseBuffer(ctx){
 let b=noiseCache.get(ctx);if(b)return b;
 b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*1.2),ctx.sampleRate);const d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 noiseCache.set(ctx,b);return b;
}
let live=0;
const track=node=>{live++;node.onended=()=>{live--;try{node.disconnect();}catch{}};};
// Огибающая: быстрый подъём до peak и плавное затухание к концу.
function envelope(gain,t,dur,peak,attack){gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,peak),t+Math.min(attack,dur*.8));gain.gain.exponentialRampToValueAtTime(.0001,t+dur);}
function tone(bus,{type='sine',f0,f1=f0,at=0,dur,gain=.2,attack=.005}){
 const {ctx,out,pitch}=bus,t=ctx.currentTime+at,osc=ctx.createOscillator(),g=ctx.createGain();
 osc.type=type;osc.frequency.setValueAtTime(f0*pitch,t);if(f1!==f0)osc.frequency.exponentialRampToValueAtTime(f1*pitch,t+dur);
 envelope(g,t,dur,gain,attack);osc.connect(g).connect(out);track(osc);osc.start(t);osc.stop(t+dur+.03);
}
function hiss(bus,{filter='bandpass',f0,f1=f0,q=1,at=0,dur,gain=.2,attack=.005}){
 const {ctx,out,pitch}=bus,t=ctx.currentTime+at,src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
 src.buffer=noiseBuffer(ctx);src.loop=true;f.type=filter;f.Q.value=q;f.frequency.setValueAtTime(f0*pitch,t);if(f1!==f0)f.frequency.exponentialRampToValueAtTime(f1*pitch,t+dur);
 envelope(g,t,dur,gain,attack);src.connect(f).connect(g).connect(out);track(src);src.start(t,Math.random());src.stop(t+dur+.03);
}
// Звуки. gap — минимальная пауза между повторами (мс), чтобы частые удары не сливались в шум.
const SOUNDS={
 // Скоростная атака: короткий свист клинка.
 rapid:{gap:45,make(b){hiss(b,{f0:2400,f1:5400,q:1.3,dur:.09,gain:.2});tone(b,{type:'triangle',f0:1700,f1:900,dur:.05,gain:.05});}},
 // Мощный удар: замах — нарастающий гул воздуха; попадание — глухой удар и ледяной треск.
 powerSwing:{gap:200,make(b){hiss(b,{f0:260,f1:1500,q:.8,dur:.45,gain:.5,attack:.25});}},
 powerHit:{gap:120,make(b){tone(b,{f0:120,f1:38,dur:.5,gain:.6});hiss(b,{filter:'lowpass',f0:1100,f1:300,dur:.26,gain:.45});
  hiss(b,{filter:'highpass',f0:5200,dur:.2,gain:.12});tone(b,{f0:2100,dur:.32,gain:.05});tone(b,{f0:3350,dur:.26,gain:.035});}},
 // Лук: щелчок тетивы и шелест стрелы (Меткий выстрел, Метка охотника).
 bow:{gap:60,make(b){tone(b,{type:'triangle',f0:270,f1:165,dur:.16,gain:.22});hiss(b,{f0:3200,f1:1200,q:1.5,dur:.17,gain:.11});}},
 // Стрела втыкается (Меткий выстрел, Град стрел).
 arrowHit:{gap:50,make(b){hiss(b,{f0:950,q:2,dur:.07,gain:.26});tone(b,{f0:190,f1:90,dur:.09,gain:.24});}},
 // Точный разрез: резкий высокий свист.
 cut:{gap:40,make(b){hiss(b,{f0:3600,f1:7800,q:2.6,dur:.14,gain:.24});tone(b,{f0:5200,f1:6800,dur:.1,gain:.03});}},
 // Вихрь: попадание вращающегося меча — свист и лёгкий звон.
 spin:{gap:60,make(b){hiss(b,{f0:1700,f1:3600,q:1.1,dur:.08,gain:.15});tone(b,{type:'triangle',f0:1250,f1:1180,dur:.1,gain:.06});}},
 // Фантомный клинок: призыв — мерцающий аккорд; копия удара — приглушённый призрачный взмах.
 phantom:{gap:300,make(b){tone(b,{f0:520,f1:780,dur:.7,gain:.09,attack:.2});tone(b,{f0:780,f1:1170,dur:.7,gain:.07,attack:.25});hiss(b,{filter:'highpass',f0:6000,dur:.5,gain:.035,attack:.2});}},
 phantomHit:{gap:60,make(b){hiss(b,{f0:2200,f1:4300,q:3,dur:.12,gain:.18});tone(b,{f0:900,f1:1400,dur:.12,gain:.08});}},
 // Неистовая ярость: низкий рык.
 rage:{gap:300,make(b){tone(b,{type:'sawtooth',f0:68,f1:132,dur:.7,gain:.24,attack:.08});tone(b,{type:'square',f0:54,f1:66,dur:.6,gain:.09,attack:.05});hiss(b,{filter:'lowpass',f0:420,f1:900,dur:.6,gain:.3,attack:.1});}},
 // Снайперский выстрел: прицеливание — нарастающий тон; выстрел — хлёсткий хлопок с хвостом.
 sniperAim:{gap:300,make(b){tone(b,{f0:300,f1:1400,dur:1,gain:.15,attack:.35});}},
 sniperShot:{gap:120,make(b){hiss(b,{filter:'highpass',f0:1500,dur:.22,gain:.38});tone(b,{f0:165,f1:45,dur:.36,gain:.42});hiss(b,{f0:4000,f1:800,q:.9,dur:.5,gain:.14});}},
 // Метка охотника: метка легла — звонкий «пинг».
 mark:{gap:150,make(b){tone(b,{f0:1320,dur:.5,gain:.15});tone(b,{f0:1980,dur:.4,gain:.07});tone(b,{type:'triangle',f0:660,dur:.3,gain:.06});}},
 // Искусный вор: звон монет.
 coins:{gap:300,make(b){[2093,2637,3136,2349,3520].forEach((f,i)=>{tone(b,{f0:f,at:i*.06,dur:.13,gain:.1});tone(b,{f0:f*2.4,at:i*.06,dur:.07,gain:.035});});}},
 // Огненный шар: шар вспыхивает, клик раздувает пламя, попадание — взрыв.
 fireCast:{gap:200,make(b){hiss(b,{filter:'lowpass',f0:500,f1:2400,dur:.4,gain:.32,attack:.15});tone(b,{f0:160,f1:320,dur:.35,gain:.12,attack:.1});}},
 fireCharge:{gap:35,make(b){hiss(b,{f0:900,f1:2600,q:1.2,dur:.1,gain:.16});tone(b,{type:'triangle',f0:420,f1:760,dur:.09,gain:.08});}},
 fireBoom:{gap:150,make(b){tone(b,{f0:110,f1:34,dur:.6,gain:.6});hiss(b,{filter:'lowpass',f0:1800,f1:240,dur:.55,gain:.5});hiss(b,{filter:'highpass',f0:3800,dur:.18,gain:.1});}},
 // Острошип: призыв — шелест и тихий аккорд; лоза затянулась — упругий свист с призрачным звоном.
 thornCast:{gap:300,make(b){hiss(b,{filter:'highpass',f0:2600,f1:5200,dur:.5,gain:.1,attack:.2});tone(b,{f0:392,f1:523,dur:.55,gain:.09,attack:.15});tone(b,{f0:784,dur:.5,gain:.05,attack:.2});}},
 thornVine:{gap:120,make(b){hiss(b,{f0:1400,f1:420,q:1.4,dur:.22,gain:.2});tone(b,{type:'triangle',f0:660,f1:990,dur:.25,gain:.08});tone(b,{f0:1976,dur:.3,gain:.04});}},
 // Грозовое облако: призыв — нарастающий гул ветра; разряд — сухой треск и раскат грома.
 stormCast:{gap:300,make(b){hiss(b,{filter:'lowpass',f0:300,f1:1400,dur:.8,gain:.3,attack:.4});tone(b,{f0:70,f1:110,dur:.7,gain:.14,attack:.3});}},
 thunder:{gap:200,make(b){hiss(b,{filter:'highpass',f0:2400,dur:.12,gain:.4});hiss(b,{filter:'lowpass',f0:900,f1:160,dur:.9,gain:.5,attack:.02});tone(b,{f0:95,f1:38,dur:.8,gain:.5});tone(b,{type:'square',f0:60,f1:44,at:.12,dur:.5,gain:.08});}},
 // Круг арканы: включение — переливчатый аккорд; огонёк загорелся — тихий звон; закреплён — звонкая нота; схлопывание — гулкий удар со звоном.
 arcaneOn:{gap:300,make(b){[392,523,659,784].forEach((f,i)=>tone(b,{f0:f,at:i*.07,dur:.5,gain:.07,attack:.05}));hiss(b,{filter:'highpass',f0:5000,dur:.5,gain:.04,attack:.2});}},
 arcaneLight:{gap:150,make(b){tone(b,{f0:1175,dur:.22,gain:.06});tone(b,{f0:1760,dur:.16,gain:.03});}},
 arcaneSet:{gap:60,make(b){tone(b,{f0:784,f1:1047,dur:.3,gain:.12});tone(b,{f0:1568,dur:.25,gain:.05});hiss(b,{f0:2600,f1:5200,q:2,dur:.12,gain:.08});}},
 arcaneBoom:{gap:200,make(b){tone(b,{f0:140,f1:36,dur:.7,gain:.6});hiss(b,{filter:'lowpass',f0:2200,f1:260,dur:.6,gain:.45});[523,784,1047].forEach((f,i)=>tone(b,{f0:f,at:.05+i*.04,dur:.6,gain:.06}));}},
 // Ледяная глыба: заморозка — нарастающий хруст; удар по льду — короткий треск; взрыв — звон разбитого льда.
 iceFreeze:{gap:300,make(b){hiss(b,{filter:'highpass',f0:3000,f1:7000,dur:.9,gain:.14,attack:.5});tone(b,{f0:1400,f1:2600,dur:.8,gain:.05,attack:.4});tone(b,{f0:2100,f1:3900,dur:.7,gain:.03,attack:.4});}},
 iceCrack:{gap:50,make(b){hiss(b,{filter:'highpass',f0:4200,dur:.07,gain:.3});tone(b,{type:'triangle',f0:2400,f1:1500,dur:.08,gain:.1});}},
 iceShatter:{gap:200,make(b){hiss(b,{filter:'highpass',f0:3600,dur:.5,gain:.4});hiss(b,{f0:6000,f1:2400,q:2,dur:.4,gain:.2});tone(b,{f0:130,f1:44,dur:.5,gain:.4});[2637,3136,3951,4699].forEach((f,i)=>tone(b,{f0:f,at:i*.03,dur:.3,gain:.05}));}},
 // Магическое усиление: мана вспыхивает — нарастающий гул пламени с высоким тоном.
 boostOn:{gap:300,make(b){hiss(b,{filter:'lowpass',f0:400,f1:2600,dur:.6,gain:.3,attack:.3});tone(b,{f0:220,f1:660,dur:.55,gain:.1,attack:.2});tone(b,{f0:880,f1:1320,dur:.4,gain:.04,attack:.2});}}
};
const lastAt={};
function play(name){
 const sound=SOUNDS[name],bus=window.sfxBus?.();if(!sound||!bus||live>30)return;
 const now=performance.now();if(now-(lastAt[name]||0)<sound.gap)return;lastAt[name]=now;
 // Небольшой разброс высоты, чтобы одинаковые удары подряд не звучали как пулемёт.
 try{sound.make({ctx:bus.ctx,out:bus.out,pitch:.94+Math.random()*.12});}catch{/* звук не должен мешать бою */}
}
// render — для проверки: собирает звук в офлайн-контексте и возвращает пик и длительность.
async function render(name){
 const sound=SOUNDS[name];if(!sound)return null;
 const before=live,ctx=new OfflineAudioContext(1,48000*1.4,48000);sound.make({ctx,out:ctx.destination,pitch:1});live=before;// офлайн-узлы не считаются живыми голосами
 const d=(await ctx.startRendering()).getChannelData(0);let peak=0,lastLoud=0,sum=0;
 for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>peak)peak=a;if(a>.01)lastLoud=i;sum+=a*a;}
 return {peak:Number(peak.toFixed(3)),seconds:Number((lastLoud/48000).toFixed(2)),rms:Number(Math.sqrt(sum/d.length).toFixed(4))};
}
window.skillSfx={play,render,names:()=>Object.keys(SOUNDS)};
})();
