// Большие числа: мантисса (1 ≤ |m| < 10, 15 значащих цифр) × 10^порядок. Порядок — обычное целое,
// поэтому числа уходят далеко за 1e308 (e6000, e600000…), а всё, что мельче 15-й значащей цифры, отбрасывается.
// Сравнение с обычными числами работает через valueOf (огромные значения сводятся к Number.MAX_VALUE),
// но складывать и вычитать нужно методами add/sub — оператор + превратил бы число в обычное.
class Big{
 constructor(m=0,e=0){
  if(!m||!Number.isFinite(m)||!Number.isFinite(e)){this.m=0;this.e=0;return;}
  let k=Math.floor(Math.log10(Math.abs(m))),mm=Number((m/10**k).toPrecision(15));
  if(Math.abs(mm)>=10){mm=Number((mm/10).toPrecision(15));k++;}else if(Math.abs(mm)<1){mm=Number((mm*10).toPrecision(15));k--;}
  this.m=mm;this.e=Math.round(e)+k;
 }
 static of(m,e=0){return new Big(m,e);}
 // Число, строка ("12.5", "3.72e60000") или Big. Неверное значение — null.
 static parse(x){
  if(x instanceof Big)return x;
  if(typeof x==='number')return Number.isFinite(x)?new Big(x):null;
  if(typeof x!=='string')return null;
  const s=x.trim().toLowerCase().replace('e+','e'),i=s.indexOf('e');
  if(i<0){const n=Number(s);return s&&Number.isFinite(n)?new Big(n):null;}
  const m=Number(s.slice(0,i)),e=Number(s.slice(i+1));
  return Number.isFinite(m)&&Number.isInteger(e)?new Big(m,e):null;
 }
 static from(x){return Big.parse(x)??new Big(0);}
 static log10(x){const b=Big.from(x);return b.m>0?Math.log10(b.m)+b.e:-Infinity;}
 add(x){
  const b=Big.from(x);if(!this.m)return b;if(!b.m)return this;
  const d=this.e-b.e;if(d>17)return this;if(d<-17)return b;
  return d>=0?new Big(this.m+b.m/10**d,this.e):new Big(this.m*10**d+b.m,b.e);
 }
 sub(x){const b=Big.from(x);return this.add(new Big(-b.m,b.e));}
 mul(x){const b=Big.from(x);return new Big(this.m*b.m,this.e+b.e);}
 cmp(x){
  const b=Big.from(x),sa=Math.sign(this.m),sb=Math.sign(b.m);
  if(sa!==sb)return sa<sb?-1:1;if(!sa)return 0;
  if(this.e!==b.e)return (this.e>b.e?1:-1)*sa;
  return this.m===b.m?0:(this.m>b.m?1:-1);
 }
 toNumber(){
  if(!this.m)return 0;if(this.e<-320)return 0;
  if(this.e<15)return Number((this.m*10**this.e).toPrecision(15));
  const v=this.m*10**this.e;return Number.isFinite(v)?v:Math.sign(this.m)*Number.MAX_VALUE;
 }
 valueOf(){return this.toNumber();}
 toString(){return this.e<15?String(this.toNumber()):this.m.toFixed(14).replace(/\.?0+$/,'')+'e'+this.e;}
 // В сохранении: обычное число, пока оно точное, дальше строка "мантисса e порядок".
 toJSON(){return this.e<15?this.toNumber():this.toString();}
 toLocaleString(...args){return this.e<15?this.toNumber().toLocaleString(...args):formatAmount(this);}
}
window.Big=Big;
