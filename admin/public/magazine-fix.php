<?php
// «Внести правки (ИИ)»: правки клиента к версии макета → точечные изменения черновика (automation-spec п. 4).
// GET ?id=…&v=N — экран: правки клиента, предложение ИИ «было → стало» с галочками, список «вручную».
// POST action=suggest — запросить у модели (до ~2 мин), action=apply (pick[] — номера изменений, rev) — применить.
// Логика — admin/src/magazine-fix.php; запись — mzd_save (копия прежнего в draft-history/, _draft.rev + 1). PHP 7.3.
require_once __DIR__ . '/../src/bootstrap.php';

$user = require_role(array('admin'));
$id = isset($_GET['id']) ? (string) $_GET['id'] : (isset($_POST['id']) ? (string) $_POST['id'] : '');
$v = isset($_GET['v']) ? (int) $_GET['v'] : (isset($_POST['v']) ? (int) $_POST['v'] : 0);
$row = mzn_get($id);
$by = $user ? trim($user['first_name'] . ' ' . $user['last_name']) : '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    csrf_check();
    if (!$row) {
        exit(json_encode(array('ok' => false, 'error' => 'Заявка не найдена.'), JSON_UNESCAPED_UNICODE));
    }
    $action = isset($_POST['action']) ? (string) $_POST['action'] : '';
    if ($action === 'suggest') {
        session_write_close(); // запрос к модели до 3 минут — остальные страницы админки не ждут
        $r = mzf_suggest($id, $v, $by);
        exit(json_encode($r['ok'] ? array('ok' => true) : $r, JSON_UNESCAPED_UNICODE));
    }
    if ($action === 'apply') {
        $picks = isset($_POST['pick']) && is_array($_POST['pick']) ? $_POST['pick'] : array();
        $rev = isset($_POST['rev']) ? (int) $_POST['rev'] : -1;
        exit(json_encode(mzf_apply($id, $v, $picks, $rev, $by), JSON_UNESCAPED_UNICODE));
    }
    exit(json_encode(array('ok' => false, 'error' => 'Неизвестное действие.'), JSON_UNESCAPED_UNICODE));
}

if (!$row) {
    http_response_code(404);
    flash('error', 'Заявка не найдена.');
    redirect('magazines.php');
}
list($ver, $err) = mzf_version($id, $v);
$draft = mzd_get($id);
if (!$ver || !$draft) {
    flash('error', $ver ? 'Черновика нет — правки вносить некуда.' : $err);
    redirect('magazine.php?id=' . urlencode($id) . '#mz-proof');
}
$fix = mzf_get_saved($id, $v);
$rev = mzd_rev($draft);
$d = $ver['decision'];
$entries = mzf_entries((int) $row['order']['pages']);
$labels = mze_rubric_labels();
$edit_url = 'magazine-edit.php?id=' . urlencode($id);

// «было → стало»: общее начало и конец как есть, отличие — выделено
function mzf_diff_html($old, $new) {
    $a = preg_split('//u', $old, -1, PREG_SPLIT_NO_EMPTY);
    $b = preg_split('//u', $new, -1, PREG_SPLIT_NO_EMPTY);
    $p = 0;
    while ($p < count($a) && $p < count($b) && $a[$p] === $b[$p]) {
        $p++;
    }
    $s = 0;
    while ($s < count($a) - $p && $s < count($b) - $p && $a[count($a) - 1 - $s] === $b[count($b) - 1 - $s]) {
        $s++;
    }
    $pre = h(implode('', array_slice($a, 0, $p)));
    $suf = h(implode('', array_slice($a, count($a) - $s)));
    return array(
        $pre . '<del>' . h(implode('', array_slice($a, $p, count($a) - $p - $s))) . '</del>' . $suf,
        $pre . '<ins>' . h(implode('', array_slice($b, $p, count($b) - $p - $s))) . '</ins>' . $suf,
    );
}

render_header('Правки клиента: ' . $row['heroName'], $user, 'magazines');
flash_messages();
?>
<style>
.mzf-table { width:100%; border-collapse:collapse; font-size:14px; }
.mzf-table td, .mzf-table th { border-top:1px solid #e3e8f2; padding:8px 6px; vertical-align:top; text-align:left; }
.mzf-table del { background:#fde2e2; text-decoration:line-through; color:#a1262c; }
.mzf-table ins { background:#dff4e6; text-decoration:none; color:#1e6b3f; }
.mzf-table tr.is-bad td { color:#888; }
.mzf-warn { color:#c8372d; font-weight:600; }
.mzf-edits li { margin-bottom:6px; white-space:pre-wrap; }
</style>
<div class="toolbar">
    <a href="magazine.php?id=<?php echo h(urlencode($id)); ?>#mz-proof" class="btn btn--secondary btn--sm">← Карточка заявки</a>
    <h1 class="h1" style="margin:0 0 0 12px; flex:1 1 auto;">Правки клиента к макету v<?php echo (int) $v; ?>: <?php echo h($row['heroName']); ?></h1>
</div>

<div class="panel">
    <h2>Что написал клиент <span class="dim">(<?php echo h(date('d.m.Y H:i', strtotime($d['at']))); ?>)</span></h2>
    <ul class="mzf-edits">
        <?php foreach ((array) $d['comments'] as $page => $text): $k = mzf_page_key($entries, $page); ?>
        <li><b>Стр. <?php echo h($page); ?></b><?php echo $k !== '' ? ' <span class="dim">(' . h(isset($labels[$k]) ? $labels[$k] : $k) . ')</span>' : ''; ?>: <?php echo h($text); ?></li>
        <?php endforeach; ?>
        <?php if (trim((string) $d['general']) !== ''): ?><li><b>Общее:</b> <?php echo h($d['general']); ?></li><?php endif; ?>
    </ul>
    <p>
        <button type="button" class="btn btn--sm<?php echo $fix ? ' btn--secondary' : ''; ?>" id="mzf-suggest"><?php echo $fix ? 'Запросить у ИИ заново' : 'Разобрать правки (ИИ)'; ?></button>
        <span class="dim">Модель предложит точечные изменения текстов (~1 мин); фото и вёрстку — в список «вручную». Ничего не меняется, пока вы не нажмёте «Применить».</span>
    </p>
    <p id="mzf-status" aria-live="polite"></p>
</div>

<?php if ($fix): $ok_count = count(array_filter($fix['changes'], function ($c) { return $c['ok']; })); ?>
<div class="panel">
    <h2>Изменения в тексте (<?php echo $ok_count; ?>)</h2>
    <p class="dim">Предложено <?php echo h(date('d.m.Y H:i', strtotime($fix['at']))); ?>, <?php echo h($fix['by']); ?>; расход <?php echo h((string) $fix['cost']); ?>.
        <?php if ((int) $fix['rev'] !== $rev): ?><span class="mzf-warn">Черновик с тех пор менялся (правка № <?php echo (int) $fix['rev']; ?> → № <?php echo $rev; ?>): изменения, где прежний текст уже другой, не применятся.</span><?php endif; ?></p>
    <?php if (!empty($fix['applied'])): ?>
    <p><b style="color:#2f8a5b;">Применено <?php echo count($fix['applied']['picked']); ?></b> — <?php echo h(date('d.m.Y H:i', strtotime($fix['applied']['at']))); ?>, <?php echo h($fix['applied']['by']); ?>.</p>
    <?php endif; ?>
    <?php if (!$fix['changes']): ?><p class="dim">ИИ не нашёл, что поменять в тексте.</p><?php else: ?>
    <table class="mzf-table">
        <tr><th></th><th>Где</th><th>Было</th><th>Стало</th><th>Почему</th></tr>
        <?php foreach ($fix['changes'] as $i => $c): list($was, $now) = $c['ok'] ? mzf_diff_html($c['old'], $c['new']) : array(h($c['old']), h($c['new'])); ?>
        <tr class="<?php echo $c['ok'] ? '' : 'is-bad'; ?>">
            <td><?php if ($c['ok']): ?><input type="checkbox" class="mzf-pick" value="<?php echo (int) $i; ?>"<?php echo $c['big'] ? '' : ' checked'; ?> aria-label="Применить изменение <?php echo (int) $i + 1; ?>"><?php endif; ?></td>
            <td><?php echo $c['pages'] !== '' ? 'Стр. ' . h($c['pages']) . '<br>' : ''; ?><span class="dim"><?php echo h($c['label']); ?></span></td>
            <td><?php echo $was; ?></td>
            <td><?php echo $now; ?>
                <?php if ($c['big']): ?><div class="mzf-warn">Поле переписано почти целиком — проверьте, клиент ли это просил (по умолчанию не отмечено).</div><?php endif; ?>
                <?php if (!$c['ok']): ?><div class="mzf-warn">Не применится: <?php echo h($c['reason']); ?>.</div><?php endif; ?></td>
            <td class="dim"><?php echo h($c['why']); ?></td>
        </tr>
        <?php endforeach; ?>
    </table>
    <?php if ($ok_count): ?>
    <p style="margin-top:12px;"><button type="button" class="btn btn--sm" id="mzf-apply">Применить отмеченные</button>
        <span class="dim">Прежний черновик сохранится в «Версиях» редактора.</span></p>
    <?php endif; ?>
    <?php endif; ?>
    <div id="mzf-done" hidden></div>
</div>

<div class="panel">
    <h2>Вручную (<?php echo count($fix['manual']); ?>)</h2>
    <?php if (!$fix['manual']): ?><p class="dim">Нет — все правки текстовые.</p><?php else: ?>
    <p class="dim">Фото, вёрстка, непонятные правки — сделать в редакторе или уточнить у клиента.</p>
    <ul><?php foreach ($fix['manual'] as $m): ?>
        <li><b><?php echo $m['page'] !== '' ? (preg_match('/^[0-9]+$/', $m['page']) ? 'Стр. ' . h($m['page']) : h($m['page'])) . ':' : ''; ?></b> <?php echo h($m['text']); ?><?php echo $m['why'] !== '' ? ' <span class="dim">— ' . h($m['why']) . '</span>' : ''; ?></li>
    <?php endforeach; ?></ul>
    <?php endif; ?>
    <p><a class="btn btn--sm btn--secondary" href="<?php echo h($edit_url); ?>">Открыть в редакторе</a></p>
</div>
<?php endif; ?>

<script>
(function () {
    var token = <?php echo json_encode(csrf_token()); ?>, id = <?php echo json_encode($id); ?>, v = <?php echo (int) $v; ?>, rev = <?php echo (int) $rev; ?>;
    var status = document.getElementById('mzf-status');
    function post(fields) {
        var fd = new FormData();
        fd.append('csrf_token', token);
        fd.append('id', id);
        fd.append('v', String(v));
        Object.keys(fields).forEach(function (k) {
            [].concat(fields[k]).forEach(function (x) { fd.append(k, x); });
        });
        return fetch('magazine-fix.php', { method: 'POST', body: fd, credentials: 'same-origin' })
            .then(function (r) { return r.text(); })
            .then(function (t) { try { return JSON.parse(t); } catch (e) { return { ok: false, error: 'Сервер ответил не JSON (возможно, таймаут): ' + t.slice(0, 200) }; } },
                function () { return { ok: false, error: 'Нет связи с сервером.' }; });
    }
    var sb = document.getElementById('mzf-suggest');
    sb.addEventListener('click', function () {
        if (<?php echo $fix ? 'true' : 'false'; ?> && !confirm('Запросить заново? Текущее предложение заменится новым (расход — ещё один запрос).')) return;
        sb.disabled = true;
        status.textContent = 'ИИ разбирает правки… (до 2 минут)';
        post({ action: 'suggest' }).then(function (j) {
            if (!j.ok) { sb.disabled = false; status.textContent = 'Ошибка: ' + j.error; return; }
            location.reload();
        });
    });
    var ab = document.getElementById('mzf-apply');
    if (ab) ab.addEventListener('click', function () {
        var picks = [].map.call(document.querySelectorAll('.mzf-pick:checked'), function (c) { return c.value; });
        if (!picks.length) { alert('Ничего не отмечено.'); return; }
        if (!confirm('Применить ' + picks.length + ' изм. к черновику? Прежний сохранится в «Версиях».')) return;
        ab.disabled = true;
        post({ action: 'apply', rev: String(rev), 'pick[]': picks }).then(function (j) {
            var box = document.getElementById('mzf-done');
            box.hidden = false;
            box.textContent = '';
            if (!j.ok) { ab.disabled = false; box.className = 'flash flash--error'; box.textContent = 'Не применено: ' + j.error; return; }
            box.className = 'flash flash--success';
            box.appendChild(document.createTextNode('Применено: ' + j.applied + (j.skipped.length ? ', пропущено ' + j.skipped.length + ' (текст уже другой)' : '') + '. Дальше — проверить полосы в редакторе и выложить версию ' + (v + 1) + ': '));
            var code = document.createElement('code');
            code.textContent = 'node tools/magazine-order.js proof ' + id;
            box.appendChild(code);
            box.appendChild(document.createTextNode(' '));
            var a = document.createElement('a');
            a.className = 'btn btn--sm';
            a.href = <?php echo json_encode($edit_url); ?>;
            a.textContent = 'Открыть в редакторе';
            box.appendChild(a);
            [].forEach.call(document.querySelectorAll('.mzf-pick'), function (c) { c.disabled = true; });
        });
    });
})();
</script>
<?php render_footer(); ?>
