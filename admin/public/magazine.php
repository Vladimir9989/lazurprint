<?php
require_once __DIR__ . '/../src/bootstrap.php';

$user = require_role(array('admin')); // пока услуга скрыта — только админ; менеджерам открыть вместе с запуском (этап 8)
$is_viewer = $user['role'] === 'viewer'; // руководитель: только просмотр
$id = isset($_GET['id']) ? (string) $_GET['id'] : (isset($_POST['id']) ? (string) $_POST['id'] : '');
$row = mzn_get($id);
if (!$row) {
    http_response_code(404);
    flash('error', 'Заявка не найдена.');
    redirect('magazines.php');
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if ($is_viewer) {
        http_response_code(403);
        exit('Недостаточно прав');
    }
    csrf_check();
    if (isset($_POST['make_more_key'])) {
        if ($row['status'] === 'sent' && mzn_make_more_key($id)) {
            flash('success', 'Ссылка для догрузки фото создана.');
        } else {
            flash('error', 'Не удалось создать ссылку.');
        }
        redirect('magazine.php?id=' . urlencode($id) . '#mz-more');
    }
    if (isset($_POST['save_questions'])) {
        // вопросы редактора клиенту (п. 5): сохранить / сохранить и показать клиенту / добавить вопросы из «Проверить у клиента»
        $mode = (string) $_POST['save_questions'];
        $q_text = isset($_POST['q_text']) && is_array($_POST['q_text']) ? $_POST['q_text'] : array();
        $q_del = isset($_POST['q_del']) && is_array($_POST['q_del']) ? $_POST['q_del'] : array();
        $q_new = isset($_POST['q_new']) && is_array($_POST['q_new']) ? $_POST['q_new'] : array();
        if ($mode === 'import') {
            $have = array();
            foreach (mzn_questions($id) as $it) {
                $have[] = $it['text'];
            }
            $d = mzd_get($id);
            foreach ($d && !empty($d['_check']) ? $d['_check'] : array() as $c) {
                if (is_string($c) && !in_array(trim($c), $have, true) && !in_array(trim($c), $q_new, true)) {
                    $q_new[] = $c;
                }
            }
        }
        if (mzn_questions_save($id, $q_text, $q_del, $q_new, $mode === 'show')) {
            flash('success', $mode === 'show' ? 'Сохранено. Вопросы видны клиенту на его странице.' : 'Вопросы сохранены.');
        } else {
            flash('error', 'Не удалось сохранить вопросы.');
        }
        redirect('magazine.php?id=' . urlencode($id) . '#mz-questions');
    }
    if (isset($_POST['delete_now'])) {
        // отзыв согласия: удалить все материалы заявки сразу (запись в magazine/cleanup.log)
        if (trim((string) (isset($_POST['confirm_id']) ? $_POST['confirm_id'] : '')) !== $id) {
            flash('error', 'Номер заявки введён неверно — ничего не удалено.');
            redirect('magazine.php?id=' . urlencode($id) . '#mz-delete');
        }
        if (mzc_delete($id, 'удалено вручную (отзыв согласия или по решению)', trim($user['first_name'] . ' ' . $user['last_name']))) {
            flash('success', 'Материалы заявки удалены. Не забудьте локальную папку: node tools/magazine-order.js clean-local ' . $id . ' --yes');
            redirect('magazines.php');
        }
        flash('error', 'Не удалось удалить материалы.');
        redirect('magazine.php?id=' . urlencode($id) . '#mz-delete');
    }
    $name = trim($user['first_name'] . ' ' . $user['last_name']);
    if (mzn_set_admin($id, isset($_POST['status']) ? (string) $_POST['status'] : '', trim((string) (isset($_POST['note']) ? $_POST['note'] : '')), $name)) {
        flash('success', 'Сохранено.');
    } else {
        flash('error', 'Не удалось сохранить.');
    }
    redirect('magazine.php?id=' . urlencode($id));
}

$dir = mzn_base_dir() . '/' . $id;
$anketa = mzn_read_json($dir . '/anketa.json');
$anketa = $anketa ? $anketa : array('photoLater' => array(), 'coverStyle' => '', 'birthYear' => '', 'city' => '');
$sections = mzn_read_json($dir . '/sections.json');
$sections = $sections ? $sections : array();
$photos = mzn_photos($id);
$data = mzn_data();
$statuses = mzn_statuses();
$o = $row['order'];
$file_url = 'magazine-file.php?id=' . urlencode($id);

render_header('Журнал: ' . $row['heroName'], $user, 'magazines');
flash_messages();
?>

<div class="toolbar">
    <a href="magazines.php" class="btn btn--secondary btn--sm">← Все заявки</a>
    <h1 class="h1" style="margin:0 0 0 12px; flex:1 1 auto;">Журнал: <?php echo h($row['heroName']); ?></h1>
</div>

<?php if ($row['status'] === 'uploading'): ?>
<div class="flash flash--error">Заявка не дошла до конца: загружено фото <?php echo (int) $row['photos_received']; ?> из <?php echo (int) $row['photos_expected']; ?>. Клиент мог закрыть страницу; можно позвонить и уточнить.</div>
<?php endif; ?>

<div class="panel">
    <h2>Заказчик — это сюрприз, звоним только ему</h2>
    <p><b><?php echo h($row['contacts']['name']); ?></b>, <?php echo h($row['contacts']['phone']); ?><?php echo $row['contacts']['email'] !== '' ? ', ' . h($row['contacts']['email']) : ''; ?></p>
    <p><b>Как связаться:</b> <?php echo h($row['contacts']['contactWayLabel']); ?></p>
    <p><b>Кем приходится герою:</b> <?php echo h($row['giverRole'] !== '' ? $row['giverRole'] : '—'); ?></p>
    <p><b>Показать как пример:</b> <?php echo !empty($row['showAsExample']) ? 'разрешил(а)' : 'нет'; ?></p>
</div>

<div class="panel">
    <h2>Заказ</h2>
    <p><b>Тема:</b> <?php echo h($row['themeTitle']); ?>. <b>Год рождения героя:</b> <?php echo h($anketa['birthYear'] !== '' ? $anketa['birthYear'] : '—'); ?>. <b>Обложка:</b> <?php echo h(mzn_label('coverStyles', $anketa['coverStyle'])); ?></p>
    <p><b>Нужен к:</b> <?php echo $row['needBy'] !== '' ? h(date('d.m.Y', strtotime($row['needBy']))) : 'не указано'; ?><?php echo $anketa['city'] !== '' ? ', город ' . h($anketa['city']) : ''; ?></p>
    <p><b>Объём:</b> <?php echo (int) $o['pages']; ?> стр., <?php echo (int) $o['copies']; ?> экз.<?php echo $o['urgent'] ? ', <b>срочно</b>' : ''; ?>
        <b>Цена по прайсу:</b> <?php echo number_format($o['price'], 0, ',', ' '); ?> ₽</p>
    <p><b>Получение:</b> <?php echo h(mzn_label('delivery', $o['delivery'])); ?><?php echo $o['delivery'] === 'cdek' ? ': ' . h($o['cdekCity']) . ($o['cdekPoint'] !== '' ? ', ' . h($o['cdekPoint']) : '') : ''; ?></p>
    <?php if ($o['upsells']): ?>
    <p><b>К подарку:</b> <?php echo h(implode(', ', array_map(function ($u) { return mzn_label('upsells', $u); }, $o['upsells']))); ?></p>
    <?php endif; ?>
    <?php if ($o['comment'] !== ''): ?><p><b>Комментарий:</b> <?php echo h($o['comment']); ?></p><?php endif; ?>
    <p><b>Получена:</b> <?php echo h(date('d.m.Y H:i', strtotime($row['created']))); ?></p>
</div>

<div class="panel">
    <h2>Работа с заявкой</h2>
    <form method="post" class="form-grid">
        <?php echo csrf_field(); ?>
        <input type="hidden" name="id" value="<?php echo h($id); ?>">
        <div class="field"><label for="mz-status">Статус</label>
            <select id="mz-status" name="status"<?php echo $is_viewer ? ' disabled' : ''; ?>>
                <?php foreach ($statuses as $k => $label): ?>
                <option value="<?php echo h($k); ?>"<?php echo $row['admin']['status'] === $k ? ' selected' : ''; ?>><?php echo h($label); ?></option>
                <?php endforeach; ?>
            </select></div>
        <div class="field"><label for="mz-note">Заметка</label>
            <textarea id="mz-note" name="note" rows="3"<?php echo $is_viewer ? ' disabled' : ''; ?>><?php echo h($row['admin']['note']); ?></textarea></div>
        <?php if (!$is_viewer): ?><div><button type="submit" class="btn btn--sm">Сохранить</button></div><?php endif; ?>
        <?php if ($row['admin']['updated'] !== ''): ?><div class="dim">Изменено: <?php echo h(date('d.m.Y H:i', strtotime($row['admin']['updated']))); ?>, <?php echo h($row['admin']['by']); ?></div><?php endif; ?>
    </form>
</div>

<?php if (!$is_viewer): $del_ts = mzc_due_ts($row); ?>
<div class="panel" id="mz-delete">
    <h2>Удаление материалов</h2>
    <?php if ($del_ts): $soon = $del_ts - time() < 7 * 86400; ?>
    <p<?php echo $soon ? ' style="color:#c8372d;"' : ' class="dim"'; ?>>Материалы будут удалены автоматически <b><?php echo h(date('d.m.Y', $del_ts)); ?></b><?php echo $soon ? ' — осталось меньше недели; если нужно сохранить, смените статус' : ''; ?>.</p>
    <?php else: ?>
    <p class="dim">По согласию материалы хранятся, пока готовим и печатаем журнал, и ещё 90 дней после выдачи или отказа (статус «Выдан» / «Отказ»), затем удаляются сами.</p>
    <?php endif; ?>
    <details>
        <summary>Удалить материалы сейчас (отзыв согласия — не позднее 10 рабочих дней)</summary>
        <form method="post" style="margin-top:8px;" onsubmit="return confirm('Удалить анкету, ответы, фото, черновик и макет без возможности восстановления?');">
            <?php echo csrf_field(); ?>
            <input type="hidden" name="id" value="<?php echo h($id); ?>">
            <input type="hidden" name="delete_now" value="1">
            <p class="dim">Удаляется вся папка заявки. Чтобы подтвердить, введите номер заявки: <code><?php echo h($id); ?></code></p>
            <input type="text" name="confirm_id" autocomplete="off" style="width:280px;">
            <button type="submit" class="btn btn--sm btn--secondary">Удалить навсегда</button>
        </form>
    </details>
</div>
<?php endif; ?>

<div class="panel">
    <h2>Файлы</h2>
    <p>
        <a class="btn btn--sm" href="<?php echo h($file_url); ?>&amp;f=answers">Ответы (Word)</a>
        <a class="btn btn--sm btn--secondary" href="<?php echo h($file_url); ?>&amp;f=zip">Всё для вёрстки (ZIP: фото по ролям + JSON)</a>
    </p>
</div>

<?php $proof = mzn_proof($id); ?>
<div class="panel" id="mz-proof">
    <h2>Макет по ссылке</h2>
    <?php if (!$proof): ?>
    <p class="dim">Макета ещё нет. Выкладывает исполнитель одной командой: <code>node tools/magazine-proof.js --order <?php echo h($id); ?></code> —
        страницы картинками с водяным знаком; статус станет «Макет у клиента», ссылка появится здесь.</p>
    <?php else: $proof_link = mzn_proof_link($id, $proof); $rounds = 0; ?>
    <p style="display:flex; gap:8px; flex-wrap:wrap;">
        <input type="text" readonly value="<?php echo h($proof_link); ?>" style="flex:1 1 420px;" onfocus="this.select()" id="mz-proof-link">
        <button type="button" class="btn btn--sm btn--secondary" onclick="var i=document.getElementById('mz-proof-link');i.select();(navigator.clipboard?navigator.clipboard.writeText(i.value):Promise.reject()).then(function(){},function(){document.execCommand('copy');});this.textContent='Скопировано';">Скопировать</button>
        <a class="btn btn--sm btn--secondary" href="<?php echo h($proof_link); ?>" target="_blank" rel="noopener noreferrer">Открыть как клиент</a>
    </p>
    <?php foreach (array_reverse($proof['versions']) as $ver): $d = isset($ver['decision']) ? $ver['decision'] : null; ?>
    <h3>Версия <?php echo (int) $ver['v']; ?> — <?php echo h(date('d.m.Y H:i', strtotime($ver['created']))); ?>, <?php echo count($ver['pages']); ?> картинок</h3>
    <?php if (!$d): ?>
    <p class="dim">Клиент ещё не ответил.</p>
    <?php elseif ($d['type'] === 'approve'): ?>
    <p><b style="color:#2f8a5b;">Согласован</b> <?php echo h(date('d.m.Y H:i', strtotime($d['at']))); ?></p>
    <?php else: ?>
    <p><b style="color:#c8372d;">Правки</b> <?php echo h(date('d.m.Y H:i', strtotime($d['at']))); ?></p>
    <?php endif; ?>
    <?php if ($d && $d['type'] === 'changes' && !$is_viewer): $fx = mzf_get_saved($id, (int) $ver['v']); ?>
    <p><a class="btn btn--sm" href="magazine-fix.php?id=<?php echo h(urlencode($id)); ?>&amp;v=<?php echo (int) $ver['v']; ?>">Внести правки (ИИ)</a>
        <span class="dim"><?php echo !$fx ? 'ИИ разберёт правки в точечные изменения текста — вы отметите, что применить.' : (!empty($fx['applied']) ? 'Применено ' . count($fx['applied']['picked']) . ' изм. ' . h(date('d.m H:i', strtotime($fx['applied']['at']))) . '.' : 'Разобрано ИИ, ещё не применено.'); ?></span></p>
    <?php endif; ?>
    <?php if ($d): ?>
    <ul>
        <?php foreach ((array) $d['comments'] as $page => $text): ?><li><b>Стр. <?php echo h($page); ?>:</b> <span style="white-space:pre-wrap;"><?php echo h($text); ?></span></li><?php endforeach; ?>
        <?php if ($d['general'] !== ''): ?><li><b>Общее:</b> <span style="white-space:pre-wrap;"><?php echo h($d['general']); ?></span></li><?php endif; ?>
    </ul>
    <?php endif; ?>
    <?php endforeach; ?>
    <?php
    foreach ($proof['versions'] as $ver) {
        if (!empty($ver['decision']) && $ver['decision']['type'] === 'changes') {
            $rounds++;
        }
    }
    ?>
    <p class="dim">Кругов правок: <?php echo $rounds; ?> (в цену входят 2). Новая версия — тем же <code>magazine-proof.js</code>, ссылка не меняется.</p>
    <?php endif; ?>
</div>

<?php if ($row['status'] === 'sent'): $more_link = mzn_more_link($row); ?>
<div class="panel" id="mz-more">
    <h2>Догрузка фото заказчиком</h2>
    <?php if ($more_link !== ''): ?>
    <p class="dim">Личная ссылка заявки: по ней можно только добавить фото. Заказчик получил её на экране «Готово»<?php echo $row['contacts']['email'] !== '' ? ' и письмом' : ''; ?>.
        Можно переслать в мессенджер. Работает, пока статус не «Напечатан», «Выдан» или «Отказ». О догрузке придёт письмо.</p>
    <p style="display:flex; gap:8px; flex-wrap:wrap;">
        <input type="text" readonly value="<?php echo h($more_link); ?>" style="flex:1 1 420px;" onfocus="this.select()" id="mz-more-link">
        <button type="button" class="btn btn--sm btn--secondary" onclick="var i=document.getElementById('mz-more-link');i.select();(navigator.clipboard?navigator.clipboard.writeText(i.value):Promise.reject()).then(function(){},function(){document.execCommand('copy');});this.textContent='Скопировано';">Скопировать</button>
    </p>
    <?php elseif (!$is_viewer): ?>
    <p class="dim">Заявка отправлена до появления догрузки — ссылки у неё нет.</p>
    <form method="post"><?php echo csrf_field(); ?><input type="hidden" name="id" value="<?php echo h($id); ?>">
        <button type="submit" name="make_more_key" value="1" class="btn btn--sm">Создать ссылку для догрузки фото</button></form>
    <?php endif; ?>
</div>
<?php endif; ?>

<?php
$draft = mzd_get($id);
$draft_parts = mzd_parts((int) $o['pages']);
$draft_done = $draft ? count($draft['_draft']['done']) : 0;
$draft_next = 0;
if ($draft) {
    while (isset($draft['_draft']['done'][(string) $draft_next])) {
        $draft_next++;
    }
}
$labels = mze_rubric_labels();
?>
<div class="panel" id="mz-draft">
    <h2>Черновик текстов (ИИ)</h2>
    <p class="dim">Модель пишет тексты всех рубрик номера на <?php echo (int) $o['pages']; ?> полос по ответам и фото — сразу в формате вёрстки.
        Собирается по частям (<?php echo count($draft_parts); ?>), каждая — до 1–2 минут. Факты только из анкеты; сомнительное — в списке «Проверить у клиента».</p>
    <?php if ($draft): ?>
    <p><b><?php echo $draft_done >= count($draft_parts) ? 'Готов' : 'Собран частично: ' . $draft_done . ' из ' . count($draft_parts); ?></b>
        — <?php echo h(date('d.m.Y H:i', strtotime(isset($draft['_draft']['updated']) ? $draft['_draft']['updated'] : $draft['_draft']['created']))); ?>,
        <?php echo h($draft['_draft']['by']); ?>. Расход по routerai: <?php echo h((string) $draft['_draft']['cost']); ?>.</p>
    <?php if (!empty($draft['_draft']['edited'])): ?>
    <p><b>Правлен вручную</b> <?php echo h(date('d.m.Y H:i', strtotime($draft['_draft']['edited']['at']))); ?>, <?php echo h($draft['_draft']['edited']['by']); ?>.</p>
    <?php endif; ?>
    <p><?php if (!$is_viewer): ?><a class="btn btn--sm" href="magazine-edit.php?id=<?php echo h(urlencode($id)); ?>">Редактировать тексты</a><?php endif; ?>
        <a class="btn btn--sm btn--secondary" href="<?php echo h($file_url); ?>&amp;f=draft">Скачать черновик (draft.json)</a>
        <span class="dim">Редактор показывает полосу как в печати. Макет с правками: <code>node tools/magazine-order.js proof <?php echo h($id); ?></code></span></p>
    <?php if (!empty($draft['_check'])): ?>
    <h3>Проверить у клиента</h3>
    <ul><?php foreach ($draft['_check'] as $c): ?><li><?php echo h($c); ?></li><?php endforeach; ?></ul>
    <?php endif; ?>
    <?php $review = mzr_get($id); $rv_entries = mzf_entries((int) $o['pages']); ?>
    <h3>ИИ-проверка</h3>
    <?php if (!$review): ?>
    <p class="dim">Вторая модель сверит тексты с анкетой: факты не из анкеты, имена и даты, обидные шутки, опечатки (~1–2 мин). Замечания — здесь и в редакторе, с кнопкой «Применить исправление».</p>
    <?php else:
        // сверка с текущим черновиком: замечание, чьего фрагмента в тексте уже нет, считается исправленным
        $open = array();
        $fixed = 0;
        foreach ($review['issues'] as $it) {
            $was_found = !empty($it['found']);
            $it = mzr_locate($draft, $it, $rv_entries);
            if (!empty($it['dismissed'])) {
                continue;
            }
            if ($it['found'] || !$was_found) { // фрагмент на месте или модель процитировала неточно — замечание открыто
                $open[] = $it;
            } else {
                $fixed++;
            }
        }
        $hidden = count($review['issues']) - count($open) - $fixed;
    ?>
    <p><b>Замечаний: <?php echo count($open); ?></b><?php echo $fixed || $hidden ? ' <span class="dim">(' . implode(', ', array_filter(array($fixed ? 'исправлено ' . $fixed : '', $hidden ? '«не ошибка» ' . $hidden : ''))) . ')</span>' : ''; ?>
        — <?php echo h(date('d.m.Y H:i', strtotime($review['at']))); ?>, <?php echo h($review['by']); ?>, расход <?php echo h((string) $review['cost']); ?>.
        <?php if ((int) $review['rev'] !== mzd_rev($draft)): ?><span class="dim">Черновик с тех пор правили — часть замечаний может быть уже исправлена.</span><?php endif; ?></p>
    <?php if ($open): ?>
    <ul><?php foreach ($open as $it): $at = -1; foreach ($rv_entries as $e) { if ($e['key'] === $it['rubric']) { $at = $e['idx']; break; } } ?>
        <li><b><?php echo h(array_key_exists($it['type'], MZR_TYPES) ? MZR_TYPES[$it['type']] : $it['type']); ?></b>
            <?php echo $it['pages'] !== '' ? 'стр. ' . h($it['pages']) . ', ' : ''; ?><span class="dim"><?php echo h($it['where']); ?></span>:
            «<?php echo h($it['quote']); ?>» — <?php echo h($it['problem']); ?><?php echo $it['fix'] !== null ? ' <span class="dim">Исправить: «' . h($it['fix']) . '»</span>' : ''; ?>
            <?php if (!$is_viewer): ?><a href="magazine-edit.php?id=<?php echo h(urlencode($id)); ?>#r<?php echo max(0, $at); ?>">в редакторе →</a><?php endif; ?></li>
    <?php endforeach; ?></ul>
    <?php endif; ?>
    <?php endif; ?>
    <?php if (!$is_viewer): ?>
    <p><button type="button" class="btn btn--sm btn--secondary" id="mz-review-run"><?php echo $review ? 'Проверить заново (ИИ)' : 'Проверить черновик (ИИ)'; ?></button>
        <span id="mz-review-status" aria-live="polite" class="dim"></span></p>
    <script>
    (function () {
        var b = document.getElementById('mz-review-run'), st = document.getElementById('mz-review-status');
        b.addEventListener('click', function () {
            b.disabled = true;
            st.textContent = 'Модель читает анкету и черновик… (до 2 минут)';
            var fd = new FormData();
            fd.append('csrf_token', <?php echo json_encode(csrf_token()); ?>);
            fd.append('id', <?php echo json_encode($id); ?>);
            fd.append('action', 'run');
            fetch('magazine-review.php', { method: 'POST', body: fd, credentials: 'same-origin' })
                .then(function (r) { return r.text(); })
                .then(function (t) {
                    var j; try { j = JSON.parse(t); } catch (e) { j = { ok: false, error: 'Сервер ответил не JSON (возможно, таймаут): ' + t.slice(0, 200) }; }
                    if (!j.ok) { b.disabled = false; st.textContent = 'Ошибка: ' + j.error; return; }
                    location.hash = 'mz-draft';
                    location.reload();
                }, function () { b.disabled = false; st.textContent = 'Нет связи с сервером.'; });
        });
    })();
    </script>
    <?php endif; ?>
    <h3>Тексты по рубрикам</h3>
    <?php foreach (mzd_keys((int) $o['pages']) as $k): if (!isset($draft[$k])) { continue; } ?>
    <details style="margin-bottom:6px;"><summary><?php echo h(isset($labels[$k]) ? $labels[$k] : $k); ?><?php echo !empty($draft[$k]['empty']) ? ' — <b>нет материала</b>' : ''; ?></summary>
        <pre style="white-space:pre-wrap; font-size:13px; background:#f6f8fc; padding:10px; border-radius:8px;"><?php echo h(json_encode($draft[$k], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)); ?></pre>
    </details>
    <?php endforeach; ?>
    <?php endif; ?>
    <?php if (!$is_viewer && $row['status'] !== 'uploading'): ?>
    <p style="margin-top:12px;">
        <button type="button" class="btn btn--sm" data-mzd-start="0"><?php echo $draft ? 'Собрать заново' : 'Собрать черновик (ИИ)'; ?></button>
        <?php if ($draft && $draft_next < count($draft_parts)): ?>
        <button type="button" class="btn btn--sm btn--secondary" data-mzd-start="<?php echo (int) $draft_next; ?>">Дособрать с части <?php echo (int) $draft_next + 1; ?></button>
        <?php endif; ?>
    </p>
    <p id="mz-draft-status" aria-live="polite"></p>
    <script>
    (function () {
        var box = document.getElementById('mz-draft');
        var status = document.getElementById('mz-draft-status');
        var parts = <?php echo json_encode(array_map(function ($p) use ($labels) {
            return implode(', ', array_map(function ($k) use ($labels) { return isset($labels[$k]) ? $labels[$k] : $k; }, $p));
        }, $draft_parts), JSON_UNESCAPED_UNICODE); ?>;
        var token = <?php echo json_encode(csrf_token()); ?>;
        var id = <?php echo json_encode($id); ?>;
        var busy = false;
        function run(n) {
            if (n >= parts.length) { status.textContent = 'Готово. Обновляю страницу…'; location.reload(); return; }
            status.textContent = 'Часть ' + (n + 1) + ' из ' + parts.length + ': ' + parts[n] + '… (до 2 минут)';
            var fd = new FormData();
            fd.append('csrf_token', token);
            fd.append('id', id);
            fd.append('part', String(n));
            fetch('magazine-draft.php', { method: 'POST', body: fd, credentials: 'same-origin' })
                .then(function (r) { return r.text(); })
                .then(function (t) {
                    var j = null;
                    try { j = JSON.parse(t); } catch (e) { j = { ok: false, error: 'Сервер ответил не JSON (возможно, таймаут): ' + t.slice(0, 200) }; }
                    if (!j.ok) {
                        busy = false;
                        status.innerHTML = '';
                        status.appendChild(document.createTextNode('Ошибка на части ' + (n + 1) + ': ' + j.error + ' Уже собранное сохранено — обновите страницу и нажмите «Дособрать».'));
                        return;
                    }
                    run(n + 1);
                })
                .catch(function () { busy = false; status.textContent = 'Нет связи с сервером на части ' + (n + 1) + '. Обновите страницу и нажмите «Дособрать».'; });
        }
        Array.prototype.forEach.call(box.querySelectorAll('[data-mzd-start]'), function (b) {
            b.addEventListener('click', function () {
                if (busy) return;
                var n = parseInt(b.getAttribute('data-mzd-start'), 10);
                if (n === 0 && <?php echo $draft ? 'true' : 'false'; ?> && !confirm('Собрать черновик заново? Текущий черновик будет заменён: ручные правки пропадут (копия сохранится в истории версий редактора).')) return;
                busy = true;
                Array.prototype.forEach.call(box.querySelectorAll('[data-mzd-start]'), function (x) { x.disabled = true; });
                run(n);
            });
        });
    })();
    </script>
    <?php endif; ?>
</div>

<?php
$qs = mzn_questions($id);
$qs_answered = 0;
foreach ($qs as $it) { if (trim($it['answer']) !== '') { $qs_answered++; } }
$qs_unshown = 0;
foreach ($qs as $it) { if (!$it['shown']) { $qs_unshown++; } }
$qs_link = mzn_more_link($row);
?>
<div class="panel" id="mz-questions">
    <h2>Вопросы клиенту<?php echo $qs ? ' (' . count($qs) . ', ответов: ' . $qs_answered . ')' : ''; ?></h2>
    <p class="dim">Вопросы редактора видны клиенту наверху его личной страницы (той же, где догрузка фото), ответы приходят вам письмом и сюда.
        Ответы учитывают «Собрать черновик (ИИ)», «Внести правки (ИИ)» и «Проверить черновик (ИИ)» как дополнительные факты.
        <?php echo $row['status'] !== 'sent' ? 'Страница клиента работает, когда заявка отправлена целиком.' : ''; ?></p>
    <form method="post" action="magazine.php?id=<?php echo h(urlencode($id)); ?>#mz-questions"><?php echo csrf_field(); ?><input type="hidden" name="id" value="<?php echo h($id); ?>">
    <?php foreach ($qs as $it): ?>
        <div style="margin-bottom:12px; padding:10px; border:1px solid #dfe6f5; border-radius:8px;">
            <?php if ($is_viewer): ?>
            <p style="margin:0 0 6px;"><b><?php echo h($it['text']); ?></b></p>
            <?php else: ?>
            <textarea name="q_text[<?php echo h($it['id']); ?>]" rows="2" maxlength="600" style="width:100%;" aria-label="Текст вопроса"><?php echo h($it['text']); ?></textarea>
            <?php endif; ?>
            <p style="margin:6px 0 0;" class="dim"><?php echo $it['shown'] ? 'Клиент видит' : '<b>Клиенту пока не показан</b>'; ?>
                <?php if (!$is_viewer): ?> · <label><input type="checkbox" name="q_del[<?php echo h($it['id']); ?>]" value="1"> удалить<?php echo trim($it['answer']) !== '' ? ' (вместе с ответом)' : ''; ?></label><?php endif; ?></p>
            <?php if (trim($it['answer']) !== ''): ?>
            <p style="margin:8px 0 0; white-space:pre-wrap; background:#f1f7ee; padding:8px 10px; border-radius:8px;"><b>Ответ<?php echo $it['answered_at'] !== '' ? ' ' . h(date('d.m.Y H:i', strtotime($it['answered_at']))) : ''; ?>:</b> <?php echo h($it['answer']); ?></p>
            <?php endif; ?>
        </div>
    <?php endforeach; ?>
    <?php if (!$qs): ?><p class="dim">Вопросов пока нет.</p><?php endif; ?>
    <?php if (!$is_viewer): ?>
    <p><label for="mz-q-new">+ свой вопрос</label><br>
        <textarea name="q_new[]" id="mz-q-new" rows="2" maxlength="600" style="width:100%;" placeholder="Например: Как отчество Николая?"></textarea></p>
    <p>
        <button type="submit" name="save_questions" value="save" class="btn btn--sm btn--secondary">Сохранить</button>
        <button type="submit" name="save_questions" value="show" class="btn btn--sm"><?php echo $qs_unshown ? 'Показать клиенту (' . $qs_unshown . ')' : 'Сохранить и показать клиенту'; ?></button>
        <?php if (!empty($draft['_check'])): ?><button type="submit" name="save_questions" value="import" class="btn btn--sm btn--secondary">Добавить из «Проверить у клиента» (<?php echo count($draft['_check']); ?>)</button><?php endif; ?>
    </p>
    <?php endif; ?>
    </form>
    <?php if ($qs_link !== '' && $qs): ?>
    <h3>Сообщение клиенту</h3>
    <textarea readonly rows="4" style="width:100%;" onfocus="this.select()">Я подготовил несколько вопросов по журналу. Ответьте, пожалуйста, по этой ссылке: <?php echo h($qs_link); ?>

На странице вопросы вверху; ответить можно коротко, своими словами.</textarea>
    <?php elseif ($qs): ?>
    <p class="dim">Личной ссылки у заявки ещё нет — создайте её в блоке «Догрузка фото заказчиком» выше.</p>
    <?php endif; ?>
</div>

<div class="panel">
    <h2>Фотографии (<?php echo count($photos); ?>)</h2>
    <?php
    $later = array();
    foreach ($anketa['photoLater'] as $role_id) {
        $later[] = mzn_label('photoRoles', $role_id);
    }
    if ($later): ?><p><b>Пришлёт позже:</b> <?php echo h(implode(', ', $later)); ?></p><?php endif; ?>
    <?php if (!$photos): ?><p class="dim">Фото нет.</p><?php endif; ?>
    <?php foreach ($data['photoRoles'] as $role):
        $list = array_values(array_filter($photos, function ($p) use ($role) { return $p['role'] === $role['id']; }));
        if (!$list) { continue; }
    ?>
    <h3><?php echo h($role['title']); ?> (<?php echo count($list); ?>)</h3>
    <div style="display:grid; grid-template-columns:repeat(auto-fill,minmax(180px,1fr)); gap:12px; margin-bottom:16px;">
        <?php foreach ($list as $p):
            $small = isset($p['w'], $p['h'], $role['minPx']) && max($p['w'], $p['h']) < (int) $role['minPx'];
        ?>
        <div>
            <a href="<?php echo h($file_url); ?>&amp;f=photo&amp;n=<?php echo h($p['file']); ?>" target="_blank" rel="noopener">
                <img src="<?php echo h($file_url); ?>&amp;f=photo&amp;n=<?php echo h($p['file']); ?>" alt="" loading="lazy" style="width:100%; height:150px; object-fit:cover; border-radius:8px;">
            </a>
            <div style="font-size:13px;">
                <?php echo !empty($p['added']) ? '<b style="color:#3E77FB;">догружено ' . h(date('d.m', strtotime($p['added']))) . '.</b> ' : ''; ?>
                <?php echo !empty($p['cover']) ? '★ На обложку. ' : ''; ?><?php echo h($p['caption']); ?>
                <?php if (isset($p['w'], $p['h'])): ?><span class="dim"><?php echo (int) $p['w']; ?>×<?php echo (int) $p['h']; ?></span><?php endif; ?>
                <?php if ($small): ?><b style="color:#c8372d;">мало для печати</b><?php endif; ?>
            </div>
        </div>
        <?php endforeach; ?>
    </div>
    <?php endforeach; ?>
</div>

<div class="panel">
    <h2>Ответы</h2>
    <?php $any = false; foreach ($sections as $s):
        $items = array_filter($s['items'], function ($it) { return $it['a'] !== ''; });
        if (!$items) { continue; }
        $any = true;
    ?>
        <h3><?php echo h($s['title']); ?></h3>
        <?php foreach ($items as $it): ?>
            <p style="margin-bottom:2px;"><i><?php echo h($it['q']); ?></i></p>
            <p style="margin-top:0; white-space:pre-wrap;"><?php echo h($it['a']); ?></p>
        <?php endforeach; ?>
    <?php endforeach; ?>
    <?php if (!$any): ?><p class="dim">Ответов нет.</p><?php endif; ?>
</div>

<?php render_footer(); ?>
