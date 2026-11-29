// Каталог магазина. Этот файл перезаписывает редактор магазина (F3 или кнопка в админ-панели).
window.SHOP_CATALOG={
 "version": 1,
 "tabs": [
  {
   "id": "chests",
   "title": "Сундуки",
   "icon": "chest",
   "items": [
    {
     "id": "chest-2",
     "name": "Сундук с камнями",
     "desc": "Случайный самоцвет для инкрустации",
     "icon": "chestGems",
     "price": 50,
     "discount": 0,
     "stock": null,
     "badge": "",
     "hidden": false,
     "effect": {
      "type": "gemChest",
      "amount": 0
     }
    },
    {
     "id": "chest-3",
     "name": "Сундук 3",
     "desc": "",
     "icon": "chest",
     "price": null,
     "discount": 0,
     "stock": null,
     "badge": "",
     "hidden": true,
     "effect": {
      "type": "none",
      "amount": 0
     }
    }
   ]
  },
  {
   "id": "potions",
   "title": "Зелья",
   "icon": "potionMana",
   "items": [
    {
     "id": "mana-potion",
     "name": "Зелье маны",
     "desc": "",
     "icon": "potionMana",
     "price": 5,
     "currency": "souls",
     "discount": 0,
     "stock": null,
     "badge": "",
     "hidden": false,
     "effect": {
      "type": "manaPotion",
      "amount": 1
     }
    },
    {
     "id": "mana-potion-large",
     "name": "Большое зелье маны",
     "desc": "",
     "icon": "potionManaLarge",
     "price": 20,
     "currency": "souls",
     "discount": 0,
     "stock": null,
     "badge": "",
     "hidden": false,
     "effect": {
      "type": "manaPotionLarge",
      "amount": 1
     }
    },
    {
     "id": "mana-potion-full",
     "name": "Огромное зелье маны",
     "desc": "",
     "icon": "potionManaFull",
     "price": 50,
     "currency": "souls",
     "discount": 0,
     "stock": null,
     "badge": "",
     "hidden": false,
     "effect": {
      "type": "manaPotionFull",
      "amount": 1
     }
    }
   ]
  },
  {
   "id": "special",
   "title": "Особые предметы",
   "icon": "star",
   "items": [
    {
     "id": "special-1",
     "name": "Особый предмет 1",
     "desc": "",
     "icon": "star",
     "price": null,
     "discount": 0,
     "stock": null,
     "badge": "",
     "hidden": false,
     "effect": {
      "type": "none",
      "amount": 0
     }
    },
    {
     "id": "special-2",
     "name": "Особый предмет 2",
     "desc": "",
     "icon": "star",
     "price": null,
     "discount": 0,
     "stock": null,
     "badge": "",
     "hidden": false,
     "effect": {
      "type": "none",
      "amount": 0
     }
    },
    {
     "id": "special-3",
     "name": "Особый предмет 3",
     "desc": "",
     "icon": "star",
     "price": null,
     "discount": 0,
     "stock": null,
     "badge": "",
     "hidden": false,
     "effect": {
      "type": "none",
      "amount": 0
     }
    }
   ]
  }
 ]
};
