<?php
// «Проверить черновик (ИИ)» — POST (AJAX из карточки заявки и редактора), ответ JSON (automation-spec п. 6).
// action=run — запустить проверку (до ~2 мин); action=dismiss (i, on) — «Не ошибка» / вернуть замечание.
// Логика — admin/src/magazine-review.php. PHP 7.3.
require_once __DIR__ . '/../src/bootstrap.php';

$user = require_role(array('admin'));
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit(json_encode(array('ok' => false, 'error' => 'Только POST'), JSON_UNESCAPED_UNICODE));
}
csrf_check();
$id = isset($_POST['id']) ? (string) $_POST['id'] : '';
$action = isset($_POST['action']) ? (string) $_POST['action'] : 'run';
if (!mzn_get($id)) {
    exit(json_encode(array('ok' => false, 'error' => 'Заявка не найдена.'), JSON_UNESCAPED_UNICODE));
}
if ($action === 'dismiss') {
    $ok = mzr_dismiss($id, isset($_POST['i']) ? (int) $_POST['i'] : -1, !empty($_POST['on']));
    exit(json_encode($ok ? array('ok' => true) : array('ok' => false, 'error' => 'Замечание не найдено — обновите страницу.'), JSON_UNESCAPED_UNICODE));
}
// запрос к модели идёт до 3 минут — сессию отпускаем, чтобы остальные страницы админки не ждали
session_write_close();
echo json_encode(mzr_run($id, trim($user['first_name'] . ' ' . $user['last_name'])), JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
