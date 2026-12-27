/* «Арабский с букв». Источник данных: таблица задания 3, с. 12–14.
   Кодовые точки слов идут в порядке чтения; направление задаёт интерфейс. */
window.ARABIC_DATA = {
  letters: [
    {"id":1,"letter":"ا","name":"Алиф","initial":"ا","medial":"ـا","final":"ـا","joinsNext":false},
    {"id":2,"letter":"ب","name":"Ба","initial":"بـ","medial":"ـبـ","final":"ـب","joinsNext":true},
    {"id":3,"letter":"ت","name":"Та","initial":"تـ","medial":"ـتـ","final":"ـت","joinsNext":true},
    {"id":4,"letter":"ث","name":"Са","initial":"ثـ","medial":"ـثـ","final":"ـث","joinsNext":true},
    {"id":5,"letter":"ج","name":"Джим","initial":"جـ","medial":"ـجـ","final":"ـج","joinsNext":true},
    {"id":6,"letter":"ح","name":"Ха","initial":"حـ","medial":"ـحـ","final":"ـح","joinsNext":true},
    {"id":7,"letter":"خ","name":"Хо","initial":"خـ","medial":"ـخـ","final":"ـخ","joinsNext":true},
    {"id":8,"letter":"د","name":"Даль","initial":"د","medial":"ـد","final":"ـد","joinsNext":false},
    {"id":9,"letter":"ذ","name":"Заль","initial":"ذ","medial":"ـذ","final":"ـذ","joinsNext":false},
    {"id":10,"letter":"ر","name":"Ра","initial":"ر","medial":"ـر","final":"ـر","joinsNext":false},
    {"id":11,"letter":"ز","name":"Зайн","initial":"ز","medial":"ـز","final":"ـز","joinsNext":false},
    {"id":12,"letter":"س","name":"Син","initial":"سـ","medial":"ـسـ","final":"ـس","joinsNext":true},
    {"id":13,"letter":"ش","name":"Шин","initial":"شـ","medial":"ـشـ","final":"ـش","joinsNext":true},
    {"id":14,"letter":"ص","name":"Сод","initial":"صـ","medial":"ـصـ","final":"ـص","joinsNext":true},
    {"id":15,"letter":"ض","name":"Дод","initial":"ضـ","medial":"ـضـ","final":"ـض","joinsNext":true},
    {"id":16,"letter":"ط","name":"То","initial":"طـ","medial":"ـطـ","final":"ـط","joinsNext":true},
    {"id":17,"letter":"ظ","name":"Зо","initial":"ظـ","medial":"ـظـ","final":"ـظ","joinsNext":true},
    {"id":18,"letter":"ع","name":"Айн","initial":"عـ","medial":"ـعـ","final":"ـع","joinsNext":true},
    {"id":19,"letter":"غ","name":"Гайн","initial":"غـ","medial":"ـغـ","final":"ـغ","joinsNext":true},
    {"id":20,"letter":"ف","name":"Фа","initial":"فـ","medial":"ـفـ","final":"ـف","joinsNext":true},
    {"id":21,"letter":"ق","name":"Каф","initial":"قـ","medial":"ـقـ","final":"ـق","joinsNext":true},
    {"id":22,"letter":"ك","name":"Кяф","initial":"كـ","medial":"ـكـ","final":"ـك","joinsNext":true},
    {"id":23,"letter":"ل","name":"Лям","initial":"لـ","medial":"ـلـ","final":"ـل","joinsNext":true},
    {"id":24,"letter":"م","name":"Мим","initial":"مـ","medial":"ـمـ","final":"ـم","joinsNext":true},
    {"id":25,"letter":"ن","name":"Нун","initial":"نـ","medial":"ـنـ","final":"ـن","joinsNext":true},
    {"id":26,"letter":"ه","name":"Ха лёгкая","initial":"هـ","medial":"ـهـ","final":"ـه","joinsNext":true},
    {"id":27,"letter":"و","name":"Вав","initial":"و","medial":"ـو","final":"ـو","joinsNext":false},
    {"id":28,"letter":"ي","name":"Йа","initial":"يـ","medial":"ـيـ","final":"ـي","joinsNext":true}
  ],
  words: [
    {"word":"باب","translation":"дверь","letters":["ب","ا","ب"]},
    {"word":"بيت","translation":"дом","letters":["ب","ي","ت"]},
    {"word":"كتاب","translation":"книга","letters":["ك","ت","ا","ب"]},
    {"word":"قلم","translation":"ручка","letters":["ق","ل","م"]},
    {"word":"شمس","translation":"солнце","letters":["ش","م","س"]},
    {"word":"قمر","translation":"луна","letters":["ق","م","ر"]},
    {"word":"ماء","translation":"вода","letters":["م","ا","ء"]},
    {"word":"خبز","translation":"хлеб","letters":["خ","ب","ز"]},
    {"word":"مسجد","translation":"мечеть","letters":["م","س","ج","د"]},
    {"word":"مدرسة","translation":"школа","letters":["م","د","ر","س","ة"]}
  ],
  similarGroups: [
    ["ب","ت","ث","ن","ي"],
    ["ج","ح","خ"],
    ["د","ذ"],
    ["ر","ز"],
    ["س","ش"],
    ["ص","ض"],
    ["ط","ظ"],
    ["ع","غ"],
    ["ف","ق"]
  ]
};
