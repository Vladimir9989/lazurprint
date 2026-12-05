/*
 * Страница «Именной журнал» (imennoy-zhurnal.html): переключатель героя, листалка примера и живая обложка.
 * Обложку рисует MagazinePages (magazine-pages.js + magazine-pages.css) — тот же код, что в печати и анкете.
 * Без скрипта страница остаётся «папиной»: картинки mz-sample-*.webp, листалка показывает первый разворот.
 *
 * Переключатель героя (макет и тексты — отчёт Тестера qa/reports/027, данные — 027-design/heroes.js):
 *   кнопки [data-hero] в .mz-hsw; выбор — в адресе ?hero=mama и в localStorage; класс .h-<герой> на <main>
 *   меняет палитру и шрифты (_magazine.scss), [data-mzh="ключ"] — тексты, [data-mzh-img] — картинки.
 *   Картинки примера героя — node tools/magazine-build.js tools/magazine/sample-<герой>.json --landing.
 */
(function () {
    'use strict';

    var IMG = 'images/img/magazine/';
    var ORDER = ['papa', 'mama', 'babushka', 'dedushka'];
    var STORE = 'mzHero';
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Тексты страницы — из отчёта 027; обложка, рубрики и реклама — из tools/magazine/sample-<герой>.json
    var HEROES = {
        "papa": {
            "name": "Николай Иванович",
            "gen": "Николая Ивановича",
            "fem": false,
            "title": "МУЖЧИНА ГОДА",
            "theme": "Мужчина года",
            "subtitle": "Наш папа",
            "style": "gloss",
            "img": {
                "ava": "mz-papa-ava",
                "cover": "mz-cover-portrait",
                "hands": "mz-page-hands",
                "moment": "mz-page-moment",
                "gift": "mz-page-gift",
                "spread": "mz-page-spread",
                "jubilee": "mz-now-guitar",
                "family": "mz-family",
                "parentImg": "mz-then-1994-anna"
            },
            "cover": {
                "price": "Цена: бесценно",
                "ann": [
                    {
                        "t": "30 лет на одном заводе",
                        "s": "Профессионал года — стр. 14"
                    },
                    {
                        "t": "Щука на 7 кг",
                        "s": "и почему никто не поверил"
                    },
                    {
                        "t": "Плов, о котором говорит весь подъезд",
                        "s": "рецепт — стр. 16"
                    },
                    {
                        "t": "Что о нём говорят близкие",
                        "s": "главный материал"
                    }
                ],
                "nums": [
                    {
                        "n": "30",
                        "t": "лет на одном заводе"
                    },
                    {
                        "n": "7 кг",
                        "t": "щука, в которую никто не поверил"
                    },
                    {
                        "n": "12",
                        "t": "порций плова из одного казана"
                    },
                    {
                        "n": "∞",
                        "t": "починенных соседских кранов"
                    }
                ],
                "badge": ""
            },
            "chips": [
                [
                    "Мужчина года",
                    "МУЖЧИНА ГОДА",
                    "Наш папа"
                ],
                [
                    "Папа года",
                    "ПАПА ГОДА",
                    "Наш папа"
                ],
                [
                    "Юбиляр",
                    "ЮБИЛЕЙНЫЙ ВЫПУСК",
                    "Специальный номер"
                ]
            ],
            "themeMain": [
                "man",
                "parent"
            ],
            "deadline": "Чтобы успеть к 23 февраля, заполните анкету до 10 февраля",
            "datesFor": "к 23 февраля",
            "dates": [
                "12.02",
                "14.02",
                "18.02"
            ],
            "formFor": "к 23 февраля",
            "t": {
                "tagline": "в подарок — глянцевый номер о человеке, которого вы любите",
                "intro": "Вы втайне отвечаете на вопросы о папе и загружаете фото. Мы превращаем это в настоящий журнал: обложка с героем, интервью близких, «тогда и сейчас», цифры, шуточная реклама и гороскоп. Печатаем сами, от одного экземпляра.",
                "coverCap": "На обложке — тестовый герой Николай Иванович. На вашем журнале будет ваш человек и ваши заголовки.",
                "insideH2": "24 полосы о нём — от обложки до диплома",
                "p1": "Журнал собран как настоящий: письмо редактора от вас, досье героя, главный материал «О нём говорят близкие» на развороте с большим портретом. Дальше — фотохроника «Тогда и сейчас»: первая гитара и та же улыбка тридцать лет спустя.",
                "p2": "Отдельная полоса — «В цифрах»: сколько лет на заводе, сколько килограммов весила та самая щука и сколько тарелок плова съела семья. Есть хобби, кухня с фирменным рецептом, тест «Насколько хорошо вы его знаете», гороскоп и шуточные рекламы по его привычкам.",
                "pull": "«Папа читал его весь вечер, а потом спрятал в шкаф — к документам»",
                "exampleH2": "Журнал Николая Ивановича",
                "exampleDesc": "Тестовый номер о выдуманном герое: инженер, 30 лет на заводе, рыбак и лучший плов в семье. Ваш журнал соберём по тем же правилам из ваших ответов.",
                "tocExample": "журнал Николая Ивановича",
                "tocInside": "24 полосы о нём",
                "liveH2": "Напишите имя — и он уже на обложке",
                "livePh": "Например, Николай",
                "nameLabel": "Как зовут героя?",
                "whyCap": "Момент, ради которого всё затевается: журнал открыт, герой узнаёт себя на каждой странице.",
                "adTitle": "Служба\n«Папа, где?»",
                "adText": "Найдём пульт, ключи и очки за три секунды. Починим кран, полку и настроение. Работаем круглосуточно с 1994 года.",
                "adSign": "Звонить: папе.",
                "styleRubric": "Стиль героя",
                "secret": "вы, втайне от героя",
                "toHero": "герою",
                "handsCap": "Журнал А4 на мелованной бумаге, глянцевая обложка, скрепка."
            },
            "flip": [
                null,
                "Папин улов"
            ],
            "tab": "Для папы",
            "forWhom": "для папы"
        },
        "mama": {
            "name": "Ольга Сергеевна",
            "gen": "Ольги Сергеевны",
            "fem": true,
            "title": "МАМА ГОДА",
            "theme": "Мама года",
            "subtitle": "Наша мама",
            "style": "business",
            "img": {
                "ava": "mz-mama-ava",
                "cover": "mz-mama-cover-portrait",
                "hands": "mz-mama-family",
                "moment": "mz-mama-moment",
                "gift": "mz-mama-gift",
                "spread": "",
                "jubilee": "mz-mama-now-1",
                "family": "mz-mama-family",
                "parentImg": "mz-mama-then-2"
            },
            "cover": {
                "price": "Цена: бесценно",
                "ann": [
                    {
                        "t": "28 лет в одной школе",
                        "s": "Профессионал года — стр. 14"
                    },
                    {
                        "t": "Помидоры-рекордсмены",
                        "s": "и почему соседи просят рассаду"
                    },
                    {
                        "t": "Пирог, ради которого приезжают",
                        "s": "рецепт — стр. 16"
                    },
                    {
                        "t": "Что о ней говорят близкие",
                        "s": "главный материал"
                    }
                ],
                "nums": [
                    {
                        "n": "28",
                        "t": "лет в одной школе"
                    },
                    {
                        "n": "7",
                        "t": "выпусков первоклашек"
                    },
                    {
                        "n": "1,2 кг",
                        "t": "самый большой помидор"
                    },
                    {
                        "n": "∞",
                        "t": "испечённых пирогов"
                    }
                ],
                "badge": ""
            },
            "chips": [
                [
                    "Женщина года",
                    "ЖЕНЩИНА ГОДА",
                    "Наша мама"
                ],
                [
                    "Мама года",
                    "МАМА ГОДА",
                    "Наша мама"
                ],
                [
                    "Юбиляр",
                    "ЮБИЛЕЙНЫЙ ВЫПУСК",
                    "Специальный номер"
                ]
            ],
            "themeMain": [
                "woman",
                "parent"
            ],
            "deadline": "Чтобы успеть к 8 Марта, заполните анкету до 24 февраля",
            "datesFor": "к 8 Марта",
            "dates": [
                "26.02",
                "28.02",
                "04.03"
            ],
            "formFor": "к 8 Марта",
            "t": {
                "tagline": "в подарок маме — глянцевый номер о самой тёплой женщине семьи",
                "intro": "Вы втайне отвечаете на вопросы о маме и загружаете фото. Мы превращаем это в настоящий журнал: обложка с героиней, слова близких, «тогда и сейчас», цифры, рецепт фирменного пирога и шуточная реклама. Печатаем сами, от одного экземпляра.",
                "coverCap": "На обложке — тестовая героиня Ольга Сергеевна. На вашем журнале будет ваш человек и ваши заголовки.",
                "insideH2": "24 полосы о ней — от обложки до диплома",
                "p1": "Журнал собран как настоящий: письмо редактора от вас, досье героини, главный материал «О ней говорят близкие» на развороте с большим портретом. Дальше — фотохроника «Тогда и сейчас»: первый класс в 1998-м и двадцать восьмой — сегодня.",
                "p2": "Отдельная полоса — «В цифрах»: 28 лет в одной школе, помидор на 1,2 кг и 52 пирога в год. Есть дача, кухня с фирменным рецептом, тест «Насколько хорошо вы её знаете», гороскоп и шуточные рекламы по её привычкам.",
                "pull": "«Мама прочитала его за столом, а потом читала вслух каждому, кто заходил»",
                "exampleH2": "Журнал Ольги Сергеевны",
                "exampleDesc": "Тестовый номер о выдуманной героине: учитель начальных классов, 28 лет в одной школе, дача с помидорами-рекордсменами и лучшие пироги в семье. Ваш журнал соберём по тем же правилам из ваших ответов.",
                "tocExample": "журнал Ольги Сергеевны",
                "tocInside": "24 полосы о ней",
                "liveH2": "Напишите имя — и она уже на обложке",
                "livePh": "Например, Ольга",
                "nameLabel": "Как зовут героиню?",
                "whyCap": "Момент, ради которого всё затевается: журнал открыт, героиня узнаёт себя на каждой странице.",
                "adTitle": "Справочная\n«Мам, а где?»",
                "adText": "Найдём всё, что вы потеряли, ещё до того, как вы спросите. Накормим, выслушаем и споём. Работаем без выходных с 1998 года.",
                "adSign": "Звонить: маме.",
                "rubric": "О ней говорят близкие",
                "styleRubric": "Стиль героини",
                "secret": "вы, втайне от героини",
                "toHero": "героине",
                "handsCap": "Такие снимки из семейного архива становятся полосами журнала. Журнал А4, мелованная бумага, скрепка."
            },
            "flip": [
                "О ней говорят близкие",
                "Мамин"
            ],
            "tab": "Для мамы",
            "forWhom": "для мамы"
        },
        "babushka": {
            "name": "Валентина Петровна",
            "gen": "Валентины Петровны",
            "fem": true,
            "title": "БАБУШКА ГОДА",
            "theme": "Бабушка года",
            "subtitle": "Наша бабушка",
            "style": "retro",
            "img": {
                "ava": "mz-babushka-ava",
                "cover": "mz-babushka-cover-portrait",
                "hands": "mz-babushka-family",
                "moment": "mz-babushka-moment",
                "gift": "mz-babushka-gift",
                "spread": "",
                "jubilee": "mz-babushka-now-3",
                "family": "mz-babushka-family",
                "parentImg": "mz-mama-then-2"
            },
            "cover": {
                "price": "Цена: бесценно",
                "ann": [
                    {
                        "t": "40 лет в белом халате",
                        "s": "Профессионал года — стр. 14"
                    },
                    {
                        "t": "Носки на пятерых внуков",
                        "s": "и откуда она знает все размеры"
                    },
                    {
                        "t": "Блины, которые не доживают до обеда",
                        "s": "рецепт — стр. 16"
                    },
                    {
                        "t": "Что о ней говорят близкие",
                        "s": "главный материал"
                    }
                ],
                "nums": [
                    {
                        "n": "40",
                        "t": "лет в районной больнице"
                    },
                    {
                        "n": "5",
                        "t": "внуков в её носках"
                    },
                    {
                        "n": "48",
                        "t": "лет с дедушкой"
                    },
                    {
                        "n": "∞",
                        "t": "испечённых блинов"
                    }
                ],
                "badge": ""
            },
            "chips": [
                [
                    "Бабушка года",
                    "БАБУШКА ГОДА",
                    "Наша бабушка"
                ],
                [
                    "Женщина года",
                    "ЖЕНЩИНА ГОДА",
                    "Наша бабушка"
                ],
                [
                    "Юбиляр",
                    "ЮБИЛЕЙНЫЙ ВЫПУСК",
                    "Специальный номер"
                ]
            ],
            "themeMain": [
                "grand"
            ],
            "deadline": "Чтобы успеть к 8 Марта, заполните анкету до 24 февраля",
            "datesFor": "к 8 Марта",
            "dates": [
                "26.02",
                "28.02",
                "04.03"
            ],
            "formFor": "к 8 Марта",
            "t": {
                "tagline": "в подарок бабушке — семейный альбом, свёрстанный как настоящий журнал",
                "intro": "Вы втайне отвечаете на вопросы о бабушке и загружаете фото. Мы превращаем это в настоящий журнал: обложка с героиней, слова детей и внуков, старые фото рядом с новыми, рецепт блинов и шуточная реклама. Печатаем сами, от одного экземпляра.",
                "coverCap": "На обложке — тестовая героиня Валентина Петровна. На вашем журнале будет ваш человек и ваши заголовки.",
                "insideH2": "24 полосы о ней — от обложки до диплома",
                "p1": "Журнал собран как настоящий: письмо редактора от вас, досье героини, главный материал «О ней говорят близкие» на развороте с большим портретом. Дальше — фотохроника «Тогда и сейчас»: свадебная фата 1978 года, которую теперь примеряет внучка.",
                "p2": "Отдельная полоса — «В цифрах»: 40 лет в больнице, 300 пар вязаных носков и 40 блинов за утро. Есть огород, кухня с рецептом блинов, тест «Насколько хорошо вы её знаете», гороскоп и шуточные рекламы по её привычкам.",
                "pull": "«Бабушка прочитала два раза и убрала журнал в альбом — к самым главным фотографиям»",
                "exampleH2": "Журнал Валентины Петровны",
                "exampleDesc": "Тестовый номер о выдуманной героине: медсестра, 40 лет в районной больнице, носки на всех внуков и лучшие блины. Ваш журнал соберём по тем же правилам из ваших ответов.",
                "tocExample": "журнал Валентины Петровны",
                "tocInside": "24 полосы о ней",
                "liveH2": "Напишите имя — и она уже на обложке",
                "livePh": "Например, Валентина",
                "nameLabel": "Как зовут героиню?",
                "whyCap": "Момент, ради которого всё затевается: журнал открыт, героиня узнаёт себя на каждой странице.",
                "adTitle": "Бюро\n«Надень шапку»",
                "adText": "Следим за погодой и вашими ушами с 1978 года. Напоминание приходит раньше прогноза. Носки — в подарок.",
                "adSign": "Отказ не принимается.",
                "rubric": "О ней говорят близкие",
                "styleRubric": "Стиль героини",
                "secret": "вы, втайне от героини",
                "toHero": "героине",
                "handsCap": "Такие снимки из семейного архива становятся полосами журнала. Журнал А4, мелованная бумага, скрепка."
            },
            "flip": [
                "О ней говорят близкие",
                "Бабушкины"
            ],
            "tab": "Для бабушки",
            "forWhom": "для бабушки"
        },
        "dedushka": {
            "name": "Геннадий Михайлович",
            "gen": "Геннадия Михайловича",
            "fem": false,
            "title": "ЛУЧШИЙ ДЕДУШКА",
            "theme": "Лучший дедушка",
            "subtitle": "Наш дед",
            "style": "gloss",
            "img": {
                "ava": "mz-dedushka-ava",
                "cover": "mz-dedushka-cover-portrait",
                "hands": "mz-dedushka-family",
                "moment": "mz-dedushka-moment",
                "gift": "mz-dedushka-gift",
                "spread": "",
                "jubilee": "mz-dedushka-now-3",
                "family": "mz-dedushka-family",
                "parentImg": "mz-then-1994-anna"
            },
            "cover": {
                "price": "Цена: бесценно",
                "ann": [
                    {
                        "t": "40 лет за рулём хлебного фургона",
                        "s": "Профессионал года — стр. 14"
                    },
                    {
                        "t": "Пасека на 12 ульев",
                        "s": "и почему пчёлы его не кусают"
                    },
                    {
                        "t": "Машине 40 лет — и она на ходу",
                        "s": "секреты гаража — стр. 15"
                    },
                    {
                        "t": "Что о нём говорят близкие",
                        "s": "главный материал"
                    }
                ],
                "nums": [
                    {
                        "n": "40",
                        "t": "лет за рулём без опозданий"
                    },
                    {
                        "n": "12",
                        "t": "ульев на даче"
                    },
                    {
                        "n": "40",
                        "t": "лет его машине — и она на ходу"
                    },
                    {
                        "n": "∞",
                        "t": "партий в шахматы с внуками"
                    }
                ],
                "badge": "Шофёр\n1-го класса"
            },
            "chips": [
                [
                    "Лучший дедушка",
                    "ЛУЧШИЙ ДЕДУШКА",
                    "Наш дед"
                ],
                [
                    "Мужчина года",
                    "МУЖЧИНА ГОДА",
                    "Наш дед"
                ],
                [
                    "Юбиляр",
                    "ЮБИЛЕЙНЫЙ ВЫПУСК",
                    "Специальный номер"
                ]
            ],
            "themeMain": [
                "grand"
            ],
            "deadline": "Чтобы успеть к 23 февраля, заполните анкету до 10 февраля",
            "datesFor": "к 23 февраля",
            "dates": [
                "12.02",
                "14.02",
                "18.02"
            ],
            "formFor": "к 23 февраля",
            "t": {
                "tagline": "в подарок дедушке — номер о человеке, который всё умеет и ни разу не опоздал",
                "intro": "Вы втайне отвечаете на вопросы о дедушке и загружаете фото. Мы превращаем это в настоящий журнал: обложка с героем, слова внуков, армейские фото рядом с сегодняшними, цифры, пасека и шуточная реклама. Печатаем сами, от одного экземпляра.",
                "coverCap": "На обложке — тестовый герой Геннадий Михайлович. На вашем журнале будет ваш человек и ваши заголовки.",
                "insideH2": "24 полосы о нём — от обложки до диплома",
                "p1": "Журнал собран как настоящий: письмо редактора от вас, досье героя, главный материал «О нём говорят близкие» на развороте с большим портретом. Дальше — фотохроника «Тогда и сейчас»: армейский грузовик 1968 года и машина в гараже, которая до сих пор на ходу.",
                "p2": "Отдельная полоса — «В цифрах»: 40 лет за рулём, 35 лет на пасеке и ни одного опоздания с хлебом. Есть гараж, пасека, шахматы, тест «Насколько хорошо вы его знаете», гороскоп и шуточные рекламы по его привычкам.",
                "pull": "«Дед полистал, хмыкнул в усы, а вечером показывал журнал всему гаражному кооперативу»",
                "exampleH2": "Журнал Геннадия Михайловича",
                "exampleDesc": "Тестовый номер о выдуманном герое: шофёр, 40 лет за рулём хлебовоза, пасека на даче и машина, которая ещё на ходу. Ваш журнал соберём по тем же правилам из ваших ответов.",
                "tocExample": "журнал Геннадия Михайловича",
                "tocInside": "24 полосы о нём",
                "liveH2": "Напишите имя — и он уже на обложке",
                "livePh": "Например, Геннадий",
                "nameLabel": "Как зовут героя?",
                "whyCap": "Момент, ради которого всё затевается: журнал открыт, герой узнаёт себя на каждой странице.",
                "adTitle": "Автосервис\n«У деда»",
                "adText": "Заведём всё, что на ходу, и всё, что пока не на ходу. Консультации по шахматам и мёду — бесплатно. Приём с рассвета.",
                "adSign": "Спрашивать: Михалыча.",
                "styleRubric": "Стиль героя",
                "secret": "вы, втайне от героя",
                "toHero": "герою",
                "handsCap": "Такие снимки из семейного архива становятся полосами журнала. Журнал А4, мелованная бумага, скрепка."
            },
            "flip": [
                null,
                "Дедов"
            ],
            "tab": "Для дедушки",
            "forWhom": "для дедушки"
        }
    };

    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function pic(name) { return IMG + name + '.webp'; }
    function sample(id, part) { return IMG + 'mz-sample-' + (id === 'papa' ? '' : id + '-') + part + '.webp'; }

    // ---------- листалка ----------
    function initFlip() {
        var root = document.querySelector('[data-mz-flip]');
        if (!root) return null;
        var imgs = root.querySelectorAll('.mz-flip__view img');
        var p = root.querySelector('[data-mz-p]');
        var t = root.querySelector('[data-mz-t]');
        var prev = root.querySelector('[data-mz-prev]');
        var next = root.querySelector('[data-mz-next]');
        if (!imgs.length || !prev || !next) return null;
        var i = 0;

        function show(n) {
            i = (n + imgs.length) % imgs.length;
            for (var k = 0; k < imgs.length; k++) imgs[k].classList.toggle('is-active', k === i);
            if (p) p.textContent = imgs[i].getAttribute('data-p') || '';
            if (t) t.textContent = imgs[i].getAttribute('data-t') || '';
        }

        prev.addEventListener('click', function () { show(i - 1); });
        next.addEventListener('click', function () { show(i + 1); });

        // свайп на телефоне
        var x0 = null;
        var view = root.querySelector('.mz-flip__view');
        if (view) {
            view.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
            view.addEventListener('touchend', function (e) {
                if (x0 === null) return;
                var dx = e.changedTouches[0].clientX - x0;
                if (Math.abs(dx) > 40) show(dx < 0 ? i + 1 : i - 1);
                x0 = null;
            }, { passive: true });
        }

        return {
            // развороты героя: «Близкие», «Тогда и сейчас», «В цифрах · Реклама»
            setHero: function (id, h) {
                var parts = ['blizkie', 'togda', 'cifry-reklama'];
                var titles = [h.t.rubric, 'Тогда и сейчас', 'В цифрах · Реклама'];
                var alts = [
                    'Разворот «' + h.t.rubric + '»: портрет на всю полосу и реплики родных',
                    'Разворот «Тогда и сейчас»: фото ' + h.gen + ' в разные годы и сегодня',
                    'Полосы «В цифрах» и шуточная реклама «' + h.flip[1] + '»'
                ];
                for (var k = 0; k < imgs.length && k < parts.length; k++) {
                    imgs[k].src = sample(id, parts[k]);
                    imgs[k].alt = alts[k];
                    imgs[k].setAttribute('data-t', titles[k]);
                }
                show(0);
            }
        };
    }

    // ---------- живая обложка ----------
    function initLiveCover() {
        var box = document.querySelector('[data-mz-live]');
        var input = document.getElementById('mz-name');
        if (!box || !input || !window.MagazinePages) return null;

        var hero = 'papa';
        var state = { title: 'МУЖЧИНА ГОДА', sub: 'Наш папа', style: 'gloss' };
        var drawn = false;
        var themeBox = document.querySelector('[data-mz-chips="theme"]');
        var styleBox = document.querySelector('[data-mz-chips="style"]');

        function render() {
            drawn = true;
            var h = HEROES[hero];
            var name = input.value.trim();
            var d = {
                hero: hero,
                theme: h.theme,
                issue: '№ 1 · 2027',
                photos: { cover: pic(h.img.cover) },
                cover: h.cover,
                coverTitle: state.title,
                subtitle: state.sub,
                heroName: name || 'Имя героя'
            };
            box.innerHTML = window.MagazinePages.cover(d, { style: state.style, draft: true });
            fit();
        }

        // Полоса 816×1145 с вылетами 11 px: показываем обрезной формат, масштаб по ширине рамки.
        function fit() {
            var sheet = box.querySelector('.mzj-sheet');
            if (!sheet) return;
            var s = box.clientWidth / 794;
            sheet.style.transform = 'translate(' + (-11 * s) + 'px,' + (-11 * s) + 'px) scale(' + s + ')';
        }

        function mark(group, btn) {
            var chips = group.querySelectorAll('.mz-chip');
            for (var k = 0; k < chips.length; k++) {
                var on = chips[k] === btn;
                chips[k].classList.toggle('is-on', on);
                chips[k].setAttribute('aria-pressed', on ? 'true' : 'false');
            }
        }

        input.addEventListener('input', render);

        [themeBox, styleBox].forEach(function (group) {
            if (!group) return;
            group.addEventListener('click', function (e) {
                var btn = e.target.closest('.mz-chip');
                if (!btn) return;
                mark(group, btn);
                if (group === styleBox) {
                    state.style = btn.getAttribute('data-v');
                } else {
                    state.title = btn.getAttribute('data-v');
                    state.sub = btn.getAttribute('data-sub') || '';
                }
                render();
            });
        });

        var t;
        window.addEventListener('resize', function () {
            clearTimeout(t);
            t = setTimeout(fit, 100);
        });

        // Рисуем, когда блок близко к экрану: шрифты журнала и портрет не нужны раньше.
        if ('IntersectionObserver' in window) {
            var io = new IntersectionObserver(function (entries) {
                if (entries[0].isIntersecting) {
                    io.disconnect();
                    render();
                }
            }, { rootMargin: '400px' });
            io.observe(box);
        } else {
            render();
        }

        return {
            // смена героя: имя сбрасывается, темы и стиль — героя
            setHero: function (id) {
                hero = id;
                var h = HEROES[id];
                input.value = '';
                input.placeholder = h.t.livePh;
                var main = h.chips.filter(function (c) { return c[1] === h.title; })[0] || h.chips[0];
                state.title = main[1];
                state.sub = main[2];
                state.style = h.style;
                if (themeBox) {
                    themeBox.innerHTML = h.chips.map(function (c) {
                        var on = c === main;
                        return '<button type="button" class="mz-chip' + (on ? ' is-on' : '') + '" aria-pressed="' + on + '" data-v="' + esc(c[1]) + '" data-sub="' + esc(c[2]) + '">' + esc(c[0]) + '</button>';
                    }).join('');
                }
                if (styleBox) mark(styleBox, styleBox.querySelector('[data-v="' + h.style + '"]'));
                if (drawn) render();
            }
        };
    }

    // ---------- темы номера: темы героя первыми, с меткой ----------
    function themeCards(id, h) {
        var A = function (k) { return pic(HEROES[k].img.cover); };
        var base = {
            man: ['Мужчина года', 'Новый год, 23 февраля, день рождения', 'МУЖЧИНА\nГОДА', 'Наш папа', A('papa')],
            woman: ['Женщина года', '8 марта, день рождения', 'ЖЕНЩИНА\nГОДА', 'Наша мама', A('mama')],
            parent: ['Папа / мама года', 'День матери, День отца', h.fem ? 'МАМА\nГОДА' : 'ПАПА\nГОДА', 'Главный по всему', pic(h.img.parentImg)],
            grand: ['Бабушка / дедушка', 'юбилей, Новый год', id === 'dedushka' ? 'ЛУЧШИЙ\nДЕДУШКА' : 'БАБУШКА\nГОДА',
                id === 'dedushka' ? 'Шофёр 1-го класса' : 'Лучшие блины', id === 'dedushka' ? A('dedushka') : A('babushka')],
            jubilee: ['Юбиляр', 'юбилей', 'ЮБИЛЕЙНЫЙ\nВЫПУСК', 'Специальный номер', pic(h.img.jubilee)],
            pair: ['Пара года', 'годовщина, свадьба', 'ПАРА\nГОДА', 'Вместе — и это главное', pic(h.img.family)]
        };
        var swatch = [['--mz-dark', '--mz-on-dark'], ['--mz-warm', '--mz-red'], ['--mz-red', '#fff'], ['--mz-card', '--mz-ink'], ['--mz-dark2', '--mz-on-dark'], ['--mz-warm', '--mz-ink']];
        var v = function (c) { return c.charAt(0) === '-' ? 'var(' + c + ')' : c; };
        var ids = h.themeMain.concat(['man', 'woman', 'parent', 'grand', 'jubilee', 'pair'].filter(function (k) { return h.themeMain.indexOf(k) < 0; }));
        return ids.map(function (k, i) {
            var t = base[k];
            var on = h.themeMain.indexOf(k) >= 0;
            var longest = Math.max.apply(null, t[2].split('\n').map(function (w) { return w.length; }));
            return '<li class="mz-theme' + (on ? ' is-main' : '') + '" data-theme="' + k + '" style="--bg:' + v(swatch[i][0]) + ';--fg:' + v(swatch[i][1]) + '">'
                + (on ? '<span class="mz-theme__mark">' + esc(h.tab) + '</span>' : '')
                + '<div class="mz-theme__cover"><span class="mz-theme__no">№ 1 · 2027</span>'
                + '<span class="mz-theme__title' + (longest >= 9 ? ' mz-theme__title--long' : '') + '">' + esc(t[2]).replace('\n', '<br>') + '</span>'
                + '<img src="' + esc(t[4]) + '" alt="" loading="lazy"><span class="mz-theme__sub">' + esc(t[3]) + '</span></div>'
                + '<h3>' + esc(t[0]) + '</h3><p>' + esc(t[1]) + '</p></li>';
        }).join('');
    }

    // ---------- переключатель героя ----------
    function initHeroes(flip, live) {
        var root = document.querySelector('[data-mz-hero-root]');
        var sw = document.querySelector('[data-mz-hsw]');
        if (!root || !sw) return;
        var current = 'papa';

        function setText(key, value) {
            var nodes = root.querySelectorAll('[data-mzh="' + key + '"]');
            for (var k = 0; k < nodes.length; k++) {
                var n = nodes[k];
                n.textContent = '';
                String(value).split('\n').forEach(function (line, j) {
                    if (j) n.appendChild(document.createElement('br'));
                    n.appendChild(document.createTextNode(line));
                });
            }
        }
        function setImg(key, src, alt) {
            var n = root.querySelector('[data-mzh-img="' + key + '"]');
            if (!n) return;
            n.src = src;
            if (alt) n.alt = alt;
            return n;
        }

        function apply(id) {
            var h = HEROES[id];
            ORDER.forEach(function (k) { root.classList.toggle('h-' + k, k === id && k !== 'papa'); });
            Object.keys(h.t).forEach(function (k) { setText(k, h.t[k]); });
            setText('deadline', h.deadline);
            setText('datesFor', h.datesFor);
            h.dates.forEach(function (d, k) { setText('d' + (k + 1), d); });

            setImg('cover', sample(id, 'cover'), 'Обложка «' + h.theme + '» с портретом ' + (h.fem ? 'героини' : 'героя'));
            var spread = h.img.spread
                ? setImg('spread', pic(h.img.spread), 'Открытый разворот журнала')
                : setImg('spread', sample(id, 'blizkie'), 'Разворот «' + h.t.rubric + '» из журнала ' + h.gen);
            if (spread) spread.classList.toggle('mz-stage__spread--page', !h.img.spread);
            setImg('hands', pic(h.img.hands), id === 'papa' ? 'Журнал в руках' : 'Семья ' + h.gen + ' за столом');
            setImg('moment', pic(h.img.moment), (h.fem ? 'Героиня открывает' : 'Герой открывает') + ' журнал-подарок');
            setImg('gift', pic(h.img.gift), 'Журнал среди подарочной упаковки');

            var themes = root.querySelector('[data-mzh-themes]');
            if (themes) themes.innerHTML = themeCards(id, h);

            // заявка: для кого журнал и к какой дате
            var forms = root.querySelectorAll('[data-open-form]');
            for (var k = 0; k < forms.length; k++) {
                var dl = forms[k].closest('.mz-deadline');
                forms[k].setAttribute('data-form-text', 'Здравствуйте! Хочу заказать именной журнал ' + h.forWhom + (dl ? ' ' + h.formFor : '') + '.');
            }

            var btns = sw.querySelectorAll('[data-hero]');
            for (var b = 0; b < btns.length; b++) btns[b].setAttribute('aria-pressed', btns[b].getAttribute('data-hero') === id ? 'true' : 'false');

            if (flip) flip.setHero(id, h);
            if (live) live.setHero(id);
            current = id;
        }

        function remember(id) {
            try { localStorage.setItem(STORE, id); } catch (e) { /* приватный режим */ }
            if (window.history && history.replaceState) {
                var url = new URL(location.href);
                if (id === 'papa') url.searchParams.delete('hero');
                else url.searchParams.set('hero', id);
                history.replaceState(null, '', url.pathname + url.search + url.hash);
            }
        }

        // Прокрутка остаётся на месте: блок у верха экрана не должен уехать, если тексты выше стали длиннее или короче.
        function applyKeepScroll(id) {
            var secs = root.querySelectorAll('section');
            var anchor = null, top0 = 0;
            for (var k = 0; k < secs.length; k++) {
                var r = secs[k].getBoundingClientRect();
                if (r.bottom > 160) { anchor = secs[k]; top0 = r.top; break; }
            }
            apply(id);
            if (anchor) {
                var dy = anchor.getBoundingClientRect().top - top0;
                if (Math.abs(dy) > 1) window.scrollTo({ top: window.pageYOffset + dy, behavior: 'instant' });
            }
        }

        // Шрифты героя (magazine-pages.css) подгружаем, пока страница гаснет: иначе текст перестроится уже после смены.
        var FONTS = {
            mama: ['700 1em "Cormorant Garamond"', 'italic 600 1em "Cormorant Garamond"', '600 1em Montserrat'],
            babushka: ['400 1em Prata', '400 1em "Marck Script"'],
            dedushka: ['900 1em "Roboto Slab"']
        };
        function fontsReady(id) {
            var list = FONTS[id];
            if (!list || !document.fonts || !document.fonts.load) return Promise.resolve();
            var load = Promise.all(list.map(function (f) { return document.fonts.load(f, 'Журнал'); }));
            var limit = new Promise(function (ok) { setTimeout(ok, 1200); });
            return Promise.race([load, limit]).catch(function () {});
        }

        var ticket = 0;
        function pick(id) {
            if (!HEROES[id] || id === current) return;
            remember(id);
            var my = ++ticket;
            var wait = new Promise(function (ok) { setTimeout(ok, reduced ? 0 : 250); });
            if (!reduced) root.classList.add('is-switching');
            Promise.all([wait, fontsReady(id)]).then(function () {
                if (my !== ticket) return; // успели нажать другого героя
                applyKeepScroll(id);
                requestAnimationFrame(function () { root.classList.remove('is-switching'); });
            });
        }

        sw.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-hero]');
            if (btn) pick(btn.getAttribute('data-hero'));
        });

        // начальный герой: ссылка ?hero=… (реклама к 8 Марта) важнее запомненного
        var m = /[?&]hero=(\w+)/.exec(location.search);
        var start = m && HEROES[m[1]] ? m[1] : '';
        if (!start) { try { start = localStorage.getItem(STORE) || ''; } catch (e) { start = ''; } }
        apply(HEROES[start] ? start : 'papa');
    }

    function init() {
        var flip = initFlip();
        var live = initLiveCover();
        initHeroes(flip, live);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
}());
