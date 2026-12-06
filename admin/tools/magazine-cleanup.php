<?php
// CLI (не веб!): удаление материалов заявок «Именной журнал» по сроку хранения (admin/src/magazine-cleanup.php).
//
//   php admin/tools/magazine-cleanup.php            — --dry-run: только список, ничего не удаляется
//   php admin/tools/magazine-cleanup.php --dry-run  — то же
//   php admin/tools/magazine-cleanup.php --yes      — удалить; запись в magazine/cleanup.log; письмо админу со списком
// Правила: «Выдан»/«Отказ» старше 90 дней с последнего изменения; анкета не до конца — старше 7 дней; остальное не трогаем.
// Запуск раз в сутки — cron (панель NetAngels):
//   php /home/c112136/lazurprint.ru/www/admin/tools/magazine-cleanup.php --yes
// Проверка на хостинге: node admin-remote-exec.js admin/tools/magazine-cleanup.php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/../src/db.php';
require_once __DIR__ . '/../src/mail.php';
require_once __DIR__ . '/../src/magazines.php';
require_once __DIR__ . '/../src/magazine-cleanup.php';

$yes = in_array('--yes', array_slice($argv, 1), true);
if ($yes && in_array('--dry-run', array_slice($argv, 1), true)) {
    fwrite(STDERR, "Укажите что-то одно: --yes или --dry-run\n");
    exit(1);
}
if (mzn_base_dir() === '' || !is_dir(mzn_base_dir())) {
    fwrite(STDERR, "Папка заявок не найдена\n");
    exit(1);
}

$all = mzn_list();
$due = mzc_due_list(time());
echo 'Заявок всего: ', count($all), '. Срок хранения вышел у: ', count($due), $yes ? '' : ' (режим --dry-run, ничего не удаляю)', "\n";
foreach ($all as $row) {
    $r = mzc_rule($row);
    $when = $r ? date('d.m.Y', $r[1]) : '—';
    $mark = $r && $r[1] <= time() ? 'УДАЛИТЬ' : ($r ? 'по расписанию' : 'не трогать');
    echo '  ', $row['id'], '  ', $row['heroName'], '  [', mzn_row_label($row), ']  ', $mark, ($r ? ' (' . $r[0] . ', срок ' . $when . ')' : ''), "\n";
}
if (!$yes || !$due) {
    exit(0);
}

$done = array();
foreach ($due as $d) {
    if (mzc_delete($d['id'], $d['reason'], 'cron')) {
        $done[] = $d;
        echo 'Удалено: ', $d['id'], ' ', $d['name'], "\n";
    } else {
        fwrite(STDERR, 'ОШИБКА удаления: ' . $d['id'] . "\n");
    }
}
if ($done) {
    $body = "Автоудаление материалов заявок «Именной журнал» (срок хранения по согласию):\n\n";
    foreach ($done as $d) {
        $body .= '— ' . $d['id'] . ', ' . $d['name'] . ' (' . $d['status'] . ', ' . $d['reason'] . ")\n";
    }
    $body .= "\nЛокальные копии на компьютере: node tools/magazine-order.js clean-local <номер> --yes\n";
    send_mail(config('admin_email'), 'Именной журнал: удалены материалы заявок (' . count($done) . ')', $body);
}
