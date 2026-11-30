<?php
// Общая офлайн-форма. Здесь нет данных аккаунта, сессии или черновиков.
require_once __DIR__ . '/../src/ozon.php';

function h($value) {
    return htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8');
}
?>
<!doctype html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>Съёмка с телефона — Озон-помощник</title>
    <link rel="stylesheet" href="assets/style.css">
    <link rel="stylesheet" href="assets/ozon.css">
    <script src="assets/ozon-storage.js" defer></script>
    <script src="assets/ozon-offline.js" defer></script>
</head>
<body>
<main class="page">
    <div class="toolbar">
        <h1 class="h1 ozon-title">Съёмка с телефона</h1>
        <a href="ozon.php">Черновики в админке</a>
    </div>
    <p id="ozon-sync-status" role="status">Подключаем хранилище телефона…</p>
    <noscript>Для сохранения фото на телефоне включи JavaScript.</noscript>
    <form id="ozon-capture" class="ozon-panel" hidden>
        <fieldset class="ozon-fields">
            <legend>Фотографии товара</legend>
            <div class="ozon-wide ozon-actions ozon-pickers">
                <input class="ozon-file-input" id="ozon-camera" type="file" accept="image/*" capture="environment">
                <label class="btn" for="ozon-camera">Сфотографировать</label>
                <input class="ozon-file-input" id="ozon-gallery" type="file" accept="image/jpeg,image/png,image/webp" multiple>
                <label class="btn btn--secondary" for="ozon-gallery">Из галереи</label>
            </div>
            <p class="ozon-wide card__meta">До 8 снимков JPG, PNG или WebP. До 12 МБ каждый.</p>
            <ul id="ozon-selected-photos" class="ozon-wide ozon-photo-list"></ul>
        </fieldset>
        <p id="ozon-capture-status" role="status"></p>
        <?php $fields = array(); require __DIR__ . '/../templates/ozon-fields.php'; ?>
        <button class="btn" type="submit">Сохранить на телефоне</button>
    </form>
    <section id="ozon-local-section" class="ozon-panel" hidden>
        <h2>Черновики на телефоне</h2>
        <ul id="ozon-local-drafts"></ul>
    </section>
    <section id="ozon-synced-section" class="ozon-panel" hidden>
        <h2>Перенесено в админку</h2>
        <ul id="ozon-synced-drafts"></ul>
    </section>
</main>
</body>
</html>
