<?php
require_once __DIR__ . '/../src/bootstrap.php';
require_once __DIR__ . '/../src/ozon.php';

$user = require_role(array('admin', 'manager'));
$root = ozon_drafts_dir($user['id']);
$id = $_GET['id'] ?? '';
if (!is_string($id) || ($id !== '' && !preg_match('/\A[a-f0-9]{32}\z/', $id))) {
    http_response_code(404);
    exit('Черновик не найден.');
}
$dir = $root . '/' . $id;
$draft = $id !== '' ? ozon_get_draft($dir) : null;
if ($id !== '' && !$draft) {
    http_response_code(404);
    exit('Черновик не найден.');
}
$url = $id !== '' ? 'ozon.php?id=' . $id : 'ozon.php?new=1';
$api_key = trim((string) config_get('ozon_routerai_key'));
$ai_available = $api_key !== '' && function_exists('curl_init');
$error = '';

if (isset($_GET['photo'])) {
    $name = $_GET['photo'];
    $allowed = array();
    foreach ($draft['photos'] ?? array() as $original => $prepared) {
        $allowed[] = $original;
        $allowed[] = $prepared;
    }
    if (!is_string($name) || !preg_match('/\A[a-f0-9]{24}\.(jpg|png|webp)\z/', $name)
        || !in_array($name, $allowed, true) || !($photo_file = @fopen($dir . '/' . $name, 'rb'))) {
        http_response_code(404);
        exit('Фото не найдено.');
    }
    $types = array_flip(OZON_IMAGE_TYPES);
    header('Content-Type: ' . $types[pathinfo($name, PATHINFO_EXTENSION)]);
    header('Content-Length: ' . fstat($photo_file)['size']);
    header('Cache-Control: private, no-store');
    header('X-Content-Type-Options: nosniff');
    if (isset($_GET['download'])) {
        header('Content-Disposition: attachment; filename="ozon-' . $name . '"');
    }
    session_write_close();
    fpassthru($photo_file);
    fclose($photo_file);
    exit;
}

$fields = $draft['fields'] ?? array();
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!$_POST && !$_FILES) {
        $error = 'Загрузка слишком большая. Выбери фото меньшего размера.';
    } else {
        csrf_check();
        $action = $_POST['action'] ?? '';
        $lock = null;
        $created = false;
        $new_photo = null;
        $obsolete = array();
        try {
            if ($action === 'save') {
                $fields = $_POST;
                $fields = ozon_read_fields($_POST);
            }
            if (!$draft) {
                if ($action !== 'save') {
                    throw new InvalidArgumentException('Сначала сохрани черновик.');
                }
                $new_id = bin2hex(random_bytes(16));
                $dir = $root . '/' . $new_id;
                if (!@mkdir($dir, 0770, true)) {
                    throw new RuntimeException('Не удалось создать папку черновика.');
                }
                $created = true;
                $draft = array('photos' => array());
            } else {
                $lock = @fopen($dir . '/.lock', 'c');
                if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) {
                    throw new InvalidArgumentException('Черновик сейчас обновляется. Попробуй снова через несколько секунд.');
                }
                $draft = ozon_get_draft($dir);
                if (($_POST['version'] ?? '') !== $draft['version']) {
                    if ($action === 'save') {
                        $fields = $draft['fields'];
                    }
                    throw new InvalidArgumentException('Черновик изменился в другой вкладке. Проверь текущие данные и повтори действие.');
                }
            }
            if ($action === 'save') {
                $draft['fields'] = $fields;
                $camera = $_FILES['camera'] ?? array('error' => UPLOAD_ERR_NO_FILE);
                $gallery = $_FILES['gallery'] ?? array('error' => UPLOAD_ERR_NO_FILE);
                if ($camera['error'] !== UPLOAD_ERR_NO_FILE && $gallery['error'] !== UPLOAD_ERR_NO_FILE) {
                    throw new InvalidArgumentException('Загрузи один снимок за раз: с камеры или из галереи.');
                }
                $file = $camera['error'] !== UPLOAD_ERR_NO_FILE ? $camera : $gallery;
                if ($file['error'] !== UPLOAD_ERR_NO_FILE) {
                    if (count($draft['photos']) >= OZON_PHOTO_MAX_COUNT) {
                        throw new InvalidArgumentException('В черновике уже восемь фото. Удали одно, чтобы добавить новое.');
                    }
                    $new_photo = ozon_upload_photo($dir, $file);
                    $draft['photos'][$new_photo] = null;
                }
            } elseif (in_array($action, array('prepare', 'remove'), true)) {
                $original = $_POST['original'] ?? '';
                if (!is_string($original) || !array_key_exists($original, $draft['photos'])) {
                    throw new InvalidArgumentException('Фото не найдено.');
                }
                if ($draft['photos'][$original] !== null) {
                    $obsolete[] = $draft['photos'][$original];
                }
                if ($action === 'prepare') {
                    $new_photo = ozon_prepare_photo($dir, $original, $api_key);
                    $draft['photos'][$original] = $new_photo;
                } else {
                    $obsolete[] = $original;
                    unset($draft['photos'][$original]);
                }
            } else {
                throw new InvalidArgumentException('Неизвестное действие.');
            }
            ozon_store_draft($dir, $draft);
        } catch (Throwable $e) {
            if ($new_photo !== null) {
                @unlink($dir . '/' . $new_photo);
            }
            if ($created) {
                @rmdir($dir);
            }
            if (!$e instanceof InvalidArgumentException && !$e instanceof RuntimeException) {
                error_log('Ozon draft: ' . get_class($e));
                $error = 'Не удалось сохранить изменения.';
            } else {
                $error = $e->getMessage();
            }
        } finally {
            if (is_resource($lock)) {
                fclose($lock);
            }
        }
        if ($error === '') {
            foreach ($obsolete as $name) {
                @unlink($dir . '/' . $name);
            }
            $message = $action === 'prepare' ? 'Фото готово. Проверь рисунок, надписи и цвет по исходнику.' : 'Черновик сохранён.';
            flash('success', $message);
            redirect('ozon.php?id=' . ($created ? $new_id : $id));
        }
        $draft = $id !== '' ? ozon_get_draft($dir) : null;
    }
}

$editing = $id !== '' || isset($_GET['new']);
render_header('Озон-помощник', $user, 'ozon');
?>
<link rel="stylesheet" href="assets/ozon.css?v=<?php echo (int) filemtime(__DIR__ . '/assets/ozon.css'); ?>">
<script src="assets/ozon-storage.js" defer></script>
<script src="assets/ozon-offline.js" defer data-owner="<?php echo (int) $user['id']; ?>"></script>
<div class="toolbar">
    <h1 class="h1 ozon-title"><?php echo $editing ? h($draft['fields']['title'] ?? 'Новый товар для Озона') : 'Озон-помощник'; ?></h1>
    <span class="toolbar__spacer"></span>
    <?php if ($editing): ?>
    <a href="ozon.php">Все черновики</a>
    <?php else: ?>
    <a class="btn btn--secondary" href="ozon-capture.php">Съёмка с телефона</a>
    <a class="btn" href="ozon.php?new=1">Добавить товар</a>
    <?php endif; ?>
</div>
<p id="ozon-sync-status" role="status" hidden></p>
<section id="ozon-synced-section" class="ozon-panel" hidden>
    <h2>Перенесено с телефона</h2>
    <ul id="ozon-synced-drafts"></ul>
</section>
<?php flash_messages(); ?>
<?php if ($error !== ''): ?><div class="flash flash--error" role="alert"><?php echo h($error); ?></div><?php endif; ?>
<?php if (!$editing): ?>
    <?php
    $drafts = array();
    foreach (glob($root . '/*/draft.json') ?: array() as $file) {
        try {
            $saved = ozon_get_draft(dirname($file));
            if ($saved) {
                $drafts[basename(dirname($file))] = $saved;
            }
        } catch (RuntimeException $e) {
            error_log('Ozon draft: invalid saved metadata');
        }
    }
    uasort($drafts, function ($a, $b) { return $b['updated_at'] <=> $a['updated_at']; });
    ?>
    <?php if (!$drafts): ?><p>Черновиков пока нет. Добавь товар, чтобы сохранить фото и замеры.</p><?php endif; ?>
    <div class="cards-grid">
    <?php foreach ($drafts as $draft_id => $saved): ?>
        <a class="card" href="ozon.php?id=<?php echo h($draft_id); ?>">
            <span class="card__name"><?php echo h($saved['fields']['title']); ?></span>
            <span class="card__meta"><?php echo h($saved['fields']['article']); ?> · Фото: <?php echo count($saved['photos']); ?></span>
        </a>
    <?php endforeach; ?>
    </div>
<?php else: ?>
    <form method="post" action="<?php echo h($url); ?>" enctype="multipart/form-data" class="ozon-panel">
        <?php echo csrf_field(); ?>
        <input type="hidden" name="action" value="save">
        <input type="hidden" name="version" value="<?php echo h($draft['version'] ?? ''); ?>">
        <?php require __DIR__ . '/../templates/ozon-fields.php'; ?>
        <fieldset class="ozon-fields">
            <legend>Добавить фото</legend>
            <div class="field"><label for="ozon-camera">Снять на камеру</label><input id="ozon-camera" name="camera" type="file" accept="image/jpeg,image/png,image/webp" capture="environment"></div>
            <div class="field"><label for="ozon-gallery">Выбрать файл</label><input id="ozon-gallery" name="gallery" type="file" accept="image/jpeg,image/png,image/webp"></div>
            <p class="ozon-wide card__meta">По одному снимку за раз. JPG, PNG или WebP до 12 МБ.</p>
        </fieldset>
        <button class="btn" type="submit">Сохранить черновик</button>
    </form>
    <?php if ($draft): ?>
    <section class="ozon-panel">
        <h2>Фотографии</h2>
        <?php if (!$draft['photos']): ?><p>Добавь снимок в форме выше и сохрани черновик.</p><?php endif; ?>
        <?php if ($draft['photos'] && !$ai_available): ?><p>Для ИИ-обработки фото требуется подключение RouterAI. Исходные фото уже можно скачать.</p><?php endif; ?>
        <?php if ($draft['photos'] && $ai_available): ?><p>Кнопка обработки отправит снимок в RouterAI. Запрос тарифицируется сервисом. Перед загрузкой на Озон сверь результат с исходником.</p><?php endif; ?>
        <?php foreach ($draft['photos'] as $original => $prepared): ?>
        <div class="ozon-photo">
            <div class="ozon-comparison">
            <?php foreach (array('Исходник' => $original, 'После обработки' => $prepared) as $label => $name): ?>
                <?php if ($name === null) { continue; } ?>
                <?php $photo_url = $url . '&photo=' . $name; ?>
                <figure>
                    <img src="<?php echo h($photo_url); ?>" alt="<?php echo h($label); ?>" loading="lazy">
                    <figcaption><a href="<?php echo h($photo_url . '&download=1'); ?>">Скачать <?php echo $label === 'Исходник' ? 'исходник' : 'обработанное фото'; ?></a></figcaption>
                </figure>
            <?php endforeach; ?>
            </div>
            <form method="post" action="<?php echo h($url); ?>" class="ozon-actions">
                <?php echo csrf_field(); ?>
                <input type="hidden" name="version" value="<?php echo h($draft['version']); ?>">
                <input type="hidden" name="original" value="<?php echo h($original); ?>">
                <?php if ($ai_available): ?>
                <button class="btn btn--sm" name="action" value="prepare" type="submit"><?php echo $prepared === null ? 'Обработать фото' : 'Обработать заново'; ?></button>
                <?php endif; ?>
                <button class="btn btn--sm btn--secondary" name="action" value="remove" type="submit">Удалить фото</button>
            </form>
        </div>
        <?php endforeach; ?>
    </section>
    <section class="ozon-panel">
        <h2>Данные для Ozon Seller</h2>
        <div class="field">
            <label for="ozon-copy">Скопируй нужные поля в карточку товара</label>
            <textarea id="ozon-copy" rows="11" readonly><?php
                $lines = array();
                foreach ($field_defs as $name => $field) {
                    $value = $draft['fields'][$name];
                    if ($value !== '') {
                        $label = strpos($name, 'box_') === 0 && $name !== 'box_weight' ? 'Упаковка, ' . $field[0] : $field[0];
                        $lines[] = $label . ': ' . $value;
                    }
                }
                echo h(implode("\n", $lines));
            ?></textarea>
        </div>
        <a class="btn btn--secondary" href="https://seller.ozon.ru/" target="_blank" rel="noopener">Открыть Ozon Seller</a>
    </section>
    <?php endif; ?>
<?php endif; ?>
<?php render_footer(); ?>
