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

<div class="panel">
    <h2>Файлы</h2>
    <p>
        <a class="btn btn--sm" href="<?php echo h($file_url); ?>&amp;f=answers">Ответы (Word)</a>
        <a class="btn btn--sm btn--secondary" href="<?php echo h($file_url); ?>&amp;f=zip">Всё для вёрстки (ZIP: фото по ролям + JSON)</a>
    </p>
    <p class="dim">«Собрать черновик (ИИ)» появится на этапе 5, когда подключим помощника. Пока черновик делает Кодер из ZIP.</p>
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
