<?php
// CLI (не веб!): собрать черновик ИИ для заявки «Именной журнал» целиком, без ограничений веб-запроса по времени.
// То же, что кнопка «Собрать черновик (ИИ)» в карточке заявки (admin/src/magazine-draft.php).
//
//   php admin/tools/magazine-draft.php <id заявки>            — все части по порядку (черновик заново)
//   php admin/tools/magazine-draft.php <id> --from N         — дособрать с части N (с 1)
//   php admin/tools/magazine-draft.php --list                — заявки и есть ли черновик
// На хостинге: node admin-remote-exec.js admin/tools/magazine-draft.php <id>
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/../src/db.php';
require_once __DIR__ . '/../src/magazines.php';
require_once __DIR__ . '/../src/magazine-draft.php';

$args = array_slice($argv, 1);
if (!$args) {
    fwrite(STDERR, "Использование: php magazine-draft.php <id> [--from N] | --list\n");
    exit(1);
}
if ($args[0] === '--list') {
    foreach (mzn_list() as $r) {
        echo $r['id'], '  ', $r['heroName'], '  ', (int) $r['order']['pages'], ' стр.  ', mzn_row_label($r), mzd_get($r['id']) ? '  [черновик есть]' : '', "\n";
    }
    exit(0);
}
$id = $args[0];
$row = mzn_get($id);
if (!$row) {
    fwrite(STDERR, "Заявка не найдена: $id\n");
    exit(1);
}
$from = 0;
$i = array_search('--from', $args, true);
if ($i !== false && isset($args[$i + 1])) {
    $from = max(0, (int) $args[$i + 1] - 1);
}
$parts = mzd_parts((int) $row['order']['pages']);
echo 'Заявка ', $id, ' «', $row['heroName'], '», ', (int) $row['order']['pages'], ' стр., частей: ', count($parts), "\n";
$cost = 0;
for ($n = $from; $n < count($parts); $n++) {
    echo 'Часть ', $n + 1, ': ', implode(', ', $parts[$n]), ' … ';
    $r = mzd_run_part($id, $n, 'CLI');
    if (!$r['ok']) {
        echo 'ОШИБКА: ', $r['error'], "\n";
        exit(2);
    }
    $cost += $r['cost'];
    echo 'ок, ', round($r['ms'] / 1000), ' с, ', $r['cost'], ($r['missing'] ? ', НЕ ВЕРНУЛА: ' . implode(', ', $r['missing']) : ''), "\n";
}
$d = mzd_get($id);
echo 'Готово. Расход за запуск: ', round($cost, 4), '. Проверить у клиента: ', count($d['_check']), "\n";
foreach ($d['_check'] as $c) {
    echo '  — ', $c, "\n";
}
