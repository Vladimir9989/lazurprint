<?php
// CLI (не веб!): ИИ-проверка черновика «Именного журнала» (automation-spec п. 6). То же, что кнопка
// «Проверить черновик (ИИ)» в карточке заявки. Результат — review.json в папке заявки (виден в карточке и редакторе).
//
//   php admin/tools/magazine-review.php <id>          — проверить и напечатать замечания
//   php admin/tools/magazine-review.php <id> --show   — напечатать сохранённые замечания, без запроса к модели
//   … --json                                          — вывод JSON (для tools/magazine-order.js check --ai)
// На хостинге: node admin-remote-exec.js admin/tools/magazine-review.php <id>
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/../src/db.php';
require_once __DIR__ . '/../src/magazines.php';
require_once __DIR__ . '/../src/magazine-draft.php';
require_once __DIR__ . '/../src/magazine-edit.php';
require_once __DIR__ . '/../src/magazine-fix.php';
require_once __DIR__ . '/../src/magazine-review.php';

$args = array_slice($argv, 1);
$id = isset($args[0]) ? $args[0] : '';
$json = in_array('--json', $args, true);
if (!mzn_get($id)) {
    fwrite(STDERR, "Использование: php magazine-review.php <id> [--show] [--json]\n");
    exit(1);
}
if (!in_array('--show', $args, true)) {
    $r = mzr_run($id, 'CLI');
    if (!$r['ok']) {
        if ($json) {
            echo json_encode($r, JSON_UNESCAPED_UNICODE), "\n";
        } else {
            echo 'ОШИБКА: ', $r['error'], "\n";
        }
        exit(2);
    }
}
$rv = mzr_get($id);
if (!$rv) {
    fwrite(STDERR, "Проверки ещё не было.\n");
    exit(1);
}
if ($json) {
    echo json_encode(array('ok' => true, 'review' => $rv), JSON_UNESCAPED_UNICODE), "\n";
    exit(0);
}
echo 'Проверка ', $rv['at'], ' (черновик правка № ', $rv['rev'], '), расход ', $rv['cost'], ', токены ', $rv['tin'], '/', $rv['tout'], ', ', round($rv['ms'] / 1000), ' с, попыток ', $rv['tries'], "\n";
echo 'Замечаний: ', count($rv['issues']), "\n";
foreach ($rv['issues'] as $n => $it) {
    echo '  ', $n + 1, ') [', $it['type'], '] стр. ', $it['pages'], ', ', $it['where'], (!empty($it['dismissed']) ? ' (не ошибка)' : ''), "\n",
        '     «', $it['quote'], '» — ', $it['problem'], "\n",
        $it['fix'] !== null ? '     исправить: «' . $it['fix'] . '»' . ($it['can_fix'] ? '' : ' (автоматически не применить: ' . ($it['found'] ? 'нельзя' : 'фрагмент не найден') . ')') . "\n" : '';
}
