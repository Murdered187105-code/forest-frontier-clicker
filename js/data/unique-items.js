// Уникальные предметы вне комплектов. Грузятся до основной логики, чтобы предметы из сохранений восстанавливались.
// uniqueEffect — id особого эффекта; его механику и описание задаёт свой модуль (например, eclipse-sword.js).
window.UNIQUE_ITEMS=[
 {id:'eclipse-sword',name:'Клинок Затмения',slot:'weapon',rarity:'Divine',image:'assets/items/eclipse-sword.webp',sellPrice:75,element:'dark',
  damage:17,critChance:10,critDamage:35,uniqueEffect:'eclipse-star',
  uniqueProperty:'Падение звезды: мощный удар призывает клинок, который 3 с втягивает искры и сам обрушивается на врага с огромной силой.'}
];
