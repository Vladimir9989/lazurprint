# CLAUDE.md

Статический многостраничный сайт типографии «Лазурь» (lazurprint.ru). Сборка **Gulp 4**: SCSS → `main.css`, JS → `app.js`, HTML-партиалы → страницы. Серверное — PHP-формы (`mail.php`, `life-book.php`) и админка `admin/` (PHP+MySQL). Тестов и линтеров нет.

## Справочники — читать по ситуации

| Когда | Файл |
|---|---|
| Деплой, `.env`, хостинг NetAngels, сбои заливки | [`docs/claude/deploy.md`](docs/claude/deploy.md) |
| `<script>` на страницах, слайдеры, модалки | [`docs/claude/js-rules.md`](docs/claude/js-rules.md) |
| Форма заявки, `mail.php`, антиспам | [`docs/claude/form.md`](docs/claude/form.md) |
| Админка на хостинге (прод-база, скрипты после деплоя каталога); отчёт Татьяне | [`docs/claude/admin-and-report.md`](docs/claude/admin-and-report.md), [`admin/README.md`](admin/README.md), ТЗ — [`docs/admin-panel.md`](docs/admin-panel.md) |
| Фото товаров, карточки `catalog-suvenir.html`, `tools/img-tools/` | [`docs/claude/catalog-photos.md`](docs/claude/catalog-photos.md) |
| Редизайн каталога сувениров (по этапам) | [`docs/catalog-suvenir-redesign-spec.md`](docs/catalog-suvenir-redesign-spec.md) |
| Новая статья/новость, картинки через GPT | [`docs/claude/articles-design.md`](docs/claude/articles-design.md) |
| Чистка и аудит JS 2026-10 (итоги, решения) | [`docs/claude/js-cleanup.md`](docs/claude/js-cleanup.md), [`docs/claude/js-audit.md`](docs/claude/js-audit.md) |
| Проверка сайта руками в браузере | [`docs/claude/browser-check.md`](docs/claude/browser-check.md) |
| Продажи, клиенты, письма, развитие сайта — **начинать с [`growth.md`](growth.md)** | [`docs/growth/`](docs/growth/), фичи сайта — [`site-roadmap.md`](docs/growth/site-roadmap.md), Тестер — [`qa/README.md`](qa/README.md) |
| ИИ-помощник в чате сайта (бой) | [`docs/ai-chat-live-spec.md`](docs/ai-chat-live-spec.md), история — [`docs/growth/ai-chat-bot.md`](docs/growth/ai-chat-bot.md) |
| **Озон** — начинать с [`docs/ozon/ozon.md`](docs/ozon/ozon.md) | |
| «Книга о вашей жизни» | [`docs/life-book-spec.md`](docs/life-book-spec.md) |
| «Именной журнал» о человеке (новая услуга) | [`docs/magazine-spec.md`](docs/magazine-spec.md), вопросы — [`docs/magazine/questions.md`](docs/magazine/questions.md) |
| **Пришла заявка на журнал** — порядок работы для любого ИИ и человека | [`docs/magazine/order-runbook.md`](docs/magazine/order-runbook.md); ТЗ упрощения (пп. 1–7) — [`docs/magazine/automation-spec.md`](docs/magazine/automation-spec.md) |
| Тендеры (ищем заказы) / закупки (мы покупатель) | [`tender.md`](tender.md) / [`tender-buy.md`](tender-buy.md) |
| «Предложи, над чем поработать» | [`WORKLOG.md`](WORKLOG.md) |
| Журнал дня, отчёт Татьяне | [`DAILY-LOG.md`](DAILY-LOG.md), архив — `docs/logs/` |

Архивы (`docs/archive/`, `docs/logs/`, `qa/reports/`, `*-history*.md`) не читать без просьбы.

## Команды

```bash
npm run dev      # clean → сборка → browser-sync (dist) + watch
npm run build    # продакшен: минификация, sitemap.xml
npm run deploy   # build + заливка build/ на хостинг
npx gulp styles | scripts | htmlMinify | sitemap   # узкие таски
npm run check                          # битые ссылки/картинки/скрипты, canonical — по src/, без сборки
node tools/check-links.js page.html    # то же для страниц — ГОНЯТЬ ПОСЛЕ ПРАВОК HTML
node tools/js-inventory.js [page.html] # какие скрипты где подключены
npm run js-smoke -- --all | page.html  # JS страниц в jsdom (нужен jsdom, см. шапку tools/js-smoke.js)
node tools/js-form-test.js             # сценарии формы заявки (после npx gulp scripts)
node tools/magazine-check.js           # данные анкеты именного журнала (после правки magazine-data.json)
node tools/magazine-build.js --pdf out.pdf   # тестовый именной журнал в печатный PDF (--preview / --landing — см. шапку)
node tools/magazine-proof.js <zip>/draft.json --order <id>   # «Макет по ссылке»: картинки с водяным знаком на хостинг + ссылка клиенту
node tools/magazine-order.js list|status|fetch|check|proof|print|push-draft <id>   # заявка журнала одной командой (docs/magazine/order-runbook.md)
npm run new-page -- article|news "Заголовок" --prefix xyz [--desc "..."]
```

- `[предупр.]` в проверке на код выхода не влияют; известные — три видео `printing-museum.html`. Ссылка-кнопка, которую открывает JS, — `role="button"`. Canonical — только в `<head>`.
- **НЕ запускать `npm run dev`/`build` «на проверку»**: они начинаются с `clean` и стирают `dist` под dev-сервером пользователя (так уже ломалось). Компиляцию проверять узким таском. Свои статические серверы не поднимать. Временный `php -S` — проверить, свободен ли порт; убивать только свой PID.
- `dev` и `build` пишут в `dist/` и `build/` одновременно; в build — минификация и `sitemap.xml`, в dev — sourcemaps.

## Архитектура сборки

**Два конвейера JS — не путать:**
1. **`app.js`** (таск `scripts`): `src/js/components/**/*.js` + `src/js/main.js` → Babel → concat. Общая логика всех страниц (бургер, меню, анимации `.fade-in`/`.visible`, антиспам формы).
2. **`src/resources/`** (таск `resources`): копируется как есть в корень. Скрипты отдельных страниц (`index.js`, `catalog.js`…), сторонние либы, PHP форм, `robots.txt`. Подключаются `<script>` вручную.

Новый общий JS → `src/js/`; скрипт страницы или либа → `src/resources/` + `<script>`. Правила подключения (порядок, `defer`, IIFE, Swiper, модалки) — **`docs/claude/js-rules.md`**.

- **CSS:** партиалы импортируются в `src/styles/styles.scss`; без `@import` файл в сборку не попадёт. Стили статей/отдельных страниц — `src/styles/articles/`.
- **HTML:** страницы `src/*.html`, общие блоки `src/html/*.html` через `@@include('html/header.html', {})`. Шапку/подвал менять в `src/html/`. Счётчики — `src/html/counters.html` первой строкой `<head>`, копии не вставлять.
- **sitemap.xml** — таск `sitemap` из `src/*.html`, `lastmod` = дата git-коммита. Служебные/закрытые страницы — в regex `exclude` в `sitemapTask`.
- **Изображения:** png/jpg/svg — таск `images`; webp/mp4/mov/ico/pdf — `imagesCopy`; `src/images/svg/` → `sprite.svg`. Шрифты `.ttf` → woff/woff2.
- **Версия кэша:** `?_v=` к css/js ставит `htmlMinify` (= версия package.json + хэш `src/styles`, `src/js`, `src/resources`; пишется в `src/version.json`). Правка стилей/скриптов меняет её сама, бампать не нужно.

## Контент и формы

- `src/articles*.html` (~120), `src/news*.html` (~65). Каждый **новый** материал — со своим оформлением (`docs/claude/articles-design.md`).
- Каталог сувениров `catalog-suvenir.html` — статичный HTML. Перед новой продукцией grep по `catalog__subtitle` (не плодить раздел). Фон фото — белый (`whiten-bg.js`).
- **Форма заявки:** кнопка открытия — атрибут `data-open-form`; `mail.php` при успехе не выводит **ничего**; капчу Google не возвращать; секреты в `mail-config.php` на хостинге, не в коде. Подробно — `docs/claude/form.md`.
- Архив фото `events.html` зашифрован: `node tools/archive-link.js "Пароль" "ссылка"`.

## Админка (admin/)

PHP+MySQL для сотрудников, не часть gulp. Хостинг — **PHP 7.3: без синтаксиса PHP 8**. Работает на `lazurprint.ru/admin` с **прод-базой** (локальная — тестовая), скрипты `admin/tools/*.php` запускать на хостинге: `node admin-remote-exec.js admin/tools/<script>.php`. **После деплоя, затронувшего каталог, сам выполняю `link-site-image.php`, `mark-site-updated.php`, `cron-nightly-sync.php` и сообщаю, у скольких сменился статус** (подробно — `docs/claude/admin-and-report.md`).

## Дизайн

Светлый корпоративный стиль, палитра и брейкпоинты — `src/styles/_variables.scss`. `--color-primary` `#3E77FB`, акцент `#6de2eb`, заголовки `--color-galaxy` `#081f5c`, текст `#333`; градиент `linear-gradient(135deg, #3E77FB, #6de2eb)`. Хедер белый, футер светло-голубой. Логотип `logo_Lazur.svg` (белый) — только на тёмный фон, `logo_Lazur_01.png` (синий) — на светлый. Подсветка карточки за курсором: `@include spotlight()` + класс `js-spotlight`.

## Важное

- `dist/`, `build/` — артефакты, правки только в `src/`.
- Коммит, пуш, деплой — только по просьбе. **«Деплой» = коммит → пуш → `npm run deploy` → статус в `site-roadmap.md` и «Состоянии» `growth.md`.** В коммит — только файлы задачи. Деплой собирает весь `src/`: чужие невыложенные правки уйдут тоже — предупредить.
- **Инбокс `src/images/Новая продукция/` никогда не удалять** (только содержимое). Обработанное убирать самому; нужное сначала перенести в `docs/`. Необработанное не трогать.
- WebFetch/WebSearch — через `ToolSearch`; полный текст — `curl -sL -A "Mozilla/5.0" URL`. Tilda отдаёт 403 без `?utm_...`.

## Журнал, статусы, выбор задачи

- **После каждой завершённой задачи** — один пункт в `DAILY-LOG.md` под `## YYYY-MM-DD`, языком бизнеса. Новый месяц — прошлый в `docs/logs/daily-log-YYYY-MM.md`. **Отчёт Татьяне — только по команде**, правила — `docs/claude/admin-and-report.md`.
- **После события** (деплой, отправка, решение) — одна строка статуса в одном месте (`growth.md` → «Состояние»; фичи сайта — ещё `site-roadmap.md`). На «что выложено» — сначала сверка с хостингом (`curl`, `_v=` против `src/version.json`).
- **«Предложи, над чем поработать»:** сначала идеи из `WORKLOG.md`, иначе одна задача среднего размера в 2–3 предложениях, ждать «да». Сделанное по этому сценарию — в «Выполнено» `WORKLOG.md`; идеи по ходу работы — в его бэклог.
- Длинный разговор или крупный этап закончен — предложить «обновиться и открыть новую сессию».

## Поддержание этого файла

Только то, что нужно почти в каждой сессии. Тематика — в `docs/claude/*.md` со строкой в «Справочниках». Изменилось важное для сборки — обновить самому. Историю сюда не писать.
