<?php
// Удаление материалов заявок «Именной журнал» (docs/magazine/automation-spec.md, п. 7).
// По согласию (src/soglasie-zhurnal.html, п. 5): хранение — пока готовим и печатаем журнал и ещё 90 дней после выдачи
// или после отказа, затем удаление; при отзыве согласия — не позднее 10 рабочих дней (кнопка в карточке).
// Правила: «Выдан» и «Отказ» — через 90 дней после последнего изменения статуса (admin.json, updated);
// анкета, не дошедшая до конца (status uploading), — через 7 дней после создания; остальные не трогаем. PHP 7.3.

function mzc_days_after_done() {
    return 90;
}

function mzc_days_uploading() {
    return 7;
}

// Правило для заявки: array(reason, due_ts) или null (удалять не по расписанию)
function mzc_rule($row) {
    $created = strtotime($row['created']);
    if ($row['status'] === 'uploading') {
        return $created ? array('анкета не отправлена до конца', $created + mzc_days_uploading() * 86400) : null;
    }
    $st = isset($row['admin']['status']) ? $row['admin']['status'] : '';
    if ($st !== 'done' && $st !== 'rejected') {
        return null;
    }
    $upd = !empty($row['admin']['updated']) ? strtotime($row['admin']['updated']) : false;
    if (!$upd) {
        return null; // даты нет — не удаляем «на глаз»
    }
    return array($st === 'done' ? 'выдан, прошло 90 дней' : 'отказ, прошло 90 дней', $upd + mzc_days_after_done() * 86400);
}

// Когда заявку удалят по расписанию: timestamp или null
function mzc_due_ts($row) {
    $r = mzc_rule($row);
    return $r ? $r[1] : null;
}

// Список заявок, у которых срок вышел: array(array(id, name, status, reason, due))
function mzc_due_list($now) {
    $out = array();
    foreach (mzn_list() as $row) {
        $r = mzc_rule($row);
        if ($r && $r[1] <= $now) {
            $out[] = array('id' => $row['id'], 'name' => $row['heroName'], 'status' => mzn_row_label($row), 'reason' => $r[0], 'due' => $r[1]);
        }
    }
    return $out;
}

// Рекурсивное удаление папки внутри папки заявок. Возвращает array(файлов, байт) или null при ошибке
function mzc_rm_tree($path, $base) {
    $real = realpath($path);
    $real_base = realpath($base);
    if ($real === false || $real_base === false || strpos($real, $real_base . DIRECTORY_SEPARATOR) !== 0) {
        return null;
    }
    $files = 0;
    $bytes = 0;
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($real, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
    foreach ($it as $f) {
        if ($f->isDir() && !$f->isLink()) {
            @rmdir($f->getPathname());
        } else {
            $files++;
            $bytes += (int) $f->getSize();
            @unlink($f->getPathname());
        }
    }
    return @rmdir($real) ? array($files, $bytes) : null;
}

// Удалить заявку целиком; запись в magazine/cleanup.log (id, имя героя, статус, причина, объём) — без контактов.
// Возвращает true/false.
function mzc_delete($id, $reason, $by) {
    $base = mzn_base_dir();
    $row = mzn_get($id);
    if ($base === '' || !$row) {
        return false;
    }
    $line = date('c') . "\t" . $id . "\t" . str_replace(array("\t", "\n", "\r"), ' ', $row['heroName']) . "\t" . mzn_row_label($row) . "\t" . $reason . "\t" . $by;
    // сначала запись в лог: если лог не пишется — не удаляем
    if (@file_put_contents($base . '/cleanup.log', $line . "\n", FILE_APPEND | LOCK_EX) === false) {
        return false;
    }
    $res = mzc_rm_tree($base . '/' . $id, $base);
    @file_put_contents($base . '/cleanup.log', date('c') . "\t" . $id . "\t" . ($res ? 'удалено: файлов ' . $res[0] . ', ' . round($res[1] / 1048576, 1) . ' МБ' : 'ОШИБКА удаления') . "\n", FILE_APPEND | LOCK_EX);
    return $res !== null;
}
