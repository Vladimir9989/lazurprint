# Картинки для «Именного журнала» (страница `imennoy-zhurnal.html` и тестовый журнал)

Задание для генерации картинок (ChatGPT / gpt-image). Составлено 2026-12-05 Тестером по заданию `qa/tasks/026`.

## Что сделать

1. Сгенерировать **18 картинок** по промптам ниже. Качество **high**, формат **PNG**, размер — у каждой картинки свой (только 1024×1024, 1536×1024 или 1024×1536).
2. Сохранить **точно** под этими именами в папку `docs/image-prompts/out/imennoy-zhurnal/` (создать, если её нет). Имена — в заголовке каждой картинки.
3. **Порядок важен.** Сначала картинка 1 (портрет героя для обложки). Все остальные картинки с Николаем Ивановичем (2–11) делать **в том же чате, опираясь на картинку 1**: «the same man as in the cover portrait, same face, same features». Лицо, форма носа, брови, усы должны совпадать на всех фото — это один человек в разные годы. Дочь Анну (картинка 12) тоже сделать один раз и дальше опираться на неё (13, 16).
4. Больше ничего в проекте не менять: не трогать HTML, стили и другие картинки, **не коммитить**. Сжатие и вставку сделает Claude.
5. **Брак перегенерировать**, пока его не будет, сохранять только удачный вариант: лишние или сросшиеся пальцы, кривые руки, искажённые лица, разные лица у героя на разных фото, читаемый текст, буквы, логотипы, водяные знаки.

## Общие правила для всех картинок

- Фотореализм, как снято хорошей камерой (кроме «старых» фото 2–4 — там нарочно плёнка).
- Люди — **славянской внешности, типичной для Урала** (typical Slavic Ural Russian appearance). Обычная российская обстановка, без роскоши, без глянцевой «американской» картинки.
- **Без текста, букв, цифр, логотипов, водяных знаков**. На журналах в кадре (14–17) обложка — только фото человека и цветные плашки, ни одной буквы: свою обложку потом подставит Claude.
- В кадре нет реальных известных людей, узнаваемых мест, брендов и обложек реальных журналов.

## Тестовый герой (выдуманный)

**Николай Иванович**, 56 лет, инженер-энергетик, 30 лет на одном заводе, рыбак (рекорд — щука на 7 кг), лучший плов в семье, всё чинит, по утрам зарядка и крепкий чай. Внешность (повторять во всех промптах с ним): короткие русые волосы с проседью, аккуратные короткие усы, серо-голубые глаза, широкое доброе лицо, мелкие морщинки у глаз от улыбки, крепкое телосложение, рост выше среднего.

Семья: жена **Татьяна** (~54), дочь **Анна** (~30), внуки — мальчик ~7 лет и девочка ~4 года.

---

## 1. `mz-cover-portrait.png` — портрет на обложку (ДЕЛАТЬ ПЕРВЫМ)

- **Размер:** 1024×1536 (вертикальный).
- **Зачем:** обложка журнала во всех трёх стилях. Фон потом вырезаем, поэтому фон однотонный, волосы и плечи чётко отделены от фона. Над головой — свободное место (туда заходит название журнала).

```
Photorealistic studio portrait for a magazine cover, vertical 2:3. A 56-year-old Russian man, typical Slavic Ural Russian appearance: short light-brown hair with grey at the temples, a neat short moustache, grey-blue eyes, a broad kind face with smile lines around the eyes, sturdy build. He wears a dark navy knitted sweater over a light blue collared shirt. Waist-up framing, body turned slightly to the left, face towards the camera, a warm confident half-smile, arms crossed loosely. Plain seamless warm-grey studio backdrop, soft key light from the left, gentle rim light separating hair and shoulders from the background so the figure is easy to cut out. The top of the head is at about 28% of the frame height from the top, leaving clear empty space above the head. Sharp focus on the eyes, natural skin texture, no retouching gloss. No text, no letters, no logos, no watermarks.
```

## 2. `mz-then-1983.png` — «Тогда»: юность, 1983

- **Размер:** 1024×1536.
- **Зачем:** разворот «Тогда и сейчас», пара 1 (тогда). Подпись в журнале: «1983. Техникум, первая гитара».

```
Authentic amateur film photograph from 1983 in the Soviet Urals, vertical 2:3, faded colour film look: warm yellowish cast, soft grain, slightly washed-out blacks, a little vignetting, slightly soft focus. The same man as in the cover portrait but 19 years old: same face shape, same eyes and eyebrows, no moustache yet, thick light-brown hair in a typical early-1980s haircut. He sits on a bed in a simple student dormitory room playing an acoustic guitar, laughing at someone off-camera. Plain wallpaper with a small pattern, a wooden chair with a jacket on it, a window with a net curtain. Everyday candid snapshot, not staged. No text, no letters, no posters with writing, no logos, no watermarks.
```

## 3. `mz-then-1994-anna.png` — «Тогда»: молодой папа, 1994

- **Размер:** 1536×1024 (горизонтальный).
- **Зачем:** «Тогда и сейчас», пара 2 (тогда) и полоса «Семья».

```
Authentic amateur colour film photograph from 1994, Russia, horizontal 3:2, typical 1990s point-and-shoot look: slightly overexposed flash, warm faded colours, visible grain, a soft magenta-orange cast. The same man as in the cover portrait at 24 years old: same face, a fresh short moustache, light-brown hair. In a modest Russian apartment living room with a patterned carpet on the wall and a wooden wall unit, he holds his baby daughter (about 1 year old, in a knitted outfit) high above his head, both laughing. Candid family snapshot. No text, no letters, no logos, no watermarks, no date stamp.
```

## 4. `mz-then-1997-fishing.png` — «Тогда»: первая рыбалка с дочкой, 1997

- **Размер:** 1024×1024.
- **Зачем:** «Тогда и сейчас», пара 3 (тогда).

```
Authentic amateur colour film photograph from 1997, Ural lake shore in summer, square 1:1, faded 1990s colours, soft grain, slightly greenish shadows. The same man as in the cover portrait at 27 years old: same face, short moustache, wearing an old khaki fishing vest and a cap. He crouches next to his 4-year-old daughter in a red panama hat; she proudly holds up a small perch on a fishing line, he is laughing. Reeds, calm water, birch trees in the background. Candid snapshot. No text, no letters, no logos, no watermarks.
```

## 5. `mz-now-tea.png` — «Сейчас»: утро, крепкий чай

- **Размер:** 1024×1536.
- **Зачем:** «Тогда и сейчас», пара 1 (сейчас); полоса «Досье».

```
Photorealistic warm lifestyle photo, vertical 2:3. The same man as in the cover portrait, 56 years old, same face and moustache, wearing a grey T-shirt and a sport zip jacket, stands by the window of an ordinary Russian apartment kitchen in the early morning holding a large glass of strong black tea in a metal glass holder, smiling at the camera. Morning sunlight, a simple kitchen with a kettle on the stove and a plant on the windowsill, winter trees outside. Natural, unposed feeling. No text, no letters, no logos, no watermarks.
```

## 6. `mz-now-guitar.png` — «Сейчас»: гитара на даче

- **Размер:** 1024×1536.
- **Зачем:** «Тогда и сейчас», пара 1 (сейчас, вариант) — рифмуется с фото 1983 года.

```
Photorealistic warm photo, vertical 2:3. The same man as in the cover portrait, 56 years old, same face and moustache, sits on the wooden porch steps of a simple Russian country house (dacha) on a summer evening, playing an acoustic guitar and laughing, the same pose as a young man playing guitar on a dorm bed. Warm golden-hour light, a vegetable garden and an apple tree in the background, a cup of tea on the step. No text, no letters, no logos, no watermarks.
```

## 7. `mz-now-anna.png` — «Сейчас»: папа и взрослая дочь

- **Размер:** 1536×1024.
- **Зачем:** «Тогда и сейчас», пара 2 (сейчас) — рифма с фото 1994 года.

```
Photorealistic warm photo, horizontal 3:2. The same man as in the cover portrait, 56 years old, same face and moustache, and his adult daughter Anna, about 30, typical Slavic Ural appearance, light-brown hair in a loose braid, wearing a cream sweater, in a cozy ordinary Russian living room. She hugs him from the side, both laughing loudly at a shared joke, faces close together. Soft daylight from a window. Natural candid moment. No text, no letters, no logos, no watermarks.
```

## 8. `mz-fishing-pike.png` — рыбалка, большая щука

- **Размер:** 1536×1024.
- **Зачем:** «Тогда и сейчас», пара 3 (сейчас); разворот «Хобби»; страница сайта (коллаж).

```
Photorealistic outdoor photo, horizontal 3:2. The same man as in the cover portrait, 56 years old, same face and moustache, in a dark green fishing jacket and a knitted cap, stands in a small aluminium boat on a calm Ural lake at dawn, proudly holding a very large pike (about 1 metre long) with both hands, beaming with pride. Mist over the water, pine forest on the far shore, soft pink-orange morning light. Correct anatomy, both hands with five fingers, realistic fish. No text, no letters, no logos, no watermarks.
```

## 9. `mz-plov.png` — у плиты с казаном плова

- **Размер:** 1536×1024.
- **Зачем:** полоса «Кухня»; страница сайта.

```
Photorealistic warm photo, horizontal 3:2. The same man as in the cover portrait, 56 years old, same face and moustache, wearing a simple dark apron over a checked shirt, stands at a gas stove in an ordinary Russian apartment kitchen and stirs pilaf in a big black cast-iron kazan with a wooden spatula, steam rising, a serious focused face with a slight smile of a master. On the counter: chopped carrots, a head of garlic, spices in small bowls. Warm evening light. No text, no letters, no logos, no watermarks.
```

## 10. `mz-plant-helmet.png` — на заводе в каске

- **Размер:** 1024×1536.
- **Зачем:** полоса «Профессионал года»; анонс на обложке «30 лет на заводе».

```
Photorealistic industrial portrait, vertical 2:3. The same man as in the cover portrait, 56 years old, same face and moustache, wearing a white hard hat without any logo, a dark blue work jacket without any logo or text, safety glasses pushed up on the hard hat. He stands in a power plant machine hall next to large green-grey turbine equipment and control panels, holding a tablet against his chest, looking at the camera with calm confidence. Cool industrial lighting with warm accents. No text, no letters, no logos, no signs, no badges, no watermarks.
```

## 11. `mz-fix-grandkids.png` — чинит велосипед с внуками

- **Размер:** 1536×1024.
- **Зачем:** разворот «О нём говорят близкие» (второе фото) и «Семья»; страница сайта.

```
Photorealistic warm photo, horizontal 3:2. The same man as in the cover portrait, 56 years old, same face and moustache, crouches in a courtyard of an ordinary Russian apartment block in early autumn, repairing an upside-down child's bicycle with a wrench. His grandson (about 7, typical Slavic appearance) holds the toolbox and watches seriously, his granddaughter (about 4, in a yellow jacket) holds a bicycle bell and laughs. Yellow birch leaves, soft afternoon light. Correct anatomy, five fingers on each hand. No text, no letters, no logos, no watermarks.
```

## 12. `mz-anna.png` — дочь Анна (портрет «корреспондента»)

- **Размер:** 1024×1024.
- **Зачем:** полоса «Письмо редактора» и маленький портрет у реплики в «О нём говорят близкие». Сделать один раз, дальше опираться на неё.

```
Photorealistic natural portrait, square 1:1. Anna, a 30-year-old Russian woman, typical Slavic Ural appearance, light-brown hair in a loose braid over the shoulder, grey-blue eyes like her father, light natural makeup, wearing a cream knitted sweater. Head and shoulders, warm genuine smile, soft daylight from a window, a softly blurred ordinary home interior behind her. No text, no letters, no logos, no watermarks.
```

## 13. `mz-family.png` — семейное фото

- **Размер:** 1536×1024.
- **Зачем:** разворот «Семья»; страница сайта.

```
Photorealistic warm family photo, horizontal 3:2. A Russian family on a sofa in an ordinary cozy living room during a holiday evening: the same man as in the cover portrait (56, same face and moustache) in the middle, his wife Tatiana (about 54, typical Slavic Ural appearance, short chestnut hair, a burgundy blouse) leaning on his shoulder, their daughter Anna (about 30, the same woman as in Anna's portrait, light-brown braid, cream sweater) beside them, and two grandchildren (a boy about 7 and a girl about 4) sitting on the grandparents' laps. Everyone laughs, not looking stiffly at the camera. Warm lamp light, a decorated small New Year tree softly blurred in the corner. Correct anatomy for all hands. No text, no letters, no logos, no watermarks.
```

## 14. `mz-ad-lure.png` — предмет для шуточной «Рекламы»

- **Размер:** 1024×1536.
- **Зачем:** полоса «Реклама» («Новая блесна „Папин улов“…»). Как настоящая рекламная съёмка товара.

```
Premium product advertising photograph, vertical 2:3. A single shiny golden-silver fishing spoon lure with a red bead and a treble hook, floating in mid-air at a slight angle in the centre of the frame, dramatic studio lighting with crisp highlights and reflections, tiny water droplets flying around it. Deep teal-to-dark-blue gradient background with soft light rays from above, like underwater. Large empty space in the top third and bottom third for headline and text. Luxury perfume-ad aesthetic, ultra sharp. No text, no letters, no logos, no brand marks, no watermarks.
```

## 15. `mz-page-hands.png` — журнал в руках (страница сайта, первый экран)

- **Размер:** 1536×1024.
- **Зачем:** первый экран страницы и блок «Как это работает». Обложку потом подставит Claude, поэтому она должна быть ровной, хорошо видной и без букв.

```
Photorealistic lifestyle photo, horizontal 3:2. A man's hands (about 56 years old, a simple wedding ring) hold a freshly printed glossy A4 magazine at a comfortable reading angle, the cover facing the camera and filling about a third of the frame, perfectly flat and evenly lit. The cover shows only a large portrait photo of a smiling middle-aged man with a moustache on a dark background and a few solid coloured rectangles where titles would be — absolutely no letters, numbers or logos on the cover. Background: softly blurred cozy living room with warm lamp light and a knitted blanket. Glossy paper with a soft highlight. Correct anatomy, five fingers on each hand. No text, no letters, no logos, no watermarks.
```

## 16. `mz-page-gift.png` — журнал среди подарочной упаковки

- **Размер:** 1536×1024.
- **Зачем:** блоки «Цена» и «Успеть к 23 февраля» на странице.

```
Photorealistic flat-lay photo from directly above, horizontal 3:2. On a light oak table: a glossy A4 magazine lying slightly angled in the centre (its cover shows only a large portrait photo of a smiling middle-aged man with a moustache and solid coloured rectangles, absolutely no letters), next to it a kraft-paper gift envelope with a dark blue satin ribbon, a sprig of fir, a few pine cones, a small wrapped gift box, a cup of tea, and a folded knitted scarf. Soft daylight, gentle shadows, calm festive mood, palette of kraft, dark blue, white and warm wood. No text, no letters, no logos, no watermarks.
```

## 17. `mz-page-moment.png` — момент вручения подарка

- **Размер:** 1536×1024.
- **Зачем:** первый экран страницы (второе фото) или блок «Наши отличия»: эмоция, ради которой покупают.

```
Photorealistic candid photo, horizontal 3:2. In an ordinary cozy Russian living room, the same man as in the cover portrait (56, same face and moustache) sits in an armchair and opens a glossy magazine he has just received as a gift; he laughs with surprise, one hand on his chest. His adult daughter Anna (about 30, the same woman as in Anna's portrait) stands next to him, leaning over his shoulder, smiling and watching his reaction; torn kraft wrapping paper and a dark blue ribbon on his lap. The magazine pages face him, so we see only the back cover with a plain solid colour, no letters. Warm evening lamp light. Correct anatomy. No text, no letters, no logos, no watermarks.
```

## 18. `mz-page-spread.png` — открытый разворот крупно

- **Размер:** 1536×1024.
- **Зачем:** блок «Что внутри журнала» на странице. Claude наложит поверх свой разворот, поэтому важны ровная бумага и мягкий свет.

```
Photorealistic close-up photo, horizontal 3:2, slightly from above. An open glossy A4 magazine lying on a warm wooden table, the centre spread with a visible metal staple binding in the middle fold. The left page has a large photo of a smiling middle-aged man with a moustache, the right page has blocks of blurred grey text columns and one small photo — the text is completely blurred and unreadable, just grey texture. Soft window light from the left creating a gentle gloss highlight on the paper, the corner of the right page slightly curled up. A pair of reading glasses and a cup of tea at the edge of the frame. No readable text, no letters, no logos, no watermarks.
```

---

## После генерации (для Claude, не для ChatGPT)

- Тестер (Desktop) вставляет картинки в макеты артефакта «Именной журнал — дизайн» (отчёт `qa/reports/026`).
- Кодер: для сайта — webp через `sharp` из `tools/img-tools/node_modules` (страница 1500 px по длинной стороне, ~82), для журнала — оригиналы PNG; портрет 1 — вырезать фон для обложки «Глянец». PNG из `out/` после переноса удалить, папку оставить.
