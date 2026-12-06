<?php
// Редактор текстов черновика «Именного журнала» (docs/magazine/automation-spec.md, п. 3): страница
// admin/public/magazine-edit.php + assets/magazine-edit.js. Здесь — подписи рубрик и полей, проверка сохранения,
// история версий (draft-history/). Запись черновика — mzd_save() в magazine-draft.php (копия, _draft.rev). PHP 7.3.

// Названия рубрик по ключу данных (карточка заявки, список рубрик редактора)
function mze_rubric_labels() {
    return array('cover' => 'Обложка', 'reklama' => 'Реклама', 'reklama2' => 'Реклама 2', 'reklama3' => 'Реклама 3', 'contents' => 'Содержание',
        'editor' => 'Письмо редактора', 'dossier' => 'Досье', 'blizkie' => 'Говорят близкие', 'togda' => 'Тогда и сейчас', 'cifry' => 'В цифрах',
        'hobby' => 'Хобби', 'family' => 'Семья', 'wishes' => 'Пожелания', 'diploma' => 'Диплом', 'back' => 'Последняя страница',
        'work' => 'Профессионал года', 'style' => 'Стиль', 'kitchen' => 'Кухня', 'quiz' => 'Тест', 'horoscope' => 'Гороскоп',
        'stories' => 'Истории', 'friends' => 'Друзья', 'album' => 'Фотоальбом', 'crossword' => 'Кроссворд');
}

// Подписи полей: сначала «рубрика.ключ», потом «ключ»; неизвестный ключ редактор показывает как есть
function mze_field_labels() {
    return array(
        // обложка и общее
        'coverTitle' => 'Название журнала', 'subtitle' => 'Подзаголовок обложки', 'issue' => 'Номер выпуска',
        'heroName' => 'Имя героя (как зовут в семье)', 'heroFullName' => 'Полное имя героя', 'coverStyle' => 'Стиль обложки',
        'photos.cover' => 'Фото на обложку', 'badge' => 'Штамп-звание', 'price' => 'Цена на обложке', 'ann' => 'Анонсы',
        'nums' => 'Цифры', 't' => 'Текст', 's' => 'Пояснение', 'n' => 'Число',
        // общие
        'toc' => 'Строка в оглавлении', 'page' => 'Страница', 'photo' => 'Фото', 'photo2' => 'Второе фото', 'smallPhoto' => 'Маленькое фото',
        'src' => 'Фото', 'kicker' => 'Надзаголовок (плашка)', 'headline' => 'Заголовок', 'headline2' => 'Заголовок, вторая строка',
        'lead' => 'Вводка', 'caption' => 'Подпись к фото', 'caption2' => 'Подпись ко второму фото', 'photoCaption' => 'Подпись к фото',
        'smallCaption' => 'Подпись к маленькому фото', 'who' => 'Кто', 'rel' => 'Кем приходится', 'text' => 'Текст', 'title' => 'Заголовок',
        'items' => 'Записи', 'name' => 'Имя', 'note' => 'Примечание', 'quote' => 'Цитата', 'year' => 'Год', 'cap' => 'Подпись',
        'label' => 'Подпись', 'role' => 'Роль', 'names' => 'Имена', 'k' => 'Название', 'v' => 'Значение', 'sub' => 'Подзаголовок',
        // реклама
        'brand' => 'Название «товара»', 'claim' => 'Слоган', 'feats' => 'Преимущества', 'cta' => 'Призыв', 'fine' => 'Сноска мелким шрифтом',
        'palette' => 'Цвет (warm, cold…)',
        // рубрики
        'feature' => 'Главное фото оглавления', 'masthead' => 'Редакция (выходные данные)',
        'letter' => 'Письмо (абзацы)', 'ps' => 'P.S.', 'sign' => 'Подпись', 'signRole' => 'Кем приходится автор',
        'caseNo' => 'Номер дела', 'fullName' => 'Полное имя', 'alias' => 'Прозвища', 'words' => 'Три слова о герое', 'fields' => 'Поля досье',
        'phrase' => 'Любимая фраза', 'stamp' => 'Штамп',
        'portraitQuote' => 'Цитата на портрете', 'pull' => 'Выноска-цитата', 'replicas' => 'Реплики',
        'pairs' => 'Пары фото', 'then' => 'Тогда', 'now' => 'Сейчас', 'same' => 'Что не изменилось', 'facts' => 'Факты',
        'story' => 'Рассказ (абзацы)', 'record' => 'Рекорд', 'tipsTitle' => 'Заголовок советов', 'tips' => 'Советы',
        'rosterTitle' => 'Заголовок списка', 'members' => 'Члены семьи', 'tradition' => 'Традиция',
        'video' => 'Ссылка на видео (QR)', 'nomination' => 'Номинация', 'reason' => 'За что', 'date' => 'Дата и место', 'signs' => 'Подписи',
        'copies' => 'Тираж', 'rubric' => 'Рубрика', 'timeline' => 'Этапы', 'y' => 'Год', 'stats' => 'Цифры', 'case' => 'Случай',
        'season' => 'Сезон', 'points' => 'Метки на фото', 'x' => 'Метка: % от левого края', 'never' => 'Никогда не наденет',
        'verdict' => 'Вердикт', 'verdictWho' => 'Чей вердикт', 'meta' => 'Время, порции…', 'ingredients' => 'Ингредиенты',
        'a' => 'Ответ', 'steps' => 'Шаги', 'secret' => 'Секрет', 'questions' => 'Вопросы', 'q' => 'Вопрос', 'opts' => 'Варианты ответа',
        'results' => 'Результаты', 'r' => 'Баллы', 'answersNote' => 'Пояснение к ответам', 'glyph' => 'Значок знака',
        'signDates' => 'Даты знака', 'sections' => 'Разделы', 'lucky' => 'Счастливое', 'finale' => 'Финал', 'photos' => 'Фото',
        // уточнения по рубрике
        'style.y' => 'Метка: % от верха', 'style.title' => 'Заголовок рубрики', 'quiz.a' => 'Правильный вариант (0 — первый)',
        'kitchen.n' => 'Продукт', 'kitchen.a' => 'Сколько', 'crossword.words' => 'Слова кроссворда', 'crossword.a' => 'Слово-ответ',
        'crossword.q' => 'Вопрос', 'horoscope.sign' => 'Знак зодиака', 'horoscope.sections' => 'Прогноз по сферам',
        'diploma.signs' => 'Подписи', 'cifry.headline' => 'Заголовок (имя)',
    );
}

// Пути фото, которые можно ставить в черновик: фото этой заявки (photos/<роль>/<файл>, как в ZIP и draft.json)
function mze_photo_paths($id) {
    $out = array();
    foreach (mzn_photos($id) as $p) {
        $role = preg_match('/^[a-z]+$/', (string) $p['role']) ? $p['role'] : 'other';
        $out['photos/' . $role . '/' . basename($p['file'])] = $p;
    }
    return $out;
}

// Проверка значений черновика рекурсивно: строки ≤ 3000, фото — только свои или images/img/magazine/…
function mze_check_value($v, $allowed, $path, $depth, &$count) {
    if (++$count > 20000) {
        return 'Слишком много полей.';
    }
    if ($depth > 10) {
        return 'Слишком глубокая вложенность: ' . $path;
    }
    if (is_array($v)) {
        foreach ($v as $k => $x) {
            if (!is_int($k) && !preg_match('/^[A-Za-z_][A-Za-z0-9_]{0,40}$/', $k)) {
                return 'Недопустимое имя поля: ' . $path . '.' . $k;
            }
            $err = mze_check_value($x, $allowed, $path . '.' . $k, $depth + 1, $count);
            if ($err !== '') {
                return $err;
            }
        }
        return '';
    }
    if (is_string($v)) {
        if (mb_strlen($v, 'UTF-8') > 3000) {
            return 'Слишком длинный текст (больше 3000 знаков): ' . $path;
        }
        if (strpos($v, 'photos/') === 0) {
            return isset($allowed[$v]) ? '' : 'Фото не из этой заявки: ' . $v;
        }
        if (preg_match('/\.(jpe?g|png|webp|gif|svg)$/i', $v) && !preg_match('#^images/img/magazine/[A-Za-z0-9_\-/]+\.(jpe?g|png|webp)$#', $v)) {
            return 'Недопустимый путь к картинке: ' . $path;
        }
        return '';
    }
    return (is_int($v) || is_float($v) || is_bool($v) || $v === null) ? '' : 'Недопустимое значение: ' . $path;
}

// Проверить присланный черновик против текущего. Возвращает array(ошибка, черновик для записи)
function mze_validate($id, $raw, $cur) {
    if (strlen($raw) > 1048576) {
        return array('Черновик больше 1 МБ — так не бывает, сохранение отменено.', null);
    }
    $new = json_decode($raw, true);
    if (!is_array($new) || !$new || array_keys($new) === range(0, count($new) - 1)) {
        return array('Черновик пришёл повреждённым (не JSON-объект).', null);
    }
    $a = array_keys($new);
    $b = array_keys($cur);
    sort($a);
    sort($b);
    if ($a !== $b) {
        $extra = array_diff($a, $b);
        $lost = array_diff($b, $a);
        return array('Разделы черновика не совпадают с сохранённым' . ($extra ? ', лишние: ' . implode(', ', $extra) : '') . ($lost ? ', нет: ' . implode(', ', $lost) : '') . '.', null);
    }
    // служебное — с сервера: правка не меняет историю сборки и объём номера
    $new['_draft'] = $cur['_draft'];
    if (isset($cur['pages'])) {
        $new['pages'] = $cur['pages'];
    }
    $check = array();
    foreach (isset($new['_check']) && is_array($new['_check']) ? $new['_check'] : array() as $c) {
        if (is_string($c) && trim($c) !== '') {
            $check[] = mb_substr(trim($c), 0, 300, 'UTF-8');
        }
    }
    $new['_check'] = $check;
    $count = 0;
    $err = mze_check_value($new, mze_photo_paths($id), 'draft', 0, $count);
    return array($err, $err === '' ? $new : null);
}

function mze_history_dir($id) {
    return mzn_base_dir() . '/' . $id . '/draft-history';
}

function mze_history_name_ok($name) {
    return (bool) preg_match('/^draft-[0-9]{8}-[0-9]{6}(-[0-9]{1,3})?\.json$/', (string) $name);
}

// Версии черновика (новые сверху): имя, время, кто правил, rev
function mze_history($id) {
    $out = array();
    $dir = mze_history_dir($id);
    if (!is_dir($dir)) {
        return $out;
    }
    foreach (scandir($dir) as $name) {
        if (!mze_history_name_ok($name)) {
            continue;
        }
        $d = mzn_read_json($dir . '/' . $name);
        $dr = $d && isset($d['_draft']) ? $d['_draft'] : array();
        // время в имени — время копии: у копий из push-draft (Node) оно в UTC, у копий админки — по часам сервера;
        // показываем время последнего изменения самой версии
        $at = isset($dr['edited']['at']) ? $dr['edited']['at'] : (isset($dr['updated']) ? $dr['updated'] : (isset($dr['created']) ? $dr['created'] : ''));
        $by = isset($dr['edited']['by']) ? $dr['edited']['by'] : (isset($dr['by']) ? 'ИИ (' . $dr['by'] . ')' : '');
        $out[] = array('name' => $name, 'at' => $at, 'by' => $by, 'rev' => isset($dr['rev']) ? (int) $dr['rev'] : 0, 'ok' => (bool) $d, 'mtime' => (int) filemtime($dir . '/' . $name));
    }
    // по времени копии (в именах разные часовые пояса: Node пишет UTC, PHP — время сервера)
    usort($out, function ($x, $y) {
        return $y['mtime'] - $x['mtime'] ?: strcmp($y['name'], $x['name']);
    });
    return $out;
}

function mze_history_get($id, $name) {
    if (!mze_history_name_ok($name)) {
        return null;
    }
    return mzn_read_json(mze_history_dir($id) . '/' . $name);
}
