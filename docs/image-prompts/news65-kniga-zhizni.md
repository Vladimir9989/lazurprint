# Картинки для новости «Книга о вашей жизни» (news65.html)

Задание для генерации картинок (GPT / Codex). Составлено 2026-12-03.

## Что сделать

1. Сгенерировать **две** картинки по промптам ниже. Инструмент — генератор изображений (gpt-image), качество **high**, формат **PNG**.
2. Сохранить их **точно** под этими именами в папку `docs/image-prompts/out/` (создать, если её нет):
   - `docs/image-prompts/out/news65-img-1.png`
   - `docs/image-prompts/out/news65-img-2.png`
3. Больше ничего в проекте не менять: не трогать HTML, стили и другие картинки, не коммитить. Обработку (сжатие в webp, обрезку под соцсети, вставку на страницу) сделает Claude.
4. Если картинка вышла с явным браком (лишние пальцы, кривые руки, читаемый текст или логотипы на экране, искажённые лица), перегенерировать её, пока брака не будет, и сохранить только удачный вариант.

## Общий стиль для обеих картинок

Фотореалистичный снимок, будто сделан на хорошую камеру. Тёплый мягкий дневной свет из окна. Уютная квартира на Урале, в обычной российской обстановке, без роскоши. Палитра «старая фотография»: кремовый, сепия, тёплый коричневый, пудрово-розовый. Люди — славянской внешности, типичной для Урала. Без текста, надписей, логотипов и водяных знаков.

## Картинка 1 — `news65-img-1.png` (главная иллюстрация новости)

- **Размер:** 1536×1024 (горизонтальная, 3:2).
- **Зачем:** первый экран новости и превью в соцсетях. По краям нужен запас: при обрезке под 1200×630 сверху и снизу срежется примерно по 10 %, поэтому лица и руки должны быть в центральной полосе.

Промпт:

```
Photorealistic warm lifestyle photo, horizontal 3:2. A cozy kitchen in a Russian apartment in the Urals, soft daylight from a window on the left. An elderly woman around 68 years old, typical Slavic Ural appearance, grey hair in a neat short haircut, wearing a soft knitted cardigan, sits at a wooden kitchen table and tells a story, smiling and gesturing gently with one hand. Next to her sits her adult daughter around 38, typical Slavic Ural appearance, light brown hair in a low ponytail, listening attentively and typing the story on an open laptop; the laptop screen faces away from the camera so no screen content is visible. On the table: an open old family photo album, a small pile of old black-and-white and faded color photographs, two cups of tea with a saucer of homemade cookies, a small vase with dried flowers. Both faces are clearly visible, natural expressions, eye contact between them. Color palette: cream, sepia, warm brown, dusty powder pink accents (napkin, cardigan). Shallow depth of field, background softly blurred: simple kitchen cabinets, a window with a light curtain. Faces and hands placed in the central horizontal band of the frame, with empty space at the top and bottom edges. No text, no letters, no logos, no watermarks.
```

## Картинка 2 — `news65-img-2.png` (раздел «Как подготовить фотографии»)

- **Размер:** 1024×1024 (квадрат, 1:1).
- **Зачем:** показывает совет «переснимите старое фото телефоном при дневном свете, ровно сверху».

Промпт:

```
Photorealistic close-up photo, square 1:1. View from slightly above and to the side: a woman's hands (age around 40, natural manicure, no rings except a thin wedding band) hold a smartphone horizontally and flat, directly above an old black-and-white family photograph lying on a light wooden table near a window. The phone screen shows the same photograph being captured (the image on the screen is a simple blurred version of the print, no interface text). Soft natural daylight, no flash, no glare on the print. Around it on the table: a few more old photographs with white scalloped borders, an open vintage photo album, a pencil. The old photo shows a Soviet-era family of three standing outdoors, faces small and not detailed. Warm palette: cream, sepia, warm brown, a touch of dusty powder pink (a ribbon on the album). Correct anatomy, five fingers on each hand. No text, no letters, no logos, no watermarks.
```

## После генерации (для Claude, не для GPT)

- `news65-img-1.png` → `src/images/img/news/news65-img-1.webp` (1500 px по ширине, качество ~82) и `src/images/img/news/news65-og.jpg` 1200×630 (обрезка по центру); заменить временную `life-book-gift.webp` в hero `news65.html`, `og:image`, JSON-LD страницы, карточке и JSON-LD в `news.html`.
- `news65-img-2.png` → `src/images/img/news/news65-img-2.webp` (1000×1000) — заменить `life-book-spread.webp` в разделе `#kzn-photos` (там стоит TODO).
- Сжимать через `sharp` из `tools/img-tools/node_modules`. Потом удалить PNG из `docs/image-prompts/out/`, папку оставить.
