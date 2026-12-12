// Таланты навыков, у которых раньше была только кнопка открытия: «Вихрь», «Фантомный клинок», «Неистовая ярость»,
// «Снайперский выстрел», «Град стрел», «Метка охотника», «Искусный вор», вся магия, а также недостающие таланты «Меткого
// выстрела», «Точного разреза» и «Теневого обстрела» (null в списке — место занято талантом самого навыка). Древо 3×3:
//  первая линия — сила навыка и два таланта удобства (длительность, перезарядка, мана или темп);
//  вторая линия (от 50 очков в первой) — по 10 уровней за 3 очка;
//  третья линия (от 100 очков в древе) — два таланта по 5 уровней за 6 очков и вершина столбца за 30 очков.
// Модуль хранит уровни (KEY), рисует узлы в древе и считает вложенные очки. Сами эффекты живут в модулях навыков:
// они читают window.skillTalents.rank('ключ') и общие помощники roll/boss/low/hit/mana отсюда.
// Грузится после всех модулей навыков: его обёртка openTalentTree должна сработать после их обёрток.
(()=>{
const KEY='forest-frontier-skill-talents-v1';
const pct=x=>String(Math.round(x*1000)/10).replace('.',',')+'%';
const num=x=>String(Math.round(x*100)/100).replace('.',',');
// Значки по виду таланта, цвет — свой у каждого навыка.
const ICONS={
 power:c=>`<path d="M24 5l11 13h-7v13h-8V18h-7z" fill="#0d1620" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><path d="M13 37h22M17 43h14" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
 long:c=>`<path d="M14 6h20v6l-8 12 8 12v6H14v-6l8-12-8-12z" fill="#0d1620" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><path d="M19 39h10l-5-8z" fill="#fff"/><path d="M20 12h8l-4 6z" fill="${c}"/>`,
 cool:c=>`<circle cx="24" cy="26" r="16" fill="#0d1620" stroke="${c}" stroke-width="3"/><path d="M24 14v12l8 5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M18 5h12" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`,
 mana:c=>`<path d="M24 6C16 18 12 24 12 30a12 12 0 0024 0c0-6-4-12-12-24z" fill="#0d1620" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><path d="M17 31h14" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>`,
 flow:c=>`<path d="M24 6C16 18 12 24 12 30a12 12 0 0024 0c0-6-4-12-12-24z" fill="#0d1620" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><path d="M17 31h14M24 24v14" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>`,
 speed:c=>`<path d="M40 24a16 16 0 11-6-12.5" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/><path d="M36 4l-1 9-9-1" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="24" r="4" fill="#fff"/>`,
 reset:c=>`<path d="M8 20c6-8 16-8 22-2M40 28c-6 8-16 8-22 2" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/><path d="M30 10l1 9-9 1M18 38l-1-9 9-1" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
 rate:c=>`<path d="M12 6v22M24 6v30M36 6v22" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/><path d="M7 24l5 7 5-7M19 32l5 8 5-8M31 24l5 7 5-7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
 crit:c=>`<path d="M24 3l5 14 15-3-10 10 10 10-15-3-5 14-5-14-15 3 10-10L4 14l15 3z" fill="#0d1620" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="24" cy="24" r="4.5" fill="#fff"/>`,
 boss:c=>`<path d="M7 34l-2-20 11 9 8-14 8 14 11-9-2 20z" fill="#0d1620" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><path d="M9 41h30" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><circle cx="24" cy="27" r="3" fill="#fff"/>`,
 exec:c=>`<path d="M24 6v24" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M14 22l10 12 10-12" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><rect x="8" y="38" width="32" height="5" rx="2" fill="#0d1620" stroke="${c}" stroke-width="2"/>`,
 echo:c=>`<path d="M17 8l11 16-11 16L6 24z" fill="#0d1620" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><path d="M31 10l10 14-10 14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
 ember:c=>`<path d="M24 4c3 9 12 13 12 24a12 12 0 01-24 0c0-6 3-9 6-12 0 5 2 7 4 8-1-7 1-13 2-20z" fill="#0d1620" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><path d="M24 26c3 4 5 6 5 9a5 5 0 01-10 0c0-3 2-5 5-9z" fill="#fff"/>`
};
const svg=(type,c)=>`<svg viewBox="0 0 48 48" aria-hidden="true">${ICONS[type](c)}</svg>`;
// Линии: power/flat — первая, mid — вторая, top — третья, cap — вершина столбца (один уровень).
const power=(key,name,row,text)=>({key,name,type:'power',max:20,cost:r=>r+1,rows:r=>[['⚔',row,'+'+pct(r*.1)]],text:text+' Цена уровня растёт: 1, 2, 3… очков.'});
const flat=(key,name,type,rows,text)=>({key,name,type,max:10,cost:()=>2,rows,text:text+' 2 очка за уровень.'});
const mid=(key,name,type,rows,text)=>({key,name,type,max:10,cost:()=>3,rows,text:text+' 3 очка за уровень.'});
const top=(key,name,type,rows,text)=>({key,name,type,max:5,cost:()=>6,rows,text:text+' 6 очков за уровень.'});
const cap=(key,name,type,label,text)=>({key,name,type,max:1,cost:()=>30,rows:r=>[['✦',label,r?'действует':'—']],text:text+' 30 очков.'});
// Порядок талантов — слоты древа построчно: три первой линии, три второй, три третьей. Столбцы: 0, 1, 2.
const TREES={
 4:{name:'Вихрь',api:'spinApi',color:'#9fd8ff',talents:[
  power('spin_sharp','Заточка','Урон попадания','Каждый уровень: +10% к урону каждого попадания Вихря.'),
  flat('spin_light','Лёгкий клинок','mana',r=>[['💧','Мана в секунду',num(2.5-r*.15)]],'Каждый уровень: Вихрь тратит на 0,15 маны в секунду меньше (2,5 → 1).'),
  flat('spin_speed','Раскрутка','speed',r=>[['🌀','Скорость в автоматическом режиме','+'+pct(r*.05)]],'Каждый уровень: в автоматическом режиме меч вращается на 5% быстрее и чаще попадает (до +50%).'),
  mid('spin_crit','Рваные раны','crit',r=>[['✸','Шанс двойного урона',pct(r*.04)]],'Каждое попадание Вихря с шансом 4% за уровень наносит двойной урон.'),
  mid('spin_flow','Поток маны','flow',r=>[['💧','Шанс вернуть 1 ману',pct(r*.03)]],'Каждое попадание Вихря с шансом 3% за уровень возвращает 1 ману.'),
  mid('spin_boss','Гроза боссов','boss',r=>[['♛','Урон по боссам','+'+pct(r*.06)]],'Попадания Вихря по боссам наносят на 6% больше урона за уровень.'),
  top('spin_exec','Мясорубка','exec',r=>[['⚔','Урон по раненому','+'+pct(r*.3)],['♥','Порог здоровья','ниже 30%']],'Если у врага меньше 30% здоровья, попадания Вихря наносят на 30% больше урона за уровень.'),
  cap('spin_free','Вечный двигатель','flow','Убийство возвращает 5 маны','Если попадание Вихря убило врага, возвращается 5 маны.'),
  top('spin_echo','Эхо клинка','echo',r=>[['✸','Шанс второго удара',pct(r*.05)]],'Каждое попадание Вихря с шансом 5% за уровень сразу бьёт ещё раз.')]},
 5:{name:'Фантомный клинок',api:'phantomApi',color:'#b79cff',talents:[
  power('phantom_power','Острый призрак','Урон копии','Каждый уровень: копии ударов наносят на 10% урона удара больше (100% → 300%).'),
  flat('phantom_long','Долгий призрак','long',r=>[['⏱','Длительность',num(25+r*2)+' с']],'Каждый уровень: Фантомный клинок действует на 2 с дольше (25 → 45 с).'),
  flat('phantom_cool','Быстрый возврат','cool',r=>[['◷','Перезарядка',num(15-r)+' с']],'Каждый уровень: перезарядка на 1 с короче (15 → 5 с).'),
  mid('phantom_crit','Призрачная острота','crit',r=>[['✸','Шанс двойного урона копии',pct(r*.04)]],'Каждая копия с шансом 4% за уровень наносит двойной урон.'),
  mid('phantom_mana','Лёгкий призыв','mana',r=>[['💧','Мана',num(20-r)]],'Каждый уровень: навык стоит на 1 ману меньше (20 → 10).'),
  mid('phantom_twin','Вторая тень','echo',r=>[['✸','Шанс второй копии',pct(r*.03)]],'С шансом 3% за уровень удар повторяют сразу две копии.'),
  top('phantom_boss','Тень палача','boss',r=>[['♛','Урон копий по боссам','+'+pct(r*.2)]],'Копии наносят боссам на 20% больше урона за уровень.'),
  cap('phantom_linger','Неразлучная тень','ember','Копии во время перезарядки','Пока навык перезаряжается, копии продолжают появляться, но наносят половину урона.'),
  top('phantom_reset','Тень возвращается','reset',r=>[['◎','Шанс без перезарядки',pct(r*.1)]],'С шансом 10% за уровень навык после окончания не уходит на перезарядку.')]},
 7:{name:'Неистовая ярость',api:'rageApi',color:'#ff8a5a',talents:[
  power('rage_power','Кровавая ярость','Бонус урона удара','Каждый уровень: ярость прибавляет ещё 10% урона удара (+100% → +300%).'),
  flat('rage_long','Затяжная ярость','long',r=>[['⏱','Длительность',num(45+r*3)+' с']],'Каждый уровень: ярость длится на 3 с дольше (45 → 75 с).'),
  flat('rage_cool','Остывание','cool',r=>[['◷','Перезарядка',num(15-r)+' с']],'Каждый уровень: перезарядка на 1 с короче (15 → 5 с).'),
  mid('rage_crit','Боевой раж','crit',r=>[['✸','Шанс крита в ярости','+'+num(r*2)+' п.п.']],'Пока действует ярость, шанс критического удара выше на 2 процентных пункта за уровень.'),
  mid('rage_mana','Холодная голова','mana',r=>[['💧','Мана',num(20-r*1.5)]],'Каждый уровень: ярость стоит на 1,5 маны меньше (20 → 5).'),
  mid('rage_kill','Жажда крови','long',r=>[['⏱','Продление за убийство',num(r*.2)+' с']],'Каждое убийство во время ярости продлевает её на 0,2 с за уровень.'),
  top('rage_boss','Палач','boss',r=>[['♛','Урон по боссам в ярости','+'+pct(r*.2)]],'Пока действует ярость, удары по боссам наносят на 20% больше урона за уровень.'),
  cap('rage_ember','Тлеющая ярость','ember','Половина бонуса на перезарядке','Пока ярость перезаряжается, сохраняется половина её бонуса к урону.'),
  top('rage_reset','Второе дыхание','reset',r=>[['◎','Шанс без перезарядки',pct(r*.1)]],'С шансом 10% за уровень ярость после окончания не уходит на перезарядку.')]},
 8:{name:'Снайперский выстрел',api:'sniperApi',color:'#ff6a6a',talents:[
  power('sniper_power','Тяжёлая стрела','Урон выстрела','Каждый уровень: +10% к урону выстрела (×25 → ×75 от атаки).'),
  flat('sniper_cool','Быстрая тетива','cool',r=>[['◷','Перезарядка',num(20-r)+' с']],'Каждый уровень: перезарядка на 1 с короче (20 → 10 с).'),
  flat('sniper_mana','Лёгкий колчан','mana',r=>[['💧','Мана за выстрел',num(50-r*2)]],'Каждый уровень: выстрел тратит на 2 маны меньше (50 → 30).'),
  mid('sniper_boss','Слабое место','boss',r=>[['♛','Урон по боссам','+'+pct(r*.1)]],'Выстрел наносит боссам на 10% больше урона за уровень.'),
  {key:'sniper_pierce',name:'Сквозной выстрел',type:'echo',max:10,cost:r=>2*(r+1),rows:r=>[['⏩','Пропуск этапов за убийство',String(r)]],
   text:'Если выстрел убил монстра, герой сразу проходит вперёд на 1 этап за уровень (до 10) и оказывается сразу перед боссом нового этапа. За всех пропущенных врагов выдаются обычные награды: опыт, золото, души, зелья маны и сундуки. В подземельях не действует. Цена уровня растёт: 2, 4, 6… очков.'},
  mid('sniper_refund','Трофей','flow',r=>[['💧','Мана за убийство',num(r*2)]],'Если выстрел убил врага, возвращается 2 маны за уровень.'),
  top('sniper_full','Первая кровь','exec',r=>[['⚔','Урон по здоровому врагу','+'+pct(r*.4)]],'По врагу с полным здоровьем выстрел наносит на 40% больше урона за уровень.'),
  cap('sniper_calm','Хладнокровие','ember','Убийство — без перезарядки','Если выстрел убил врага, перезарядки нет.'),
  top('sniper_echo','Разрывная стрела','echo',r=>[['✸','Сила второго удара',pct(r*.2)+' выстрела']],'Через 0,5 с после выстрела по тому же врагу приходит второй удар: 20% урона выстрела за уровень. Тоже всегда критический.')]},
 9:{name:'Град стрел',api:'arrowRainApi',color:'#9ff28f',talents:[
  power('rain_power','Острые наконечники','Урон стрелы','Каждый уровень: +10% к урону каждой стрелы (100% → 300% от атаки).'),
  flat('rain_rate','Плотный град','rate',r=>[['🏹','Стрел в секунду',num(2+r*.2)]],'Каждый уровень: в автоматическом режиме падает на 0,2 стрелы в секунду больше (2 → 4).'),
  flat('rain_mana','Запас стрел','mana',r=>[['💧','Мана в секунду',num(5-r*.3)]],'Каждый уровень: Град стрел тратит на 0,3 маны в секунду меньше (5 → 2).'),
  mid('rain_crit','Зазубрины','crit',r=>[['✸','Шанс двойного урона',pct(r*.04)]],'Каждая стрела с шансом 4% за уровень наносит двойной урон.'),
  mid('rain_double','Двойной залп','echo',r=>[['🏹','Шанс второй стрелы',pct(r*.04)]],'С шансом 4% за уровень вместе со стрелой падает ещё одна. Работает в обоих режимах.'),
  mid('rain_flow','Собранные стрелы','flow',r=>[['💧','Шанс вернуть 1 ману',pct(r*.03)]],'Каждое попадание стрелы с шансом 3% за уровень возвращает 1 ману.'),
  top('rain_boss','Крупная дичь','boss',r=>[['♛','Урон по боссам','+'+pct(r*.2)]],'Стрелы наносят боссам на 20% больше урона за уровень.'),
  cap('rain_storm','Десятая стрела','rate','Каждая 10-я стрела ×5','Каждая десятая попавшая стрела наносит пятикратный урон.'),
  top('rain_exec','Добивающий град','exec',r=>[['⚔','Урон по раненому','+'+pct(r*.3)],['♥','Порог здоровья','ниже 30%']],'Если у врага меньше 30% здоровья, стрелы наносят на 30% больше урона за уровень.')]},
 10:{name:'Метка охотника',api:'hunterMarkApi',color:'#ffb35a',talents:[
  power('mark_power','Глубокая метка','Бонус урона по врагу','Каждый уровень: помеченный враг получает ещё на 10% больше урона (+100% → +300%).'),
  flat('mark_long','Стойкая метка','long',r=>[['⏱','Длительность',num(10+r)+' с']],'Каждый уровень: метка держится на 1 с дольше (10 → 20 с).'),
  flat('mark_cool','Зоркий глаз','cool',r=>[['◷','Перезарядка',num(20-r)+' с']],'Каждый уровень: перезарядка на 1 с короче (20 → 10 с).'),
  mid('mark_crit','Уязвимое место','crit',r=>[['✸','Шанс крита по метке','+'+num(r*2)+' п.п.']],'По помеченному врагу шанс критического удара выше на 2 процентных пункта за уровень.'),
  mid('mark_carry','Перенос метки','echo',r=>[['◎','Шанс переноса',pct(r*.1)]],'Если помеченный враг погиб, метка с шансом 10% за уровень переходит на следующего врага с оставшимся временем.'),
  mid('mark_mana','Дешёвая стрела','mana',r=>[['💧','Мана',num(15-r)]],'Каждый уровень: навык стоит на 1 ману меньше (15 → 5).'),
  top('mark_boss','Метка на вожака','boss',r=>[['♛','Урон по помеченному боссу','+'+pct(r*.2)]],'Помеченный босс получает ещё на 20% больше урона за уровень.'),
  cap('mark_brand','Клеймо','ember','Метка на боссе не истекает','На боссе метка держится, пока он жив (до 10 минут).'),
  top('mark_haste','Азарт охоты','cool',r=>[['◷','Перезарядка за убийство','−'+num(r)+' с']],'Убийство помеченного врага сокращает перезарядку навыка на 1 с за уровень.')]},
 11:{name:'Искусный вор',api:'thiefApi',color:'#ffd86a',talents:[
  power('thief_power','Ловкие руки','Бонус золота','Каждый уровень: навык прибавляет ещё 10% получаемого золота (+100% → +300%).'),
  flat('thief_long','Долгая смена','long',r=>[['⏱','Длительность',num(45+r*3)+' с']],'Каждый уровень: навык действует на 3 с дольше (45 → 75 с).'),
  flat('thief_cool','Тихий уход','cool',r=>[['◷','Перезарядка',num(15-r)+' с']],'Каждый уровень: перезарядка на 1 с короче (15 → 5 с).'),
  mid('thief_tips','Чаевые','flow',r=>[['💧','Мана за убийство',num(r*.3)]],'Каждое убийство во время навыка возвращает 0,3 маны за уровень.'),
  mid('thief_mana','Лёгкая рука','mana',r=>[['💧','Мана',num(20-r*1.5)]],'Каждый уровень: навык стоит на 1,5 маны меньше (20 → 5).'),
  mid('thief_kill','Азарт','long',r=>[['⏱','Продление за убийство',num(r*.2)+' с']],'Каждое убийство во время навыка продлевает его на 0,2 с за уровень.'),
  top('thief_greed','Двойное дно','power',r=>[['🪙','Всё золото во время навыка','×'+num(1+r*.2)]],'Пока навык действует, всё получаемое золото дополнительно умножается: +20% за уровень.'),
  cap('thief_stash','Заначка','ember','Половина бонуса на перезарядке','Пока навык перезаряжается, сохраняется половина его бонуса золота.'),
  top('thief_reset','Чистый уход','reset',r=>[['◎','Шанс без перезарядки',pct(r*.1)]],'С шансом 10% за уровень навык после окончания не уходит на перезарядку.')]},
 2:{name:'Меткий выстрел',open:()=>aimUnlocked,color:'#d4ff7a',talents:[null,
  power('aim_power','Калёные наконечники','Урон стрелы','Каждый уровень: +10% к урону каждой стрелы.'),
  flat('aim_cool','Скорая тетива','cool',r=>[['◷','Перезарядка',num(8-r*.5)+' с']],'Каждый уровень: перезарядка на 0,5 с короче (8 → 3 с).'),
  mid('aim_steady','Твёрдая рука','echo',r=>[['✸','Шанс сохранить множитель',pct(r*.05)]],'Промах с шансом 5% за уровень не сбрасывает множитель.'),
  mid('aim_crit','Точно в цель','crit',r=>[['✸','Шанс двойного урона',pct(r*.04)]],'Каждая стрела с шансом 4% за уровень наносит двойной урон.'),
  mid('aim_mana','Лёгкий лук','mana',r=>[['💧','Мана',num(25-r*1.5)]],'Каждый уровень: навык стоит на 1,5 маны меньше (25 → 10).'),
  top('aim_glow','Спокойное дыхание','long',r=>[['◎','Окно попадания',num(.5+r*.1)+' с']],'Мишень светится на 0,1 с дольше за уровень (0,5 → 1 с).'),
  cap('aim_perfect','Идеальная серия','ember','Без промахов — последняя стрела ×5','Если поражены все мишени, последняя стрела наносит пятикратный урон.'),
  top('aim_boss','Охота на вожака','boss',r=>[['♛','Урон по боссам','+'+pct(r*.2)]],'Стрелы наносят боссам на 20% больше урона за уровень.')]},
 3:{name:'Точный разрез',api:'cutApi',color:'#bfe4ff',talents:[null,null,
  power('cut_power','Бритвенная кромка','Урон разреза','Каждый уровень: +10% к урону каждого разреза.'),
  mid('cut_crit','Глубокий надрез','crit',r=>[['✸','Шанс двойного урона',pct(r*.04)]],'Каждый разрез с шансом 4% за уровень наносит двойной урон.'),
  mid('cut_weave','Плетение','rate',r=>[['✕','За пересечение','+'+String(Number((.05+r*.005).toFixed(3))).replace('.',',')+' к множителю']],'Каждое пересечение отметок даёт ещё +0,005 к множителю серии за уровень (0,05 → 0,1). Нужен «Перекрёстный разрез».'),
  mid('cut_mana','Лёгкая сталь','mana',r=>[['💧','Мана',num(25-r*1.5)]],'Каждый уровень: навык стоит на 1,5 маны меньше (25 → 10).'),
  top('cut_boss','Вскрытие','boss',r=>[['♛','Урон по боссам','+'+pct(r*.2)]],'Разрезы наносят боссам на 20% больше урона за уровень.'),
  cap('cut_flawless','Безупречная серия','ember','Все разрезы от ×2 — урон серии ×2','Если сила каждого разреза серии не ниже ×2, урон всей серии удваивается.'),
  top('cut_cool','Скорая рука','cool',r=>[['◷','Перезарядка',num(5-r*.6)+' с']],'Каждый уровень: перезарядка на 0,6 с короче (5 → 2 с).')]},
 6:{name:'Теневой обстрел',api:'powerShotApi',color:'#a9e5ff',talents:[null,null,
  power('shadow_power','Тёмная сталь','Урон стрелы','Каждый уровень: +10% к урону каждой стрелы, в том числе «Мощного залпа».'),
  mid('shadow_gain','Сбор стрел','cool',r=>[['◷','Стрела раз в',num(5-r*.25)+' с']],'Новая стрела накапливается на 0,25 с быстрее за уровень (5 → 2,5 с).'),
  mid('shadow_crit','Разящая тьма','crit',r=>[['✸','Шанс двойного урона',pct(r*.04)]],'Каждая стрела с шансом 4% за уровень наносит двойной урон.'),
  mid('shadow_mana','Экономный выстрел','mana',r=>[['💧','Мана за стрелу',num(2-r*.1)]],'Каждый уровень: стрела тратит на 0,1 маны меньше (2 → 1).'),
  top('shadow_kill','Трофейные стрелы','rate',r=>[['➶','Стрел за убийство','+'+num(r)]],'Любое убийство даёт ещё одну стрелу за уровень.'),
  cap('shadow_return','Возврат стрел','reset','Убийство стрелой — 5 стрел назад','Если стрела обстрела убила врага, в запас возвращается 5 стрел.'),
  top('shadow_boss','Тень над вожаком','boss',r=>[['♛','Урон по боссам','+'+pct(r*.2)]],'Стрелы наносят боссам на 20% больше урона за уровень.')]},
 12:{name:'Огненный шар',api:'fireballApi',color:'#ff9a2a',talents:[
  power('fire_power','Жаркое пламя','Урон шара','Каждый уровень: +10% к урону шара (500% → 1500% от атаки до кликов).'),
  flat('fire_mana','Тихое пламя','mana',r=>[['💧','Мана',num(20-r)]],'Каждый уровень: шар стоит на 1 ману меньше (20 → 10).'),
  flat('fire_long','Долгий жар','long',r=>[['⏱','Шар висит',num(3+r*.2)+' с']],'Каждый уровень: шар висит на 0,2 с дольше и его можно сильнее накачать (3 → 5 с).'),
  mid('fire_start','Разогрев','ember',r=>[['👆','Кликов при создании',String(r)]],'Шар появляется уже накачанным: один клик за уровень.'),
  mid('fire_double','Двойная искра','echo',r=>[['✸','Шанс двойного клика',pct(r*.04)]],'Каждый клик с шансом 4% за уровень засчитывается за два.'),
  mid('fire_flow','Теплообмен','flow',r=>[['💧','Мана за убийство',num(r)]],'Если шар убил врага, возвращается 1 мана за уровень.'),
  top('fire_exec','Испепеление','exec',r=>[['⚔','Урон по раненому','+'+pct(r*.3)],['♥','Порог здоровья','ниже 30%']],'Если у врага меньше 30% здоровья, шар наносит на 30% больше урона за уровень.'),
  cap('fire_second','Повторный взрыв','echo','Второй взрыв на половину урона','Через 0,5 с после попадания взрыв повторяется и наносит половину урона шара.'),
  top('fire_boss','Драконий огонь','boss',r=>[['♛','Урон по боссам','+'+pct(r*.2)]],'Шар наносит боссам на 20% больше урона за уровень.')]},
 13:{name:'Острошип',api:'thornspikeApi',color:'#5fe6ff',talents:[
  power('thorn_power','Острые шипы','Урон шипов','Каждый уровень: +10% к дополнительному урону «Шипов».'),
  flat('thorn_mana','Лёгкий росток','mana',r=>[['💧','Мана',num(40-r*2)]],'Каждый уровень: навык стоит на 2 маны меньше (40 → 20).'),
  flat('thorn_long','Крепкие корни','long',r=>[['⏱','Длительность',num(40+r*2)+' с']],'Каждый уровень: навык действует на 2 с дольше (40 → 60 с).'),
  mid('thorn_crit','Ядовитый шип','crit',r=>[['✸','Шанс двойного урона шипов',pct(r*.04)]],'Удар шипов с шансом 4% за уровень наносит двойной урон.'),
  mid('thorn_double','Двойной побег','echo',r=>[['✸','Шанс второго стака',pct(r*.04)]],'Лоза от ударов с шансом 4% за уровень оставляет два стака вместо одного.'),
  mid('thorn_flow','Живой сок','flow',r=>[['💧','Мана за лозу',num(r*.1)]],'Каждая лоза от ударов возвращает 0,1 маны за уровень.'),
  top('thorn_boss','Удушение','boss',r=>[['♛','Урон шипов по боссам','+'+pct(r*.2)]],'Шипы наносят боссам на 20% больше урона за уровень.'),
  cap('thorn_growth','Буйный рост','rate','Лоза каждые 2 удара','Лоза вылетает каждые 2 базовых удара вместо 3.'),
  top('thorn_carry','Цепкие лозы','reset',r=>[['◎','Стаков переходит',pct(r*.1)]],'Если враг погиб, пока навык действует, на следующего переходит 10% его стаков за уровень (дробная часть отбрасывается).')]},
 14:{name:'Грозовое облако',api:'stormCloudApi',color:'#9fd0ff',talents:[
  power('storm_power','Высокое напряжение','Урон разряда','Каждый уровень: +10% к урону разряда (500% → 1500% от атаки).'),
  flat('storm_long','Долгая гроза','long',r=>[['⏱','Длительность',num(20+r)+' с']],'Каждый уровень: облако висит на 1 с дольше (20 → 30 с).'),
  flat('storm_cool','Быстрый фронт','cool',r=>[['◷','Перезарядка',num(10-r*.5)+' с']],'Каждый уровень: перезарядка на 0,5 с короче (10 → 5 с).'),
  mid('storm_crit','Раскат грома','crit',r=>[['✸','Шанс двойного урона',pct(r*.04)]],'Каждый разряд с шансом 4% за уровень наносит двойной урон.'),
  mid('storm_mana','Лёгкое облако','mana',r=>[['💧','Мана',num(40-r*2)]],'Каждый уровень: навык стоит на 2 маны меньше (40 → 20).'),
  mid('storm_click','Проводник','speed',r=>[['👆','Нажатие','−'+num(.2+r*.02)+' с до разряда']],'Каждое нажатие приближает разряд ещё на 0,02 с за уровень (0,2 → 0,4 с).'),
  top('storm_boss','Гнев небес','boss',r=>[['♛','Урон по боссам','+'+pct(r*.2)]],'Разряды наносят боссам на 20% больше урона за уровень.'),
  cap('storm_last','Последний гром','ember','Прощальный разряд ×3','Когда облако рассеивается, оно бьёт прощальным разрядом тройной силы.'),
  top('storm_chain','Ветвистая молния','echo',r=>[['✸','Шанс второго разряда',pct(r*.05)]],'Через 0,3 с после разряда с шансом 5% за уровень бьёт ещё один.')]},
 15:{name:'Круг арканы',api:'arcaneCircleApi',color:'#ffd98a',talents:[
  power('arcane_power','Сила стихий','Удар круга','Каждый уровень: +10% к удару круга (1000% → 3000% от атаки).'),
  flat('arcane_mana','Тихий поток','mana',r=>[['💧','Мана в секунду',num(5-r*.3)]],'Каждый уровень: круг тратит на 0,3 маны в секунду меньше (5 → 2).'),
  flat('arcane_rate','Быстрые огоньки','speed',r=>[['🔮','Огоньки загораются чаще','+'+pct(r*.05)]],'Каждый уровень: огоньки загораются на 5% чаще в обоих режимах (до +50%).'),
  mid('arcane_crit','Резонанс','crit',r=>[['✸','Шанс двойного урона',pct(r*.04)]],'Удар круга с шансом 4% за уровень наносит двойной урон.'),
  mid('arcane_flow','Приток маны','flow',r=>[['💧','Мана за удар круга',num(r*.5)]],'Каждый удар круга возвращает 0,5 маны за уровень.'),
  mid('arcane_start','Память круга','reset',r=>[['✸','Шанс начать с огоньком',pct(r*.05)]],'После удара с шансом 5% за уровень новый круг начинается с одним закреплённым огоньком.'),
  top('arcane_exec','Распад','exec',r=>[['⚔','Урон по раненому','+'+pct(r*.3)],['♥','Порог здоровья','ниже 30%']],'Если у врага меньше 30% здоровья, удар круга наносит на 30% больше урона за уровень.'),
  cap('arcane_third','Полный аркан','ember','Каждый третий удар ×3','Каждый третий удар круга наносит тройной урон. Счёт начинается заново, если выключить навык.'),
  top('arcane_boss','Печать власти','boss',r=>[['♛','Урон по боссам','+'+pct(r*.2)]],'Удар круга наносит боссам на 20% больше урона за уровень.')]},
 16:{name:'Ледяная глыба',api:'iceBlockApi',color:'#bfe8ff',talents:[
  power('ice_power','Сила мороза','Множитель взрыва','Каждый уровень: +10% к множителю взрыва (×2 → ×6).'),
  flat('ice_mana','Лёгкий иней','mana',r=>[['💧','Мана',num(20-r)]],'Каждый уровень: навык стоит на 1 ману меньше (20 → 10).'),
  flat('ice_long','Вечная мерзлота','long',r=>[['⏱','Лёд держится',num(40+r*2)+' с']],'Каждый уровень: лёд держится на 2 с дольше (40 → 60 с).'),
  mid('ice_crit','Ледяной резонанс','crit',r=>[['✸','Шанс двойного накопления',pct(r*.04)]],'Удар магией во льду с шансом 4% за уровень копит двойной урон.'),
  mid('ice_hits','Толстый лёд','rate',r=>[['❄','Ударов до взрыва',num(10+r)]],'Лёд выдерживает на один удар магией больше за уровень (10 → 20).'),
  mid('ice_flow','Талая вода','flow',r=>[['💧','Мана за убийство',num(r)]],'Если взрыв льда убил врага, возвращается 1 мана за уровень.'),
  top('ice_boss','Ледниковый период','boss',r=>[['♛','Взрыв по боссам','+'+pct(r*.2)]],'Взрыв наносит боссам на 20% больше урона за уровень.'),
  cap('ice_full','Абсолютный ноль','ember','Полный лёд — взрыв ×2','Если лёд принял наибольшее число ударов, урон взрыва удваивается.'),
  top('ice_store','Нарастающий холод','power',r=>[['❄','За каждый прошлый удар','+'+pct(r*.02)]],'Каждый удар магией копит на 2% больше за уровень за каждый удар, который лёд уже принял.')]},
 17:{name:'Магическое усиление',api:'magicBoostApi',color:'#c890ff',talents:[
  power('boost_power','Чистая сила','Усиление урона','Каждый уровень: +10% к прибавке урона навыков.'),
  flat('boost_save','Бережное пламя','mana',r=>[['💧','Трата маны','−'+pct(r*.03)]],'Каждый уровень: маны сгорает на 3% меньше (до −30%), усиление от этого не падает.'),
  flat('boost_full','Полная чаша','flow',r=>[['⚔','При мане выше 50%','усиление +'+pct(r*.03)]],'Пока маны больше половины, усиление выше на 3% за уровень.'),
  mid('boost_heat','Накал','speed',r=>[['⚔','За секунду работы','+'+pct(r*.002)],['⏱','Копится','до 30 с']],'За каждую секунду непрерывной работы усиление растёт на 0,2% за уровень, копится до 30 секунд.'),
  mid('boost_kill','Пожиратель душ','flow',r=>[['💧','Мана за убийство',num(r*.3)]],'Каждое убийство, пока навык включён, возвращает 0,3 маны за уровень.'),
  mid('boost_low','Последняя искра','exec',r=>[['⚔','При мане ниже 30%','усиление +'+pct(r*.04)]],'Пока маны меньше 30%, усиление выше на 4% за уровень.'),
  top('boost_boss','Гроза титанов','boss',r=>[['♛','Усиление против боссов','+'+pct(r*.2)]],'Против боссов усиление выше на 20% за уровень.'),
  cap('boost_ember','Остаточный жар','ember','5 с половина усиления','После выключения ещё 5 с сохраняется половина усиления.'),
  top('boost_exec','Жажда расправы','exec',r=>[['⚔','Усиление по раненому','+'+pct(r*.2)],['♥','Порог здоровья','ниже 30%']],'Если у врага меньше 30% здоровья, усиление выше на 20% за уровень.')]}
};
const ALL=Object.values(TREES).flatMap(tree=>tree.talents).filter(Boolean);
const ranks=Object.fromEntries(ALL.map(t=>[t.key,0]));
try{const saved=JSON.parse(localStorage.getItem(KEY))?.ranks||{};for(const t of ALL){const v=Math.floor(Number(saved[t.key]));ranks[t.key]=Number.isFinite(v)?Math.max(0,Math.min(t.max,v)):0;}}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({ranks}));}catch{}};
// Убранные таланты: вложенные в них очки возвращаются при первой загрузке (ключ → цена одного уровня).
const REMOVED={sniper_double:3};
try{const saved=JSON.parse(localStorage.getItem(KEY))?.ranks||{};let refund=0;
 for(const [key,cost] of Object.entries(REMOVED)){const r=Math.floor(Number(saved[key]));if(r>0)refund+=r*cost;}
 if(refund>0){talentPoints+=refund;save();saveProgress();}}catch{}
const spentOn=t=>{let s=0;for(let i=0;i<ranks[t.key];i++)s+=t.cost(i);return s;};
const spentOf=list=>list.reduce((s,t)=>s+spentOn(t),0);
const listOf=index=>(TREES[index]?.talents||[]).filter(Boolean);
const spent=index=>spentOf(index===null?ALL:listOf(index));
// Помощники для модулей навыков: уровень таланта, бросок шанса, множители по боссу и по раненому врагу, возврат маны.
const isBoss=()=>isTimedBoss()||!!window.dungeonApi?.active?.();
window.skillTalents={
 rank:key=>ranks[key]||0,
 roll:(key,step)=>ranks[key]>0&&Math.random()<ranks[key]*step,
 boss:(key,step)=>ranks[key]>0&&isBoss()?1+ranks[key]*step:1,
 low:(key,step,below=.3)=>ranks[key]>0&&maxHp>0&&hp/maxHp<below?1+ranks[key]*step:1,
 mana(amount){if(!(amount>0))return;mana=Math.min(maxMana(),Number((mana+amount).toFixed(6)));renderMana();},
 // Множитель удара: ключи талантов двойного урона (4% за уровень), урона по боссам (20%) и по раненому (30%).
 hit(crit,boss,low){let k=crit&&this.roll(crit,.04)?2:1;if(boss)k*=this.boss(boss,.2);if(low)k*=this.low(low,.3);return k;},
 isBoss
};

const style=document.createElement('style');style.textContent='.skill-talent .talent-node svg{width:36px;height:36px}';document.head.append(style);

// Узлы древа.
const unlocked=tree=>tree.open?tree.open():!!window[tree.api]?.unlocked?.();
function talentState(tree,t){
 const r=ranks[t.key];
 if(r>=t.max)return {text:'Максимальный уровень'};
 if(!unlocked(tree))return {text:'Сначала открой навык «'+tree.name+'»'};
 const cost=t.cost(r);if(talentPoints<cost)return {text:'Нужно очков талантов: '+cost+' · у тебя '+talentPoints};
 return {text:'Нажми для прокачки · '+cost+' очк. талантов',ready:true};
}
function showInfo(tree,t,anchor){
 hideItemTooltip(true);(anchor.closest('dialog[open]')||document.body).append(itemTooltip);itemTooltip.replaceChildren();itemTooltip.className='item-tooltip skill-info-tooltip';
 const title=document.createElement('h3');title.textContent=t.name;itemTooltip.append(title,tooltipRow('◇','Уровень таланта',ranks[t.key]+' / '+t.max),...t.rows(ranks[t.key]).map(([i,l,v])=>tooltipRow(i,l,v)));
 const p=document.createElement('p');p.textContent=t.text;const s=document.createElement('p');s.className='skill-info-state';s.textContent=talentState(tree,t).text;
 itemTooltip.append(p,s);itemTooltip.hidden=false;if(itemTooltip.showPopover&&!itemTooltip.matches(':popover-open'))itemTooltip.showPopover();placeItemTooltip(anchor);
}
function talentNode(tree,t){
 const node=document.createElement('button');node.type='button';node.className='detail-talent rapid-damage-talent skill-talent';
 const icon=document.createElement('span');icon.className='talent-node';icon.innerHTML=svg(t.type,tree.color);const label=document.createElement('span');node.append(icon,label);
 const refresh=()=>{const r=ranks[t.key];label.textContent=t.name+' · '+r+' / '+t.max;node.classList.toggle('talent-invested',r>0);node.setAttribute('aria-label',t.name+' '+r+' из '+t.max);};
 refresh();node._refresh=refresh;
 node._talentCost=()=>unlocked(tree)&&ranks[t.key]<t.max?t.cost(ranks[t.key]):null;
 const info=()=>showInfo(tree,t,node);
 node.addEventListener('mouseenter',info);node.addEventListener('mouseleave',hideItemTooltip);node.addEventListener('focus',info);node.addEventListener('blur',hideItemTooltip);
 node.addEventListener('click',()=>{
  if(!talentState(tree,t).ready){info();return;}
  talentPoints-=t.cost(ranks[t.key]);ranks[t.key]++;save();saveProgress();render();
  document.querySelectorAll('#talentTreeContent .skill-talent').forEach(n=>n._refresh?.());updateTalentResetButtons();updateTalentTiers?.();info();
 });
 return node;
}
const originalOpen=openTalentTree;
openTalentTree=function(index){
 originalOpen(index);const tree=TREES[index];if(!tree)return;
 const slots=$('talentTreeContent').querySelectorAll('.detail-talent');
 tree.talents.forEach((t,i)=>{if(t)slots[i]?.replaceWith(talentNode(tree,t));});
 const note=document.querySelector('#talentTreeDialog .tree-detail-note');if(note)note.textContent='Три столбца: каждый открывается сверху вниз.';
 updateTalentTiers?.();
};
// Очки второй и третьей линий — для порогов открытия линий (первая линия — первые три таланта).
for(const [index,tree] of Object.entries(TREES))talentUpperSpent[index]=()=>spentOf(tree.talents.slice(3).filter(Boolean));
const originalSpent=spentTalentPoints;
spentTalentPoints=function(index=null){return originalSpent(index)+spent(index);};
const originalReset=resetTalentPoints;
resetTalentPoints=function(index=null){
 const ours=spent(index)>0;
 originalReset(index);if(!ours)return;
 for(const t of index===null?ALL:listOf(index))ranks[t.key]=0;save();saveProgress();render();
 if($('talentTreeDialog').open&&TREES[activeTalentTree])openTalentTree(activeTalentTree);
 updateTalentResetButtons();
};
// Сброс прогресса обнуляет таланты; «Вернуть прогресс» в течение минуты возвращает их (копия лежит в localStorage и переживает перезагрузку).
const UNDO=KEY+'-undo';
$('confirmReset').addEventListener('click',()=>{
 try{localStorage.setItem(UNDO,JSON.stringify({until:Date.now()+60000,ranks}));}catch{}
 for(const t of ALL)ranks[t.key]=0;save();render();updateTalentResetButtons();
});
$('undoReset').addEventListener('click',()=>{
 let backup=null;try{backup=JSON.parse(localStorage.getItem(UNDO));localStorage.removeItem(UNDO);}catch{}
 if(!backup||!(Date.now()<backup.until))return;
 for(const t of ALL){const v=backup.ranks?.[t.key];if(Number.isInteger(v)&&v>=0)ranks[t.key]=Math.min(t.max,v);}
 save();render();updateTalentResetButtons();
});
// Черновик древа: «Отмена» возвращает уровни, какими они были при открытии.
window.skillTalentsApi={
 ranks:()=>Object.fromEntries(ALL.map(t=>['st_'+t.key,ranks[t.key]])),
 setRanks(saved){for(const t of ALL){const v=saved?.['st_'+t.key];if(Number.isFinite(v))ranks[t.key]=v;}save();},
 TREES,get:key=>ranks[key]
};
})();
