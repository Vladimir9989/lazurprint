<?php
// «Собрать черновик (ИИ)» для заявки «Именной журнал»: одна часть за запрос (POST, AJAX со страницы magazine.php).
// Логика — admin/src/magazine-draft.php. Ответ — JSON.
require_once __DIR__ . '/../src/bootstrap.php';

$user = require_role(array('admin')); // как вся карточка заявки: пока только админ
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit(json_encode(array('ok' => false, 'error' => 'Только POST')));
}
csrf_check();
$id = isset($_POST['id']) ? (string) $_POST['id'] : '';
$n = isset($_POST['part']) ? (int) $_POST['part'] : -1;
if (!mzn_valid_id($id)) {
    exit(json_encode(array('ok' => false, 'error' => 'Заявка не найдена.'), JSON_UNESCAPED_UNICODE));
}
// Сессию отпускаем: запрос к модели идёт до 3 минут, остальные страницы админки не должны ждать
session_write_close();
echo json_encode(mzd_run_part($id, $n, trim($user['first_name'] . ' ' . $user['last_name'])), JSON_UNESCAPED_UNICODE);
