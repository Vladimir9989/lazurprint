<?php
// Редактор текстов черновика «Именного журнала» (docs/magazine/automation-spec.md, п. 3).
// GET — страница; GET action=version&name=… — версия из draft-history/ (JSON);
// POST action=save (draft — JSON всего черновика, rev) | restore (name, rev) — ответ JSON {ok, …}.
// Логика проверки — admin/src/magazine-edit.php, запись — mzd_save() (копия прежнего, _draft.rev + 1). PHP 7.3.
require_once __DIR__ . '/../src/bootstrap.php';

$user = require_role(array('admin')); // как карточка заявки
$id = isset($_GET['id']) ? (string) $_GET['id'] : (isset($_POST['id']) ? (string) $_POST['id'] : '');
$row = mzn_get($id);
$action = isset($_POST['action']) ? (string) $_POST['action'] : (isset($_GET['action']) ? (string) $_GET['action'] : '');

function mze_json($data, $code = 200) {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action !== '') {
    if (!$row) {
        mze_json(array('ok' => false, 'error' => 'Заявка не найдена.'), 404);
    }
    $cur = mzd_get($id);
    if (!$cur) {
        mze_json(array('ok' => false, 'error' => 'Черновика нет.'), 404);
    }
    $by = trim($user['first_name'] . ' ' . $user['last_name']);

    if ($action === 'version' && $_SERVER['REQUEST_METHOD'] === 'GET') {
        $name = isset($_GET['name']) ? (string) $_GET['name'] : '';
        $ver = mze_history_get($id, $name);
        mze_json($ver ? array('ok' => true, 'draft' => $ver) : array('ok' => false, 'error' => 'Версия не найдена.'), $ver ? 200 : 404);
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        mze_json(array('ok' => false, 'error' => 'Только POST'), 405);
    }
    csrf_check();
    $rev = isset($_POST['rev']) ? (int) $_POST['rev'] : -1;

    if ($action === 'save') {
        $raw = isset($_POST['draft']) ? (string) $_POST['draft'] : '';
        list($err, $new) = mze_validate($id, $raw, $cur);
        if ($err !== '') {
            mze_json(array('ok' => false, 'error' => $err));
        }
        $res = mzd_save($id, $new, $rev, array('at' => date('c'), 'by' => $by));
        if (!$res['ok']) {
            mze_json(array('ok' => false, 'error' => $res['error'], 'conflict' => !empty($res['conflict'])));
        }
        mze_json(array('ok' => true, 'rev' => $res['rev'], 'saved_at' => date('H:i'), 'history' => mze_history($id), 'check' => $new['_check']));
    }
    if ($action === 'restore') {
        $name = isset($_POST['name']) ? (string) $_POST['name'] : '';
        $ver = mze_history_get($id, $name);
        if (!$ver) {
            mze_json(array('ok' => false, 'error' => 'Версия не найдена.'));
        }
        $res = mzd_save($id, $ver, $rev, array('at' => date('c'), 'by' => $by . ' (вернул версию ' . substr($name, 6, 15) . ')'));
        mze_json($res['ok'] ? array('ok' => true, 'rev' => $res['rev']) : array('ok' => false, 'error' => $res['error'], 'conflict' => !empty($res['conflict'])));
    }
    mze_json(array('ok' => false, 'error' => 'Неизвестное действие.'), 400);
}

if (!$row) {
    http_response_code(404);
    flash('error', 'Заявка не найдена.');
    redirect('magazines.php');
}
$draft = mzd_get($id);
if (!$draft) {
    flash('error', 'Черновика ещё нет — сначала «Собрать черновик (ИИ)».');
    redirect('magazine.php?id=' . urlencode($id) . '#mz-draft');
}

$data = mzn_data();
$pages = (int) $row['order']['pages'];
$map = isset($data['pageMaps'][(string) $pages]) ? $data['pageMaps'][(string) $pages] : $data['pageMaps']['16'];
$roles = array();
foreach ($data['photoRoles'] as $r) {
    $roles[$r['id']] = $r;
}
$photos = array();
foreach (mze_photo_paths($id) as $path => $p) {
    $role = isset($roles[$p['role']]) ? $roles[$p['role']] : null;
    $photos[] = array(
        'path' => $path,
        'url' => 'magazine-file.php?id=' . rawurlencode($id) . '&f=photo&n=' . rawurlencode(basename($p['file'])),
        'role' => $role ? $role['title'] : $p['role'],
        'caption' => (string) $p['caption'],
        'cover' => !empty($p['cover']),
        'size' => isset($p['w'], $p['h']) ? (int) $p['w'] . '×' . (int) $p['h'] : '',
        'small' => $role && isset($p['w'], $p['h'], $role['minPx']) && max($p['w'], $p['h']) < (int) $role['minPx'],
    );
}
// Шаблон полос — с сайта (тот же, что в печати). На хостинге admin/ лежит в www/, локально — рядом с src/resources/
$asset_v = function ($name) {
    foreach (array('/' . $name, '/src/resources/' . $name) as $rel) {
        $f = dirname(__DIR__, 2) . $rel;
        if (is_file($f)) {
            return (int) filemtime($f);
        }
    }
    return 0;
};
$cfg = array(
    'id' => $id,
    'rev' => mzd_rev($draft),
    'pages' => $pages,
    'map' => $map,
    'draft' => $draft,
    'sample' => mzd_sample(),
    'photos' => $photos,
    'coverStyles' => $data['coverStyles'],
    'rubricLabels' => mze_rubric_labels(),
    'fieldLabels' => mze_field_labels(),
    'history' => mze_history($id),
    'csrf' => csrf_token(),
    'siteCss' => '/magazine-pages.css?v=' . $asset_v('magazine-pages.css'),
    'edited' => isset($draft['_draft']['edited']) ? $draft['_draft']['edited'] : null,
    'review' => mzr_get($id),          // замечания ИИ-проверки (п. 6): подсветка и «Применить исправление»
    'reviewTypes' => MZR_TYPES,
    'coverKeys' => mzf_cover_keys(),
);

render_header('Тексты: ' . $row['heroName'], $user, 'magazines');
?>
<link rel="stylesheet" href="assets/magazine-edit.css?v=<?php echo (int) @filemtime(__DIR__ . '/assets/magazine-edit.css'); ?>">
<?php flash_messages(); ?>
<div class="mze-top">
    <a href="magazine.php?id=<?php echo h(urlencode($id)); ?>#mz-draft" class="btn btn--secondary btn--sm">← Карточка заявки</a>
    <h1 class="h1">Тексты журнала: <?php echo h($row['heroName']); ?> <span class="dim">· <?php echo $pages; ?> стр.</span></h1>
    <span id="mze-state" class="mze-state" aria-live="polite"></span>
    <button type="button" class="btn btn--secondary btn--sm" id="mze-history-btn">Версии</button>
    <button type="button" class="btn btn--sm" id="mze-save" title="Ctrl+S">Сохранить</button>
</div>
<div id="mze-banner" class="mze-banner" hidden></div>
<div id="mze-history" class="mze-history" hidden></div>
<div class="mze" id="mze">
    <nav class="mze-list" id="mze-list" aria-label="Рубрики номера"></nav>
    <section class="mze-form" id="mze-form"></section>
    <section class="mze-preview" id="mze-preview">
        <div class="mze-preview__bar">
            <span id="mze-preview-title" class="dim"></span>
            <span class="mze-preview__opts">
                <label class="mze-check"><input type="checkbox" id="mze-wide"> по ширине</label>
                <label class="mze-check"><input type="checkbox" id="mze-guides"> поля обреза</label>
            </span>
        </div>
        <div id="mze-preview-box"></div>
    </section>
</div>
<div class="panel mze-checks" id="mze-checks"></div>
<p class="dim">Превью рисует тот же шаблон, что печать и макет по ссылке. Сохранённое сразу видно исполнителю:
    <code>node tools/magazine-order.js proof <?php echo h($id); ?></code> выложит макет с вашими правками.</p>
<script type="application/json" id="mze-data"><?php echo json_encode($cfg, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE); ?></script>
<script src="/magazine-pages.js?v=<?php echo $asset_v('magazine-pages.js'); ?>"></script>
<script src="assets/magazine-edit.js?v=<?php echo (int) @filemtime(__DIR__ . '/assets/magazine-edit.js'); ?>"></script>
<?php render_footer(); ?>
