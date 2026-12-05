<?php
require_once __DIR__ . '/../src/bootstrap.php';

$user = require_role(array('admin')); // пока услуга скрыта — только админ; менеджерам открыть вместе с запуском (этап 8)
$rows = mzn_list();
$configured = mzn_base_dir() !== '';

render_header('Именные журналы', $user, 'magazines');
flash_messages();
?>

<div class="toolbar">
    <h1 class="h1" style="margin:0; flex:1 1 auto;">Именные журналы: заявки</h1>
</div>

<?php if (!$configured): ?>
<div class="panel"><p>Папка заявок не настроена: добавьте <code>magazine_dir</code> или <code>life_book_dir</code> в <code>config.local.php</code> (см. <code>config.example.php</code>).</p></div>
<?php elseif (!$rows): ?>
<div class="panel"><p class="dim">Заявок пока нет.</p></div>
<?php else: ?>
<table class="table">
    <thead>
        <tr><th>Дата</th><th>Герой</th><th>Заказчик</th><th>Нужен к</th><th>Объём</th><th>Цена</th><th>Ответов / фото</th><th>Статус</th></tr>
    </thead>
    <tbody>
    <?php foreach ($rows as $r): $o = $r['order']; ?>
        <tr<?php echo $r['status'] === 'uploading' ? ' style="opacity:.55"' : ''; ?>>
            <td><a href="magazine.php?id=<?php echo h($r['id']); ?>"><?php echo h(date('d.m.Y H:i', strtotime($r['created']))); ?></a></td>
            <td><?php echo h($r['heroName']); ?><br><span class="dim"><?php echo h($r['themeTitle']); ?></span></td>
            <td><?php echo h($r['contacts']['name']); ?><br><span class="dim"><?php echo h($r['contacts']['phone']); ?></span></td>
            <td><?php echo $r['needBy'] !== '' ? h(date('d.m.Y', strtotime($r['needBy']))) : '—'; ?><?php echo $o['urgent'] ? '<br><b>срочно</b>' : ''; ?></td>
            <td><?php echo (int) $o['pages']; ?> стр., <?php echo (int) $o['copies']; ?> экз.</td>
            <td><?php echo number_format($o['price'], 0, ',', ' '); ?> ₽</td>
            <td><?php echo (int) $r['answers_count']; ?> / <?php echo (int) $r['photos_received']; ?></td>
            <td><?php echo h(mzn_row_label($r)); ?></td>
        </tr>
    <?php endforeach; ?>
    </tbody>
</table>
<?php endif; ?>

<?php render_footer(); ?>
