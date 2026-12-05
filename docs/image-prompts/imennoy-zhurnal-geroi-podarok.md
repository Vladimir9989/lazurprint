# Картинки для «Именного журнала»: подарочная упаковка для мамы, бабушки и дедушки

Задание для генерации картинок (ChatGPT / gpt-image), составлено 2026-12-05 (Claude).

Это продолжение заданий `docs/image-prompts/imennoy-zhurnal.md` (папа) и `docs/image-prompts/imennoy-zhurnal-geroi.md` (мама, бабушка, дедушка). Те картинки уже сделаны, их не трогать и не переделывать.

**Зачем.** На странице услуги `imennoy-zhurnal.html` есть переключатель героя. Блок «Чтобы успеть к …» показывает журнал среди подарочной упаковки. Такая картинка есть только у папы — `mz-page-gift`, с мужчиной на обложке. Нужно по одной картинке для мамы, бабушки и дедушки, в том же духе, но в палитре своего героя.

## Что сделать

1. Сгенерировать **3 картинки**: качество **high**, формат **PNG**, размер **1536×1024**.
2. Сохранить **точно** под этими именами в папку `docs/image-prompts/out/imennoy-zhurnal-geroi/` — в ту же, где лежат остальные картинки героев:
   - `mama-gift.png`;
   - `babushka-gift.png`;
   - `dedushka-gift.png`.
3. **Лицо на обложке журнала в кадре** — это героиня или герой из прошлого задания. Если удобно, сделать каждую картинку в том чате, где делался этот герой, с опорой на его `…-cover-portrait`: «the same woman/man as in the cover portrait». Лицо маленькое, поэтому точное сходство не критично, но возраст, причёска и одежда должны совпадать.
4. Больше ничего в проекте не менять, **не коммитить**.
5. **Брак перегенерировать**: буквы и цифры на обложке журнала или упаковке, логотипы, водяные знаки, кривые предметы.
6. В конце написать списком: какие файлы сохранены и что пришлось перегенерировать.

## Общие правила

- Фотореализм, вид **строго сверху** (flat-lay), как у папиной картинки.
- Журнал А4, глянцевый, лежит с лёгким наклоном. На обложке **только** портрет и цветные плашки, **ни одной буквы и цифры**.
- Обычная российская обстановка, без роскоши. Никаких брендов и реальных журналов.

---

## 1. `mama-gift.png` — к 8 Марта

- **Размер:** 1536×1024.
- **Палитра:** бордо, абрикос, кремовый, светлое дерево.

```
Photorealistic flat-lay photo from directly above, horizontal 3:2. On a light cream linen tablecloth: a glossy A4 magazine lying slightly angled in the centre; its cover shows only a large portrait photo of a smiling 52-year-old Russian woman with shoulder-length light-brown wavy hair in a deep burgundy blouse, on a light warm-beige background, plus a few solid burgundy rectangles — absolutely no letters or numbers. Around it: a small bouquet of spring tulips and mimosa wrapped in kraft paper, a gift box tied with a burgundy satin ribbon, a cup of tea on a saucer, a slice of homemade berry pie on a small plate, a few loose apricot-coloured ribbon curls. Soft morning daylight, gentle shadows, warm festive spring mood, palette of burgundy, apricot, cream and light wood. No text, no letters, no numbers, no logos, no watermarks.
```

## 2. `babushka-gift.png` — к 8 Марта или юбилею

- **Размер:** 1536×1024.
- **Палитра:** пыльно-голубой, розово-кирпичный, кремовый, кружево.

```
Photorealistic flat-lay photo from directly above, horizontal 3:2. On a white crocheted lace tablecloth over a wooden table: a glossy A4 magazine lying slightly angled in the centre; its cover shows only a large portrait photo of a smiling 74-year-old Russian grandmother with short neat grey wavy hair and a lilac knitted cardigan, inside an arch-shaped frame, on a warm cream background with a dusty-blue border — absolutely no letters or numbers. Around it: an old open family photo album with a few faded vintage photos (no writing on them), a pair of hand-knitted patterned wool socks, a ball of yarn with knitting needles, a gift box wrapped in pale paper with a dusty-blue ribbon, a small vase with a few garden flowers, a cup of tea with a floral saucer. Soft daylight, gentle shadows, cosy nostalgic mood, palette of dusty blue, muted brick-pink, cream and warm wood. No text, no letters, no numbers, no logos, no watermarks.
```

## 3. `dedushka-gift.png` — к 23 февраля или юбилею

- **Размер:** 1536×1024.
- **Палитра:** тёмно-оливковый, медовый, ржавый, тёмное дерево.

```
Photorealistic flat-lay photo from directly above, horizontal 3:2. On a dark weathered wooden table: a glossy A4 magazine lying slightly angled in the centre; its cover shows only a large portrait photo of a 76-year-old Russian man with thick white swept-back hair, a neat white moustache, a plaid shirt and a dark knitted vest, on a dark olive background, plus a round golden-yellow stamp shape with no writing and a rust-orange rectangle — absolutely no letters or numbers. Around it: a glass jar of golden honey with a wooden honey dipper, a piece of honeycomb on a small plate, a wooden chess knight and a few chess pieces, an old car key on a leather keyring, a gift box wrapped in kraft paper with a dark green ribbon, a cup of strong tea in a glass holder (podstakannik) without any emblem. Warm soft light, gentle shadows, solid reliable festive mood, palette of dark olive, honey gold, rust orange and dark wood. No text, no letters, no numbers, no logos, no emblems, no watermarks.
```

---

## После генерации (для Claude, не для GPT)

- Вставить в макет: блок «Дедлайн» у героя вместо фото `…-now-3` (ключ `giftImg` в `Main.dc.html`).
- Сжатие для сайта — Кодер, в `src/images/img/magazine/mz-<герой>-gift.webp`.
