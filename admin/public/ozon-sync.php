<?php
require_once __DIR__ . '/../src/bootstrap.php';
require_once __DIR__ . '/../src/ozon.php';

$user = require_role(array('admin', 'manager'));
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    echo json_encode(array('owner' => (string) $user['id'], 'token' => csrf_token()));
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit;
}
if (!$_POST && !$_FILES) {
    http_response_code(413);
    echo json_encode(array('error' => 'Сервер не принял фото. Возможно, превышен допустимый размер.'), JSON_UNESCAPED_UNICODE);
    exit;
}
csrf_check();
$id = $_POST['draft_id'] ?? '';
$photo_id = $_POST['photo_id'] ?? '';
if (($_POST['owner'] ?? '') !== (string) $user['id'] || !is_string($id) || !preg_match('/\A[a-f0-9]{32}\z/', $id)
    || !is_string($photo_id) || ($photo_id !== '' && !preg_match('/\A[a-f0-9]{24}\z/', $photo_id))) {
    http_response_code(400);
    exit;
}

$dir = ozon_drafts_dir($user['id']) . '/' . $id;
$lock = null;
$new_photo = null;
try {
    $fields = ozon_read_fields($_POST);
    if (!is_dir($dir) && !@mkdir($dir, 0770, true) && !is_dir($dir)) {
        throw new RuntimeException('Не удалось создать папку черновика.');
    }
    $lock = @fopen($dir . '/.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) {
        http_response_code(409);
        throw new RuntimeException('Черновик сейчас обновляется. Синхронизация повторится.');
    }
    $draft = ozon_get_draft($dir);
    if ($draft && empty($draft['offline_import'])) {
        throw new InvalidArgumentException('Номер черновика уже используется.');
    }
    $needs_save = !$draft;
    $draft = $draft ?: array('fields' => $fields, 'photos' => array(), 'offline_import' => true, 'imported_photos' => array());
    if ($photo_id !== '' && !in_array($photo_id, $draft['imported_photos'], true)) {
        if (!isset($_FILES['photo']) || count($draft['photos']) >= OZON_PHOTO_MAX_COUNT) {
            throw new InvalidArgumentException('Не удалось добавить снимок. Проверь количество фото в черновике.');
        }
        $new_photo = ozon_upload_photo($dir, $_FILES['photo']);
        $draft['photos'][$new_photo] = null;
        $draft['imported_photos'][] = $photo_id;
        $needs_save = true;
    }
    if ($needs_save) {
        ozon_store_draft($dir, $draft);
    }
    echo json_encode(array('draft_id' => $id));
} catch (Throwable $e) {
    if ($new_photo !== null) {
        @unlink($dir . '/' . $new_photo);
    }
    if (http_response_code() !== 409) {
        http_response_code($e instanceof InvalidArgumentException ? 422 : 500);
    }
    $message = $e instanceof InvalidArgumentException || $e instanceof RuntimeException
        ? $e->getMessage() : 'Не удалось перенести черновик.';
    echo json_encode(array('error' => $message), JSON_UNESCAPED_UNICODE);
} finally {
    if (is_resource($lock)) {
        fclose($lock);
    }
}
