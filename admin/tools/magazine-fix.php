<?php
// CLI (не веб!): «Внести правки (ИИ)» — правки клиента к версии макета → изменения черновика (automation-spec п. 4).
// То же, что экран admin/public/magazine-fix.php.
//
//   php admin/tools/magazine-fix.php <id>                 — разобрать правки последней версии с правками, показать
//   php admin/tools/magazine-fix.php <id> --v N           — правки версии N
//   php admin/tools/magazine-fix.php <id> [--v N] --show  — показать сохранённое предложение, без запроса к модели
//   php admin/tools/magazine-fix.php <id> [--v N] --apply — применить сохранённое предложение (кроме «переписано целиком»)
// На хостинге: node admin-remote-exec.js admin/tools/magazine-fix.php <id> …
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/../src/db.php';
require_once __DIR__ . '/../src/magazines.php';
require_once __DIR__ . '/../src/magazine-draft.php';
require_once __DIR__ . '/../src/magazine-edit.php';
require_once __DIR__ . '/../src/magazine-fix.php';

$args = array_slice($argv, 1);
$id = isset($args[0]) ? $args[0] : '';
$row = mzn_get($id);
if (!$row) {
    fwrite(STDERR, "Использование: php magazine-fix.php <id> [--v N] [--show|--apply]\n");
    exit(1);
}
$v = 0;
$i = array_search('--v', $args, true);
if ($i !== false && isset($args[$i + 1])) {
    $v = (int) $args[$i + 1];
} else {
    $proof = mzn_proof($id);
    foreach ($proof ? $proof['versions'] : array() as $ver) {
        if (!empty($ver['decision']) && $ver['decision']['type'] === 'changes') {
            $v = (int) $ver['v'];
        }
    }
}
if (!$v) {
    fwrite(STDERR, "У заявки нет версии макета с правками клиента.\n");
    exit(1);
}
if (in_array('--apply', $args, true)) {
    $fix = mzf_get_saved($id, $v);
    if (!$fix) {
        fwrite(STDERR, "Предложения нет — сначала без --apply.\n");
        exit(1);
    }
    $picks = array();
    foreach ($fix['changes'] as $n => $c) {
        if ($c['ok'] && !$c['big']) {
            $picks[] = $n;
        }
    }
    $r = mzf_apply($id, $v, $picks, null, 'CLI');
    echo $r['ok'] ? 'Применено: ' . $r['applied'] . ', пропущено: ' . count($r['skipped']) . ', правка черновика № ' . $r['rev'] . "\n" : 'ОШИБКА: ' . $r['error'] . "\n";
    exit($r['ok'] ? 0 : 2);
}
if (!in_array('--show', $args, true)) {
    echo 'Заявка ', $id, ' «', $row['heroName'], '», правки к макету v', $v, ' … ';
    $r = mzf_suggest($id, $v, 'CLI');
    if (!$r['ok']) {
        echo 'ОШИБКА: ', $r['error'], "\n";
        exit(2);
    }
    echo "ок\n";
}
$fix = mzf_get_saved($id, $v);
if (!$fix) {
    fwrite(STDERR, "Предложения нет.\n");
    exit(1);
}
echo 'Предложено ', $fix['at'], ', расход ', $fix['cost'], ', токены ', $fix['tin'], '/', $fix['tout'], ', ', round($fix['ms'] / 1000), ' с, попыток ', $fix['tries'], "\n";
echo "\nИзменения (", count($fix['changes']), "):\n";
foreach ($fix['changes'] as $n => $c) {
    echo '  ', $n + 1, ') ', $c['ok'] ? ($c['big'] ? '[переписано целиком] ' : '') : '[НЕ ПРИМЕНИТСЯ: ' . $c['reason'] . '] ',
        'стр. ', $c['pages'], ', ', $c['label'], ' (', $c['rubric'], ($c['path'] !== '' ? '.' . $c['path'] : ''), ")\n",
        '     было:  ', $c['old'], "\n     стало: ", $c['new'], "\n     почему: ", $c['why'], "\n";
}
echo "\nВручную (", count($fix['manual']), "):\n";
foreach ($fix['manual'] as $m) {
    echo '  — ', $m['page'] !== '' ? $m['page'] . ': ' : '', $m['text'], $m['why'] !== '' ? ' (' . $m['why'] . ')' : '', "\n";
}
if (!empty($fix['applied'])) {
    echo "\nУже применено ", count($fix['applied']['picked']), ' — ', $fix['applied']['at'], "\n";
}
