# Картинки для «Именного журнала»: новые герои — мама, бабушка, дедушка

Задание для генерации картинок (ChatGPT / gpt-image). Составлено 2026-12-05 (Claude).
Первый набор (папа, Николай Иванович) уже сделан по `docs/image-prompts/imennoy-zhurnal.md` — его не трогать и не переделывать.

**Зачем:** на странице услуги `imennoy-zhurnal.html` появится переключатель «Для папы / для мамы / для бабушки / для дедушки». Для каждого героя — своя обложка, свои развороты-примеры и свои фото на странице. Сейчас есть только папа.

## Что сделать

1. Сгенерировать **33 картинки**: по 11 на каждого из трёх героев. Качество **high**, формат **PNG**, размер — у каждой картинки свой (только 1024×1024, 1536×1024 или 1024×1536).
2. Сохранить **точно** под этими именами в папку `docs/image-prompts/out/imennoy-zhurnal-geroi/` (создать, если её нет). Имя — в заголовке каждой картинки.
3. **Порядок важен.** У каждого героя сначала картинка `…-cover-portrait` (портрет на обложку). Все остальные картинки этого героя делать **с опорой на неё**: «the same woman/man as in the cover portrait, same face, same features». Лицо, нос, брови, форма глаз, родинки должны совпадать на всех фото — это один человек в разные годы. Удобно делать **каждого героя в отдельном чате**: мама → бабушка → дедушка.
4. Больше ничего в проекте не менять: не трогать HTML, стили и другие картинки, **не коммитить**. Сжатие и вставку сделает Claude.
5. **Брак перегенерировать**, пока его не будет, сохранять только удачный вариант: лишние или сросшиеся пальцы, кривые руки, искажённые лица, разные лица у героя на разных фото, читаемый текст, буквы, логотипы, водяные знаки.
6. В конце написать списком: какие файлы сохранены, что пришлось перегенерировать, что не получилось.

## Общие правила для всех картинок

- Фотореализм, как снято хорошей камерой. Исключение — «старые» фото (`…-then-…`): там нарочно плёнка своего времени.
- Люди — **славянской внешности, типичной для Урала** (typical Slavic Ural Russian appearance). Обычная российская обстановка: квартира, дача, кухня, двор. Без роскоши, без глянцевой «американской» картинки.
- **Без текста, букв, цифр, логотипов, водяных знаков.** На журналах в кадре обложка — только фото человека и цветные плашки, ни одной буквы.
- В кадре нет реальных известных людей, узнаваемых мест, брендов и обложек реальных журналов.
- Возраст на фото «сейчас» — естественный: морщины, седина, без омоложения и «пластиковой» кожи.

## Набор на каждого героя (11 картинок)

| Файл | Размер | Где будет на странице и в журнале |
|---|---|---|
| `…-cover-portrait` | 1024×1536 | обложка (все 3 стиля), живая обложка, мини-обложка темы |
| `…-now-portrait` | 1024×1536 | разворот «О ней/нём говорят близкие» — фото на всю полосу |
| `…-family` | 1536×1024 | там же малое фото + полоса «Семья» |
| `…-then-1`, `…-now-1` | 1024×1536 | «Тогда и сейчас», пара 1 |
| `…-then-2`, `…-now-2` | 1536×1024 | пара 2 |
| `…-then-3`, `…-now-3` | 1024×1024 и 1536×1024 | пара 3 |
| `…-ad` | 1024×1536 | полоса «Реклама» — предмет крупно на тёмном фоне |
| `…-moment` | 1536×1024 | страница: момент вручения журнала |

---

# Герой 1 — мама: Ольга Сергеевна

**Ольга Сергеевна**, 52 года, учитель начальных классов 28 лет в одной школе, дача (рекордные помидоры), лучшие пироги в семье, в молодости танцевала, поёт за столом. Журнал дарит сын **Дмитрий** (~28). Муж **Андрей** (~55), внучка ~5 лет.

**Внешность (повторять во всех промптах с ней):** светло-русые волосы до плеч, мягкие волны, тёплые карие глаза, круглое доброе лицо, лёгкие морщинки у глаз от улыбки, маленькая родинка над правой бровью, среднее телосложение.

## 1.1 `mama-cover-portrait.png` — ДЕЛАТЬ ПЕРВОЙ

- **Размер:** 1024×1536.

```
Photorealistic studio portrait for a magazine cover, vertical 2:3. A 52-year-old Russian woman, typical Slavic Ural Russian appearance: shoulder-length light-brown hair with soft waves, warm brown eyes, a round kind face with smile lines around the eyes, a small mole above the right eyebrow, medium build. She wears a deep burgundy blouse with a simple round neckline and small pearl stud earrings. Waist-up framing, body turned slightly to the right, face towards the camera, a warm open smile, hands lightly clasped at waist level. Plain seamless warm-grey studio backdrop, soft key light from the left, gentle rim light separating hair and shoulders from the background so the figure is easy to cut out. The top of the head is at about 28% of the frame height from the top, leaving clear empty space above the head. Sharp focus on the eyes, natural skin texture, natural age, no retouching gloss. No text, no letters, no logos, no watermarks.
```

## 1.2 `mama-now-portrait.png`

- **Размер:** 1024×1536. Подпись в журнале: «Ольга Сергеевна на кухне. Пирог уже в духовке».

```
Photorealistic lifestyle portrait, vertical 2:3. The same woman as in the cover portrait (same face, same mole above the right eyebrow, same hair), 52 years old, in a cosy ordinary Russian apartment kitchen in the morning. She stands by the table rolling out dough for a pie, flour on her hands and a little on her cheek, laughing at someone off-camera. A simple apron over a soft knitted cardigan. Warm window light from the left, a kettle and a bowl of apples on the table, light curtains. The face is in the upper third of the frame, the lower part has calmer space for a caption. No text, no letters, no logos, no watermarks.
```

## 1.3 `mama-family.png`

- **Размер:** 1536×1024. Подпись: «Воскресный обед: вся семья за маминым столом».

```
Photorealistic candid family photo, horizontal 3:2. The same woman as in the cover portrait at the head of a festive table in a modest Russian apartment living room, serving a large homemade pie. Around the table: her husband (about 55, grey short hair, glasses), her adult son (about 28, short dark-blond hair, light stubble), and a little granddaughter (about 5, two braids) reaching for a piece of pie. Everyone is laughing. Warm evening light, a simple tablecloth, a teapot, a vase with garden flowers. All faces clearly visible, natural expressions. No text, no letters, no logos, no watermarks.
```

## 1.4 `mama-then-1.png` — 1990, молодая учительница

- **Размер:** 1024×1536. Подпись: «1990. Первый класс — и первая учительница».

```
Authentic amateur colour film photograph from 1990 in the Urals, vertical 2:3, faded Soviet colour film look: warm yellowish cast, soft grain, slightly washed-out blacks, a little vignetting. The same woman as in the cover portrait but 20 years old: same face shape, same eyes, same small mole above the right eyebrow, light-brown hair in a typical late-1980s permed hairstyle. She stands at a classroom blackboard in a simple dress with a white collar, holding a bouquet of asters, smiling shyly. Old wooden school desks in the foreground, a window with tall plants. The blackboard is clean, no writing. Candid snapshot. No text, no letters, no logos, no watermarks, no date stamp.
```

## 1.5 `mama-now-1.png` — сейчас, в классе

- **Размер:** 1024×1536. Подпись: «2026. Двадцать восьмой первый класс».

```
Photorealistic photo, vertical 2:3. The same woman as in the cover portrait, 52 years old, in a bright modern Russian primary school classroom, bending down to a desk to help a 7-year-old pupil, both smiling. She wears a cardigan and a simple blouse, reading glasses pushed up on her head. Soft daylight, children's drawings on the wall in the background (abstract shapes only, no letters), potted plants on the windowsill. Face clearly visible. No text, no letters, no numbers on the board, no logos, no watermarks.
```

## 1.6 `mama-then-2.png` — 1998, с маленьким сыном

- **Размер:** 1536×1024. Подпись: «1998. Дима, три года. Мама ещё не знает, что он подарит ей журнал».

```
Authentic amateur colour film photograph from 1998, Russia, horizontal 3:2, typical late-1990s point-and-shoot look: slightly overexposed flash, warm faded colours, visible grain. The same woman as in the cover portrait at 28 years old: same face, same mole, light-brown hair in a ponytail. In a modest Russian apartment with a patterned carpet on the wall, she sits on the floor building a tower of wooden blocks with her 3-year-old son (blond, in a striped shirt), both laughing. Candid family snapshot. No text, no letters, no logos, no watermarks, no date stamp.
```

## 1.7 `mama-now-2.png` — сейчас, с сыном

- **Размер:** 1536×1024. Подпись: «Тот же Дима. Теперь он главный редактор этого журнала».

```
Photorealistic photo, horizontal 3:2. The same woman as in the cover portrait, 52, and her adult son (about 28, short dark-blond hair, light stubble, casual sweater) sit side by side on a sofa in a cosy Russian apartment, looking at an old photo album and laughing; he has his arm around her shoulders. Warm lamp light, bookshelves and a plant in the soft background. Both faces clearly visible. No text, no letters, no logos, no watermarks.
```

## 1.8 `mama-then-3.png` — 2002, первый урожай на даче

- **Размер:** 1024×1024. Подпись: «2002. Первый урожай на новой даче».

```
Authentic amateur colour film photograph from 2002, square 1:1, early-2000s compact camera look: slightly saturated colours, soft grain, harsh summer sunlight. The same woman as in the cover portrait at 32: same face and mole, hair under a light headscarf. At a small Russian dacha garden she proudly holds up a basin full of tomatoes and cucumbers, a simple wooden greenhouse frame and a fence in the background. Candid snapshot, squinting a little from the sun. No text, no letters, no logos, no watermarks, no date stamp.
```

## 1.9 `mama-now-3.png` — сейчас, теплица с помидорами

- **Размер:** 1536×1024. Подпись: «Помидоры выросли до рекорда. Соседи просят рассаду».

```
Photorealistic photo, horizontal 3:2. The same woman as in the cover portrait, 52, inside a polycarbonate greenhouse at a Russian dacha in late summer, holding a huge ripe red tomato in both hands next to her face and laughing, tall tomato plants all around. Sun hat, linen shirt, gardening gloves tucked into a pocket. Warm golden afternoon light. Face sharp and clearly visible. No text, no letters, no logos, no watermarks.
```

## 1.10 `mama-ad.png` — реклама «Пирог „Мамин“»

- **Размер:** 1024×1536. Полоса «Реклама»: предмет на тёмном фоне, как в рекламе духов.

```
Photorealistic advertising product shot, vertical 2:3. A golden homemade Russian open berry pie (lattice top, lingonberry and apple filling) on a simple ceramic plate, one slice slightly pulled out with steam rising. Dark deep teal background with soft light beams from above, dramatic studio lighting like a luxury perfume advertisement, small sparkles of sugar in the air. The pie occupies the centre of the frame with empty dark space above and below for headlines. No text, no letters, no logos, no watermarks.
```

## 1.11 `mama-moment.png` — момент вручения

- **Размер:** 1536×1024. Страница: «Момент, ради которого всё затевается».

```
Photorealistic candid photo, horizontal 3:2. In a cosy Russian apartment living room in the evening, the same woman as in the cover portrait, 52, sits on a sofa and opens a printed glossy A4 magazine with her own portrait on the cover (the cover shows only her photo and coloured blocks, no letters), touched and laughing with tears in her eyes, one hand on her chest. Her adult son (about 28) leans over the back of the sofa watching her reaction, smiling. Gift wrapping paper and a ribbon on her lap. Warm lamp light. No text, no letters, no logos, no watermarks.
```

---

# Герой 2 — бабушка: Валентина Петровна

**Валентина Петровна**, 74 года, медсестра 40 лет в районной больнице, вяжет носки всей семье, лучшие блины, огород, пятеро внуков. Журнал дарит внучка **Катя** (~25).

**Внешность (повторять во всех промптах с ней):** седые волосы, короткая аккуратная стрижка с лёгкой волной, голубые глаза, мягкое округлое лицо с глубокими морщинками-лучиками, ямочка на левой щеке при улыбке, невысокая, полноватая.

## 2.1 `babushka-cover-portrait.png` — ДЕЛАТЬ ПЕРВОЙ

- **Размер:** 1024×1536.

```
Photorealistic studio portrait for a magazine cover, vertical 2:3. A 74-year-old Russian grandmother, typical Slavic Ural Russian appearance: short neat grey hair with a soft wave, light-blue eyes, a soft round face with deep smile lines, a dimple on the left cheek when smiling, short and slightly plump. She wears a soft lilac knitted cardigan over a light blouse and a thin silver chain. Waist-up framing, body turned slightly to the left, face towards the camera, a warm wise smile. Plain seamless warm-grey studio backdrop, soft key light from the left, gentle rim light separating hair and shoulders from the background so the figure is easy to cut out. The top of the head is at about 28% of the frame height from the top, leaving clear empty space above the head. Sharp focus on the eyes, natural skin texture and natural age, no retouching gloss. No text, no letters, no logos, no watermarks.
```

## 2.2 `babushka-now-portrait.png`

- **Размер:** 1024×1536. Подпись: «Валентина Петровна, утро. Блины уже на столе».

```
Photorealistic lifestyle portrait, vertical 2:3. The same grandmother as in the cover portrait (same face, same dimple, same grey hair), 74 years old, in a small old-fashioned Russian apartment kitchen, flipping a thin pancake in a cast-iron pan and smiling at the camera, a tall stack of pancakes and a jar of sour cream on the table. Floral apron over a knitted vest, warm morning window light, a lace curtain, an enamel kettle. The face is in the upper third of the frame. No text, no letters, no logos, no watermarks.
```

## 2.3 `babushka-family.png`

- **Размер:** 1536×1024. Подпись: «Пятеро внуков — и всем хватило блинов».

```
Photorealistic candid family photo, horizontal 3:2. The same grandmother as in the cover portrait sits on a sofa in a modest Russian apartment surrounded by grandchildren of different ages: a young woman about 25 (long light-brown hair), a teenage boy about 15, a girl about 10, and two small children about 5 and 3 on her lap. Everyone is laughing at something, the children are wearing hand-knitted colourful socks. Warm daylight, a patterned rug on the floor. All faces clearly visible, natural expressions. No text, no letters, no logos, no watermarks.
```

## 2.4 `babushka-then-1.png` — 1972, молодая медсестра

- **Размер:** 1024×1536. Подпись: «1972. Первый год в больнице».

```
Authentic Soviet black-and-white photograph from 1972, vertical 2:3, slightly faded with soft grain, light scratches and a cream-toned paper look. The same woman as in the cover portrait but 20 years old: same face shape, same eyes, same dimple on the left cheek, dark-blonde hair under a white nurse's cap. She stands in a white nurse's uniform in a hospital corridor with a tall window, holding a small glass syringe tray, smiling gently. Formal but warm portrait, as from a family album. No text, no letters, no logos, no watermarks, no red crosses or emblems.
```

## 2.5 `babushka-now-1.png` — сейчас, «доктор семьи»

- **Размер:** 1024×1536. Подпись: «2026. Всё ещё главный доктор семьи».

```
Photorealistic photo, vertical 2:3. The same grandmother as in the cover portrait, 74, at home in a cosy Russian apartment, carefully putting a plaster on the knee of a 6-year-old grandson sitting on a stool, both smiling; an old wooden first-aid box open on the table. Reading glasses on a cord around her neck, knitted cardigan. Warm daylight. Faces clearly visible. No text, no letters, no logos, no watermarks, no red crosses.
```

## 2.6 `babushka-then-2.png` — 1978, свадьба

- **Размер:** 1536×1024. Подпись: «1978. Свадьба. Платье она шила сама».

```
Authentic Soviet colour film photograph from 1978, horizontal 3:2, faded Svema-style colours: muted reds, yellowish cast, soft grain, slight vignetting. The same woman as in the cover portrait at 26 years old (same face, same dimple), in a simple handmade white wedding dress and a short veil, standing outdoors next to her groom (about 28, dark hair, dark suit, a white flower on the lapel), both laughing, a birch tree and a five-storey Soviet apartment block softly in the background. Candid wedding snapshot. No text, no letters, no logos, no watermarks, no date stamp.
```

## 2.7 `babushka-now-2.png` — сейчас, внучка примеряет фату

- **Размер:** 1536×1024. Подпись: «Та же фата. Теперь её примеряет внучка Катя».

```
Photorealistic photo, horizontal 3:2. The same grandmother as in the cover portrait, 74, in a cosy Russian apartment bedroom, gently adjusting an old short wedding veil on the head of her granddaughter (about 25, long light-brown hair) who sits in front of an old wooden wardrobe mirror; both smiling with emotion. An old photo album open on the bed. Soft warm daylight. Both faces visible (the granddaughter's face partly through the mirror is fine). No text, no letters, no logos, no watermarks.
```

## 2.8 `babushka-then-3.png` — 1986, огород с детьми

- **Размер:** 1024×1024. Подпись: «1986. Огород, двое детей и ни одного свободного дня».

```
Authentic Soviet colour film photograph from 1986, square 1:1, faded warm colours, soft grain. The same woman as in the cover portrait at 34 (same face, same dimple), hair under a cotton headscarf, in a vegetable garden next to a small wooden country house, holding a bucket of potatoes, with two children (a boy about 8 and a girl about 5) beside her holding small spades. Sunny summer day, candid snapshot. No text, no letters, no logos, no watermarks, no date stamp.
```

## 2.9 `babushka-now-3.png` — сейчас, вяжет носки

- **Размер:** 1536×1024. Подпись: «Носки для всех пятерых внуков. Размеры она знает наизусть».

```
Photorealistic photo, horizontal 3:2. The same grandmother as in the cover portrait, 74, sits in an armchair by a window knitting a colourful woollen sock with metal needles, a basket of yarn balls at her feet and a neat row of finished colourful knitted socks of different sizes on the windowsill. She looks up at the camera with a sly smile. Warm afternoon light, a cat sleeping on a crocheted blanket. Face clearly visible. No text, no letters, no logos, no watermarks.
```

## 2.10 `babushka-ad.png` — реклама «Носки „Бабушкины“»

- **Размер:** 1024×1536.

```
Photorealistic advertising product shot, vertical 2:3. A pair of thick hand-knitted woollen socks with a traditional colourful pattern (red, white, mustard, deep blue), standing upright like a luxury product, with a ball of yarn and knitting needles beside them. Dark deep teal background with soft light beams from above, dramatic studio lighting like a luxury perfume advertisement, a gentle warm glow around the socks as if they radiate warmth. The socks occupy the centre with empty dark space above and below for headlines. No text, no letters, no logos, no watermarks.
```

## 2.11 `babushka-moment.png` — момент вручения

- **Размер:** 1536×1024.

```
Photorealistic candid photo, horizontal 3:2. In a cosy Russian apartment, the same grandmother as in the cover portrait, 74, sits at a kitchen table and holds a printed glossy A4 magazine with her own portrait on the cover (only her photo and coloured blocks, no letters), putting on her reading glasses to look closer, delighted and moved. Her granddaughter (about 25, long light-brown hair) hugs her from behind, cheek to cheek, smiling. Cups of tea and a plate of pancakes on the table, gift ribbon nearby. Warm lamp light. No text, no letters, no logos, no watermarks.
```

---

# Герой 3 — дедушка: Геннадий Михайлович

**Геннадий Михайлович**, 76 лет, шофёр 40 лет (возил хлеб по району), держит пасеку на даче, гараж со старым автомобилем, который «ещё на ходу», играет в шахматы с внуками. Журнал дарит внук **Артём** (~22).

**Внешность (повторять во всех промптах с ним):** густые белые волосы, зачёсанные назад, белые аккуратные усы, густые брови, светло-карие глаза, вытянутое лицо с глубокими морщинами, крупный нос, высокий, худощавый, крупные рабочие руки.

## 3.1 `dedushka-cover-portrait.png` — ДЕЛАТЬ ПЕРВОЙ

- **Размер:** 1024×1536.

```
Photorealistic studio portrait for a magazine cover, vertical 2:3. A 76-year-old Russian grandfather, typical Slavic Ural Russian appearance: thick white hair combed back, a neat white moustache, bushy eyebrows, light-brown eyes, a long face with deep wrinkles, a large nose, tall and lean, big working hands. He wears a checked flannel shirt in muted green and brown under a dark knitted vest. Waist-up framing, body turned slightly to the right, face towards the camera, a dignified kind smile, one hand resting on the other. Plain seamless warm-grey studio backdrop, soft key light from the left, gentle rim light separating hair and shoulders from the background so the figure is easy to cut out. The top of the head is at about 28% of the frame height from the top, leaving clear empty space above the head. Sharp focus on the eyes, natural skin texture and natural age, no retouching gloss. No text, no letters, no logos, no watermarks.
```

## 3.2 `dedushka-now-portrait.png`

- **Размер:** 1024×1536. Подпись: «Геннадий Михайлович на пасеке. Пчёлы его не кусают — договорились».

```
Photorealistic lifestyle portrait, vertical 2:3. The same grandfather as in the cover portrait (same face, same white moustache and eyebrows), 76 years old, at a small apiary at a Russian dacha in summer, holding a wooden honey frame full of golden honeycomb, a beekeeper's hat with the net lifted up off his face, smiling calmly at the camera; a few bees around, wooden hives and wildflowers in the soft background. Warm golden afternoon light. The face is in the upper third of the frame. No text, no letters, no logos, no watermarks.
```

## 3.3 `dedushka-family.png`

- **Размер:** 1536×1024. Подпись: «Шахматный турнир: дед против всех внуков. Пока выигрывает дед».

```
Photorealistic candid family photo, horizontal 3:2. The same grandfather as in the cover portrait sits at a table on a wooden dacha veranda playing chess against his grandson (about 22, short dark hair), while two younger grandchildren (a girl about 12 and a boy about 8) and his wife (about 74, grey hair in a bun, glasses) watch and laugh; the grandfather raises a chess piece triumphantly. Summer evening light, a samovar-style electric kettle and cups on the side. All faces clearly visible. No text, no letters, no logos, no watermarks.
```

## 3.4 `dedushka-then-1.png` — 1968, армия

- **Размер:** 1024×1536. Подпись: «1968. Армия, автобат. Права — на всю жизнь».

```
Authentic Soviet black-and-white photograph from 1968, vertical 2:3, slightly faded with soft grain, light scratches and a cream-toned paper look. The same man as in the cover portrait but 19 years old: same face shape, same eyes, same large nose and bushy eyebrows, short dark hair, no moustache. He stands proudly next to the front wheel of an old Soviet army truck in a plain Soviet soldier's field uniform without any insignia or badges, one hand on the truck's fender, smiling. Formal snapshot as from a family album. No text, no letters, no logos, no numbers, no insignia, no watermarks.
```

## 3.5 `dedushka-now-1.png` — сейчас, в гараже

- **Размер:** 1024×1536. Подпись: «2026. Машине сорок лет, и она на ходу».

```
Photorealistic photo, vertical 2:3. The same grandfather as in the cover portrait, 76, in an old brick garage, leaning over the open bonnet of a well-kept old Soviet-era sedan (generic 1980s shape, no badges or emblems, no number plate), holding a wrench and smiling at the camera; tools neatly hung on the wall, a work lamp giving warm light. Old work jacket. Face clearly visible. No text, no letters, no logos, no number plates, no watermarks.
```

## 3.6 `dedushka-then-2.png` — 1976, хлебный фургон

- **Размер:** 1536×1024. Подпись: «1976. Хлеб по району — сорок лет без опозданий».

```
Authentic Soviet colour film photograph from 1976, horizontal 3:2, faded Svema-style colours: muted tones, yellowish cast, soft grain, slight vignetting. The same man as in the cover portrait at 27 years old (same face, a fresh dark moustache), in a work jacket, standing at the open back doors of a small Soviet delivery van full of trays of bread loaves in a rural Ural village street, holding a tray and smiling, a wooden house and birch trees in the background. Candid snapshot. No text, no letters, no logos, no number plates, no watermarks, no date stamp.
```

## 3.7 `dedushka-now-2.png` — сейчас, учит внука водить

- **Размер:** 1536×1024. Подпись: «Теперь за рулём внук. Дед — главный инструктор».

```
Photorealistic photo, horizontal 3:2. The same grandfather as in the cover portrait, 76, sits in the passenger seat of the same old Soviet-era sedan (no badges, no plates), pointing ahead and explaining something with a serious but kind face, while his grandson (about 22, short dark hair) grips the steering wheel and laughs. Shot through the open driver's window on a quiet country road in summer, birches outside. Both faces visible. No text, no letters, no logos, no number plates, no watermarks.
```

## 3.8 `dedushka-then-3.png` — 1990, первый улей

- **Размер:** 1024×1024. Подпись: «1990. Первый улей. Пчёлы тогда ещё спорили».

```
Authentic colour film photograph from 1990, square 1:1, late-Soviet compact camera look: faded warm colours, soft grain. The same man as in the cover portrait at 41 (same face, dark moustache starting to grey), at a small dacha plot, wearing a beekeeper's hat with the net pulled up, holding a smoker next to a single newly built wooden beehive, slightly startled by a bee near his face, laughing. Sunny summer day, candid snapshot. No text, no letters, no logos, no watermarks, no date stamp.
```

## 3.9 `dedushka-now-3.png` — сейчас, мёд на столе

- **Размер:** 1536×1024. Подпись: «Тридцать пять лет спустя: мёд на всю семью и соседей».

```
Photorealistic photo, horizontal 3:2. The same grandfather as in the cover portrait, 76, at a wooden table on a dacha veranda, proudly lined up with a row of glass jars of golden honey of different shades, holding one jar up to the sunlight to show its colour, satisfied smile. Warm late afternoon light shining through the honey. Face clearly visible. No labels on the jars. No text, no letters, no logos, no watermarks.
```

## 3.10 `dedushka-ad.png` — реклама «Мёд „Дедов“»

- **Размер:** 1024×1536.

```
Photorealistic advertising product shot, vertical 2:3. A glass jar of thick golden honey with a wooden honey dipper dripping honey, a piece of honeycomb beside it, no label on the jar. Dark deep teal background with soft light beams from above, dramatic studio lighting like a luxury perfume advertisement, the honey glowing warm amber from backlight. The jar occupies the centre with empty dark space above and below for headlines. No text, no letters, no logos, no watermarks.
```

## 3.11 `dedushka-moment.png` — момент вручения

- **Размер:** 1536×1024.

```
Photorealistic candid photo, horizontal 3:2. On a dacha veranda in the evening, the same grandfather as in the cover portrait, 76, sits in a wooden chair holding a printed glossy A4 magazine with his own portrait on the cover (only his photo and coloured blocks, no letters) at arm's length, eyebrows raised in surprise, then starting to smile; his grandson (about 22) stands beside him with a hand on his shoulder, grinning. Gift wrapping paper on the table, warm string lights. No text, no letters, no logos, no watermarks.
```

---

## После генерации (для Claude, не для GPT)

Посмотреть PNG, сжать в webp (`tools/img-tools/node_modules/sharp`) в `src/images/img/magazine/`, данные героев — по образцу `tools/magazine/sample-hero.json` (`tools/magazine/sample-mama.json` и т. д.), картинки примеров — `node tools/magazine-build.js <данные> --landing` (доработать имена файлов под героя). Переключатель героев на странице — раздел 11 ТЗ `docs/magazine-spec.md`. PNG из `out/` после переноса удалить, папку оставить.
