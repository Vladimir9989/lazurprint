<?php
// Заявки «Именной журнал» (docs/magazine-spec.md, этап 6). Заявку создаёт src/resources/magazine.php на сайте:
// папка magazine_dir/<id>/ с meta.json, anketa.json (ответы по id — для черновика и вёрстки), sections.json
// (вопросы и ответы по рубрикам — для чтения), answers.doc, photos/, photos.json (роль, подпись, обложка).
// Здесь только чтение и пометки (admin.json в той же папке: статус, заметка). Файлы лежат вне web-корня
// и отдаются через magazine-file.php только вошедшим. PHP 7.3.

// Папка заявок: magazine_dir из config.local.php, а если ключа нет — magazine рядом с life_book_dir (как в magazine.php)
function mzn_base_dir() {
    $dir = rtrim(config_get('magazine_dir', ''), '/\\');
    if ($dir === '') {
        $lb = rtrim(config_get('life_book_dir', ''), '/\\');
        $dir = $lb !== '' ? dirname($lb) . '/magazine' : '';
    }
    return $dir;
}

function mzn_valid_id($id) {
    return (bool) preg_match('/^[0-9]{8}-[0-9]{6}-[a-f0-9]{6}$/', (string) $id);
}

function mzn_statuses() {
    return array(
        'new' => 'Новая',
        'work' => 'Связались',
        'texts' => 'Тексты',
        'layout' => 'Вёрстка',
        'client' => 'Макет у клиента',
        'approved' => 'Утверждён',
        'paid' => 'Оплачен',
        'printed' => 'Напечатан',
        'done' => 'Выдан',
        'rejected' => 'Отказ',
    );
}

function mzn_read_json($path) {
    if (!is_file($path)) {
        return null;
    }
    $data = json_decode(file_get_contents($path), true);
    return is_array($data) ? $data : null;
}

// Заявка целиком (meta + пометки) или null
function mzn_get($id) {
    $base = mzn_base_dir();
    if ($base === '' || !mzn_valid_id($id) || !is_dir($base . '/' . $id)) {
        return null;
    }
    $meta = mzn_read_json($base . '/' . $id . '/meta.json');
    if (!$meta) {
        return null;
    }
    $admin = mzn_read_json($base . '/' . $id . '/admin.json');
    $meta['admin'] = array_merge(array('status' => 'new', 'note' => '', 'updated' => '', 'by' => ''), $admin ? $admin : array());
    return $meta;
}

function mzn_list() {
    $base = mzn_base_dir();
    $rows = array();
    if ($base === '' || !is_dir($base)) {
        return $rows;
    }
    foreach (scandir($base) as $name) {
        if (mzn_valid_id($name)) {
            $row = mzn_get($name);
            if ($row) {
                $rows[] = $row;
            }
        }
    }
    usort($rows, function ($a, $b) {
        return strcmp($b['id'], $a['id']);
    });
    return $rows;
}

function mzn_set_admin($id, $status, $note, $user_name) {
    $base = mzn_base_dir();
    if (!mzn_valid_id($id) || !is_dir($base . '/' . $id) || !array_key_exists($status, mzn_statuses())) {
        return false;
    }
    $data = array(
        'status' => $status,
        'note' => mb_substr($note, 0, 5000, 'UTF-8'),
        'updated' => date('c'),
        'by' => $user_name,
    );
    // битые символы (не UTF-8) заменяются, иначе json_encode вернёт false и заметка тихо пропадёт
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_INVALID_UTF8_SUBSTITUTE);
    return $json !== false && file_put_contents($base . '/' . $id . '/admin.json', $json) !== false;
}

// Ссылка для догрузки фото заказчиком (страница сайта imennoy-zhurnal-foto.html, ключ после #). '' — ключа ещё нет
function mzn_more_link($row) {
    return !empty($row['more_key']) ? 'https://lazurprint.ru/imennoy-zhurnal-foto.html#' . $row['id'] . '.' . $row['more_key'] : '';
}

// Выдать ключ догрузки заявке, у которой его нет (отправлены до 2026-12-06). Пишет meta.json под блокировкой, как сайт.
function mzn_make_more_key($id) {
    $path = mzn_base_dir() . '/' . $id . '/meta.json';
    if (!mzn_valid_id($id) || !is_file($path)) {
        return false;
    }
    $fh = fopen($path, 'c+');
    if (!$fh || !flock($fh, LOCK_EX)) {
        return false;
    }
    $meta = json_decode(stream_get_contents($fh), true);
    $ok = false;
    if (is_array($meta)) {
        if (empty($meta['more_key'])) {
            $meta['more_key'] = bin2hex(random_bytes(16));
            ftruncate($fh, 0);
            rewind($fh);
            fwrite($fh, json_encode($meta, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        }
        $ok = true;
    }
    flock($fh, LOCK_UN);
    fclose($fh);
    return $ok;
}

// Макет по ссылке: proof.json (ключ, версии, ответы клиента) кладёт tools/magazine-proof.js. null — макета ещё нет
function mzn_proof($id) {
    $proof = mzn_read_json(mzn_base_dir() . '/' . $id . '/proof.json');
    return $proof && !empty($proof['versions']) ? $proof : null;
}

function mzn_proof_link($id, $proof) {
    return 'https://lazurprint.ru/imennoy-zhurnal-maket.html#' . $id . '.' . $proof['key'];
}

function mzn_photos($id) {
    $list = mzn_read_json(mzn_base_dir() . '/' . $id . '/photos.json');
    return $list ? $list : array();
}

function mzn_row_label($row) {
    if ($row['status'] === 'uploading') {
        return strtotime($row['created']) < time() - 86400 ? 'Не отправлена до конца' : 'Загружается…';
    }
    $s = mzn_statuses();
    return isset($s[$row['admin']['status']]) ? $s[$row['admin']['status']] : $row['admin']['status'];
}

// Справочник журнала: на хостинге в корне сайта (рядом с admin/), локально — в dist/ или src/resources/
function mzn_data() {
    static $data = null;
    if ($data === null) {
        $root = dirname(__DIR__, 2);
        $data = array('photoRoles' => array(), 'delivery' => array(), 'upsells' => array(), 'coverStyles' => array(), 'themes' => array());
        foreach (array('/magazine-data.json', '/dist/magazine-data.json', '/src/resources/magazine-data.json') as $rel) {
            $loaded = mzn_read_json($root . $rel);
            if ($loaded) {
                $data = $loaded;
                break;
            }
        }
    }
    return $data;
}

function mzn_label($list_key, $id) {
    $data = mzn_data();
    foreach ($data[$list_key] as $item) {
        if ($item['id'] === $id) {
            return $item['title'];
        }
    }
    return (string) $id;
}

// ZIP для вёрстки: фото по ролям (photos/<роль>/NN.jpg), anketa.json, sections.json, photos.json, answers.doc.
// Отдаёт файл и завершает запрос. Возвращает текст ошибки.
function mzn_send_zip($id) {
    $base = mzn_base_dir();
    if (!mzn_valid_id($id) || !is_dir($base . '/' . $id)) {
        return 'Заявка не найдена.';
    }
    if (!class_exists('ZipArchive')) {
        return 'На сервере нет ZIP. Скачивайте фото по одному.';
    }
    $dir = $base . '/' . $id;
    $tmp = tempnam(sys_get_temp_dir(), 'mzz');
    $zip = new ZipArchive();
    if ($zip->open($tmp, ZipArchive::OVERWRITE) !== true) {
        return 'Не удалось собрать архив.';
    }
    foreach (mzn_photos($id) as $p) {
        $file = $dir . '/photos/' . basename($p['file']);
        if (is_file($file)) {
            $role = preg_match('/^[a-z]+$/', (string) $p['role']) ? $p['role'] : 'other';
            $zip->addFile($file, 'photos/' . $role . '/' . basename($p['file']));
        }
    }
    // draft.json — черновик ИИ: лежит в корне архива, пути к фото в нём (photos/<роль>/…) совпадают с архивом
    foreach (array('anketa.json', 'sections.json', 'photos.json', 'answers.doc', 'draft.json') as $extra) {
        if (is_file($dir . '/' . $extra)) {
            $zip->addFile($dir . '/' . $extra, $extra);
        }
    }
    $zip->close();
    header('Content-Type: application/zip');
    header('Content-Disposition: attachment; filename="zhurnal-' . $id . '.zip"');
    header('Content-Length: ' . filesize($tmp));
    header('X-Content-Type-Options: nosniff');
    readfile($tmp);
    unlink($tmp);
    exit;
}

// ---- Вопросы редактора клиенту (п. 5 ТЗ): questions.json = [{id, text, answer, answered_at, shown, created}]
// Сайт (magazine.php) и админка пишут один файл — оба под flock, чтобы ответ клиента не потерялся при правке вопросов.
function mzn_questions($id) {
    $q = mzn_valid_id($id) ? mzn_read_json(mzn_base_dir() . '/' . $id . '/questions.json') : null;
    $out = array();
    foreach ($q ? $q : array() as $it) {
        if (is_array($it) && isset($it['id'], $it['text']) && is_string($it['id']) && is_string($it['text'])) {
            $out[] = array(
                'id' => $it['id'],
                'text' => $it['text'],
                'answer' => isset($it['answer']) && is_string($it['answer']) ? $it['answer'] : '',
                'answered_at' => isset($it['answered_at']) && is_string($it['answered_at']) ? $it['answered_at'] : '',
                'shown' => !empty($it['shown']),
                'created' => isset($it['created']) && is_string($it['created']) ? $it['created'] : '',
            );
        }
    }
    return $out;
}

// Чтение–изменение–запись под блокировкой: $fn(array $list) → array|false (false — не писать)
function mzn_questions_update($id, $fn) {
    if (!mzn_valid_id($id) || !is_dir(mzn_base_dir() . '/' . $id)) {
        return false;
    }
    $fh = fopen(mzn_base_dir() . '/' . $id . '/questions.json', 'c+');
    if (!$fh || !flock($fh, LOCK_EX)) {
        return false;
    }
    $cur = json_decode(stream_get_contents($fh), true);
    $cur = is_array($cur) ? $cur : array();
    $new = $fn($cur);
    $ok = true;
    if (is_array($new)) {
        $json = json_encode(array_values($new), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_INVALID_UTF8_SUBSTITUTE);
        $ok = $json !== false;
        if ($ok) {
            ftruncate($fh, 0);
            rewind($fh);
            $ok = fwrite($fh, $json) !== false;
        }
    }
    flock($fh, LOCK_UN);
    fclose($fh);
    return $ok;
}

// Сохранить список из формы карточки. $text: id → текст (существующие), $del: id → любое (удалить), $new: новые тексты.
// Ответы клиента не трогаются (берутся из файла под блокировкой). $show — открыть клиенту все непустые вопросы.
function mzn_questions_save($id, $text, $del, $new, $show) {
    return mzn_questions_update($id, function ($cur) use ($text, $del, $new, $show) {
        $out = array();
        foreach ($cur as $it) {
            if (!is_array($it) || !isset($it['id'])) {
                continue;
            }
            $qid = $it['id'];
            if (isset($del[$qid])) {
                continue;
            }
            if (isset($text[$qid]) && is_string($text[$qid])) {
                $t = trim(mb_substr($text[$qid], 0, 600, 'UTF-8'));
                if ($t === '') {
                    continue;
                }
                $it['text'] = $t;
            }
            $out[] = $it;
        }
        foreach ($new as $t) {
            $t = trim(mb_substr((string) $t, 0, 600, 'UTF-8'));
            if ($t !== '') {
                $out[] = array('id' => 'q' . bin2hex(random_bytes(4)), 'text' => $t, 'answer' => '', 'answered_at' => '', 'shown' => false, 'created' => date('c'));
            }
        }
        if ($show) {
            foreach ($out as $k => $it) {
                $out[$k]['shown'] = true;
            }
        }
        return $out;
    });
}

// Ответы клиента как дополнительные факты для моделей (блок <clarifications>); '' — ответов нет
function mzn_clarifications($id) {
    $out = '';
    foreach (mzn_questions($id) as $it) {
        if (trim($it['answer']) !== '') {
            $out .= '— ' . str_replace(array('<', '>'), array('‹', '›'), trim($it['text'])) . "\n  "
                . str_replace(array("\n", '<', '>'), array("\n  ", '‹', '›'), trim($it['answer'])) . "\n";
        }
    }
    return $out;
}
