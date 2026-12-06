<?php

// Приём заявок «Именной журнал» (imennoy-zhurnal-anketa.html → magazine-anketa.js). ТЗ — docs/magazine-spec.md, этап 6.
// По шагам, как life-book.php: action=start (анкета, заказ, контакты, пропуск формы) → action=photo (по одному фото
// с ролью) → action=finish (answers.doc + письмо; ключ more_key и письмо заказчику со ссылкой для догрузки фото).
// Догрузка фото после отправки — more_info / more_photo / more_done со страницы imennoy-zhurnal-foto.html (magazine-foto.js).
// Там же вопросы редактора (questions.json, их пишет админка): more_info отдаёт открытые клиенту вопросы, more_answers принимает ответы.
// Ответ — всегда JSON: {"ok":true,...} или {"ok":false,"error":"…"}.
// Заявки лежат вне веб-корня: magazine_dir из mail-config.php, а если ключа нет — папка magazine рядом с life_book_dir
// (на хостинге /home/c112136/lazurprint.ru/magazine). Структура папки заявки:
//   meta.json (контакты, заказ, цена, статус загрузки, хэш токена), anketa.json (ответы по id — для черновика),
//   sections.json (вопросы с подстановками и ответы по рубрикам — для чтения), photos/01.jpg…, photos.json, answers.doc
// Хостинг — PHP 7.3-совместимый синтаксис: без match, ??=, стрелочных функций, типизированных свойств.

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function mz_out($data)
{
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function mz_fail($message)
{
    mz_out(array('ok' => false, 'error' => $message));
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    mz_fail('Неверный запрос');
}

$configFile = dirname(__DIR__) . '/mail-config.php';
$config = is_file($configFile) ? include $configFile : null;
if (!is_array($config) || empty($config['smtp_password'])) {
    error_log('magazine.php: не найден или неполон ' . $configFile);
    mz_fail('Произошла ошибка. Позвоните нам, пожалуйста.');
}
if (!empty($config['magazine_dir'])) {
    $baseDir = rtrim($config['magazine_dir'], '/\\');
} elseif (!empty($config['life_book_dir'])) {
    $baseDir = dirname(rtrim($config['life_book_dir'], '/\\')) . '/magazine';
} else {
    error_log('magazine.php: нет magazine_dir и life_book_dir в ' . $configFile);
    mz_fail('Произошла ошибка. Позвоните нам, пожалуйста.');
}

$dataFile = __DIR__ . '/magazine-data.json';
$data = is_file($dataFile) ? json_decode(file_get_contents($dataFile), true) : null;
if (!is_array($data)) {
    error_log('magazine.php: нет magazine-data.json');
    mz_fail('Произошла ошибка. Позвоните нам, пожалуйста.');
}
$limits = $data['limits'];

function mz_field($key)
{
    return trim(isset($_POST[$key]) ? (string)$_POST[$key] : '');
}

function mz_cut($s, $len)
{
    $s = trim((string)$s);
    if (function_exists('mb_substr')) {
        return mb_substr($s, 0, $len, 'UTF-8');
    }
    return preg_match('/^.{0,' . (int)$len . '}/us', $s, $m) ? $m[0] : '';
}

function mz_str($arr, $key, $len)
{
    return is_array($arr) && isset($arr[$key]) && is_scalar($arr[$key]) ? mz_cut($arr[$key], $len) : '';
}

function mz_valid_id($id)
{
    return (bool)preg_match('/^[0-9]{8}-[0-9]{6}-[a-f0-9]{6}$/', $id);
}

function mz_ids($list)
{
    $out = array();
    foreach ($list as $item) {
        $out[] = $item['id'];
    }
    return $out;
}

function mz_json($value)
{
    return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
}

// Чтение и запись meta.json под блокировкой: фото приходят подряд и обновляют счётчики
function mz_update_meta($dir, $fn)
{
    $path = $dir . '/meta.json';
    $fh = @fopen($path, 'c+');
    if (!$fh) {
        return null;
    }
    $meta = null;
    if (flock($fh, LOCK_EX)) {
        $meta = json_decode(stream_get_contents($fh), true);
        if (is_array($meta)) {
            $meta = $fn($meta);
            ftruncate($fh, 0);
            rewind($fh);
            fwrite($fh, mz_json($meta));
        }
        flock($fh, LOCK_UN);
    }
    fclose($fh);
    return is_array($meta) ? $meta : null;
}

// Частота: не больше 3 завершённых заявок в сутки с одного IP (учитывается в finish, проверяется в start)
function mz_rate($record)
{
    $file = sys_get_temp_dir() . '/lazur_mz_' . md5($_SERVER['REMOTE_ADDR']) . '.json';
    $fh = @fopen($file, 'c+');
    if (!$fh) {
        return 0;
    }
    $times = array();
    if (flock($fh, LOCK_EX)) {
        $times = json_decode(stream_get_contents($fh), true);
        $times = is_array($times) ? $times : array();
        $now = time();
        $times = array_values(array_filter($times, function ($t) use ($now) {
            return $now - $t < 86400;
        }));
        if ($record) {
            $times[] = $now;
            ftruncate($fh, 0);
            rewind($fh);
            fwrite($fh, json_encode($times));
        }
        flock($fh, LOCK_UN);
    }
    fclose($fh);
    return count($times);
}

// Сохраняет загруженное фото ($_FILES['photo']) в заявку. $maxTotal — предел фото в заявке, $extra — поля записи
// (например, отметка догрузки). Возвращает текст ошибки или '' при успехе.
function mz_save_photo($dir, $data, $maxTotal, $extra)
{
    if (empty($_FILES['photo']) || $_FILES['photo']['error'] !== UPLOAD_ERR_OK) {
        return 'Фото не получено. Повторите.';
    }
    $tmp = $_FILES['photo']['tmp_name'];
    if (!is_uploaded_file($tmp) || filesize($tmp) > 15 * 1024 * 1024) {
        return 'Файл слишком большой.';
    }
    $info = @getimagesize($tmp);
    if (!$info || ($info[2] !== IMAGETYPE_JPEG && $info[2] !== IMAGETYPE_PNG)) {
        return 'Подходят только фотографии JPEG и PNG.';
    }
    $ext = $info[2] === IMAGETYPE_PNG ? 'png' : 'jpg';
    $role = mz_field('role');
    if (!in_array($role, mz_ids($data['photoRoles']), true)) {
        $role = 'family';
    }
    $rec = array_merge(array(
        'file' => '',
        'role' => $role,
        'caption' => mz_cut(mz_field('caption'), 200),
        'cover' => mz_field('cover') === '1',
        'w' => (int)$info[0],
        'h' => (int)$info[1],
    ), $extra);

    $result = null;
    $meta = mz_update_meta($dir, function ($m) use ($maxTotal, $tmp, $ext, $rec, $dir, &$result) {
        if ($m['photos_received'] >= $maxTotal) {
            $result = 'limit';
            return $m;
        }
        $n = $m['photos_received'] + 1;
        $rec['file'] = sprintf('%02d.%s', $n, $ext);
        if (!move_uploaded_file($tmp, $dir . '/photos/' . $rec['file'])) {
            $result = 'move';
            return $m;
        }
        $list = json_decode(file_get_contents($dir . '/photos.json'), true);
        $list = is_array($list) ? $list : array();
        $list[] = $rec;
        file_put_contents($dir . '/photos.json', mz_json($list));
        $m['photos_received'] = $n;
        $result = 'ok';
        return $m;
    });
    if ($meta === null || $result !== 'ok') {
        return $result === 'limit' ? 'Слишком много фотографий.' : 'Не удалось сохранить фото. Повторите.';
    }
    return '';
}

// Письмо через PHPMailer 6 (как в life-book.php): настроенный отправитель, адресата добавляет вызывающий
function mz_mailer($config)
{
    require_once(__DIR__ . '/phpmailer/Exception.php');
    require_once(__DIR__ . '/phpmailer/PHPMailer.php');
    require_once(__DIR__ . '/phpmailer/SMTP.php');
    $mail = new \PHPMailer\PHPMailer\PHPMailer();
    $mail->CharSet = 'utf-8';
    $mail->isSMTP();
    $mail->Host = 'mail.netangels.ru';
    $mail->SMTPAuth = true;
    $mail->Username = $config['smtp_user'];
    $mail->Password = $config['smtp_password'];
    $mail->SMTPSecure = 'ssl';
    $mail->Port = 2525;
    $mail->setFrom('noreply@info.lazurprint.ru', 'Типография «Лазурь»');
    $mail->isHTML(true);
    return $mail;
}

// Журналы ведёт Владимир (решение 2026-12-05, ТЗ раздел 12)
define('MZ_OWNER_EMAIL', 'agapovladimir89@gmail.com');

// Вопросы редактора, открытые клиенту (shown): [{id, text, answer}]. Файл questions.json пишет админка (admin/src/magazines.php)
function mz_questions_for_client($dir)
{
    $list = is_file($dir . '/questions.json') ? json_decode(file_get_contents($dir . '/questions.json'), true) : null;
    $out = array();
    foreach (is_array($list) ? $list : array() as $q) {
        if (is_array($q) && !empty($q['shown']) && isset($q['id'], $q['text'])) {
            $out[] = array('id' => (string)$q['id'], 'text' => (string)$q['text'], 'answer' => isset($q['answer']) ? (string)$q['answer'] : '');
        }
    }
    return $out;
}

// Ссылка для догрузки фото: ключ после #, чтобы он не попадал в логи сервера и Referer
function mz_more_link($id, $key)
{
    return 'https://lazurprint.ru/imennoy-zhurnal-foto.html#' . $id . '.' . $key;
}

$action = mz_field('action');

// ---------------------------------------------------------------- макет по ссылке (proof_info / proof_img / proof_answer)
// Страница imennoy-zhurnal-maket.html#<id>.<ключ> (magazine-maket.js). Картинки полос с водяным знаком и proof.json
// (ключ, версии, решения клиента) кладёт tools/magazine-proof.js в папку заявки: proof/v<N>/NN.jpg.
// Клиент смотрит любую версию, отвечает только на последнюю и один раз: «согласовать» или «правки» (к полосам и общие).
if ($action === 'proof_info' || $action === 'proof_img' || $action === 'proof_answer') {
    $id = mz_field('id');
    $key = mz_field('key');
    $bad = 'Ссылка неверная. Скопируйте её целиком или напишите нам.';
    if (!mz_valid_id($id) || !preg_match('/^[a-f0-9]{32}$/', $key)) {
        mz_fail($bad);
    }
    $dir = $baseDir . '/' . $id;
    $proofFile = $dir . '/proof.json';
    $proof = is_file($proofFile) ? json_decode(file_get_contents($proofFile), true) : null;
    $meta = is_file($dir . '/meta.json') ? json_decode(file_get_contents($dir . '/meta.json'), true) : null;
    if (!is_array($proof) || !is_array($meta) || empty($proof['key']) || !hash_equals($proof['key'], $key) || empty($proof['versions'])) {
        mz_fail($bad);
    }
    $adminState = is_file($dir . '/admin.json') ? json_decode(file_get_contents($dir . '/admin.json'), true) : null;
    if (is_array($adminState) && isset($adminState['status']) && $adminState['status'] === 'rejected') {
        mz_fail('Заказ закрыт. Если это ошибка, напишите нам.');
    }
    $versions = $proof['versions'];
    $last = count($versions);

    if ($action === 'proof_img') {
        $v = (int)mz_field('v');
        $file = mz_field('file');
        if ($v < 1 || $v > $last || !preg_match('/^[0-9]{2}\.jpg$/', $file) || !is_file($dir . '/proof/v' . $v . '/' . $file)) {
            http_response_code(404);
            mz_fail('Нет страницы');
        }
        header('Content-Type: image/jpeg');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        header('Content-Length: ' . filesize($dir . '/proof/v' . $v . '/' . $file));
        readfile($dir . '/proof/v' . $v . '/' . $file);
        exit;
    }

    if ($action === 'proof_info') {
        $list = array();
        foreach ($versions as $ver) {
            if (isset($ver['decision']['ip'])) {
                unset($ver['decision']['ip']);
            }
            $list[] = array(
                'v' => (int)$ver['v'],
                'created' => $ver['created'],
                'pages' => $ver['pages'],
                'decision' => isset($ver['decision']) ? $ver['decision'] : null,
            );
        }
        mz_out(array(
            'ok' => true,
            'heroName' => $meta['heroName'],
            'name' => $meta['contacts']['name'],
            'pagesTotal' => (int)$meta['order']['pages'],
            'versions' => $list,
            'roundsIncluded' => 2,
        ));
    }

    // proof_answer
    $v = (int)mz_field('v');
    $type = mz_field('type');
    if ($v !== $last || ($type !== 'approve' && $type !== 'changes')) {
        mz_fail('Это не последняя версия макета. Обновите страницу.');
    }
    $general = mz_cut(mz_field('general'), 3000);
    $comments = array();
    $rawComments = json_decode(mz_field('comments'), true);
    if (is_array($rawComments)) {
        foreach (array_slice($rawComments, 0, 40, true) as $page => $text) {
            if (preg_match('/^[0-9]{1,2}$/', (string)$page) && is_string($text) && trim($text) !== '') {
                $comments[(string)$page] = mz_cut($text, 1500);
            }
        }
    }
    if ($type === 'changes' && $general === '' && !$comments) {
        mz_fail('Напишите, что поправить: у нужной страницы или в общем поле внизу.');
    }
    $decision = array('type' => $type, 'at' => date('c'), 'general' => $general, 'comments' => (object)$comments, 'ip' => $_SERVER['REMOTE_ADDR']);

    // Запись под блокировкой: повторный ответ на ту же версию не принимается
    $fh = @fopen($proofFile, 'c+');
    $saved = false;
    if ($fh && flock($fh, LOCK_EX)) {
        $cur = json_decode(stream_get_contents($fh), true);
        if (is_array($cur) && count($cur['versions']) === $last && empty($cur['versions'][$last - 1]['decision'])) {
            $cur['versions'][$last - 1]['decision'] = $decision;
            ftruncate($fh, 0);
            rewind($fh);
            fwrite($fh, mz_json($cur));
            $saved = true;
        }
        flock($fh, LOCK_UN);
    }
    if ($fh) {
        fclose($fh);
    }
    if (!$saved) {
        mz_fail('Ответ по этой версии уже отправлен. Обновите страницу.');
    }

    // Согласовано — статус в админке «Утверждён», если заказ ещё не дальше (заметку не трогаем)
    if ($type === 'approve') {
        $adminFile = $dir . '/admin.json';
        $afh = @fopen($adminFile, 'c+');
        if ($afh && flock($afh, LOCK_EX)) {
            $a = json_decode(stream_get_contents($afh), true);
            $a = is_array($a) ? $a : array('status' => 'new', 'note' => '');
            if (in_array(isset($a['status']) ? $a['status'] : 'new', array('new', 'work', 'texts', 'layout', 'client'), true)) {
                $a['status'] = 'approved';
                $a['updated'] = date('c');
                $a['by'] = 'клиент (макет по ссылке)';
                ftruncate($afh, 0);
                rewind($afh);
                fwrite($afh, mz_json($a));
            }
            flock($afh, LOCK_UN);
        }
        if ($afh) {
            fclose($afh);
        }
    }

    $h = function ($s) {
        return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
    };
    $body = 'Заказчик ' . $h($meta['contacts']['name']) . ', журнал «' . $h($meta['heroName']) . '», макет версии ' . $v . ': '
        . ($type === 'approve' ? '<b>СОГЛАСОВАН</b>. Статус в админке — «Утверждён» (если был не дальше).' : '<b>есть правки</b>.');
    foreach ($comments as $page => $text) {
        $body .= '<br><br><b>Стр. ' . $h($page) . ':</b> ' . nl2br($h($text));
    }
    if ($general !== '') {
        $body .= '<br><br><b>Общее:</b> ' . nl2br($h($general));
    }
    $body .= '<br><br>Заявка в админке: https://lazurprint.ru/admin/public/magazine.php?id=' . $h($id);
    $mail = mz_mailer($config);
    $mail->addAddress(MZ_OWNER_EMAIL);
    $mail->Subject = 'Именной журнал: макет v' . $v . ($type === 'approve' ? ' согласован' : ' — правки') . ' — ' . $meta['heroName'];
    $mail->Body = $body;
    $mail->AltBody = '';
    if (!$mail->send()) {
        error_log('magazine.php: письмо о макете не отправлено: ' . $mail->ErrorInfo); // ответ сохранён — он виден в админке
    }
    mz_out(array('ok' => true));
}

// ---------------------------------------------------------------- догрузка фото по ссылке (more_info / more_photo / more_done)
// Ключ more_key выдаётся в finish (и в админке для старых заявок). Ссылка работает, пока заявка отправлена
// и не закрыта (статус в админке не «Напечатан», «Выдан», «Отказ»). Всего фото в заявке — до photosMax + 20.
if ($action === 'more_info' || $action === 'more_photo' || $action === 'more_done' || $action === 'more_answers') {
    $id = mz_field('id');
    $key = mz_field('key');
    if (!mz_valid_id($id) || !preg_match('/^[a-f0-9]{32}$/', $key)) {
        mz_fail('Ссылка неверная. Скопируйте её из письма целиком или позвоните нам.');
    }
    $dir = $baseDir . '/' . $id;
    $meta = is_file($dir . '/meta.json') ? json_decode(file_get_contents($dir . '/meta.json'), true) : null;
    if (!is_array($meta) || empty($meta['more_key']) || !hash_equals($meta['more_key'], $key)) {
        mz_fail('Ссылка неверная. Скопируйте её из письма целиком или позвоните нам.');
    }
    $adminState = is_file($dir . '/admin.json') ? json_decode(file_get_contents($dir . '/admin.json'), true) : null;
    $closed = is_array($adminState) && isset($adminState['status']) && in_array($adminState['status'], array('printed', 'done', 'rejected'), true);
    if ($meta['status'] !== 'sent' || $closed) {
        mz_fail('Заявка уже закрыта — догрузить фото нельзя. Если нужно, позвоните нам.');
    }
    $maxTotal = (int)$limits['photosMax'] + 20;
    $photos = json_decode(file_get_contents($dir . '/photos.json'), true);
    $photos = is_array($photos) ? $photos : array();

    if ($action === 'more_info') {
        $counts = array();
        foreach ($data['photoRoles'] as $r) {
            $counts[$r['id']] = 0;
        }
        foreach ($photos as $p) {
            if (isset($counts[$p['role']])) {
                $counts[$p['role']]++;
            }
        }
        $anketa = json_decode(file_get_contents($dir . '/anketa.json'), true);
        mz_out(array(
            'ok' => true,
            'heroName' => $meta['heroName'],
            'counts' => $counts,
            'later' => is_array($anketa) && isset($anketa['photoLater']) ? $anketa['photoLater'] : array(),
            'left' => max(0, $maxTotal - (int)$meta['photos_received']),
            'questions' => mz_questions_for_client($dir),
        ));
    }

    // more_answers: ответы клиента на вопросы редактора (answers = JSON {id вопроса: текст}); только на открытые вопросы
    if ($action === 'more_answers') {
        $in = json_decode(mz_field('answers'), true);
        if (!is_array($in) || count($in) > 60) {
            mz_fail('Не удалось прочитать ответы. Обновите страницу и повторите.');
        }
        $changed = array();
        $qf = $dir . '/questions.json';
        $fh = is_file($qf) ? @fopen($qf, 'c+') : false;
        if (!$fh || !flock($fh, LOCK_EX)) {
            mz_fail('Вопросов пока нет. Обновите страницу.');
        }
        $list = json_decode(stream_get_contents($fh), true);
        $list = is_array($list) ? $list : array();
        foreach ($list as $k => $q) {
            if (!is_array($q) || empty($q['shown']) || !isset($q['id'], $in[$q['id']]) || !is_string($in[$q['id']])) {
                continue;
            }
            $a = mz_cut(str_replace("\r", '', trim($in[$q['id']])), 1500);
            if ($a === '' || $a === (isset($q['answer']) ? $q['answer'] : '')) {
                continue;
            }
            $list[$k]['answer'] = $a;
            $list[$k]['answered_at'] = date('c');
            $changed[] = $list[$k];
        }
        if ($changed) {
            ftruncate($fh, 0);
            rewind($fh);
            fwrite($fh, mz_json($list));
        }
        flock($fh, LOCK_UN);
        fclose($fh);
        if (!$changed) {
            mz_out(array('ok' => true, 'saved' => 0, 'questions' => mz_questions_for_client($dir)));
        }
        $h = function ($s) {
            return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
        };
        $adminLink = 'https://lazurprint.ru/admin/public/magazine.php?id=' . urlencode($id) . '#mz-questions';
        $body = '';
        foreach ($changed as $q) {
            $body .= '<p><b>' . $h($q['text']) . '</b><br>' . nl2br($h($q['answer'])) . '</p>';
        }
        $mail = mz_mailer($config);
        $mail->addAddress(MZ_OWNER_EMAIL);
        $mail->Subject = 'Именной журнал: ответы на вопросы — ' . $meta['heroName'] . ' (' . count($changed) . ')';
        $mail->Body = 'Заказчик ' . $h($meta['contacts']['name']) . ' ответил(а) на вопросы редактора по журналу «' . $h($meta['heroName']) . '».' . $body
            . '<p>Заявка в админке: <a href="' . $h($adminLink) . '">' . $h($adminLink) . '</a><br>'
            . 'Если черновик текстов уже собран, ответы в нём не учтены: «Собрать заново» или «Внести правки (ИИ)».</p>';
        $mail->AltBody = '';
        if (!$mail->send()) {
            error_log('magazine.php: письмо об ответах не отправлено: ' . $mail->ErrorInfo); // ответы уже сохранены, видны в карточке
        }
        mz_out(array('ok' => true, 'saved' => count($changed), 'questions' => mz_questions_for_client($dir)));
    }

    if ($action === 'more_photo') {
        $err = mz_save_photo($dir, $data, $maxTotal, array('added' => date('c')));
        if ($err !== '') {
            mz_fail($err);
        }
        mz_out(array('ok' => true));
    }

    // more_done: письмо Владимиру о догрузке (сколько фото с отметкой added пришло после прошлого письма)
    $since = isset($meta['more_notified']) ? $meta['more_notified'] : '';
    $fresh = array();
    foreach ($photos as $p) {
        if (!empty($p['added']) && $p['added'] > $since) {
            $fresh[] = $p;
        }
    }
    if (!$fresh) {
        mz_out(array('ok' => true));
    }
    $byRole = array();
    foreach ($data['photoRoles'] as $r) {
        $n = 0;
        foreach ($fresh as $p) {
            if ($p['role'] === $r['id']) {
                $n++;
            }
        }
        if ($n) {
            $byRole[] = $r['title'] . ': ' . $n;
        }
    }
    $h = function ($s) {
        return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
    };
    $adminLink = 'https://lazurprint.ru/admin/public/magazine.php?id=' . urlencode($id);
    $mail = mz_mailer($config);
    $mail->addAddress(MZ_OWNER_EMAIL);
    $mail->Subject = 'Именной журнал: догружены фото — ' . $meta['heroName'] . ' (' . count($fresh) . ')';
    $mail->Body = 'Заказчик ' . $h($meta['contacts']['name']) . ' догрузил(а) фото для журнала «' . $h($meta['heroName']) . '»: '
        . count($fresh) . ' шт.<br>' . $h(implode('; ', $byRole))
        . '<br>Всего фото в заявке: ' . count($photos)
        . '<br><br>Заявка в админке: <a href="' . $h($adminLink) . '">' . $h($adminLink) . '</a>'
        . '<br>Если черновик текстов уже собран, подписи новых фото в нём не учтены.';
    $mail->AltBody = '';
    if (!$mail->send()) {
        error_log('magazine.php: письмо о догрузке не отправлено: ' . $mail->ErrorInfo);
        mz_out(array('ok' => true)); // фото уже сохранены; письмо уйдёт со следующей догрузкой
    }
    $last = '';
    foreach ($fresh as $p) {
        $last = $p['added'] > $last ? $p['added'] : $last;
    }
    mz_update_meta($dir, function ($m) use ($last) {
        $m['more_notified'] = $last;
        return $m;
    });
    mz_out(array('ok' => true));
}

// ---------------------------------------------------------------- start
if ($action === 'start') {
    // Антиспам: honeypot и время на странице
    if (mz_field('website') !== '') {
        error_log('magazine.php: spam (honeypot) ' . $_SERVER['REMOTE_ADDR']);
        mz_fail('Произошла ошибка');
    }
    if ((int)mz_field('form_ts') < 15000) {
        error_log('magazine.php: spam (too fast) ' . $_SERVER['REMOTE_ADDR']);
        mz_fail('Произошла ошибка');
    }
    if (mz_rate(false) >= 3) {
        mz_fail('Слишком много заявок с вашего адреса. Позвоните нам, пожалуйста.');
    }

    // Пропуск формы (вместо reCAPTCHA): метка времени + HMAC, выдаёт GET mail.php?token. Ключ — как в mail.php.
    $tokenKey = !empty($config['form_secret']) ? $config['form_secret'] : hash('sha256', 'lazur-form|' . $config['smtp_password']);
    $formToken = mz_field('form_token');
    if ($formToken === '') {
        mz_fail('Страница устарела. Обновите её (F5) — ответы сохранятся — и отправьте ещё раз.');
    }
    $tp = explode('.', $formToken, 2);
    if (count($tp) !== 2 || !ctype_digit($tp[0])
        || !hash_equals(substr(hash_hmac('sha256', $tp[0], $tokenKey), 0, 32), $tp[1])) {
        error_log('magazine.php: spam (bad token) ' . $_SERVER['REMOTE_ADDR']);
        mz_fail('Произошла ошибка');
    }
    $tokenAge = time() - (int)$tp[0];
    if ($tokenAge > 24 * 3600) {
        mz_fail('Страница устарела. Обновите её (F5) — ответы сохранятся — и отправьте ещё раз.');
    }
    if ($tokenAge < 2) {
        mz_fail('Нажмите «Отправить» ещё раз.');
    }

    $raw = isset($_POST['payload']) ? (string)$_POST['payload'] : '';
    if ($raw === '' || strlen($raw) > 1500000) {
        mz_fail('Слишком большой объём ответов. Позвоните нам, пожалуйста.');
    }
    $in = json_decode($raw, true);
    if (!is_array($in)) {
        mz_fail('Произошла ошибка. Обновите страницу и повторите.');
    }

    // Контакты
    $c = isset($in['contacts']) && is_array($in['contacts']) ? $in['contacts'] : array();
    $cName = mz_str($c, 'name', 50);
    $cPhone = mz_str($c, 'phone', 30);
    $cEmail = mz_str($c, 'email', 100);
    if ($cName === '' || strlen(preg_replace('/\D/', '', $cPhone)) < 10) {
        mz_fail('Укажите имя и телефон.');
    }
    if ($cEmail !== '' && !filter_var($cEmail, FILTER_VALIDATE_EMAIL)) {
        mz_fail('Проверьте адрес почты.');
    }
    if (empty($c['consent'])) {
        mz_fail('Нужно согласие на обработку данных.');
    }

    // Анкета: только известные значения и id из magazine-data.json
    $a = isset($in['anketa']) && is_array($in['anketa']) ? $in['anketa'] : array();
    $heroName = mz_str($a, 'heroName', 80);
    if ($heroName === '') {
        mz_fail('Укажите, кому журнал.');
    }
    $themeIds = mz_ids($data['themes']);
    $theme = isset($a['theme']) && in_array($a['theme'], $themeIds, true) ? $a['theme'] : $themeIds[0];
    $themeTitle = '';
    foreach ($data['themes'] as $t) {
        if ($t['id'] === $theme) {
            $themeTitle = $t['title'];
        }
    }
    $gender = isset($a['gender']) && in_array($a['gender'], array('m', 'f', 'pair'), true) ? $a['gender'] : 'm';
    $mode = isset($a['mode']) && in_array($a['mode'], mz_ids($data['modes']), true) ? $a['mode'] : 'quick';
    $profile = isset($a['profile']) && in_array($a['profile'], mz_ids($data['profiles']), true) ? $a['profile'] : '';
    $coverStyle = isset($a['coverStyle']) && in_array($a['coverStyle'], mz_ids($data['coverStyles']), true) ? $a['coverStyle'] : 'gloss';
    $needBy = isset($a['needBy']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)$a['needBy']) ? $a['needBy'] : '';

    $answers = array();
    if (isset($a['answers']) && is_array($a['answers'])) {
        foreach ($a['answers'] as $qid => $text) {
            if (isset($data['questions'][$qid]) && is_string($text) && trim($text) !== '') {
                $answers[$qid] = mz_cut($text, (int)$limits['answerMaxChars']);
            }
        }
    }
    $wishes = array();
    if (isset($a['wishes']) && is_array($a['wishes'])) {
        foreach (array_slice($a['wishes'], 0, (int)$limits['wishesMax']) as $w) {
            $text = mz_str($w, 'text', (int)$limits['wishLetterMaxChars']);
            if ($text !== '') {
                $wishes[] = array('name' => mz_str($w, 'name', 60), 'who' => mz_str($w, 'who', 60), 'text' => $text);
            }
        }
    }
    $swaps = array();
    if (isset($a['swaps']) && is_array($a['swaps'])) {
        $swapIds = mz_ids($data['swapRubrics']);
        foreach ($a['swaps'] as $slot => $to) {
            if (preg_match('/^[a-z0-9_]{1,20}$/', (string)$slot) && in_array($to, $swapIds, true)) {
                $swaps[$slot] = $to;
            }
        }
    }
    $roleIds = mz_ids($data['photoRoles']);
    $photoLater = array();
    if (isset($a['photoLater']) && is_array($a['photoLater'])) {
        foreach ($a['photoLater'] as $role => $on) {
            if ($on && in_array($role, $roleIds, true)) {
                $photoLater[] = $role;
            }
        }
    }
    $anketa = array(
        'theme' => $theme,
        'heroName' => $heroName,
        'gender' => $gender,
        'birthYear' => mz_str($a, 'birthYear', 4),
        'giverRole' => mz_str($a, 'giverRole', 60),
        'needBy' => $needBy,
        'city' => mz_str($a, 'city', 80),
        'mode' => $mode,
        'profile' => $profile,
        'coverStyle' => $coverStyle,
        'answers' => $answers,
        'wishes' => $wishes,
        'swaps' => $swaps,
        'photoLater' => $photoLater,
    );

    // Разделы для чтения: тексты вопросов анкета присылает уже с подстановками (имя, он/она)
    $sections = array();
    if (isset($in['sections']) && is_array($in['sections'])) {
        foreach (array_slice($in['sections'], 0, 40) as $s) {
            if (!is_array($s) || !isset($s['items']) || !is_array($s['items'])) {
                continue;
            }
            $items = array();
            foreach (array_slice($s['items'], 0, 20) as $it) {
                $items[] = array('q' => mz_str($it, 'q', 400), 'a' => mz_str($it, 'a', (int)$limits['wishLetterMaxChars'] * (int)$limits['wishesMax']));
            }
            $sections[] = array('title' => mz_str($s, 'title', 100), 'items' => $items);
        }
    }

    // Заказ и цена — по справочнику, не по присланным суммам
    $o = isset($in['order']) && is_array($in['order']) ? $in['order'] : array();
    $volume = null;
    foreach ($data['prices']['volumes'] as $v) {
        if (isset($o['pages']) && (int)$o['pages'] === (int)$v['pages']) {
            $volume = $v;
        }
    }
    if (!$volume) {
        mz_fail('Выберите объём журнала.');
    }
    $copies = isset($o['copies']) ? (int)$o['copies'] : 1;
    $copies = max(1, min((int)$data['prices']['copiesMax'], $copies));
    $urgent = !empty($o['urgent']);
    $base = (int)$volume['price'];
    if ($urgent) {
        $base = (int)round($base * (100 + (int)$data['prices']['urgentPercent']) / 100);
    }
    $total = $base + ($copies - 1) * (int)$volume['extraCopy'];
    $delivery = isset($o['delivery']) && in_array($o['delivery'], mz_ids($data['delivery']), true) ? $o['delivery'] : 'pickup';
    $upsells = array();
    if (isset($o['upsells']) && is_array($o['upsells'])) {
        foreach ($o['upsells'] as $u) {
            if (in_array($u, mz_ids($data['upsells']), true) && !in_array($u, $upsells, true)) {
                $upsells[] = $u;
            }
        }
    }
    $contactWays = array('any' => 'Любой', 'whatsapp' => 'Только WhatsApp или Telegram', 'evening' => 'Звонить после 18:00', 'email' => 'Писать на почту');
    $contactWay = isset($c['contactWay']) && isset($contactWays[$c['contactWay']]) ? $c['contactWay'] : 'any';

    $photosCount = max(0, min((int)$limits['photosMax'], isset($in['photosCount']) ? (int)$in['photosCount'] : 0));

    // Папка заявки
    if (!is_dir($baseDir) && !@mkdir($baseDir, 0750, true)) {
        error_log('magazine.php: нет папки ' . $baseDir);
        mz_fail('Произошла ошибка. Позвоните нам, пожалуйста.');
    }
    $id = date('Ymd-His') . '-' . bin2hex(random_bytes(3));
    $dir = $baseDir . '/' . $id;
    if (!@mkdir($dir . '/photos', 0750, true)) {
        error_log('magazine.php: не создать ' . $dir);
        mz_fail('Произошла ошибка. Позвоните нам, пожалуйста.');
    }
    $token = bin2hex(random_bytes(16));

    $answeredCount = count($answers) + (count($wishes) ? 1 : 0);
    $meta = array(
        'id' => $id,
        'created' => date('c'),
        'status' => 'uploading',
        'token_hash' => hash('sha256', $token),
        'ip' => $_SERVER['REMOTE_ADDR'],
        'heroName' => $heroName,
        'theme' => $theme,
        'themeTitle' => $themeTitle,
        'giverRole' => $anketa['giverRole'],
        'needBy' => $needBy,
        'contacts' => array(
            'name' => $cName,
            'phone' => $cPhone,
            'email' => $cEmail,
            'contactWay' => $contactWay,
            'contactWayLabel' => $contactWays[$contactWay],
        ),
        // Факт согласия: когда дано и на какую редакцию soglasie-zhurnal.html (дата редакции в документе)
        'consent' => array('at' => date('c'), 'version' => '2026-12-05.2', 'doc' => 'soglasie-zhurnal.html'),
        'showAsExample' => !empty($c['showAsExample']),
        'order' => array(
            'pages' => (int)$volume['pages'],
            'copies' => $copies,
            'urgent' => $urgent,
            'price' => $total,
            'delivery' => $delivery,
            'cdekCity' => $delivery === 'cdek' ? mz_str($o, 'cdekCity', 80) : '',
            'cdekPoint' => $delivery === 'cdek' ? mz_str($o, 'cdekPoint', 200) : '',
            'upsells' => $upsells,
            'comment' => mz_str($o, 'comment', 1000),
        ),
        'photos_expected' => $photosCount,
        'photos_received' => 0,
        'answers_count' => $answeredCount,
        'wishes_count' => count($wishes),
    );
    if ($delivery === 'cdek' && $meta['order']['cdekCity'] === '') {
        @rmdir($dir . '/photos');
        @rmdir($dir);
        mz_fail('Укажите город доставки СДЭК.');
    }
    file_put_contents($dir . '/meta.json', mz_json($meta));
    file_put_contents($dir . '/anketa.json', mz_json($anketa));
    file_put_contents($dir . '/sections.json', mz_json($sections));
    file_put_contents($dir . '/photos.json', '[]');

    mz_out(array('ok' => true, 'id' => $id, 'token' => $token));
}

// ---------------------------------------------------------------- photo / finish: общая проверка заявки и токена
if ($action !== 'photo' && $action !== 'finish') {
    mz_fail('Неверный запрос');
}
$id = mz_field('id');
$token = mz_field('token');
if (!mz_valid_id($id) || $token === '') {
    mz_fail('Заявка не найдена. Обновите страницу.');
}
$dir = $baseDir . '/' . $id;
$metaFile = $dir . '/meta.json';
$meta = is_file($metaFile) ? json_decode(file_get_contents($metaFile), true) : null;
if (!is_array($meta) || $meta['status'] !== 'uploading' || !hash_equals($meta['token_hash'], hash('sha256', $token))) {
    mz_fail('Заявка не найдена или уже отправлена. Обновите страницу.');
}

// ---------------------------------------------------------------- photo
if ($action === 'photo') {
    $err = mz_save_photo($dir, $data, (int)$limits['photosMax'], array());
    if ($err !== '') {
        mz_fail($err);
    }
    mz_out(array('ok' => true));
}

// ---------------------------------------------------------------- finish
if ((int)$meta['photos_received'] < (int)$meta['photos_expected']) {
    mz_fail('Загружены не все фотографии. Нажмите «Повторить».');
}
$sections = json_decode(file_get_contents($dir . '/sections.json'), true);
$sections = is_array($sections) ? $sections : array();
$anketa = json_decode(file_get_contents($dir . '/anketa.json'), true);
$photos = json_decode(file_get_contents($dir . '/photos.json'), true);
$photos = is_array($photos) ? $photos : array();

$h = function ($s) {
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
};
$paragraphs = function ($text) use ($h) {
    $out = '';
    foreach (preg_split('/\R+/u', (string)$text) as $p) {
        if (trim($p) !== '') {
            $out .= '<p>' . $h($p) . '</p>';
        }
    }
    return $out;
};
$labelOf = function ($list, $id) {
    foreach ($list as $item) {
        if ($item['id'] === $id) {
            return $item['title'];
        }
    }
    return (string)$id;
};

// Сводка заказа — общая для письма и answers.doc
$o = $meta['order'];
$rows = array(
    array('Тема', $meta['themeTitle']),
    array('Кто дарит', $meta['giverRole']),
    array('Нужен к дате', $meta['needBy'] !== '' ? date('d.m.Y', strtotime($meta['needBy'])) : 'не указана'),
    array('Объём', $o['pages'] . ' стр., ' . $o['copies'] . ' экз.' . ($o['urgent'] ? ', срочно' : '')),
    array('Цена по прайсу', number_format($o['price'], 0, ',', ' ') . ' ₽'),
    array('Получение', $labelOf($data['delivery'], $o['delivery']) . ($o['delivery'] === 'cdek' ? ': ' . $o['cdekCity'] . ($o['cdekPoint'] !== '' ? ', ' . $o['cdekPoint'] : '') : '')),
    array('Обложка', $labelOf($data['coverStyles'], $anketa['coverStyle'])),
    array('Допродажи', $o['upsells'] ? implode(', ', array_map(function ($u) use ($labelOf, $data) {
        return $labelOf($data['upsells'], $u);
    }, $o['upsells'])) : 'нет'),
    array('Показать как пример', $meta['showAsExample'] ? 'да, разрешил(а)' : 'нет'),
);
if ($o['comment'] !== '') {
    $rows[] = array('Комментарий', $o['comment']);
}
$summary = '';
foreach ($rows as $r) {
    $summary .= '<b>' . $h($r[0]) . ':</b> ' . $h($r[1]) . '<br>';
}
$rolesText = array();
foreach ($data['photoRoles'] as $role) {
    $n = 0;
    foreach ($photos as $p) {
        if ($p['role'] === $role['id']) {
            $n++;
        }
    }
    if ($n || in_array($role['id'], $anketa['photoLater'], true)) {
        $rolesText[] = $role['title'] . ': ' . ($n ? $n : 'пришлёт позже');
    }
}

// Файл для чтения и подготовки текстов: HTML, который открывается в Word
$doc = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">'
    . '<head><meta charset="utf-8"><title>Журнал: ' . $h($meta['heroName']) . '</title>'
    . '<style>body{font-family:Georgia,serif;font-size:12pt;line-height:1.45}h1{font-size:20pt}h2{font-size:15pt;margin-top:20pt;border-bottom:1px solid #999}h3{font-size:12pt;font-style:italic;margin:10pt 0 2pt}p{margin:0 0 6pt}</style></head><body>'
    . '<h1>Именной журнал: ' . $h($meta['heroName']) . '</h1><p>' . $summary . '</p>'
    . '<p><b>Фото:</b> ' . ($rolesText ? $h(implode('; ', $rolesText)) : 'нет') . '</p>';
foreach ($sections as $s) {
    $block = '';
    foreach ($s['items'] as $it) {
        if ($it['a'] !== '') {
            $block .= '<h3>' . $h($it['q']) . '</h3>' . $paragraphs($it['a']);
        }
    }
    if ($block !== '') {
        $doc .= '<h2>' . $h($s['title']) . '</h2>' . $block;
    }
}
$doc .= '</body></html>';
file_put_contents($dir . '/answers.doc', "\xEF\xBB\xBF" . $doc);

// Ключ ссылки для догрузки фото: один на заявку, при повторном finish не меняется
$moreKey = !empty($meta['more_key']) ? $meta['more_key'] : bin2hex(random_bytes(16));
$moreLink = mz_more_link($id, $moreKey);
if (empty($meta['more_key'])) {
    mz_update_meta($dir, function ($m) use ($moreKey) {
        $m['more_key'] = $moreKey;
        return $m;
    });
}

$mail = mz_mailer($config);
$mail->addAddress(MZ_OWNER_EMAIL);

$mail->Subject = 'Именной журнал: новая заявка — ' . $meta['heroName'];
$adminLink = 'https://lazurprint.ru/admin/public/magazine.php?id=' . urlencode($id);
$mail->Body = 'Герой журнала: ' . $h($meta['heroName'])
    . '<br>Заказчик: ' . $h($meta['contacts']['name'])
    . '<br>Телефон: ' . $h($meta['contacts']['phone'])
    . '<br>Почта: ' . ($meta['contacts']['email'] !== '' ? $h($meta['contacts']['email']) : 'не указана')
    . '<br><b>Как связаться (сюрприз!):</b> ' . $h($meta['contacts']['contactWayLabel'])
    . '<br>' . $summary
    . 'Ответов: ' . (int)$meta['answers_count'] . ', пожеланий: ' . (int)$meta['wishes_count'] . ', фото: ' . (int)$meta['photos_received']
    . '<br><br>Заявка в админке: <a href="' . $h($adminLink) . '">' . $h($adminLink) . '</a>'
    . '<br>Ответы приложены файлом (Word).'
    . '<br><br>Ссылка для догрузки фото (её получил заказчик): <a href="' . $h($moreLink) . '">' . $h($moreLink) . '</a>';
$mail->AltBody = '';
if ($meta['contacts']['email'] !== '') {
    $mail->addReplyTo($meta['contacts']['email'], $meta['contacts']['name']);
}
$mail->addAttachment($dir . '/answers.doc', 'zhurnal-' . $id . '.doc');

if (!$mail->send()) {
    // статус не меняем: посетитель может нажать «Повторить» и завершить ещё раз
    error_log('magazine.php: письмо не отправлено: ' . $mail->ErrorInfo);
    mz_fail('Заявка сохранена, но письмо не ушло. Нажмите «Повторить».');
}

mz_update_meta($dir, function ($m) {
    $m['status'] = 'sent';
    $m['token_hash'] = '';
    $m['finished'] = date('c');
    return $m;
});
mz_rate(true);

// Письмо заказчику (если дал почту): заявка принята + ссылка для догрузки фото. Имя героя не в теме — сюрприз.
// Не ушло — не страшно: ссылка есть на экране «Готово» и в админке.
if ($meta['contacts']['email'] !== '') {
    $client = mz_mailer($config);
    $client->addAddress($meta['contacts']['email'], $meta['contacts']['name']);
    $client->Subject = 'Типография «Лазурь»: анкета для журнала получена';
    $client->Body = 'Здравствуйте, ' . $h($meta['contacts']['name']) . '!'
        . '<br><br>Анкета для именного журнала «' . $h($meta['heroName']) . '» у редактора. Мы свяжемся с вами так, как вы попросили, '
        . 'подтвердим объём, срок и цену, а макет пришлём на согласование.'
        . '<br><br><b>Если нашли ещё фотографии</b> — догрузите их по ссылке, анкету заполнять заново не нужно:'
        . '<br><a href="' . $h($moreLink) . '">' . $h($moreLink) . '</a>'
        . '<br>Ссылка личная: по ней можно только добавить фото к вашей заявке.'
        . '<br><br>На это письмо отвечать не нужно — оно отправлено автоматически. Вопросы — по телефону 8 800 707-95-40.'
        . '<br><br>Типография «Лазурь»<br>lazurprint.ru';
    $client->AltBody = "Здравствуйте!\n\nАнкета для именного журнала у редактора. Догрузить фотографии можно по ссылке:\n" . $moreLink
        . "\n\nВопросы — по телефону 8 800 707-95-40.\nТипография «Лазурь», lazurprint.ru";
    if (!$client->send()) {
        error_log('magazine.php: письмо заказчику не отправлено: ' . $client->ErrorInfo);
    }
}
mz_out(array('ok' => true, 'more' => $moreLink));
