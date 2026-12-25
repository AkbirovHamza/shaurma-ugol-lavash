/* Меняйте здесь меню, цены, адрес и получателя. Суммы в целых рублях. */
window.SHOP=Object.freeze({
 brand:'Уголь и лаваш', telegram:'terpen11e', city:'Казань',
 address:'Гастродвор, павильон 07', hours:'Ежедневно, 11:00–23:00',
 map:'https://www.openstreetmap.org/?mlat=55.78559&mlon=49.12496#map=17/55.78559/49.12496',
 categories:{all:'Всё меню',wrap:'Шаурма',side:'Закуски',drink:'Напитки'},
 extras:[
  {id:'cheese',name:'Сыр',price:40},{id:'hot',name:'Острый соус',price:20},
  {id:'double',name:'Двойное мясо',price:110},{id:'no-onion',name:'Без лука',price:0}
 ],
 items:[
 {id:'classic',type:'wrap',name:'Дымная классика',price:320,size:'360 г',ingredients:'Курица с гриля, капуста, томаты, лук и чесночный соус.',accent:'Фирменная'},
 {id:'hot',type:'wrap',name:'Красный чили',price:350,size:'370 г',ingredients:'Курица с гриля, чили, маринованный лук, томаты и соус харисса.',accent:'Острая'},
 {id:'cheese',type:'wrap',name:'Двойной чеддер',price:390,size:'390 г',ingredients:'Курица, чеддер, сырный соус, лук и маринованный огурец.'},
 {id:'green',type:'wrap',name:'Зелёный свёрток',price:300,size:'340 г',ingredients:'Фалафель, петрушка, салат, лук, томаты и лимонный тахини.',accent:'Без мяса'},
 {id:'fries',type:'side',name:'Картофель с паприкой',price:150,size:'150 г',ingredients:'Картофель фри, копчёная паприка и морская соль.'},
 {id:'falafel',type:'side',name:'Хрустящий фалафель',price:190,size:'160 г',ingredients:'Нут, петрушка, кориандр и соус из кунжута.'},
 {id:'mors',type:'drink',name:'Морс из смородины',price:120,size:'300 мл',ingredients:'Чёрная смородина, вода и немного сахара.'},
 {id:'limon',type:'drink',name:'Лимонад с тархуном',price:140,size:'300 мл',ingredients:'Лимон, тархун, сахар и газированная вода.'},
 {id:'ayran',type:'drink',name:'Холодный айран',price:110,size:'300 мл',ingredients:'Кисломолочная основа, вода и щепотка соли.'}
 ]});
